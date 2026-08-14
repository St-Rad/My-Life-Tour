import type {
  ConcertSource,
  ShowCandidate,
  ShowQuery,
} from '../types.js';
import { SourceError } from '../types.js';

/**
 * MusicBrainz — the commercially-clean fallback.
 *
 * Core data is CC0 (public domain), so unlike setlist.fm there is no
 * non-commercial restriction on building a paid product with it. The tradeoff
 * is coverage: ~124k events against setlist.fm's ~10.4M setlists, so most
 * personal shows simply will not be in here.
 *
 * Keep this adapter working even while setlist.fm is the default. An untested
 * fallback is not a fallback.
 *
 * No API key is required, but MusicBrainz asks for a descriptive User-Agent
 * and rate-limits to ~1 req/sec, so this also goes through the proxy where
 * that identification and throttling live.
 */

interface MbSearchResponse {
  events?: MbEvent[];
  count?: number;
}

interface MbEvent {
  id?: string;
  name?: string;
  type?: string;
  'life-span'?: { begin?: string; end?: string };
  relations?: MbRelation[];
}

interface MbRelation {
  type?: string;
  direction?: string;
  artist?: { name?: string };
  place?: { name?: string; area?: { name?: string } };
}

/** MusicBrainz life-spans may be `YYYY`, `YYYY-MM`, or `YYYY-MM-DD`. */
function toIsoDate(begin: string | undefined): string | null {
  if (!begin) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(begin) ? begin : null;
}

function buildLuceneQuery(query: ShowQuery): string {
  const clauses: string[] = [];
  const escape = (s: string) => s.replace(/([+\-!(){}\[\]^"~*?:\\/])/g, '\\$1');
  if (query.artist) clauses.push(`artist:"${escape(query.artist)}"`);
  if (query.city) clauses.push(`area:"${escape(query.city.split(',')[0]!.trim())}"`);
  if (query.venue) clauses.push(`place:"${escape(query.venue)}"`);
  if (query.year) clauses.push(`begin:[${query.year}-01-01 TO ${query.year}-12-31]`);
  return clauses.join(' AND ');
}

export class MusicBrainzSource implements ConcertSource {
  readonly id = 'musicbrainz';
  readonly name = 'MusicBrainz';
  readonly commercialUseAllowed = true;

  constructor(private readonly endpoint = '/api/lookup/musicbrainz') {}

  async search(query: ShowQuery, signal?: AbortSignal): Promise<ShowCandidate[]> {
    const lucene = buildLuceneQuery(query);
    if (!lucene) return [];

    const params = new URLSearchParams({ query: lucene, fmt: 'json', limit: '25' });

    let response: Response;
    try {
      response = await fetch(`${this.endpoint}?${params}`, {
        headers: { Accept: 'application/json' },
        ...(signal ? { signal } : {}),
      });
    } catch (cause) {
      throw new SourceError(`could not reach the ${this.name} proxy`, this.id, cause);
    }

    if (response.status === 404) return [];
    if (!response.ok) {
      throw new SourceError(`HTTP ${response.status}`, this.id);
    }

    const data = (await response.json()) as MbSearchResponse;
    const retrievedAt = new Date().toISOString();

    return (data.events ?? []).map((event): ShowCandidate => {
      // Events carry several artist relations — "main performer", "support
      // act", and so on. Taking the first one billed a support slot as the
      // headliner, so prefer the main performer and only then fall back.
      const relations = event.relations ?? [];
      const performer =
        relations.find((r) => r.type === 'main performer' && r.artist)?.artist?.name ??
        relations.find((r) => r.artist)?.artist?.name ??
        '';
      const placeRel = relations.find((r) => r.place)?.place;
      return {
        date: toIsoDate(event['life-span']?.begin),
        artist: performer || (query.artist ?? ''),
        tour: '',
        venue: placeRel?.name ?? '',
        city: placeRel?.area?.name ?? '',
        // MusicBrainz stores setlists as free text on the event, not as a
        // structured song list, so there is nothing reliable to parse here.
        setlist: [],
        provenance: {
          sourceId: this.id,
          sourceName: this.name,
          sourceUrl: event.id ? `https://musicbrainz.org/event/${event.id}` : null,
          retrievedAt,
        },
      };
    });
  }
}

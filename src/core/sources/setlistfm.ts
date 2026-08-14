import type {
  ConcertSource,
  ShowCandidate,
  ShowQuery,
} from '../types.js';
import { SourceError } from '../types.js';

/**
 * setlist.fm — 10.4M setlists, 468k artists. Best historical coverage by a
 * wide margin, and the only source that returns the setlist itself.
 *
 * Licensing: free for non-commercial use only; commercial use requires
 * contacting setlist.fm. If that ever becomes a blocker, swap in
 * `MusicBrainzSource` — that is the entire reason this interface exists.
 *
 * The API key is NOT held here. Requests go to our own proxy, which attaches
 * `x-api-key` server-side. A key shipped in a web bundle or a mobile binary is
 * an extracted key.
 */

interface SetlistFmResponse {
  setlist?: SetlistFmSetlist[];
  total?: number;
}

interface SetlistFmSetlist {
  id?: string;
  eventDate?: string; // dd-MM-yyyy
  url?: string;
  artist?: { name?: string };
  tour?: { name?: string };
  venue?: {
    name?: string;
    city?: { name?: string; state?: string; stateCode?: string; country?: { name?: string } };
  };
  sets?: { set?: { name?: string; encore?: number; song?: { name?: string }[] }[] };
}

/** setlist.fm returns `dd-MM-yyyy`; we store `YYYY-MM-DD`. */
function toIsoDate(eventDate: string | undefined): string | null {
  if (!eventDate) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(eventDate);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function flattenSetlist(setlist: SetlistFmSetlist): string[] {
  const sets = setlist.sets?.set ?? [];
  return sets.flatMap((set) =>
    (set.song ?? [])
      .map((song) => song.name?.trim())
      .filter((name): name is string => Boolean(name)),
  );
}

function formatCity(venue: SetlistFmSetlist['venue']): string {
  const cityRecord = venue?.city;
  const city = cityRecord?.name?.trim();
  if (!city) return '';
  const region = cityRecord?.stateCode?.trim() || cityRecord?.state?.trim();
  return region ? `${city}, ${region}` : city;
}

export class SetlistFmSource implements ConcertSource {
  readonly id = 'setlistfm';
  readonly name = 'setlist.fm';
  readonly commercialUseAllowed = false;

  /** Defaults to the local proxy route; overridable for tests and native builds. */
  constructor(private readonly endpoint = '/api/lookup/setlistfm') {}

  async search(query: ShowQuery, signal?: AbortSignal): Promise<ShowCandidate[]> {
    const params = new URLSearchParams();
    if (query.artist) params.set('artistName', query.artist);
    if (query.city) params.set('cityName', query.city);
    if (query.venue) params.set('venueName', query.venue);
    if (query.stateCode) params.set('stateCode', query.stateCode);
    if (query.year) params.set('year', String(query.year));
    if (query.date) {
      // The API wants dd-MM-yyyy on this parameter.
      const [y, m, d] = query.date.split('-');
      params.set('date', `${d}-${m}-${y}`);
    }

    let response: Response;
    try {
      response = await fetch(`${this.endpoint}?${params}`, {
        headers: { Accept: 'application/json' },
        ...(signal ? { signal } : {}),
      });
    } catch (cause) {
      throw new SourceError('Could not reach the lookup service.', this.id, cause);
    }

    // A 404 here means "no setlists matched", which is a normal empty result
    // rather than a failure worth surfacing as an error.
    if (response.status === 404) return [];
    if (!response.ok) {
      throw new SourceError(
        `setlist.fm lookup failed (HTTP ${response.status}).`,
        this.id,
      );
    }

    const data = (await response.json()) as SetlistFmResponse;
    const retrievedAt = new Date().toISOString();

    return (data.setlist ?? []).map((entry): ShowCandidate => ({
      date: toIsoDate(entry.eventDate),
      artist: entry.artist?.name?.trim() ?? '',
      tour: entry.tour?.name?.trim() ?? '',
      venue: entry.venue?.name?.trim() ?? '',
      city: formatCity(entry.venue),
      setlist: flattenSetlist(entry),
      provenance: {
        sourceId: this.id,
        sourceName: this.name,
        sourceUrl: entry.url ?? null,
        retrievedAt,
      },
    }));
  }
}

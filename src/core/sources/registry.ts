import type { ConcertSource, ShowCandidate, ShowQuery } from '../types.js';
import { SourceError } from '../types.js';
import { SetlistFmSource } from './setlistfm.js';
import { MusicBrainzSource } from './musicbrainz.js';

export { SetlistFmSource, MusicBrainzSource };

export interface RegistryOptions {
  /** Set true if this build ships in a revenue-generating product; sources
   *  whose terms forbid that are then excluded rather than silently misused. */
  commercialBuild?: boolean;
  /** Overrides source order. First entry is the default. */
  order?: string[];
}

/**
 * Chooses which lookup sources are available to this build.
 *
 * The licensing decision lives here and nowhere else — no UI or storage code
 * knows which backend answered.
 */
export function createRegistry(
  sources: ConcertSource[] = [new SetlistFmSource(), new MusicBrainzSource()],
  options: RegistryOptions = {},
): ConcertSource[] {
  let available = options.commercialBuild
    ? sources.filter((s) => s.commercialUseAllowed)
    : sources;

  if (options.order) {
    const rank = new Map(options.order.map((id, i) => [id, i]));
    available = [...available].sort(
      (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
    );
  }
  return available;
}

/**
 * Queries sources in order, returning the first non-empty result.
 *
 * Falling through on empty (not just on error) is deliberate: a sparse source
 * returning zero rows should hand off to the next one rather than report
 * "not found".
 */
export async function searchWithFallback(
  registry: ConcertSource[],
  query: ShowQuery,
  signal?: AbortSignal,
): Promise<{ results: ShowCandidate[]; source: ConcertSource | null }> {
  if (registry.length === 0) {
    throw new SourceError('No lookup sources are enabled in this build.', 'registry');
  }

  const failures: { source: ConcertSource; error: unknown }[] = [];
  const answered: ConcertSource[] = [];
  for (const source of registry) {
    try {
      const results = await source.search(query, signal);
      answered.push(source);
      if (results.length > 0) return { results, source };
    } catch (err) {
      // A dead source should not mask a live one further down the list.
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      failures.push({ source, error: err });
    }
  }

  // Every source was reachable and simply had nothing.
  if (failures.length === 0) return { results: [], source: null };

  // Report every failure, not just the last one. Keeping only the final error
  // made a total outage look like a single source misbehaving, and hid the
  // fact that the earlier sources had been tried at all.
  //
  // `answered` separates a total outage from the mixed case, where a reachable
  // source genuinely had no match but a richer one never got to answer. Both
  // still surface — reporting the mixed case as a plain "no matches" would
  // claim the show does not exist on the strength of the smaller catalogue.
  throw new LookupFailure(failures, answered);
}

/**
 * Raised when no source produced a match and at least one of them failed.
 *
 * `partial` distinguishes "everything is down" from "what answered had
 * nothing, and the rest are down" — the two need different wording, and
 * calling the second one a total failure was untrue.
 */
export class LookupFailure extends Error {
  readonly failures: readonly { source: ConcertSource; error: unknown }[];
  readonly answered: readonly ConcertSource[];
  readonly partial: boolean;

  constructor(
    failures: { source: ConcertSource; error: unknown }[],
    answered: ConcertSource[] = [],
  ) {
    const detail = failures
      .map(({ source, error }) => {
        const reason = error instanceof Error ? error.message : 'unknown error';
        return `${source.name}: ${reason}`;
      })
      .join(' · ');
    const partial = answered.length > 0;
    super(
      partial
        ? `No match on ${answered.map((s) => s.name).join(' or ')}, and ${detail} — the show may still be listed on the source that is unavailable.`
        : `All lookup sources failed — ${detail}`,
    );
    this.name = 'LookupFailure';
    this.failures = failures;
    this.answered = answered;
    this.partial = partial;
  }
}

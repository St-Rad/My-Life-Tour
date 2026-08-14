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
  for (const source of registry) {
    try {
      const results = await source.search(query, signal);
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
  throw new LookupFailure(failures);
}

/** Raised when every configured source failed, carrying each one's reason. */
export class LookupFailure extends Error {
  readonly failures: readonly { source: ConcertSource; error: unknown }[];

  constructor(failures: { source: ConcertSource; error: unknown }[]) {
    const detail = failures
      .map(({ source, error }) => {
        const reason = error instanceof Error ? error.message : 'unknown error';
        return `${source.name}: ${reason}`;
      })
      .join(' · ');
    super(`All lookup sources failed — ${detail}`);
    this.name = 'LookupFailure';
    this.failures = failures;
  }
}

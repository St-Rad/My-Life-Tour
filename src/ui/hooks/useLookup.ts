import { useCallback, useRef, useState } from 'react';
import type { ConcertSource, ShowCandidate, ShowQuery } from '../../core/types.js';
import { searchWithFallback } from '../../core/sources/registry.js';

export type LookupState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'done'; results: ShowCandidate[]; sourceName: string | null }
  | { status: 'failed'; message: string };

export interface Lookup {
  state: LookupState;
  run: (query: ShowQuery) => Promise<void>;
  reset: () => void;
}

/**
 * Runs a lookup against the configured source registry.
 *
 * v1 had two copies of the search UI wired to one function that took six
 * element IDs as arguments. The state lives here instead, so the same panel
 * component serves both the Search tab and the show dialog.
 */
export function useLookup(registry: ConcertSource[]): Lookup {
  const [state, setState] = useState<LookupState>({ status: 'idle' });
  const inflight = useRef<AbortController | null>(null);

  const run = useCallback(
    async (query: ShowQuery) => {
      if (!query.artist?.trim() && !query.city?.trim() && !query.venue?.trim()) {
        setState({ status: 'failed', message: 'Enter an act, a city, or a venue to search.' });
        return;
      }

      // A second search must not be overtaken by the first one's response.
      inflight.current?.abort();
      const controller = new AbortController();
      inflight.current = controller;

      setState({ status: 'searching' });
      try {
        const { results, source } = await searchWithFallback(registry, query, controller.signal);
        if (controller.signal.aborted) return;
        setState({ status: 'done', results, sourceName: source?.name ?? null });
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        setState({
          status: 'failed',
          message:
            err instanceof Error ? err.message : 'The lookup service could not be reached.',
        });
      }
    },
    [registry],
  );

  const reset = useCallback(() => {
    inflight.current?.abort();
    setState({ status: 'idle' });
  }, []);

  return { state, run, reset };
}

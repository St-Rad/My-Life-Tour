import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Concert } from '../../core/types.js';
import type { ConcertStore, ImageStore } from '../../core/storage/types.js';
import { compareByDate } from '../../core/format.js';

export interface Archive {
  concerts: Concert[];
  /** Chronological position, oldest first — the number printed on each stub. */
  serialOf: (id: string) => number;
  loading: boolean;
  error: string | null;
  upsert: (concert: Concert) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/**
 * Owns the archive and its persistence.
 *
 * The store is injected rather than constructed here, so a native build swaps
 * the adapter at the app root without touching this hook or any component.
 */
export function useArchive(store: ConcertStore, images: ImageStore): Archive {
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    store
      .list()
      .then((loaded) => {
        if (!cancelled) setConcerts(loaded);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not read your archive.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const persist = useCallback(
    async (next: Concert[]) => {
      // Update first so the UI stays responsive, then reconcile on failure —
      // losing the write is recoverable, losing the user's typing is not.
      setConcerts(next);
      try {
        await store.save(next);
        setError(null);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not save your archive.');
      }
    },
    [store],
  );

  const upsert = useCallback(
    async (concert: Concert) => {
      const index = concerts.findIndex((c) => c.id === concert.id);
      const next =
        index >= 0
          ? concerts.map((c) => (c.id === concert.id ? concert : c))
          : [...concerts, concert];
      await persist(next);
    },
    [concerts, persist],
  );

  const remove = useCallback(
    async (id: string) => {
      const doomed = concerts.find((c) => c.id === id);
      await persist(concerts.filter((c) => c.id !== id));
      // Orphaned ticket photos would otherwise sit in IndexedDB forever.
      if (doomed?.ticketImageId) {
        await images.delete(doomed.ticketImageId).catch(() => undefined);
      }
    },
    [concerts, persist, images],
  );

  const serials = useMemo(() => {
    const byDate = [...concerts].sort((a, b) => compareByDate(a.date, b.date));
    return new Map(byDate.map((c, i) => [c.id, i + 1]));
  }, [concerts]);

  const serialOf = useCallback((id: string) => serials.get(id) ?? 0, [serials]);

  return { concerts, serialOf, loading, error, upsert, remove };
}

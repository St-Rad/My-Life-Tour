import { describe, expect, it, vi } from 'vitest';
import type { ConcertSource, ShowCandidate } from '../types.js';
import { SourceError } from '../types.js';
import { createRegistry, LookupFailure, searchWithFallback } from './registry.js';

function candidate(artist: string): ShowCandidate {
  return {
    date: '2023-06-14',
    artist,
    tour: '',
    venue: 'Nationwide Arena',
    city: 'Columbus, OH',
    setlist: [],
    provenance: {
      sourceId: 'test',
      sourceName: 'Test',
      sourceUrl: null,
      retrievedAt: '2026-08-14T00:00:00.000Z',
    },
  };
}

function stub(
  id: string,
  commercialUseAllowed: boolean,
  search: ConcertSource['search'],
): ConcertSource {
  return { id, name: id, commercialUseAllowed, search };
}

describe('createRegistry', () => {
  it('includes every source for a non-commercial build', () => {
    const registry = createRegistry([
      stub('setlistfm', false, async () => []),
      stub('musicbrainz', true, async () => []),
    ]);
    expect(registry.map((s) => s.id)).toEqual(['setlistfm', 'musicbrainz']);
  });

  it('excludes non-commercial sources from a commercial build', () => {
    // The licensing decision lives here so no other layer can misuse a source.
    const registry = createRegistry(
      [stub('setlistfm', false, async () => []), stub('musicbrainz', true, async () => [])],
      { commercialBuild: true },
    );
    expect(registry.map((s) => s.id)).toEqual(['musicbrainz']);
  });

  it('honours an explicit ordering', () => {
    const registry = createRegistry(
      [stub('setlistfm', false, async () => []), stub('musicbrainz', true, async () => [])],
      { order: ['musicbrainz', 'setlistfm'] },
    );
    expect(registry.map((s) => s.id)).toEqual(['musicbrainz', 'setlistfm']);
  });
});

describe('searchWithFallback', () => {
  it('returns the first non-empty result and reports which source answered', async () => {
    const first = stub('setlistfm', false, async () => [candidate('boygenius')]);
    const second = vi.fn(async () => []);
    const { results, source } = await searchWithFallback(
      [first, stub('musicbrainz', true, second)],
      { artist: 'boygenius' },
    );
    expect(results).toHaveLength(1);
    expect(source?.id).toBe('setlistfm');
    expect(second).not.toHaveBeenCalled();
  });

  it('falls through when a source returns nothing', async () => {
    // Sparse sources should hand off rather than report "not found".
    const { results, source } = await searchWithFallback(
      [
        stub('setlistfm', false, async () => []),
        stub('musicbrainz', true, async () => [candidate('The Doors')]),
      ],
      { artist: 'The Doors' },
    );
    expect(results).toHaveLength(1);
    expect(source?.id).toBe('musicbrainz');
  });

  it('falls through when a source throws', async () => {
    const { results } = await searchWithFallback(
      [
        stub('setlistfm', false, async () => {
          throw new SourceError('down', 'setlistfm');
        }),
        stub('musicbrainz', true, async () => [candidate('The Doors')]),
      ],
      { artist: 'The Doors' },
    );
    expect(results).toHaveLength(1);
  });

  it('reports empty rather than failing when all sources are merely empty', async () => {
    const { results, source } = await searchWithFallback(
      [stub('a', true, async () => []), stub('b', true, async () => [])],
      { artist: 'nobody' },
    );
    expect(results).toEqual([]);
    expect(source).toBeNull();
  });

  it('reports every source that failed, not just the last one', async () => {
    // Keeping only the final error made a total outage look like one source
    // misbehaving, and hid the fact that earlier sources had been tried.
    const failing = [
      stub('setlistfm', false, async () => {
        throw new SourceError('HTTP 500', 'setlistfm');
      }),
      stub('musicbrainz', true, async () => {
        throw new SourceError('HTTP 503', 'musicbrainz');
      }),
    ];

    await expect(searchWithFallback(failing, { artist: 'boygenius' })).rejects.toThrow(
      /setlistfm: HTTP 500.*musicbrainz: HTTP 503/,
    );
  });

  it('carries the individual failures for callers that want to inspect them', async () => {
    const failing = [
      stub('setlistfm', false, async () => {
        throw new SourceError('HTTP 500', 'setlistfm');
      }),
      stub('musicbrainz', true, async () => {
        throw new SourceError('HTTP 503', 'musicbrainz');
      }),
    ];

    const error = await searchWithFallback(failing, { artist: 'x' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LookupFailure);
    expect((error as LookupFailure).failures.map((f) => f.source.id)).toEqual([
      'setlistfm',
      'musicbrainz',
    ]);
  });

  it('still reports a failing source that ran before a source returning nothing', async () => {
    const error = await searchWithFallback(
      [
        stub('setlistfm', false, async () => {
          throw new SourceError('HTTP 500', 'setlistfm');
        }),
        stub('musicbrainz', true, async () => []),
      ],
      { artist: 'x' },
    ).catch((e: unknown) => e);

    // An empty second source must not turn a real first-source outage into
    // a silent "no matches".
    expect(error).toBeInstanceOf(LookupFailure);
    expect((error as LookupFailure).failures).toHaveLength(1);
  });

  it('does not call it a total outage when a reachable source simply had nothing', async () => {
    // "All lookup sources failed — setlist.fm: HTTP 503" was untrue whenever
    // MusicBrainz had answered and merely held no match for the query.
    const error = (await searchWithFallback(
      [
        stub('setlistfm', false, async () => {
          throw new SourceError('HTTP 503', 'setlistfm');
        }),
        stub('musicbrainz', true, async () => []),
      ],
      { artist: 'x' },
    ).catch((e: unknown) => e)) as LookupFailure;

    expect(error.partial).toBe(true);
    expect(error.answered.map((s) => s.id)).toEqual(['musicbrainz']);
    expect(error.message).not.toMatch(/All lookup sources failed/);
    expect(error.message).toMatch(/No match on musicbrainz/i);
  });

  it('still calls it a total outage when nothing answered', async () => {
    const error = (await searchWithFallback(
      [
        stub('setlistfm', false, async () => {
          throw new SourceError('HTTP 500', 'setlistfm');
        }),
        stub('musicbrainz', true, async () => {
          throw new SourceError('HTTP 503', 'musicbrainz');
        }),
      ],
      { artist: 'x' },
    ).catch((e: unknown) => e)) as LookupFailure;

    expect(error.partial).toBe(false);
    expect(error.message).toMatch(/All lookup sources failed/);
  });

  it('throws when no sources are enabled', async () => {
    await expect(searchWithFallback([], { artist: 'x' })).rejects.toThrow(
      /No lookup sources/,
    );
  });
});

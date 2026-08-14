import { afterEach, describe, expect, it, vi } from 'vitest';
import { MusicBrainzSource } from './musicbrainz.js';

/** Shaped from a real /ws/2/event response for "Nirvana". */
const apiResponse = {
  events: [
    {
      id: 'cfc00c5b-b805-4f12-a704-4f28eb081532',
      name: "Tad at VERA",
      'life-span': { begin: '1989-02-11' },
      relations: [
        { type: 'support act', direction: 'backward', artist: { name: 'Nirvana' } },
        { type: 'main performer', direction: 'backward', artist: { name: 'Tad' } },
        { type: 'held at', place: { name: 'VERA', area: { name: 'Groningen' } } },
      ],
    },
  ],
};

function mockFetch(body: unknown, status = 200) {
  return vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('MusicBrainzSource', () => {
  it('bills the main performer, not whichever artist relation comes first', async () => {
    // The support act is listed first in the payload; taking relations[0]
    // would credit the show to the opener.
    vi.stubGlobal('fetch', mockFetch(apiResponse));
    const [result] = await new MusicBrainzSource().search({ artist: 'Nirvana' });
    expect(result?.artist).toBe('Tad');
  });

  it('falls back to any artist when no main performer is tagged', async () => {
    const noMain = {
      events: [
        {
          id: 'x',
          'life-span': { begin: '1989-02-11' },
          relations: [{ type: 'support act', artist: { name: 'Nirvana' } }],
        },
      ],
    };
    vi.stubGlobal('fetch', mockFetch(noMain));
    const [result] = await new MusicBrainzSource().search({ artist: 'Nirvana' });
    expect(result?.artist).toBe('Nirvana');
  });

  it('reads venue and city from the held-at place relation', async () => {
    vi.stubGlobal('fetch', mockFetch(apiResponse));
    const [result] = await new MusicBrainzSource().search({ artist: 'Nirvana' });
    expect(result?.venue).toBe('VERA');
    expect(result?.city).toBe('Groningen');
  });

  it('rejects partial life-spans rather than inventing a day', async () => {
    // MusicBrainz begins may be just "1989" or "1989-02"; storing those as a
    // full date would fabricate precision the source never claimed.
    vi.stubGlobal('fetch', mockFetch({ events: [{ id: 'x', 'life-span': { begin: '1989' } }] }));
    const [result] = await new MusicBrainzSource().search({ artist: 'Nirvana' });
    expect(result?.date).toBeNull();
  });

  it('escapes Lucene syntax in user input', async () => {
    const fetchMock = mockFetch({ events: [] });
    vi.stubGlobal('fetch', fetchMock);
    await new MusicBrainzSource().search({ artist: 'AC/DC' });
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(decodeURIComponent(url)).toContain('AC\\/DC');
  });

  it('skips the request entirely when the query is empty', async () => {
    const fetchMock = mockFetch({ events: [] });
    vi.stubGlobal('fetch', fetchMock);
    await expect(new MusicBrainzSource().search({})).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('declares itself usable in a commercial build', async () => {
    // MusicBrainz core data is CC0; this flag is what lets createRegistry
    // drop setlist.fm and keep this one.
    expect(new MusicBrainzSource().commercialUseAllowed).toBe(true);
  });
});

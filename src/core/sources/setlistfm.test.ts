import { afterEach, describe, expect, it, vi } from 'vitest';
import { SetlistFmSource } from './setlistfm.js';

const apiResponse = {
  setlist: [
    {
      id: 'abc123',
      eventDate: '14-06-2023',
      url: 'https://www.setlist.fm/setlist/boygenius/2023/abc123.html',
      artist: { name: 'boygenius' },
      tour: { name: 'The Record Tour' },
      venue: {
        name: 'Nationwide Arena',
        city: { name: 'Columbus', stateCode: 'OH', state: 'Ohio' },
      },
      sets: {
        set: [
          { song: [{ name: 'Without You Without Them' }, { name: '$20' }] },
          { encore: 1, song: [{ name: 'Salt in the Wound' }] },
        ],
      },
    },
  ],
};

/** Typed with fetch's signature so assertions can read the recorded call args. */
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

describe('SetlistFmSource', () => {
  it('converts dd-MM-yyyy event dates to ISO', async () => {
    // The single most likely place to silently corrupt an archive: 06-14-2023
    // and 14-06-2023 are both plausible-looking and mean different things.
    vi.stubGlobal('fetch', mockFetch(apiResponse));
    const [result] = await new SetlistFmSource().search({ artist: 'boygenius' });
    expect(result?.date).toBe('2023-06-14');
  });

  it('flattens songs across main set and encores in order', async () => {
    vi.stubGlobal('fetch', mockFetch(apiResponse));
    const [result] = await new SetlistFmSource().search({ artist: 'boygenius' });
    expect(result?.setlist).toEqual([
      'Without You Without Them',
      '$20',
      'Salt in the Wound',
    ]);
  });

  it('prefers the state code over the full state name for the city label', async () => {
    vi.stubGlobal('fetch', mockFetch(apiResponse));
    const [result] = await new SetlistFmSource().search({ artist: 'boygenius' });
    expect(result?.city).toBe('Columbus, OH');
  });

  it('records provenance so the archive can show where a record came from', async () => {
    vi.stubGlobal('fetch', mockFetch(apiResponse));
    const [result] = await new SetlistFmSource().search({ artist: 'boygenius' });
    expect(result?.provenance.sourceId).toBe('setlistfm');
    expect(result?.provenance.sourceUrl).toContain('setlist.fm');
  });

  it('sends the ISO date back to the API in its dd-MM-yyyy form', async () => {
    const fetchMock = mockFetch({ setlist: [] });
    vi.stubGlobal('fetch', fetchMock);
    await new SetlistFmSource().search({ date: '2023-06-14' });
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain('date=14-06-2023');
  });

  it('treats 404 as an empty result rather than an error', async () => {
    vi.stubGlobal('fetch', mockFetch({}, 404));
    await expect(new SetlistFmSource().search({ artist: 'nobody' })).resolves.toEqual([]);
  });

  it('raises SourceError on a server failure', async () => {
    vi.stubGlobal('fetch', mockFetch({}, 500));
    await expect(new SetlistFmSource().search({ artist: 'x' })).rejects.toThrow(
      /HTTP 500/,
    );
  });

  it('never sends an API key from the client', async () => {
    const fetchMock = mockFetch({ setlist: [] });
    vi.stubGlobal('fetch', fetchMock);
    await new SetlistFmSource().search({ artist: 'boygenius' });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = new Headers(init?.headers);
    expect(headers.has('x-api-key')).toBe(false);
  });

  it('tolerates missing optional fields', async () => {
    vi.stubGlobal('fetch', mockFetch({ setlist: [{ eventDate: '01-01-2020' }] }));
    const [result] = await new SetlistFmSource().search({ artist: 'x' });
    expect(result).toMatchObject({ artist: '', tour: '', venue: '', city: '', setlist: [] });
  });
});

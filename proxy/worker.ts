/**
 * Lookup proxy (Cloudflare Worker).
 *
 * Exists for one reason: an API key shipped to a client is a published API key.
 * That is true of a JS bundle and equally true of a mobile binary, so web and
 * native builds both call this rather than the upstream APIs directly. It also
 * removes the CORS problem, since the browser only ever talks to our origin.
 *
 * Deploy:
 *   npx wrangler secret put SETLISTFM_API_KEY
 *   npx wrangler deploy
 */

export interface Env {
  /** From https://api.setlist.fm — free, non-commercial use only. */
  SETLISTFM_API_KEY: string;
  /** Comma-separated origins permitted to call this worker. */
  ALLOWED_ORIGINS?: string;
  /** Identifies us to MusicBrainz, which requires a descriptive User-Agent. */
  CONTACT_EMAIL?: string;
}

const SETLISTFM_BASE = 'https://api.setlist.fm/rest/1.0/search/setlists';
const MUSICBRAINZ_BASE = 'https://musicbrainz.org/ws/2/event';

/** Only forward parameters the upstream APIs actually define, so a caller
 *  cannot smuggle arbitrary query state through the proxy. */
const SETLISTFM_PARAMS = new Set([
  'artistName', 'cityName', 'venueName', 'stateCode', 'countryCode',
  'tourName', 'year', 'date', 'p',
]);
const MUSICBRAINZ_PARAMS = new Set(['query', 'fmt', 'limit', 'offset']);

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  // With no allowlist configured, stay closed rather than defaulting to `*`.
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept',
  };
}

function filterParams(source: URLSearchParams, allowed: Set<string>): URLSearchParams {
  const out = new URLSearchParams();
  for (const [key, value] of source) {
    if (allowed.has(key) && value.trim()) out.set(key, value);
  }
  return out;
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

async function proxySetlistFm(url: URL, env: Env, cors: Record<string, string>) {
  if (!env.SETLISTFM_API_KEY) {
    return json({ error: 'Lookup is not configured on this server.' }, 503, cors);
  }
  const params = filterParams(url.searchParams, SETLISTFM_PARAMS);
  if ([...params].length === 0) {
    return json({ error: 'Provide at least one search parameter.' }, 400, cors);
  }

  const upstream = await fetch(`${SETLISTFM_BASE}?${params}`, {
    headers: {
      'x-api-key': env.SETLISTFM_API_KEY,
      Accept: 'application/json',
    },
  });

  // setlist.fm answers 404 for "no matches"; pass it through so the client can
  // treat it as an empty result rather than an outage.
  if (upstream.status === 404) return json({ setlist: [] }, 200, cors);
  if (!upstream.ok) {
    return json({ error: `Upstream error (${upstream.status}).` }, 502, cors);
  }
  return json(await upstream.json(), 200, {
    ...cors,
    'Cache-Control': 'public, max-age=3600',
  });
}

async function proxyMusicBrainz(url: URL, env: Env, cors: Record<string, string>) {
  const params = filterParams(url.searchParams, MUSICBRAINZ_PARAMS);
  if (!params.get('query')) {
    return json({ error: 'Provide a query.' }, 400, cors);
  }
  params.set('fmt', 'json');

  const contact = env.CONTACT_EMAIL ?? 'unknown';
  const upstream = await fetch(`${MUSICBRAINZ_BASE}?${params}`, {
    headers: {
      // MusicBrainz requires a descriptive User-Agent and rate-limits to
      // roughly 1 req/sec; both belong here, not in the client.
      'User-Agent': `MyLifeTour/2.0 ( ${contact} )`,
      Accept: 'application/json',
    },
  });

  if (!upstream.ok) {
    return json({ error: `Upstream error (${upstream.status}).` }, 502, cors);
  }
  return json(await upstream.json(), 200, {
    ...cors,
    'Cache-Control': 'public, max-age=3600',
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed.' }, 405, cors);
    }

    const url = new URL(request.url);
    switch (url.pathname) {
      case '/api/lookup/setlistfm':
        return proxySetlistFm(url, env, cors);
      case '/api/lookup/musicbrainz':
        return proxyMusicBrainz(url, env, cors);
      default:
        return json({ error: 'Not found.' }, 404, cors);
    }
  },
};

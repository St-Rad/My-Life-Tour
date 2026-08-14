# My Life Tour

A personal concert archive and tour-merch designer. Log every show you've been
to, and turn the archive into a shirt, a poster, or a wall of ticket stubs.

> **This branch is a v2 rewrite.** v1 was a single self-contained HTML file
> (`my-life-tour.html`, still in the tree for reference). See
> [ARCHITECTURE.md](ARCHITECTURE.md) for what changed and why.

## Running it locally

### Prerequisites

Node 20.11 or newer. Check with `node -v`.

### 1. Install

```bash
npm install
```

### 2. Start the app

```bash
npm run dev
```

Open **http://localhost:5173**. The archive, the show form, and the whole merch
generator work at this point — everything is stored in your own browser, and no
network calls are involved.

### 3. Start the lookup proxy (optional)

The "Find a show" tab needs a second process, in another terminal:

```bash
npm run dev:proxy
```

This runs a Cloudflare Worker on port 8787 that Vite forwards `/api/*` to. It
exists so that API keys live on a server instead of in the browser bundle — a
key shipped to a client is a published key.

**Without any configuration, lookup still works**: MusicBrainz needs no API key,
and the app falls back to it automatically. You'll see setlist.fm return
`503 Lookup is not configured on this server`, which is expected, followed by
real MusicBrainz results.

If you skip this step entirely, searching reports that both sources are
unreachable and invites you to enter the show by hand. Nothing else breaks.

### 4. Add a setlist.fm key (optional, but a large upgrade)

MusicBrainz has about **124k events**. setlist.fm has about **10.4M setlists**,
and is the only source that returns the setlist itself — so most personal shows
will only be findable with a key.

Get a free one at <https://api.setlist.fm/docs/1.0/index.html>, then create
`proxy/.dev.vars` (already gitignored):

```
SETLISTFM_API_KEY=your-key-here
CONTACT_EMAIL=you@example.com
```

Restart `npm run dev:proxy`. setlist.fm is queried first automatically.

> setlist.fm's API is free for **non-commercial use only**. MusicBrainz core
> data is CC0 and carries no such restriction, which is why both are wired up.
> See [ARCHITECTURE.md](ARCHITECTURE.md#lookup-pluggable-sources-setlistfm-by-default).

## Development

```bash
npm test          # 107 tests, no browser needed
npm run test:watch
npm run typecheck
npm run build     # typecheck + production bundle to dist/
```

### Project layout

```
src/
  core/         domain logic — no framework, no DOM
    sources/      pluggable lookup backends (setlist.fm, MusicBrainz)
    storage/      ConcertStore / ImageStore interfaces
    merch/        pure Concert[] -> SVG generators
  platform/web/ localStorage + IndexedDB adapters
  ui/           React components
proxy/          Cloudflare Worker holding the API keys
```

`src/core` may not import a UI framework or touch a platform global. That rule
is enforced by `src/core/architecture.test.ts`, not by convention — it is what
keeps a future iOS or Android build from being a rewrite.

## Deploying the proxy

```bash
npx wrangler secret put SETLISTFM_API_KEY --config proxy/wrangler.toml
npx wrangler deploy --config proxy/wrangler.toml
```

Set `ALLOWED_ORIGINS` in `proxy/wrangler.toml` to the origins allowed to call
it. It defaults to none rather than `*`.

## Your data

Everything lives in your own browser: shows in `localStorage`, ticket photos in
IndexedDB. Nothing is uploaded anywhere, and the proxy only ever sees search
terms.

A v1 archive is migrated automatically the first time you open v2. Attendance
becomes a number, and an unchecked v1 "sold out" box becomes *unknown* rather
than *not sold out* — v1 had no way to tell those apart. v1's remote ticket
image URLs are preserved on each record pending an import flow.

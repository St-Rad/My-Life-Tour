# My Life Tour v2 — Architecture

Status: **proposed**, core layer implemented, UI not yet ported.

## Why rewrite

v1 was a single 1032-line HTML file. It worked, but three properties blocked
where the project wants to go:

1. **The lookup feature guessed.** It sent a 1500-character prompt to an LLM and
   asked for a JSON array of concert dates. The results looked authoritative and
   were unverifiable.
2. **API keys lived in the browser.** `anthropic-dangerous-direct-browser-access:
   true` with the key in `localStorage` is not a deployment model.
3. **There was no seam anywhere.** Global mutable state, `getElementById` inside
   the SVG generators, and storage checks scattered through load and save meant
   nothing could move to another platform, and nothing could be tested.

## Goals

- Web now; iOS and Android later, without a rewrite.
- No LLM API calls anywhere in the product.
- No secret ever reaches a client.
- Domain logic testable without a browser.

## Shape

```
src/
  core/            no framework, no DOM — enforced by architecture.test.ts
    types.ts         Concert, ShowQuery, ShowCandidate, ConcertSource
    concert.ts       validation, construction, parsing
    migrate.ts       v1 -> v2 data migration
    format.ts        timezone-safe date formatting
    url.ts           external-link scheme guard
    sources/         pluggable lookup backends
      setlistfm.ts     default; best coverage
      musicbrainz.ts   commercially-clean fallback
      registry.ts      selection + fallback policy
    storage/         ConcertStore / ImageStore interfaces + memory adapter
    merch/           pure Concert[] -> SVG string generators
  platform/
    web/             localStorage + IndexedDB adapters
  ui/                React components (not yet written)
proxy/
  worker.ts          Cloudflare Worker holding the API keys
```

### The one rule

`src/core` may not import a UI framework or touch a platform global. This is
what makes the iOS story cheap: the data model, the lookup clients, and every
SVG generator are portable as-is.

The rule is enforced by `src/core/architecture.test.ts`, which scans the tree
for `react`, `@capacitor`, `document.`, `window.`, `localStorage`, `indexedDB`,
and `navigator.`. `fetch`, `URL`, and `Blob` are permitted — they exist in
browsers, Node 18+, and React Native. A comment stating this rule would decay;
a test does not.

## Decisions

### Stack: React + TypeScript + Vite, Capacitor for native later

The merch generator produces **SVG documents**. On web that is native DOM, and
the existing generator logic ports over directly. Under React Native you would
render `react-native-svg` components *and* maintain a separate string generator
for the download — the same artwork written twice.

Capacitor also matches the risk profile: ship web now, add native later as an
additive step. The tradeoff Expo buys you — genuinely native UI performance —
is not one this app needs. It is a card grid and some vector art.

### Lookup: pluggable sources, setlist.fm by default

| Source | Historical | Coverage | License |
|---|---|---|---|
| setlist.fm | yes | ~10.4M setlists, 468k artists | free **non-commercial only** |
| MusicBrainz | yes | ~124k events | **CC0** — commercial use fine |
| Songkick | yes | ~6M | closed to new developers |
| Ticketmaster Discovery | mostly upcoming | n/a | forbids deriving revenue |
| Bandsintown | upcoming only | — | partner-only |

There is no free, commercially-licensed, well-covered historical concert API.
The permissive options are sparse and the well-covered options are restricted,
so the choice is encoded as configuration rather than baked in:

```ts
const registry = createRegistry(undefined, { commercialBuild: true });
// -> setlist.fm is dropped automatically; MusicBrainz remains
```

`searchWithFallback` tries sources in order and falls through on *empty* as well
as on error, so a sparse source hands off instead of reporting "not found".

**Manual entry stays the primary path.** Lookup is a convenience. No licensing
outcome can break the app; the worst case is losing an autofill button.

### Fields the rewrite deliberately does not populate

`attendance` and `soldOut` came from the LLM citing Pollstar/Billboard Boxscore.
Those are paid products with no free API, so both are now user-entered. Guessing
them was the problem, not the solution.

### Ticket images: uploads, not URLs

v1 asked a model to find a photo of your ticket somewhere on the internet and
put the resulting URL in an `<img src>`. That was the app's main injection
vector and the wrong product idea. Images are now photos you supply, stored in
IndexedDB (not `localStorage`, whose ~5MB string quota a few phone photos
exceed immediately).

For SVG export they are inlined as data URIs — a `blob:` URL points at nothing
once the file is opened elsewhere, so `collageSvg` falls back to the placeholder
rather than emitting a broken image.

### Secrets: a proxy, always

`proxy/worker.ts` holds the keys and is the only thing that talks to upstream
APIs. Web and native both call it. It allowlists forwardable query parameters,
supplies the User-Agent MusicBrainz requires, and defaults to *no* CORS origins
rather than `*`.

## Migration

`migrateArchive` reads a v1 `localStorage` archive on first load. Three changes
matter:

- `attendance` string -> `number | null`.
- `soldOut` gains a third state. v1's `false` conflated "confirmed not sold out"
  with "never recorded", so unchecked entries migrate to `null` and stop being
  printed with a ★.
- `ticketImageUrl` has no v2 equivalent. It is preserved as
  `legacyTicketImageUrl` so the UI can offer a one-time import rather than
  silently discarding it.

Records without a usable artist and date are skipped rather than imported into
permanent validation failure.

## Not done yet

- The React UI. Only `core/` and the web storage adapters exist.
- Importing legacy ticket images.
- Capacitor project scaffolding (deliberately deferred until the web app works).
- A LICENSE file — the repo still has none.

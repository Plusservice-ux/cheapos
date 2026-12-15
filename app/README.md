# Cheapos: Deals wherever you are

Real restaurant deals near you, with the source for every one. Search a food or pick a category, see deals ranked for where you are, then tap out to order from the restaurant's own app (pickup) or DoorDash / Uber Eats. **No ordering on our site, outbound links only.**

The app name lives in ONE place: `app.config.json`. Change `APP_NAME` / `SHORT_NAME` there, then run `npm run config` (stamps index.html, manifest, splash, About, runtime config and the service worker). `scripts/package.sh` names the zip and offline file from `SLUG`.

## How the data works
| Layer | Where | Notes |
|---|---|---|
| Restaurant locations | OpenStreetMap Overpass API (free, no key) | Matched to chains by `brand:wikidata`, brand or name. Cached 24h (server: `data/cache/overpass`, browser: localStorage). Only chains with a real location within 10 mi are shown. |
| Deals | `server/pipeline.js` | Reads each chain's OWN public deals/offers/rewards page (no third-party roundup/aggregator sites), extracts deals with an AI model (Gemini by default with `GEMINI_API_KEY`; xAI Grok with `XAI_API_KEY` when `AI_PROVIDER` is `xai`), validates them against the page text, writes `data/deals.json` and the static snapshot `site/data/deals-snapshot.json`. |
| Fallback | `site/js/data.js` | Bundled SAMPLE deals, shown only if neither the API nor the snapshot loads, with a "sample" banner and badges. |

Validation rules (`server/extract.js`): every deal needs a source URL and fetched date; the AI's evidence quote (or the item) must appear on the page; a code is kept only if it is printed on the page; prices not printed on the page are dropped; expired deals are removed; loyalty-program mechanics (points per $1 etc.) are skipped; a re-read source replaces its old deals; deals not seen for 21 days are dropped.
**Official** badge = seen on the chain's own page within `VERIFIED_DAYS` (14). A deal older than that still shows, labelled **Not re-checked**, until the chain's page is read again. Only chain-owned pages are ever scraped (`tests/pipeline.test.js` enforces it).

**AI provider switch:** `AI_PROVIDER` (env var, or `app.config.json`) = `gemini` (default, `GEMINI_API_KEY`) or `xai` (`XAI_API_KEY`, model `XAI_MODEL` default `grok-4.3`, OpenAI-compatible `https://api.x.ai/v1/chat/completions` with JSON-schema structured output and reasoning off).

Fetching is polite: robots.txt is honored, one request per host every 3 s, pages cached 6 h, a clear user agent (`CheaposDealsBot/1.0`). JS-only pages are rendered with headless Chromium **only when the plain fetch succeeded**; a 401/403/429 is treated as a block and never bypassed. DoorDash and Uber Eats are never fetched, they are outbound links only.

## Run locally
```
npm start                 # http://localhost:8091  (PORT=...)  app + /api
npm run refresh           # run the deals pipeline now (needs GEMINI_API_KEY, or XAI_API_KEY with AI_PROVIDER=xai)
npm test                  # 50+ unit/API tests
node scripts/screens.js   # 390x844 screenshots -> /workspace/cheapos-screens
```
API: `GET /api/deals?lat=&lon=&q=&radius=&cat=&type=&sort=`, `GET /api/places?lat=&lon=`, `GET /api/health`, `GET /api/sources`, `POST /api/refresh` (header `x-refresh-token: $REFRESH_TOKEN`).

## Static hosting (GitHub Pages: https://plusservice-ux.github.io/cheapos/)
The site works with no backend: it tries `API_BASE + api/deals`, then loads the dated snapshot `data/deals-snapshot.json` and asks Overpass from the browser for real nearby locations, then falls back to sample data. To point Pages at a live backend later, set `API_BASE` in `app.config.json` (e.g. `https://cheapos.onrender.com/`) and re-run `npm run config`.
The repo's `.github/workflows/refresh-deals.yml` refreshes the snapshot every 12 h for free once a repo secret for the chosen provider is added: `GEMINI_API_KEY` (default) or `XAI_API_KEY` with `AI_PROVIDER` set to `xai` in `app/app.config.json` (it skips cleanly without the key).

## Hosting the backend (needs HTTPS; pick one, each needs a sign-up)
- **Render (free):** New > Blueprint > this repo (uses `render.yaml`), paste `GEMINI_API_KEY`. Free services sleep when idle; the service refreshes on wake and every 12 h.
- **Fly.io:** `fly launch --copy-config --no-deploy && fly secrets set GEMINI_API_KEY=... && fly deploy` (uses `fly.toml`, auto-stop machines).
- **Railway:** New project from repo, it detects the Dockerfile; add `GEMINI_API_KEY` and `REFRESH_EVERY_HOURS=12`.
All use the single `Dockerfile` (Node 20 + Chromium for JS-only pages).

## Files
- `site/`: the PWA (plain JS, works on iOS 12+ Safari). `js/core.js` ranking/search/distance/location logic shared with the server.
- `server/`: `sources.js` (chains, OSM matching, deal pages), `fetcher.js` (robots, rate limit, cache, render), `extract.js` (Gemini + validation), `overpass.js`, `pipeline.js`, `server.js`.
- `tests/`: core, pipeline (extraction parsing, validation, robots, merge) and API (mock Overpass) tests.

## Ranking
`score = 0.40 relevance + 0.30 value + 0.20 proximity + 0.10 (pickup + official source/code) + boosts`. Value uses real prices when the page states them ($/wing etc.), otherwise the deal text ("BOGO", "20% off", "$5 off $30", "free"). Detail sheets show the breakdown.

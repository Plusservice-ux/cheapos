# Cheapos: Deals wherever you are

Live: https://plusservice-ux.github.io/cheapos/

The site files sit at the repo root (served by GitHub Pages). The full source, deals pipeline and API server are in [app/](app/README.md).

Real deals come from a dated snapshot (`data/deals-snapshot.json`) that the pipeline builds from the chains' own official deals pages only (no third-party roundup sites); every deal links to its source. `.github/workflows/refresh-deals.yml` refreshes it every 12 hours once an AI key repo secret is added (`GEMINI_API_KEY`, or `XAI_API_KEY` with `AI_PROVIDER`=xai in `app/app.config.json`).

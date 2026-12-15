# Cheapos: Deals wherever you are

Live: https://plusservice-ux.github.io/cheapos/

The site files sit at the repo root (served by GitHub Pages). The full source, deals pipeline and API server are in [app/](app/README.md).

Real deals come from a dated snapshot (`data/deals-snapshot.json`) that the pipeline builds from official chain pages and deal roundups; every deal links to its source. `.github/workflows/refresh-deals.yml` refreshes it every 12 hours once a `GEMINI_API_KEY` repo secret is added.

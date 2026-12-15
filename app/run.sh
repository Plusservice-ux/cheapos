#!/usr/bin/env bash
# Cheapos helper. ./run.sh [start|refresh|test|screens|offline|sw|config]
cd "$(dirname "$0")"
case "$1" in
  refresh) node server/pipeline.js ;;                 # needs GEMINI_API_KEY (or XAI_API_KEY with AI_PROVIDER=xai)
  test) node --test tests/core.test.js tests/pipeline.test.js tests/api.test.js tests/provider.test.js ;;
  screens) node scripts/screens.js "${2:-http://localhost:8091/}" ;;
  offline) python3 scripts/build-offline.py ;;
  sw) node scripts/gen-sw.js ;;
  config) node scripts/apply-config.js && node scripts/gen-sw.js ;;
  *) PORT="${PORT:-8091}" node server/server.js ;;
esac

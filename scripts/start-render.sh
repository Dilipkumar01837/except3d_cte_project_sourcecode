#!/usr/bin/env bash
# Entrypoint for a single Render instance that hosts both the API and queue worker.
set -eu

pnpm --filter @code-to-escape/database run migrate:deploy
cd apps/server
node dist/worker.js &
worker=$!
node dist/index.js &
api=$!

stop_children() {
  kill "$worker" "$api" 2>/dev/null || true
  wait "$worker" "$api" 2>/dev/null || true
}
trap stop_children EXIT
trap 'exit 0' INT TERM

# Restart the instance if either required process exits.
wait -n "$worker" "$api"
exit 1

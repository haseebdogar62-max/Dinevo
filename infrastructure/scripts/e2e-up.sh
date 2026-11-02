#!/usr/bin/env bash
# Starts everything the browser tests need: database, API (infrastructure/scripts/dev-stack.sh) and the three
# production builds of the web apps on :3000 (customer), :3001 (restaurant admin), :3002 (super admin).
# Usage: infrastructure/scripts/e2e-up.sh [--build]   |   infrastructure/scripts/e2e-up.sh down
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="${CAFEOS_DEV_DIR:-/tmp/cafeos-dev}"
declare -A PORT=( [customer-web]=3000 [admin-web]=3001 [super-admin]=3002 )

stop_apps() {
  # Match on the process title so servers from an earlier run cannot keep the ports (and stale build files).
  pkill -f "[n]ext-server" 2>/dev/null || true
  pkill -f "[n]ext start" 2>/dev/null || true
  sleep 1
}

if [ "${1:-}" = "down" ]; then stop_apps; bash "$ROOT/infrastructure/scripts/dev-stack.sh" down; exit 0; fi

bash "$ROOT/infrastructure/scripts/dev-stack.sh" up
stop_apps
for app in "${!PORT[@]}"; do
  if [ "${1:-}" = "--build" ] || [ ! -d "$ROOT/apps/$app/.next" ]; then
    (cd "$ROOT/apps/$app" && npx next build >"$BASE/build-$app.log" 2>&1)
  fi
  (cd "$ROOT/apps/$app" && setsid nohup npx next start -p "${PORT[$app]}" >"$BASE/$app.log" 2>&1 </dev/null &)
done
for app in "${!PORT[@]}"; do
  for _ in $(seq 1 60); do curl -fsS -o /dev/null "http://localhost:${PORT[$app]}/login" 2>/dev/null && break; sleep 1; done
  curl -fsS -o /dev/null "http://localhost:${PORT[$app]}/login" && echo "$app ready on :${PORT[$app]}"
done

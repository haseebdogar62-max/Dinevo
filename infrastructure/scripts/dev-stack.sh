#!/usr/bin/env bash
# Starts the local CafeOS stack for development and browser tests:
# PostgreSQL + Redis (dev-services.sh), a migrated database, the API on :4000. Web apps are started separately.
# It writes a throw-away env file under $CAFEOS_DEV_DIR (default /tmp/cafeos-dev); nothing secret is committed.
# Usage: infrastructure/scripts/dev-stack.sh up|down|env
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="${CAFEOS_DEV_DIR:-/tmp/cafeos-dev}"
DB="${CAFEOS_DB_NAME:-cafeos_e2e}"
PGPORT="${CAFEOS_PG_PORT:-5433}"
REDISPORT="${CAFEOS_REDIS_PORT:-6380}"
ENVFILE="$BASE/api.env"
export CAFEOS_SUPERUSER_URL="${CAFEOS_SUPERUSER_URL:-postgresql://postgres@127.0.0.1:$PGPORT/postgres}"
export PRISMA_SCHEMA_ENGINE_BINARY="${PRISMA_SCHEMA_ENGINE_BINARY:-/bin/true}"
export PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1

case "${1:-}" in
  up)
    bash "$ROOT/infrastructure/scripts/dev-services.sh" start
    mkdir -p "$BASE"
    # Roles and database (idempotent). Passwords are random per machine and kept only in the env file.
    if [ ! -f "$ENVFILE" ]; then
      pw() { head -c 18 /dev/urandom | base64 | tr -d '/+=' | cut -c1-20; }
      A="$(pw)"; U="$(pw)"; P="$(pw)"; O="$(pw)"
      (cd "$ROOT/database" && CAFEOS_DB_NAME="$DB" CAFEOS_OWNER_PASSWORD="$O" CAFEOS_APP_PASSWORD="$A" CAFEOS_AUTH_PASSWORD="$U" CAFEOS_PLATFORM_PASSWORD="$P" \
        pnpm --silent exec tsx scripts/db-setup.ts >/dev/null)
      cat > "$ENVFILE" <<ENV
NODE_ENV=development
PORT=4000
LOG_LEVEL=warn
PUBLIC_API_URL=http://localhost:4000
APP_WEB_URL=http://localhost:3001
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002
DATABASE_MIGRATION_URL=postgresql://cafeos_owner:$O@127.0.0.1:$PGPORT/$DB
DATABASE_URL=postgresql://cafeos_app:$A@127.0.0.1:$PGPORT/$DB
DATABASE_AUTH_URL=postgresql://cafeos_auth:$U@127.0.0.1:$PGPORT/$DB
DATABASE_PLATFORM_URL=postgresql://cafeos_platform:$P@127.0.0.1:$PGPORT/$DB
REDIS_URL=redis://127.0.0.1:$REDISPORT
RATE_LIMIT_ENABLED=false
SWAGGER_ENABLED=false
ENV
    fi
    # Permission catalogue: restaurants provisioned before this has run would get roles without permissions.
    (cd "$ROOT/services/api" && node --env-file="$ENVFILE" dist/cli/seed-permissions.js)
    if ! curl -fsS http://127.0.0.1:4000/health/live >/dev/null 2>&1; then
      (cd "$ROOT/services/api" && setsid nohup node --env-file="$ENVFILE" dist/main.js >"$BASE/api.log" 2>&1 </dev/null &)
      for _ in $(seq 1 40); do curl -fsS http://127.0.0.1:4000/health/live >/dev/null 2>&1 && break; sleep 0.5; done
    fi
    curl -fsS http://127.0.0.1:4000/health/live >/dev/null && echo "api ready on http://127.0.0.1:4000 (env: $ENVFILE)"
    ;;
  down)
    pkill -f "[d]ist/main.js" || true
    echo "api stopped (PostgreSQL and Redis keep running; use dev-services.sh stop)"
    ;;
  env)
    cat "$ENVFILE"
    ;;
  *)
    echo "usage: $0 up|down|env"; exit 2 ;;
esac

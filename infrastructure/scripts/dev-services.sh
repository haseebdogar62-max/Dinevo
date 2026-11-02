#!/usr/bin/env bash
# Local PostgreSQL 16 + Redis for machines without Docker (for example the Claude sandbox).
# Usage: infrastructure/scripts/dev-services.sh start|stop|status
# Development only: PostgreSQL uses "trust" authentication on 127.0.0.1. Never use this in production.
set -euo pipefail

PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
BASE="${CAFEOS_DEV_DIR:-/tmp/cafeos-dev}"
PGPORT="${CAFEOS_PG_PORT:-5433}"
REDISPORT="${CAFEOS_REDIS_PORT:-6380}"

as_pg() {
  if [ "$(id -u)" = "0" ]; then su postgres -c "$1"; else bash -c "$1"; fi
}

case "${1:-}" in
  start)
    mkdir -p "$BASE"
    if [ "$(id -u)" = "0" ]; then chown postgres "$BASE"; fi
    if [ ! -d "$BASE/pg" ]; then
      as_pg "$PGBIN/initdb -D $BASE/pg -U postgres -A trust --encoding=UTF8 >/dev/null"
    fi
    if ! as_pg "$PGBIN/pg_ctl -D $BASE/pg status >/dev/null 2>&1"; then
      as_pg "$PGBIN/pg_ctl -D $BASE/pg -o '-p $PGPORT -c listen_addresses=127.0.0.1 -k $BASE' -l $BASE/pg.log -w start >/dev/null"
    fi
    if ! redis-cli -p "$REDISPORT" ping >/dev/null 2>&1; then
      redis-server --port "$REDISPORT" --bind 127.0.0.1 --daemonize yes --save "" --appendonly no --dir "$BASE" >/dev/null
    fi
    echo "postgres 127.0.0.1:$PGPORT (superuser: postgres)  redis 127.0.0.1:$REDISPORT"
    ;;
  stop)
    as_pg "$PGBIN/pg_ctl -D $BASE/pg -m fast stop >/dev/null 2>&1" || true
    redis-cli -p "$REDISPORT" shutdown nosave >/dev/null 2>&1 || true
    echo "stopped"
    ;;
  status)
    as_pg "$PGBIN/pg_ctl -D $BASE/pg status" || true
    redis-cli -p "$REDISPORT" ping || true
    ;;
  *)
    echo "usage: $0 start|stop|status" >&2
    exit 1
    ;;
esac

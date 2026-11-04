#!/usr/bin/env bash
# Runs the three CafeOS websites (plus API, PostgreSQL, Redis) so a person can click through them by hand,
# for example inside a GitHub Codespace. Real API, real database, production builds: the same stack the browser
# tests use (infrastructure/scripts/e2e-up.sh). There are NO default passwords: the script creates a Super Admin and
# one demo restaurant owner and prints one-time invitation links; each person sets their own password and
# enrols their own authenticator app (MFA is mandatory for both).
#
# Usage: infrastructure/scripts/codespace-demo.sh [setup|start|update|links|check|reset]
#   setup  (default) install what is missing, build, start everything, create the demo accounts, print the links
#   start  start everything again after the Codespace was stopped (no rebuild); prints the links
#   update after `git pull`: reinstall, rebuild, restart the API and the three websites; prints the links
#   links  print the addresses and the saved first-sign-in links again
#   check  health of every part, plus a test that sign-in requests survive the Codespaces address
#   reset  wipe the demo database and make fresh demo accounts (use it if the authenticator app was lost)
#
# Optional environment: DEMO_ADMIN_EMAIL, DEMO_OWNER_EMAIL, DEMO_TENANT_NAME, DEMO_TENANT_SLUG.
# The emails are only identifiers inside this throw-away database; nothing is ever sent to them.
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export CAFEOS_DEV_DIR="${CAFEOS_DEV_DIR:-$HOME/.cafeos-demo}"
BASE="$CAFEOS_DEV_DIR"
ENVFILE="$BASE/api.env"
LINKS="$BASE/demo-links.txt"
DONE="$BASE/demo-accounts.done"
SA_EMAIL="${DEMO_ADMIN_EMAIL:-admin@demo.cafeos.dev}"
OWNER_EMAIL="${DEMO_OWNER_EMAIL:-owner@demo.cafeos.dev}"
TENANT_NAME="${DEMO_TENANT_NAME:-Demo Cafe}"
TENANT_SLUG="${DEMO_TENANT_SLUG:-demo-cafe}"

mkdir -p "$BASE"
trap 'echo; echo "FAIL: line $LINENO ke paas ruk gaya. Poora log: $BASE/*.log"; ' ERR

# Address of one of our ports as the BROWSER sees it (Codespaces forwards each port to its own https address).
url() {
  if [ -n "${CODESPACE_NAME:-}" ] && [ -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]; then
    echo "https://${CODESPACE_NAME}-$1.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
  else
    echo "http://localhost:$1"
  fi
}

# GitHub Codespaces forwards each port to its own https address but tells the app the request was for localhost, so the
# app's "write must come from our own origin" check would refuse every sign-in. List the three addresses explicitly
# (exact origins, no wildcard). Outside Codespaces nothing is set and the normal check applies.
if [ -n "${CODESPACE_NAME:-}" ] && [ -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]; then
  export CAFEOS_TRUSTED_ORIGINS="$(url 3000),$(url 3001),$(url 3002)"
fi

ensure_tools() {
  local missing=()
  [ -x /usr/lib/postgresql/16/bin/initdb ] || missing+=(postgresql-16)
  command -v redis-server >/dev/null 2>&1 || missing+=(redis-server)
  if [ "${#missing[@]}" -gt 0 ]; then
    echo "==> Installing: ${missing[*]}"
    local sudo=""
    [ "$(id -u)" = "0" ] || sudo="sudo"
    $sudo apt-get update -qq
    $sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "${missing[@]}"
    # The packaged services start on the default ports; we run our own copies on 5433/6380 (dev-services.sh).
    $sudo service postgresql stop >/dev/null 2>&1 || true
    $sudo service redis-server stop >/dev/null 2>&1 || true
  fi
  if ! command -v pnpm >/dev/null 2>&1; then
    local v
    v="$(node -p "require('$ROOT/package.json').packageManager.split('@')[1]")"
    echo "==> Installing pnpm $v"
    (corepack enable >/dev/null 2>&1 && corepack prepare "pnpm@$v" --activate >/dev/null 2>&1) ||
      npm install -g "pnpm@$v" >/dev/null
  fi
}

install_and_build() {
  echo "==> Installing packages and building (first time takes several minutes)"
  cd "$ROOT"
  pnpm install --frozen-lockfile
  pnpm --filter @cafeos/database generate
  pnpm build
}

healthy() {
  local p
  for p in 4000/health/live 3000/login 3001/login 3002/login; do
    curl -fsS -m 3 -o /dev/null "http://127.0.0.1:$p" 2>/dev/null || return 1
  done
}

start_stack() {
  if healthy; then
    echo "==> Everything is already running"
  else
    echo "==> Starting database, API and the three websites"
    bash "$ROOT/infrastructure/scripts/e2e-up.sh"
  fi
}

api_cli() { (cd "$ROOT/services/api" && node --env-file="$ENVFILE" "dist/cli/$1.js" "${@:2}"); }
token_of() { sed -n 's/.*token=\([A-Za-z0-9_-]*\).*/\1/p' | head -n 1; }

create_accounts() {
  if [ -f "$DONE" ]; then
    echo "==> Demo accounts already exist (their passwords and authenticator are yours; 'reset' makes new ones)"
    return 0
  fi
  echo "==> Creating the demo Super Admin and restaurant"
  local out sa_token owner_token
  out="$(api_cli create-super-admin --email "$SA_EMAIL" --name "Demo Platform Admin")"
  sa_token="$(printf '%s\n' "$out" | token_of)"
  out="$(api_cli create-tenant --as "$SA_EMAIL" --name "$TENANT_NAME" --slug "$TENANT_SLUG" \
    --owner-email "$OWNER_EMAIL" --owner-name "Demo Owner")"
  owner_token="$(printf '%s\n' "$out" | token_of)"
  if [ -z "$sa_token" ] || [ -z "$owner_token" ]; then
    echo "Invitation link nahi bana. Is folder ko saaf karke dobara chalayein: $0 reset"
    return 1
  fi
  (
    umask 077
    cat >"$LINKS" <<EOF
Super Admin (email: $SA_EMAIL)
  $(url 3002)/accept-invite?token=$sa_token

Restaurant owner "$TENANT_NAME" (email: $OWNER_EMAIL)
  $(url 3001)/accept-invite?token=$owner_token
EOF
  )
  touch "$DONE"
}

show_links() {
  cat <<EOF

==================== CafeOS - hath se test ====================
Websites (browser mein kholein; Codespace ke "Ports" tab mein bhi hain):
  Customer website   $(url 3000)
  Restaurant admin   $(url 3001)/login
  Super Admin        $(url 3002)/login

Pehli baar sign-in ke links (har link sirf EK baar chalta hai, 7 din tak):
EOF
  if [ -f "$LINKS" ]; then sed 's/^/  /' "$LINKS"; else echo "  (abhi koi account nahi bana: $0 setup)"; fi
  cat <<'EOF'

Kaise: link kholein -> apna password banayein -> phone ki authenticator app
(Google Authenticator / Microsoft Authenticator) se QR scan karke 6-digit code dalein.
Yeh MFA Super Admin aur Owner dono ke liye zaroori hai.
Links dobara dekhne ke liye:  bash infrastructure/scripts/codespace-demo.sh links
===============================================================
EOF
}

# Sign-in requests must still be accepted when they arrive through the Codespaces address (the app checks that
# the Origin of a write matches the host it was reached on).
check() {
  local ok=0 p
  echo "==> Health"
  for p in 4000/health/live 3000/login 3001/login 3002/login; do
    if curl -fsS -m 3 -o /dev/null "http://127.0.0.1:$p" 2>/dev/null; then
      echo "  OK    :${p%%/*}"
    else
      echo "  FAIL  :${p%%/*}"
      ok=1
    fi
  done
  if [ -n "${CODESPACE_NAME:-}" ]; then
    echo "==> Sign-in request through the Codespaces address"
    local base body
    base="$(url 3001)"
    body="$(curl -sS -m 25 -X POST "$base/api/auth/login" -H 'content-type: application/json' \
      -H "origin: $base" -H "X-Github-Token: ${GITHUB_TOKEN:-}" \
      --data '{"email":"nobody@demo.cafeos.dev","password":"not-a-real-password-1"}' 2>/dev/null || true)"
    case "$body" in
      *'"code":"forbidden"'*)
        echo "  FAIL  app ne request 'cross-site' kehkar roki. Purana code chal raha hai? Chalayein: git pull && bash infrastructure/scripts/codespace-demo.sh update"
        ok=1
        ;;
      *'"code":"'*) echo "  OK    request app tak pahunchti hai (galat password par jawab aaya, jaisa hona chahiye)" ;;
      *) echo "  ?     is check ka natija saaf nahi; browser se sign-in khud try karein" ;;
    esac
  fi
  return "$ok"
}

update() {
  ensure_tools
  install_and_build
  echo "==> Restarting the API and the three websites with the new build"
  bash "$ROOT/infrastructure/scripts/dev-stack.sh" down
  bash "$ROOT/infrastructure/scripts/e2e-up.sh"
}

reset() {
  echo "==> Wiping the demo database"
  bash "$ROOT/infrastructure/scripts/e2e-up.sh" down || true
  bash "$ROOT/infrastructure/scripts/dev-services.sh" stop || true
  case "$BASE" in
    */.cafeos-demo | */cafeos-demo-*) rm -rf "$BASE" ;;
    *) echo "Refusing to delete $BASE (only a folder named .cafeos-demo or cafeos-demo-* is wiped)"; return 1 ;;
  esac
  mkdir -p "$BASE"
}

case "${1:-setup}" in
  setup)
    ensure_tools
    install_and_build
    start_stack
    create_accounts
    check || true
    show_links
    ;;
  start)
    ensure_tools
    start_stack
    check || true
    show_links
    ;;
  update)
    update
    check || true
    show_links
    ;;
  links) show_links ;;
  check) check ;;
  reset)
    reset
    start_stack
    create_accounts
    check || true
    show_links
    ;;
  *) echo "usage: $0 setup|start|update|links|check|reset"; exit 2 ;;
esac

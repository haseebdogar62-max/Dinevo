#!/usr/bin/env bash
# Design rule: no colour value is written by hand in app code. Colours come from the generated tokens
# (packages/design-tokens -> CSS variables / Tailwind theme / Dart). This script covers the Flutter side;
# the web side is enforced by the ESLint rule "no raw hex" (infrastructure/eslint.config.mjs).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
FILES=$(find packages/mobile_core/lib apps/admin_mobile/lib apps/customer_mobile/lib -name '*.dart' -not -path '*/generated/*' 2>/dev/null || true)
[ -n "$FILES" ] || { echo "no Dart files found"; exit 1; }
# shellcheck disable=SC2086
if grep -nE 'Color\(0x|Color\.fromARGB|Color\.fromRGBO|Colors\.(red|green|blue|orange|yellow|purple|pink|teal|cyan|indigo|grey|black|white|amber|brown|lime)' $FILES; then
  echo "FAIL: hand-written colour values found above. Use CafeColors / CafePalette / CafeIntents from the generated tokens." >&2
  exit 1
fi
echo "OK: no hand-written colours in Flutter app code ($(echo "$FILES" | wc -l | tr -d ' ') files checked)."

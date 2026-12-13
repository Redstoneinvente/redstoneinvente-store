#!/usr/bin/env bash
# Builds a static, read-only preview of the store for review (e.g. GitHub Pages).
# Use production facts and browser cart. No test inventory or sandbox purchases.
# Usage: scripts/build-preview.sh [/base-path] [out-dir]
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${1:-/redstoneinvente-preview}"
OUT="${2:-preview-out}"
PORT=3200
TMP="$(mktemp -d)"
export DEPLOY_ENV=production PAYMENTS_MODE=disabled STATIC_PREVIEW=1 NEXT_PUBLIC_STATIC_PREVIEW=1
# Serverless store: buy buttons are PayPal payment links (src/config/paypal-links.ts).
export NEXT_PUBLIC_STORE_MODE="${STORE_MODE:-paypal-links}"
export CONTACT_EMAIL="${CONTACT_EMAIL:-r.support@redstoneinvente.com}"
export NEXT_PUBLIC_BASE_PATH="$BASE" DATABASE_PATH="$TMP/preview.db" SITE_URL="https://redstoneinvente.github.io$BASE"
unset ADMIN_PASSWORD
rm -rf "$OUT" && mkdir -p "$OUT"
if curl -s -o /dev/null "http://localhost:$PORT"; then echo "Port $PORT is in use; stop that server first." >&2; exit 1; fi
npx next build

setsid npx next start -H 127.0.0.1 -p "$PORT" >"$TMP/server.log" 2>&1 &
PID=$!
trap 'kill -- -$PID 2>/dev/null; rm -rf "$TMP"' EXIT
for _ in $(seq 1 60); do curl -sf -o /dev/null "http://localhost:$PORT$BASE" && break; sleep 1; done
node scripts/crawl-preview.mjs "http://localhost:$PORT" "$BASE" "$OUT"
mkdir -p "$OUT/_next" && cp -r .next/static "$OUT/_next/static"
cp -r public/. "$OUT/"
echo "Preview written to $OUT"

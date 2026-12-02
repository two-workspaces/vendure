#!/bin/sh
# Boots the Vendure storefront on Railway. The image was built with placeholder addresses; this
# writes the deploy's into a fresh copy of the build on every boot, then starts Next.
set -e

die() { echo "== $*" >&2; exit 1; }

[ -n "$VENDURE_SHOP_API_URL" ] || die "VENDURE_SHOP_API_URL must be the Vendure service's Shop API (the template sets it)."
BACKEND_URL="${VENDURE_URL%/}"
[ -n "$BACKEND_URL" ] || die "VENDURE_URL must be the public address of the Vendure service (the template sets it)."
STORE_URL="${NEXT_PUBLIC_SITE_URL:-https://${RAILWAY_PUBLIC_DOMAIN:-localhost:$PORT}}"
STORE_URL="${STORE_URL%/}"
BACKEND_HOST="${BACKEND_URL#*://}"
BACKEND_HOST="${BACKEND_HOST%%[:/]*}"

# Escape a value for the replacement side of sed s### inside the JSON and JS files it lands in.
esc() { printf '%s' "$1" | tr -d '"\\<>`' | sed -e 's/[#&]/\\&/g'; }

rm -rf /app && cp -r /app.dist /app
cd /app
# Full addresses first, then the bare host in the image allowlist.
script="s#https://vendure-backend-url\.invalid#$(esc "$BACKEND_URL")#g"
script="$script;s#vendure-backend-url\.invalid#$(esc "$BACKEND_HOST")#g"
script="$script;s#https://vendure-storefront-url\.invalid#$(esc "$STORE_URL")#g"
script="$script;s#VendureSiteNamePlaceholder#$(esc "${NEXT_PUBLIC_SITE_NAME:-Vendure Store}")#g"
grep -rlE 'vendure-(backend|storefront)-url\.invalid|VendureSiteNamePlaceholder' . \
  | while read -r f; do sed -i "$script" "$f"; done

# The first boot of the server migrates and seeds before it answers.
i=0
until node -e 'fetch(process.env.VENDURE_SHOP_API_URL,{method:"POST",headers:{"content-type":"application/json"},body:"{\"query\":\"{activeChannel{id}}\"}"}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))'; do
  i=$((i + 1))
  [ $i -lt 120 ] || die "the Vendure service did not answer at $VENDURE_SHOP_API_URL within 10 minutes"
  [ $((i % 6)) -ne 1 ] || echo "== waiting for Vendure at $VENDURE_SHOP_API_URL"
  sleep 5
done

echo "== storefront: $STORE_URL   Vendure: $BACKEND_URL"
exec node server.js

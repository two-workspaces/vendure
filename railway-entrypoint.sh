#!/bin/sh
# Boots Vendure on Railway: VENDURE_ROLE=server (API and Dashboard) or worker (background jobs).
set -e
cd /app

die() { echo "== $*" >&2; exit 1; }

[ -n "$DATABASE_URL" ] || die "DATABASE_URL must be set (the template wires it to its Postgres)."
[ -n "$COOKIE_SECRET" ] || die "COOKIE_SECRET must be set (the template generates it)."
[ ${#SUPERADMIN_PASSWORD} -ge 8 ] || die "SUPERADMIN_PASSWORD must have at least 8 characters (the template generates one)."
[ "$SUPERADMIN_PASSWORD" != "superadmin" ] || die "SUPERADMIN_PASSWORD is Vendure's well-known default; set another one."

if [ "${VENDURE_ROLE:-server}" = "worker" ]; then
  echo "== Vendure worker"
  exec node dist/index-worker.js
fi

mkdir -p static/assets
echo "== Vendure: ${VENDURE_URL:-http://localhost:$PORT}   Dashboard: ${VENDURE_URL:-http://localhost:$PORT}/dashboard"
exec node dist/index.js

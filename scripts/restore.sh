#!/bin/sh
# Obnova ze zálohy: ./scripts/restore.sh zalohy/beroun-demo-20261216-020000.tar.gz
# Zastaví server, obnoví svazek, spustí server. Původní data odloží stranou.
set -eu
ARCHIVE="${1:?Použití: scripts/restore.sh <archiv.tar.gz>}"
cd "$(dirname "$0")/.."
docker compose stop app
docker compose run --rm --no-deps -T -v "$(cd "$(dirname "$ARCHIVE")" && pwd):/restore:ro" \
  -e AUTO_SEED=false app pnpm --silent --filter @beroun/ops restore "/restore/$(basename "$ARCHIVE")"
docker compose up -d app

#!/bin/sh
# Noční návrat smyšleného světa do výchozího stavu. Je to vypínač: dělá cokoli jen při
# NIGHTLY_RESET=true (v prostředí nebo v souboru .env). Před resetem udělá zálohu.
set -eu
cd "$(dirname "$0")/.."
if [ -z "${NIGHTLY_RESET:-}" ] && [ -f .env ]; then
  NIGHTLY_RESET=$(grep -E '^NIGHTLY_RESET=' .env | tail -n 1 | cut -d= -f2- | tr -d '"' || true)
fi
if [ "${NIGHTLY_RESET:-false}" != "true" ]; then
  echo "NIGHTLY_RESET není true, nedělám nic."
  exit 0
fi
./scripts/backup.sh "${BACKUP_OUT:-./zalohy}"
docker compose stop app
docker compose run --rm --no-deps -T app pnpm --silent reset
docker compose up -d app
echo "Reset hotový."

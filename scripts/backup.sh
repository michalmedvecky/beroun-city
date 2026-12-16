#!/bin/sh
# Záloha dema z běžícího kontejneru do složky na hostiteli (výchozí ./zalohy).
# Spouštěj z cron nebo systemd timeru, viz docs/provoz.md. Server při tom běží dál.
set -eu
OUT="${1:-./zalohy}"
KEEP="${KEEP:-14}"
mkdir -p "$OUT"
cd "$(dirname "$0")/.."
docker compose exec -T app pnpm --silent --filter @beroun/ops backup --out /data/backups/archives --keep "$KEEP"
NEWEST=$(docker compose exec -T app sh -c 'ls -1t /data/backups/archives/beroun-demo-*.tar.gz | head -1' | tr -d '\r')
docker compose cp "app:$NEWEST" "$OUT/"
echo "Záloha je v $OUT/$(basename "$NEWEST"). Teď ji odnes i mimo tenhle stroj."
# Archiv obsahuje klíče serveru: oprávnění jen pro tebe.
chmod 600 "$OUT"/beroun-demo-*.tar.gz

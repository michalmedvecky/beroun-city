#!/bin/sh
# Starts the demo in the container. On the first start with an empty data volume it
# fills the demo with the fictional world (pnpm seed). AUTO_SEED=false turns that off.
set -eu

: "${DATA_DIR:=/data}"
: "${DEMO_ACCESS_CODE:?Chybí DEMO_ACCESS_CODE. Nastav přístupový kód v proměnných prostředí.}"

mkdir -p "$DATA_DIR"

if [ "${AUTO_SEED:-true}" != "false" ] && [ "${DATABASE_FILE:-}" != ":memory:" ] \
  && [ ! -e "$DATA_DIR/seed/manifest.json" ] && [ ! -e "${DATABASE_FILE:-$DATA_DIR/records.sqlite}" ]; then
  echo "Prázdný svazek, plním demo smyšleným světem (AUTO_SEED=false to vypne)."
  pnpm --silent seed
fi

exec "$@"

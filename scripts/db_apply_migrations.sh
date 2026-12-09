#!/usr/bin/env bash
# Apply all pending Selaura migrations to the NEW target database only.
# Tracks applied files in public._selaura_migrations so reruns are safe.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
fi

: "${SELAURA_TARGET_DATABASE_URL:?SELAURA_TARGET_DATABASE_URL is not set}"

PSQL=(psql "$SELAURA_TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -q)

"${PSQL[@]}" -c "
  create table if not exists public._selaura_migrations (
    filename text primary key,
    applied_at timestamptz not null default now()
  );
"

shopt -s nullglob
files=("$ROOT"/supabase/migrations/*.sql)
if [[ ${#files[@]} -eq 0 ]]; then
  echo "No migrations found in $ROOT/supabase/migrations"
  exit 1
fi

applied_count=0
for f in "${files[@]}"; do
  base="$(basename "$f")"
  already="$("${PSQL[@]}" -Atc "select 1 from public._selaura_migrations where filename = '${base//\'/\'\'}'")"
  if [[ "$already" == "1" ]]; then
    echo "== skip   $base (already applied)"
    continue
  fi

  echo "== apply  $base"
  "${PSQL[@]}" -f "$f"
  "${PSQL[@]}" -c "insert into public._selaura_migrations (filename) values ('${base//\'/\'\'}')"
  applied_count=$((applied_count + 1))
done

echo "Done. Applied $applied_count migration(s)."

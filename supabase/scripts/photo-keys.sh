#!/usr/bin/env bash
# Lets a local database erase photo files (app.sweep_photos): puts the local
# stack's secret key and its inner address in Vault, replacing earlier ones.
# Local stacks only. Never prints the key; nothing is written to disk.
# Without it photos still work, but the files of erased ones stay.
# Usage: photo-keys.sh [--workdir e2e]     (the stack must be running)
set -euo pipefail
cd "$(dirname "$0")/../.."
DIR=.
[ "${1:-}" = "--workdir" ] && DIR="${2:?--workdir needs a folder}"
PROJECT=$(sed -n 's/^project_id = "\([A-Za-z0-9_-]*\)".*/\1/p' "$DIR/supabase/config.toml")
[ -n "$PROJECT" ] || { echo "photo-keys: no project_id in $DIR/supabase/config.toml"; exit 1; }
# The key goes from the CLI to psql through pipes only, never an argument.
npx supabase status --workdir "$DIR" -o json 2>/dev/null | node -e '
  const key = JSON.parse(require("fs").readFileSync(0, "utf8")).SECRET_KEY;
  if (!/^[A-Za-z0-9._-]+$/.test(key || "")) { console.error("photo-keys: the stack gave no secret key"); process.exit(1); }
  process.stdout.write(`begin;
    delete from vault.secrets where name in (\x27photos_api_url\x27, \x27photos_service_key\x27);
    select vault.create_secret(\x27http://api.supabase.internal:8000\x27, \x27photos_api_url\x27);
    select vault.create_secret(\x27${key}\x27, \x27photos_service_key\x27);
    commit;`);' |
  docker exec -i "supabase_db_$PROJECT" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 >/dev/null
echo "Photo files can be erased in $PROJECT."

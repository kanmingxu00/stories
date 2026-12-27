#!/usr/bin/env bash
# Start (or reset) the isolated e2e Supabase stack on ports 553xx.
# The schema is copied from supabase/ so there is one source of truth.
set -euo pipefail
cd "$(dirname "$0")/../.."
# Copy into existing dirs: the running stack bind-mounts templates/, and
# replacing the directory would leave it serving a deleted folder.
rm -rf e2e/supabase/migrations
cp -R supabase/migrations e2e/supabase/migrations
mkdir -p e2e/supabase/templates
cp -R supabase/templates/. e2e/supabase/templates/
# Start if needed, then always reset: a restarted stack keeps its old database
# and would not pick up new migrations.
npx supabase status --workdir e2e >/dev/null 2>&1 || npx supabase start --workdir e2e >/dev/null
npx supabase db reset --workdir e2e --no-seed >/dev/null
# So erased photos' files go too (app.sweep_photos).
./supabase/scripts/photo-keys.sh --workdir e2e >/dev/null
# A reset restarts the API, which then reloads its schema. Wait until it knows
# every function in the database's api schema: called signed-out with its real
# parameter names, a known function is refused (401); a stale cache says 404.
KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')
FNS=$(docker exec supabase_db_stories_e2e psql -U postgres -At -c \
  "select p.proname || ' ' || coalesce((select json_object_agg(a, null)::text from unnest(p.proargnames) a), '{}')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api'")
for _ in $(seq 1 60); do
  stale=0
  while read -r fn args; do
    [ -z "$fn" ] && continue
    code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:55321/rest/v1/rpc/$fn" \
      -H "apikey: $KEY" -H 'Content-Type: application/json' -H 'Content-Profile: api' -d "$args" || true)
    if [ "$code" = 404 ] || [ "${code:0:1}" = 5 ] || [ "$code" = 000 ]; then stale=1; break; fi
  done <<< "$FNS"
  [ "$stale" = 0 ] && break
  sleep 1
done
# Storage restarts with a reset too, and answers a little later.
for _ in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:55321/storage/v1/status || true)" = 200 ] && break
  sleep 1
done
echo "e2e database ready: http://127.0.0.1:55321 (mail: http://127.0.0.1:55324)"

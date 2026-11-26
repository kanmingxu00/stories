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
if npx supabase status --workdir e2e >/dev/null 2>&1; then
  npx supabase db reset --workdir e2e --no-seed >/dev/null
else
  npx supabase start --workdir e2e >/dev/null
fi
# A reset restarts the API; wait until it serves RPCs again (any reply but 5xx).
for _ in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:55321/rest/v1/rpc/me \
    -H "apikey: $(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')" \
    -H 'Content-Type: application/json' -H 'Content-Profile: api' -d '{}' || true)
  [ "${code:0:1}" = "2" ] || [ "${code:0:1}" = "4" ] && break
  sleep 1
done
echo "e2e database ready: http://127.0.0.1:55321 (mail: http://127.0.0.1:55324)"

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
echo "e2e database ready: http://127.0.0.1:55321 (mail: http://127.0.0.1:55324)"

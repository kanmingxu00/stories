#!/usr/bin/env bash
# Two single-story invites for e2e/flows/invite.yaml, made by Alex (seed) on
# "Fishing at the lake": one to open as a link, one to type as a code. The app
# only ever learns a token or code from the share message, which a flow can't
# read, so this script makes them with values it knows and stores only their
# hashes, exactly as api.create_story_invite_with_code does.
# Run after supabase/seed.sql has been loaded into the e2e database.
# Prints KEY=VALUE lines for Maestro's -e: INVITE_TOKEN, INVITE_CODE.
set -euo pipefail
DB="${DB:-supabase_db_stories_e2e}"
ALEX=11111111-1111-4111-8111-111111111111

token=$(openssl rand -hex 32)
# 8 characters from the app's code alphabet (no 0/O/1/I/L), shown as XXXX-XXXX.
raw=$(LC_ALL=C tr -dc 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' </dev/urandom | head -c 8 || true)
code="${raw:0:4}-${raw:4:4}"
# A spare invite for the link, which is spent by opening it.
spare=$(openssl rand -hex 32)

docker exec -i "$DB" psql -U postgres -q -v ON_ERROR_STOP=1 \
  -v token="$token" -v code="$code" -v spare="$spare" -v alex="$ALEX" >/dev/null <<'SQL'
do $$ begin
  if not exists (select 1 from app.stories s
                 where not s.is_deleted and not s.is_memory
                   and (app.latest_content(s.id)).title = 'Fishing at the lake') then
    raise exception 'Seed story "Fishing at the lake" not found: load supabase/seed.sql first';
  end if;
end $$;
-- One invite opened by its link, another typed as a code (its link is never used).
-- A few minutes apart, as a person would make them: the share sheet tells them apart by the time.
insert into app.story_invites (story_id, token_hash, code_hash, created_by, created_at)
select s.id, app.invite_hash(:'token'), null, :'alex'::uuid, now() - interval '5 minutes'
from app.stories s
where not s.is_deleted and not s.is_memory and (app.latest_content(s.id)).title = 'Fishing at the lake'
limit 1;
insert into app.story_invites (story_id, token_hash, code_hash, created_by)
select s.id, app.invite_hash(:'spare'), app.invite_code_hash(:'code'), :'alex'::uuid
from app.stories s
where not s.is_deleted and not s.is_memory and (app.latest_content(s.id)).title = 'Fishing at the lake'
limit 1;
SQL

echo "INVITE_TOKEN=$token"
echo "INVITE_CODE=$code"

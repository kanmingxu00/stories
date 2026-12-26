#!/usr/bin/env bash
# Gives Home an older story to bring back (US-RESURF-01): "No more training
# wheels" happened in this month of 1998 and was added 60 days ago, whatever
# month it is today. That also puts it last in the feed.
# api.story_from_this_month looks at all three: the current version's date, its
# sort key and when the story was added.
# Run after supabase/seed.sql has been loaded into the e2e database. Only ever
# the e2e database: it changes when a story says it happened.
set -euo pipefail
DB=supabase_db_stories_e2e
# The app asks for the phone's month, and the Simulator's clock is this Mac's.
MONTH=$(date +%-m)

docker exec -i "$DB" psql -U postgres -q -v ON_ERROR_STOP=1 >/dev/null <<SQL
do \$\$
declare
  version app.story_versions;
begin
  select (app.latest_content(s.id)).* into version from app.stories s
  where not s.is_deleted and not s.is_memory and (app.latest_content(s.id)).title = 'No more training wheels';
  if version.id is null then
    raise exception 'Seed story "No more training wheels" not found: load supabase/seed.sql first';
  end if;
  version.occurred := jsonb_build_object('from', jsonb_build_object('year', 1998, 'month', $MONTH));
  update app.story_versions set occurred = version.occurred where id = version.id;
  update app.stories set occurred_sort = app.occurred_sort(version.occurred), created_at = now() - interval '60 days'
  where id = version.story_id;
end \$\$;
SQL
echo "\"No more training wheels\" happened this month, in 1998."

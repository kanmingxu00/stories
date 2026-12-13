-- TAP-02: "when it happened" is optional. A story has no date until someone
-- sets one (owner decision, audit 2026-12-12), so a memory from long ago is
-- never saved with today's date by accident.
--
--   * A content version may have occurred = null. Its other rules (a teller
--     and a body) are unchanged; a deleted version still has no content.
--   * app.stories.occurred_sort is null for a story with no date yet.
--   * app.validate_occurred accepts null; any date given is checked as before.
--   * api.list_stories sorted by when it happened puts stories with no date
--     after the dated ones in both directions. Created order is unchanged.
--   * api.edit_story and api.restore_version compare dates with
--     "is not distinct from", so "Nothing has changed" still holds with no date.
--
-- No access rule changes; no existing row is rewritten.

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------

do $$
declare c text;
begin
  -- The core schema's unnamed table check that tied content to a date.
  for c in
    select conname from pg_constraint
    where conrelid = 'app.story_versions'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%occurred IS NOT NULL%'
  loop
    execute format('alter table app.story_versions drop constraint %I', c);
  end loop;
end $$;

alter table app.story_versions add constraint story_versions_content_check
  check ((kind = 'content') = (teller_profile_id is not null and body is not null));

alter table app.stories alter column occurred_sort drop not null;

-- ---------------------------------------------------------------------------
-- Validation: null is "no date yet"
-- ---------------------------------------------------------------------------

create or replace function app.validate_occurred(o jsonb) returns void
language plpgsql stable set search_path = '' as $$
declare today int := extract(year from current_date)::int * 10000
  + extract(month from current_date)::int * 100 + extract(day from current_date)::int;
begin
  if o is null then return; end if;
  if jsonb_typeof(o) <> 'object' then perform app.invalid('That date isn''t valid.'); end if;
  if exists (select 1 from jsonb_object_keys(o) k where k not in ('from', 'to', 'decade', 'circa')) then
    perform app.invalid('The date has unexpected fields.');
  end if;
  perform app.validate_point(o -> 'from', 'The date');
  if app.occurred_sort(o) > today then perform app.invalid('A story can''t happen in the future.'); end if;
  if o ? 'to' then
    perform app.validate_point(o -> 'to', 'The end date');
    if ((o -> 'to' ->> 'year')::int * 10000 + coalesce((o -> 'to' ->> 'month')::int, 1) * 100
        + coalesce((o -> 'to' ->> 'day')::int, 1))
       < ((o -> 'from' ->> 'year')::int * 10000 + coalesce((o -> 'from' ->> 'month')::int, 1) * 100
        + coalesce((o -> 'from' ->> 'day')::int, 1)) then
      perform app.invalid('The end date is before the start.');
    end if;
    if ((o -> 'to' ->> 'year')::int * 10000 + coalesce((o -> 'to' ->> 'month')::int, 1) * 100
        + coalesce((o -> 'to' ->> 'day')::int, 1)) > today then
      perform app.invalid('A story can''t end in the future.');
    end if;
  end if;
end $$;

-- app.occurred_sort(null) is already null, so create_story, edit_story and
-- restore_version store a null occurred_sort for a story with no date.

-- ---------------------------------------------------------------------------
-- Editing and restoring compare a missing date as a value
-- ---------------------------------------------------------------------------

create or replace function api.edit_story(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  prev app.story_versions := app.latest_content(p_story);
  others uuid[];
begin
  if s.is_deleted then perform app.invalid('Restore this story before editing it.'); end if;
  others := app.validate_draft(
    me, p_teller, p_title, p_body, p_occurred,
    prev.teller_profile_id, array_append(app.mentioned_ids(prev.body), prev.teller_profile_id)
  );
  if prev.teller_profile_id = p_teller and prev.title = app.clean(p_title)
     and prev.body = app.clean(p_body) and prev.occurred is not distinct from p_occurred then
    perform app.invalid('Nothing has changed.');
  end if;
  -- Keep the saved teller name unless the teller changes.
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (p_story, s.current_version + 1, me, 'content', p_teller,
    case when p_teller = prev.teller_profile_id then prev.teller_display else app.teller_display_for(me, p_teller) end, app.clean(p_title), app.clean(p_body), p_occurred);
  update app.stories set current_version = s.current_version + 1, occurred_sort = app.occurred_sort(p_occurred),
    updated_at = now() where id = p_story;
  perform app.set_story_people(p_story, p_teller, others);
  perform app.audit(me, 'story.edited', null, p_story);
end $$;

create or replace function api.restore_version(p_story uuid, p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  src app.story_versions;
  cur app.story_versions;
begin
  select * into src from app.story_versions where id = p_version and story_id = p_story;
  if src.id is null or src.kind <> 'content' then perform app.invalid('That version has no content to restore.'); end if;
  select * into cur from app.story_versions where story_id = p_story and number = s.current_version;
  -- Only a teller and mentions the restorer could choose, or that are in the
  -- current content already.
  perform app.validate_draft(
    me, src.teller_profile_id, src.title, src.body, src.occurred,
    (app.latest_content(p_story)).teller_profile_id,
    array_append(app.mentioned_ids((app.latest_content(p_story)).body), (app.latest_content(p_story)).teller_profile_id)
  );
  if cur.kind = 'content' and cur.teller_profile_id = src.teller_profile_id and cur.title = src.title
     and cur.body = src.body and cur.occurred is not distinct from src.occurred then
    perform app.invalid('This is already the current version.');
  end if;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred, restored_from)
  values (p_story, s.current_version + 1, me, 'content', src.teller_profile_id, src.teller_display, src.title, src.body, src.occurred, src.id);
  update app.stories set current_version = s.current_version + 1, is_deleted = false,
    occurred_sort = app.occurred_sort(src.occurred), updated_at = now() where id = p_story;
  perform app.set_story_people(
    p_story, src.teller_profile_id,
    array(select id from unnest(app.mentioned_ids(src.body)) id where id <> src.teller_profile_id)
  );
  perform app.audit(me, 'story.restored', null, p_story);
end $$;

-- ---------------------------------------------------------------------------
-- Listing: no date yet sorts last, oldest-first or newest-first
-- ---------------------------------------------------------------------------

-- Same as 20261212000200_offers_and_paging.sql except the "occurred" key: a
-- null occurred_sort becomes a key below every date when newest first and
-- above every date when oldest first, so those stories always come last, and
-- the cursor (which carries that key) keeps paging stable.
create or replace function api.list_stories(
  p_profile uuid default null,
  p_with uuid default null,
  p_sort text default 'created',
  p_dir text default 'desc',
  p_cursor jsonb default null,
  p_limit int default 20
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  key_expr text;
  cmp text;
  key_type text;
  page_size int := least(greatest(coalesce(p_limit, 20), 1), 50);
  rows jsonb;
  page jsonb;
  sql text;
begin
  if p_sort not in ('created', 'occurred') then perform app.invalid('Unknown sort.'); end if;
  if p_dir not in ('asc', 'desc') then perform app.invalid('Unknown direction.'); end if;
  if p_profile is not null and app.role_for(me, p_profile) is null then
    perform app.not_found('This person isn''t available.');
  end if;
  key_expr := case
    when p_sort = 'created' then 's.created_at'
    when p_dir = 'desc' then 'coalesce(s.occurred_sort, -1)'
    else 'coalesce(s.occurred_sort, 2147483647)'
  end;
  key_type := case p_sort when 'created' then 'timestamptz' else 'int' end;
  cmp := case p_dir when 'desc' then '<' else '>' end;

  -- One row past the page says whether another page exists; only its id and
  -- key are fetched for it, never shown.
  sql := format($q$
    select coalesce(jsonb_agg(jsonb_build_object(
        'story', case when x.rn <= $6 then app.story_json($1, x.id) end, 'id', x.id, 'k', x.k
      ) order by x.rn), '[]'::jsonb)
    from (
      select s.id, %1$s as k, row_number() over (order by %1$s %2$s, s.id %2$s) as rn
      from app.stories s
      where (exists (
          select 1 from app.story_people sp
          join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = $1
          where sp.story_id = s.id)
        or exists (
          select 1 from app.story_audience a
          join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = $1
          where a.story_id = s.id))
        and ($2::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $2))
        and ($3::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $3))
        and ($4::jsonb is null or (%1$s, s.id) %3$s (($4->>'k')::%4$s, ($4->>'id')::uuid))
      order by %1$s %2$s, s.id %2$s
      limit $5
    ) x
  $q$, key_expr, p_dir, cmp, key_type);

  execute sql into rows using me, p_profile, p_with, p_cursor, page_size + 1, page_size;

  page := coalesce((
    select jsonb_agg(r.value order by r.ordinality)
    from jsonb_array_elements(rows) with ordinality r
    where r.ordinality <= page_size
  ), '[]'::jsonb);

  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(r.value -> 'story' order by r.ordinality)
                       from jsonb_array_elements(page) with ordinality r), '[]'::jsonb),
    'nextCursor', case when jsonb_array_length(rows) > page_size then
      jsonb_build_object('k', page -> -1 -> 'k', 'id', page -> -1 -> 'id')
    end
  );
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

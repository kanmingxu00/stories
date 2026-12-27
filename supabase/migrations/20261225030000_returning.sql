-- A gentle reason to come back, and changing your name (round 5, batch 3C;
-- docs/design/round-5/spec-returning.md, parts A, B and D).
--
-- Only adds: no existing function or table is replaced, so nothing here was
-- copied from an earlier migration. Nothing to backfill. To take it back, drop
-- the six functions and the two tables.
--
-- Two differences from the spec's draft, which was written before
-- 20261225010300_sharing_follows_the_person.sql:
--   * api.story_from_this_month honours story_audience.account_id and
--     story_people.account_id, as api.list_stories does. Without that, a page's
--     helpers would be shown what was shared with the person alone (SEC-3).
--   * a JSON null in a date counts as missing.
--
-- Every api function starts with app.current_account(), which refuses someone
-- signed out, a session not opened with the emailed code (SEC-1), an account
-- that isn't set up, and one that is closing.

-- What Home may bring up, per account. Private to that account; changes no access.
create table app.home_people (
  account_id uuid not null references app.accounts (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  quiet boolean not null,
  updated_at timestamptz not null default now(),
  primary key (account_id, profile_id)
);
create index home_people_profile on app.home_people (profile_id);
create table app.home_stories_off (
  account_id uuid not null references app.accounts (id) on delete cascade,
  story_id uuid not null references app.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, story_id)
);
create index home_stories_off_story on app.home_stories_off (story_id);
alter table app.home_people enable row level security;
alter table app.home_stories_off enable row level security;

-- An explicit choice wins; otherwise quiet about someone who died recently.
create function app.home_is_quiet(p_account uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select h.quiet from app.home_people h where h.account_id = p_account and h.profile_id = p_profile),
    (select p.remembered_at is not null and case
        when p.passed_year is not null then p.passed_year >= extract(year from now())::int - 1
        else p.remembered_at > now() - interval '90 days' end
     from app.profiles p where p.id = p_profile),
    false)
$$;

-- The people on my list Home is quiet about. Never says why, or about anyone else.
create function api.home_quiet() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return coalesce((
    select jsonb_agg(pa.profile_id order by pa.profile_id)
    from app.profile_access pa
    where pa.account_id = me and app.home_is_quiet(me, pa.profile_id)), '[]'::jsonb);
end $$;

create function api.set_home_quiet(p_profile uuid, p_quiet boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if p_profile is null or app.role_for(me, p_profile) is null then
    perform app.not_found('This person isn''t available.');
  end if;
  if p_quiet is null then perform app.invalid('Choose whether Home brings them up.'); end if;
  insert into app.home_people (account_id, profile_id, quiet) values (me, p_profile, p_quiet)
  on conflict (account_id, profile_id) do update set quiet = excluded.quiet, updated_at = now();
end $$;

create function api.dont_bring_back(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if p_story is null or app.story_access(me, p_story) is null then
    perform app.not_found('This story isn''t available.');
  end if;
  insert into app.home_stories_off (account_id, story_id) values (me, p_story) on conflict do nothing;
end $$;

-- One older story from this month in an earlier year, or null.
create function api.story_from_this_month(p_today date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  -- The phone's day, unless its clock is wrong.
  d date := case when p_today between current_date - 1 and current_date + 1 then p_today else current_date end;
  pick uuid;
begin
  -- My stories first, then dates: never reads the versions of other people's
  -- stories. The same two ways to read a story as app.story_access.
  with mine as materialized (
    select sp.story_id from app.profile_access pa
    join app.story_people sp on sp.profile_id = pa.profile_id
    where pa.account_id = me and (sp.account_id is null or sp.account_id = me)
    union
    select a.story_id from app.profile_access pa
    join app.story_audience a on a.profile_id = pa.profile_id
    where pa.account_id = me and (a.account_id is null or a.account_id = me)
  )
  select s.id into pick
  from mine
  join app.stories s on s.id = mine.story_id
  cross join lateral app.latest_content(s.id) c
  where not s.is_deleted and not s.is_memory
    and s.created_at < now() - interval '30 days'
    -- occurred_sort is YYYYMMDD of the current version, with 1 for an unknown month or day.
    and (s.occurred_sort / 100) % 100 = extract(month from d)::int
    and s.occurred_sort / 10000 < extract(year from d)::int
    and c.occurred #>> '{from,month}' is not null
    and c.occurred ->> 'to' is null
    and not coalesce((c.occurred ->> 'decade')::boolean, false)
    and not exists (select 1 from app.story_hidden_from_profile h where h.story_id = s.id)
    and not exists (select 1 from app.home_stories_off o where o.account_id = me and o.story_id = s.id)
    and not exists (
      select 1 from app.story_people sp where sp.story_id = s.id and app.home_is_quiet(me, sp.profile_id))
  order by
    coalesce((c.occurred #>> '{from,day}')::int = extract(day from d)::int
      and not coalesce((c.occurred ->> 'circa')::boolean, false), false) desc,
    md5(s.id::text || extract(year from d)::text)  -- steady within a year, different next year
  limit 1;
  return case when pick is null then null else app.story_json(me, pick) end;
end $$;

-- My name. My page's name follows only while the two are the same.
create function api.set_my_name(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  clean text := app.clean(p_name);
  acc app.accounts;
begin
  if clean = '' then perform app.invalid('Add your name.'); end if;
  if char_length(clean) > 80 then perform app.invalid('That name is too long.'); end if;
  select * into acc from app.accounts where id = me for update;
  if acc.display_name is distinct from clean then
    update app.profiles set name = clean where id = acc.self_profile_id and name = acc.display_name;
    if found then perform app.audit(me, 'profile.updated', acc.self_profile_id); end if;
    update app.accounts set display_name = clean where id = me;
    perform app.audit(me, 'account.renamed', acc.self_profile_id);
  end if;
  return api.me();
end $$;

revoke all on app.home_people, app.home_stories_off from public, anon, authenticated;
revoke execute on function app.home_is_quiet(uuid, uuid) from public, anon, authenticated;
revoke execute on function api.home_quiet(), api.set_home_quiet(uuid, boolean), api.dont_bring_back(uuid),
  api.story_from_this_month(date), api.set_my_name(text) from public, anon;
grant execute on function api.home_quiet(), api.set_home_quiet(uuid, boolean), api.dont_bring_back(uuid),
  api.story_from_this_month(date), api.set_my_name(text) to authenticated;

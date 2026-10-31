-- Stories core schema.
--
-- Layout:
--   app.*  tables + internal helpers. Never exposed over HTTP; no grants to
--          client roles; RLS on with no policies (deny-all defence in depth).
--   api.*  the public contract. SECURITY DEFINER functions that authenticate
--          the caller (auth.uid()), check permissions, validate and write.
--          This is the only surface PostgREST exposes (see config.toml).
--
-- Every rule here mirrors docs/permissions.md. Plain Postgres apart from
-- auth.uid(), so it ports to any Postgres host.

create schema if not exists app;
create schema if not exists api;

revoke all on schema app from public;
grant usage on schema api to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A login. Never a profile; it holds access grants to profiles.
create table app.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  self_profile_id uuid,
  created_at timestamptz not null default now()
);

-- A represented person. Ghost = no account links it as self_profile_id.
create table app.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  bio text not null default '' check (char_length(bio) <= 500),
  created_at timestamptz not null default now(),
  created_by uuid references app.accounts (id) on delete set null
);

alter table app.accounts
  add constraint accounts_self_profile_fk
  foreign key (self_profile_id) references app.profiles (id) on delete set null;
create unique index accounts_self_profile_unique
  on app.accounts (self_profile_id) where self_profile_id is not null;

create table app.profile_access (
  profile_id uuid not null references app.profiles (id) on delete cascade,
  account_id uuid not null references app.accounts (id) on delete cascade,
  role text not null check (role in ('owner', 'manager')),
  granted_at timestamptz not null default now(),
  granted_by uuid references app.accounts (id) on delete set null,
  primary key (profile_id, account_id)
);
-- Invariant: at most one owner per profile (API keeps it at exactly one).
create unique index profile_access_one_owner on app.profile_access (profile_id) where role = 'owner';
create index profile_access_by_account on app.profile_access (account_id, profile_id);

-- What an account calls a profile ("Dad"). Private to that account.
create table app.relationship_labels (
  account_id uuid not null references app.accounts (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 40),
  primary key (account_id, profile_id)
);

-- Story header; denormalises the current state for indexed listing.
create table app.stories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references app.accounts (id) on delete set null,
  current_version int not null default 1,
  is_deleted boolean not null default false,
  occurred_sort int not null,
  updated_at timestamptz not null default now()
);
create index stories_by_created on app.stories (created_at desc, id desc);
create index stories_by_occurred on app.stories (occurred_sort desc, id desc);

-- Append-only. Only api.purge_story removes rows (via cascade).
create table app.story_versions (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references app.stories (id) on delete cascade,
  number int not null check (number > 0),
  created_at timestamptz not null default now(),
  editor_id uuid references app.accounts (id) on delete set null,
  kind text not null check (kind in ('content', 'deleted')),
  teller_profile_id uuid references app.profiles (id),
  title text check (char_length(title) <= 120),
  body text check (char_length(body) <= 40000),
  occurred jsonb,
  restored_from uuid references app.story_versions (id) on delete set null,
  unique (story_id, number),
  check ((kind = 'content') = (teller_profile_id is not null and body is not null and occurred is not null))
);

-- Who is involved in the story's latest content (teller + mentions).
-- Drives visibility and per-person timelines.
create table app.story_people (
  story_id uuid not null references app.stories (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  is_teller boolean not null,
  primary key (story_id, profile_id)
);
create index story_people_by_profile on app.story_people (profile_id, story_id);

-- Append-only audit trail. No FKs so it outlives purged stories.
create table app.audit_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  action text not null,
  profile_id uuid,
  story_id uuid,
  target_account_id uuid
);
create index audit_by_profile on app.audit_events (profile_id, at desc);
create index audit_by_story on app.audit_events (story_id, at desc);

alter table app.accounts enable row level security;
alter table app.profiles enable row level security;
alter table app.profile_access enable row level security;
alter table app.relationship_labels enable row level security;
alter table app.stories enable row level security;
alter table app.story_versions enable row level security;
alter table app.story_people enable row level security;
alter table app.audit_events enable row level security;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- Errors: 42501 -> HTTP 403 (not allowed), 22023 -> HTTP 400 (invalid input),
-- P0002 -> HTTP 404 (not found / not visible; never reveals existence).
create function app.deny(msg text) returns void language plpgsql as $$
begin raise exception '%', msg using errcode = '42501'; end $$;

create function app.invalid(msg text) returns void language plpgsql as $$
begin raise exception '%', msg using errcode = '22023'; end $$;

create function app.not_found(msg text) returns void language plpgsql as $$
begin raise exception '%', msg using errcode = 'P0002'; end $$;

-- The calling account. Requires sign-in and completed onboarding.
create function app.current_account() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not exists (select 1 from app.accounts where id = uid) then
    perform app.deny('Finish setting up your account first.');
  end if;
  return uid;
end $$;

create function app.role_for(p_account uuid, p_profile uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from app.profile_access where account_id = p_account and profile_id = p_profile
$$;

create function app.can_view_story(p_account uuid, p_story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.story_people sp
    join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = p_account
    where sp.story_id = p_story
  )
$$;

create function app.audit(
  p_actor uuid, p_action text, p_profile uuid default null, p_story uuid default null, p_target uuid default null
) returns void language sql security definer set search_path = '' as $$
  insert into app.audit_events (actor_id, action, profile_id, story_id, target_account_id)
  values (p_actor, p_action, p_profile, p_story, p_target)
$$;

-- Mentions are stored inline as @[Display](p:<uuid>).
create function app.mention_pattern() returns text language sql immutable as $$
  select '@\[([^\]\n]+)\]\(p:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)'
$$;

create function app.mentioned_ids(p_body text) returns uuid[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct m[2]::uuid), '{}')
  from regexp_matches(p_body, app.mention_pattern(), 'g') as m
$$;

create function app.plain_text(p_body text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(p_body, app.mention_pattern(), '\1', 'g')
$$;

-- Fuzzy "when it happened": {from:{year,month?,day?}, to?:{...}, decade?, circa?}.
create function app.occurred_sort(o jsonb) returns int
language plpgsql immutable set search_path = '' as $$
declare y int := (o -> 'from' ->> 'year')::int;
begin
  if coalesce((o ->> 'decade')::boolean, false) then y := (y / 10) * 10; end if;
  return y * 10000 + coalesce((o -> 'from' ->> 'month')::int, 1) * 100 + coalesce((o -> 'from' ->> 'day')::int, 1);
end $$;

create function app.validate_point(p jsonb, label text) returns void
language plpgsql immutable set search_path = '' as $$
declare y int; m int; d int;
begin
  if p is null or jsonb_typeof(p) <> 'object' then perform app.invalid(label || ' needs a year.'); end if;
  if exists (select 1 from jsonb_object_keys(p) k where k not in ('year', 'month', 'day')) then
    perform app.invalid(label || ' has unexpected fields.');
  end if;
  if jsonb_typeof(p -> 'year') is distinct from 'number' then perform app.invalid(label || ' needs a year.'); end if;
  if p ? 'month' and jsonb_typeof(p -> 'month') <> 'number' then perform app.invalid(label || ' has an invalid month.'); end if;
  if p ? 'day' and jsonb_typeof(p -> 'day') <> 'number' then perform app.invalid(label || ' has an invalid day.'); end if;
  y := (p ->> 'year')::int;
  m := (p ->> 'month')::int;
  d := (p ->> 'day')::int;
  if y < 1000 then perform app.invalid('That year is too early.'); end if;
  if d is not null and m is null then perform app.invalid(label || ' has a day but no month.'); end if;
  if m is not null and (m < 1 or m > 12) then perform app.invalid(label || ' has an invalid month.'); end if;
  if d is not null then
    begin
      perform make_date(y, m, d);
    exception when others then
      perform app.invalid(label || ' has an invalid day.');
    end;
  end if;
end $$;

create function app.validate_occurred(o jsonb) returns void
language plpgsql stable set search_path = '' as $$
declare today int := extract(year from current_date)::int * 10000
  + extract(month from current_date)::int * 100 + extract(day from current_date)::int;
begin
  if o is null or jsonb_typeof(o) <> 'object' then perform app.invalid('Add when it happened.'); end if;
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
  end if;
end $$;

-- Story draft rules. When editing, p_prev_* is the current content: a
-- co-owner may keep a teller/mentions they couldn't pick, but anything they
-- change or add must be a profile they own or manage.
create function app.validate_draft(
  p_actor uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb,
  p_prev_teller uuid default null, p_prev_people uuid[] default '{}'
) returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare
  others uuid[];
  blocked uuid;
  plain text;
begin
  if p_teller is null then perform app.invalid('Choose who is telling this story.'); end if;
  if p_teller is distinct from p_prev_teller and app.role_for(p_actor, p_teller) is null then
    perform app.deny('You can only tell stories as people you own or manage.');
  end if;
  if char_length(coalesce(p_title, '')) > 120 then perform app.invalid('That title is too long.'); end if;
  plain := btrim(app.plain_text(coalesce(p_body, '')));
  if plain = '' then perform app.invalid('Write the story.'); end if;
  if char_length(plain) > 20000 then perform app.invalid('That story is too long.'); end if;

  select coalesce(array_agg(id), '{}') into others
  from unnest(app.mentioned_ids(p_body)) id where id <> p_teller;
  if cardinality(others) = 0 then
    perform app.invalid('Stories here are always about someone. Mention at least one other person with @.');
  end if;
  select id into blocked from unnest(others) id
  where not (id = any (p_prev_people)) and app.role_for(p_actor, id) is null
  limit 1;
  if blocked is not null then perform app.deny('You''ve mentioned someone you don''t have access to.'); end if;

  perform app.validate_occurred(p_occurred);
  return others;
end $$;

create function app.set_story_people(p_story uuid, p_teller uuid, p_others uuid[]) returns void
language sql security definer set search_path = '' as $$
  delete from app.story_people where story_id = p_story;
  insert into app.story_people (story_id, profile_id, is_teller)
  select p_story, p_teller, true
  union all
  select p_story, id, false from unnest(p_others) id where id <> p_teller;
$$;

create function app.latest_content(p_story uuid) returns app.story_versions
language sql stable security definer set search_path = '' as $$
  select * from app.story_versions
  where story_id = p_story and kind = 'content'
  order by number desc limit 1
$$;

create function app.display_name(p_viewer uuid, p_profile uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select label from app.relationship_labels where account_id = p_viewer and profile_id = p_profile),
    (select name from app.profiles where id = p_profile)
  )
$$;

create function app.account_name(p_account uuid) returns text
language sql stable security definer set search_path = '' as $$
  select display_name from app.accounts where id = p_account
$$;

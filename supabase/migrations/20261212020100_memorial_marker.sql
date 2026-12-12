-- The passed-away marker (decision 10 of 2026-11-25 and A5; US-MEMORIAL-01;
-- audit 2026-12-12, JOY-03).
--
-- A profile's owner can mark it as remembered, with the year if they know it
-- (no date is required), and can take the marker off again. Managers and
-- everyone else cannot. A profile someone has as their own is not marked
-- here: decision A5 sets that only through succession, which is not built.
--
-- A remembered profile cannot be claimed. The rule lives on the tables, not
-- in each api function, so every path is covered: offering it as "this is
-- you", asking for it as "this is me", and any account taking it as its own
-- profile (accepting an offer, approving a request, or at sign-up).
-- Marking ends a pending "this is you" offer and answers pending "this is
-- me" requests with no, so nothing is left that can no longer be accepted.

alter table app.profiles
  add column remembered_at timestamptz,
  add column passed_year smallint check (passed_year between 1 and 9999),
  add constraint profiles_year_needs_marker check (passed_year is null or remembered_at is not null);

-- ---------------------------------------------------------------------------
-- A remembered profile can't be claimed
-- ---------------------------------------------------------------------------

create function app.is_remembered(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.profiles where id = p_profile and remembered_at is not null)
$$;

create function app.refuse_claiming_remembered() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pid uuid;
begin
  if tg_table_name = 'accounts' then
    pid := new.self_profile_id;
  elsif new.kind = 'claim' and new.status = 'pending' then
    pid := new.profile_id;
  end if;
  if pid is not null and app.is_remembered(pid) then
    perform app.invalid('Someone who has passed away can''t be claimed as their own profile.');
  end if;
  return new;
end $$;

create trigger accounts_no_remembered_self
  before insert or update of self_profile_id on app.accounts
  for each row execute function app.refuse_claiming_remembered();
create trigger offers_no_remembered_claim
  before insert on app.profile_offers
  for each row execute function app.refuse_claiming_remembered();
create trigger requests_no_remembered_claim
  before insert on app.profile_requests
  for each row execute function app.refuse_claiming_remembered();

-- ---------------------------------------------------------------------------
-- Profiles carry the marker
-- ---------------------------------------------------------------------------

create or replace function app.profile_json(p_viewer uuid, p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'bio', p.bio,
    'label', (select label from app.relationship_labels where account_id = p_viewer and profile_id = p.id),
    'role', pa.role,
    'isGhost', not exists (select 1 from app.accounts a where a.self_profile_id = p.id),
    'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = p.id),
    'storyCount', (select count(*) from app.story_people sp where sp.profile_id = p.id),
    'isRemembered', p.remembered_at is not null,
    'passedYear', p.passed_year
  )
  from app.profiles p
  join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
  where p.id = p_profile
$$;

-- ---------------------------------------------------------------------------
-- Setting and clearing it: owner only
-- ---------------------------------------------------------------------------

create function api.set_remembered(p_profile uuid, p_remembered boolean, p_year int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_role text := app.role_for(me, p_profile);
begin
  if my_role is null then perform app.not_found('This person isn''t available.'); end if;
  if my_role <> 'owner' then perform app.deny('Only the owner can change this.'); end if;
  if p_remembered is null then perform app.invalid('Choose whether to mark them.'); end if;

  if not p_remembered then
    update app.profiles set remembered_at = null, passed_year = null
    where id = p_profile and remembered_at is not null;
    if found then perform app.audit(me, 'profile.remembered_cleared', p_profile); end if;
    return;
  end if;

  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('A profile someone has as their own can''t be marked this way.');
  end if;
  if p_year is not null and (p_year < 1 or p_year > extract(year from now())::int) then
    perform app.invalid('That year isn''t right.');
  end if;

  -- Lock the profile's grants so a concurrent offer or transfer serialises.
  perform 1 from app.profile_access where profile_id = p_profile for update;
  update app.profiles set remembered_at = coalesce(remembered_at, now()), passed_year = p_year where id = p_profile;
  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and kind = 'claim' and status = 'pending';
  update app.profile_requests set status = 'declined', decided_at = now(), decided_by = me
  where profile_id = p_profile and kind = 'claim' and status = 'pending';
  perform app.audit(me, 'profile.remembered', p_profile);
end $$;

-- Whether someone you can see in a story is remembered, so asking about them
-- never offers "this is me". Same visibility rule as api.request_profile: no
-- answer about a person you can't see.
create function api.is_remembered(p_profile uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null and not exists (
    select 1 from app.story_people sp
    where sp.profile_id = p_profile and app.story_access(me, sp.story_id) is not null
  ) then
    perform app.not_found('This person isn''t available.');
  end if;
  return app.is_remembered(p_profile);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.set_remembered(uuid, boolean, int), api.is_remembered(uuid) from public, anon;
grant execute on function api.set_remembered(uuid, boolean, int), api.is_remembered(uuid) to authenticated;

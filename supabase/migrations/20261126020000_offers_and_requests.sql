-- Handing profiles over by offer, and asking for a profile (owner input
-- 2026-11-26, decisions 1-2 of 2026-11-25; precedents in docs/decisions.md).
--
-- Offers go out from a profile's owner to an email: "it's you" (claim) or
-- "look after them" (owner). Nothing changes until the recipient accepts; a
-- new user can accept while signing up. Requests come in from someone who can
-- see the person in a story: "this is me" (claim) or "let me help" (manage).
-- The owner decides. Nobody can take a profile by waiting.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table app.profile_offers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references app.profiles (id) on delete cascade,
  from_account uuid not null references app.accounts (id) on delete cascade,
  to_email text not null check (char_length(to_email) between 3 and 320),
  kind text not null check (kind in ('claim', 'owner')),
  keep_sender boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  decided_at timestamptz
);
-- At most one live offer per profile; a new one replaces it.
create unique index profile_offers_one_pending on app.profile_offers (profile_id) where status = 'pending';
create index profile_offers_by_email on app.profile_offers (to_email) where status = 'pending';
alter table app.profile_offers enable row level security;

create table app.profile_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references app.profiles (id) on delete cascade,
  from_account uuid not null references app.accounts (id) on delete cascade,
  kind text not null check (kind in ('claim', 'manage')),
  note text not null default '' check (char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references app.accounts (id) on delete set null
);
create unique index profile_requests_one_pending on app.profile_requests (profile_id, from_account) where status = 'pending';
alter table app.profile_requests enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function app.my_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users where id = auth.uid()
$$;

create function app.clean_email(p text) returns text
language sql immutable set search_path = '' as $$
  select lower(app.clean(p))
$$;

-- Make p_profile the account's own profile. An account whose current own
-- profile already has stories or other people attached can't switch yet
-- (merging profiles is not built); a bare one, as right after sign-up, is
-- replaced and removed.
create function app.adopt_self(p_account uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare old uuid;
begin
  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('That profile already belongs to someone.');
  end if;
  select self_profile_id into old from app.accounts where id = p_account;
  if old is not null and (
    exists (select 1 from app.story_involvement where profile_id = old)
    or exists (select 1 from app.profile_access where profile_id = old and account_id <> p_account)
  ) then
    perform app.invalid('Your own profile already has stories. Joining two profiles into one isn''t possible yet.');
  end if;
  update app.accounts set self_profile_id = p_profile where id = p_account;
  if old is not null then
    -- Stories shared with them follow them to the profile they now call their own.
    insert into app.story_audience (story_id, profile_id, added_by, added_at)
    select story_id, p_profile, added_by, added_at from app.story_audience where profile_id = old
    on conflict do nothing;
    delete from app.profiles where id = old;
  end if;
end $$;

-- Move ownership from one account to another. The sender stays on as a
-- manager when p_keep_sender; otherwise their access and private label end.
create function app.give_profile(p_profile uuid, p_from uuid, p_to uuid, p_keep_sender boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from app.profile_access where profile_id = p_profile for update;
  delete from app.profile_access where profile_id = p_profile and (account_id = p_to or role = 'owner');
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (p_profile, p_to, 'owner', p_from);
  if p_keep_sender and p_from <> p_to then
    insert into app.profile_access (profile_id, account_id, role, granted_by)
    values (p_profile, p_from, 'manager', p_to)
    on conflict (profile_id, account_id) do update set role = 'manager';
  else
    delete from app.profile_access where profile_id = p_profile and account_id = p_from and p_from <> p_to;
    delete from app.relationship_labels where profile_id = p_profile and account_id = p_from and p_from <> p_to;
  end if;
  perform app.audit(p_from, 'ownership.transferred', p_profile, null, p_to);
end $$;

create function app.offer_json(o app.profile_offers) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id,
    'kind', o.kind,
    'profileId', o.profile_id,
    'profileName', (select name from app.profiles where id = o.profile_id),
    'fromName', app.account_name(o.from_account),
    'keepSender', o.keep_sender,
    'storyCount', (select count(*) from app.story_people where profile_id = o.profile_id),
    'expiresAt', o.expires_at
  )
$$;

-- A live offer addressed to the caller, ready to act on.
create function app.live_offer_for_me(p_offer uuid) returns app.profile_offers
language plpgsql security definer set search_path = '' as $$
declare o app.profile_offers;
begin
  select * into o from app.profile_offers where id = p_offer for update;
  if o.id is null or o.to_email <> app.my_email() then perform app.not_found('This offer isn''t available.'); end if;
  if o.status <> 'pending' or o.expires_at <= now() then perform app.invalid('This offer has ended.'); end if;
  if app.role_for(o.from_account, o.profile_id) is distinct from 'owner' then
    update app.profile_offers set status = 'cancelled', decided_at = now() where id = o.id;
    perform app.invalid('This offer has ended.');
  end if;
  return o;
end $$;

-- ---------------------------------------------------------------------------
-- Offers: giving a profile to someone
-- ---------------------------------------------------------------------------

-- Offer a profile to whoever uses an email. The reply is the same whether or
-- not that email has an account yet (no existence leak, decision 1).
create function api.offer_profile(p_profile uuid, p_email text, p_kind text, p_keep_me boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  email text := app.clean_email(p_email);
  o app.profile_offers;
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can give this profile away.'); end if;
  if p_kind not in ('claim', 'owner') then perform app.invalid('Choose who it''s for.'); end if;
  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('A profile someone has as their own can''t be handed over.');
  end if;
  if email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform app.invalid('Enter an email address.'); end if;
  if email = app.my_email() then perform app.invalid('That''s your own email.'); end if;
  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and status = 'pending';
  insert into app.profile_offers (profile_id, from_account, to_email, kind, keep_sender)
  values (p_profile, me, email, p_kind, coalesce(p_keep_me, true))
  returning * into o;
  perform app.audit(me, 'profile.offered', p_profile);
  return jsonb_build_object('id', o.id, 'email', o.to_email, 'kind', o.kind, 'keepSender', o.keep_sender, 'expiresAt', o.expires_at);
end $$;

create function api.cancel_offer(p_offer uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  o app.profile_offers;
begin
  select * into o from app.profile_offers where id = p_offer for update;
  if o.id is null or app.role_for(me, o.profile_id) is distinct from 'owner' then
    perform app.not_found('This offer isn''t available.');
  end if;
  if o.status <> 'pending' then perform app.invalid('This offer has ended.'); end if;
  update app.profile_offers set status = 'cancelled', decided_at = now() where id = o.id;
  perform app.audit(me, 'profile.offer_cancelled', o.profile_id);
end $$;

-- Accept or decline an offer made to the caller's email.
create function api.respond_offer(p_offer uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  o app.profile_offers := app.live_offer_for_me(p_offer);
begin
  if not p_accept then
    update app.profile_offers set status = 'declined', decided_at = now() where id = o.id;
    perform app.audit(me, 'profile.offer_declined', o.profile_id);
    return;
  end if;
  if o.kind = 'claim' then perform app.adopt_self(me, o.profile_id); end if;
  perform app.give_profile(o.profile_id, o.from_account, me, o.keep_sender);
  update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
end $$;

-- Sign-up, optionally accepting a "this is you" offer: the offered profile
-- becomes the new account's own, so no duplicate profile is ever made.
drop function api.complete_onboarding(text, text);
create function api.complete_onboarding(p_display_name text, p_full_name text default null, p_claim_offer uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  pid uuid;
  full_name text := coalesce(nullif(app.clean(p_full_name), ''), app.clean(p_display_name));
  o app.profile_offers;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if exists (select 1 from app.accounts where id = uid) then return api.me(); end if;
  if app.clean(p_display_name) = '' then perform app.invalid('Add your name.'); end if;
  if char_length(app.clean(p_display_name)) > 80 or char_length(full_name) > 80 then
    perform app.invalid('That name is too long.');
  end if;

  if p_claim_offer is not null then
    o := app.live_offer_for_me(p_claim_offer);
    if o.kind <> 'claim' then perform app.invalid('This offer isn''t for your own profile.'); end if;
    if exists (select 1 from app.accounts where self_profile_id = o.profile_id) then
      perform app.invalid('That profile already belongs to someone.');
    end if;
    insert into app.accounts (id, display_name, self_profile_id) values (uid, app.clean(p_display_name), o.profile_id);
    perform app.give_profile(o.profile_id, o.from_account, uid, o.keep_sender);
    update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
    perform app.audit(uid, 'account.created', o.profile_id);
    return api.me();
  end if;

  insert into app.accounts (id, display_name) values (uid, app.clean(p_display_name));
  insert into app.profiles (name, created_by) values (full_name, uid) returning id into pid;
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (pid, uid, 'owner', uid);
  update app.accounts set self_profile_id = pid where id = uid;
  perform app.audit(uid, 'account.created', pid);
  return api.me();
end $$;

-- ---------------------------------------------------------------------------
-- Requests: asking for a profile
-- ---------------------------------------------------------------------------

-- Ask the owner for a profile you can see in a story: "this is me" or "let me
-- help look after them". Someone who can't see the person gets "not available",
-- the same as for a profile that doesn't exist.
create function api.request_profile(p_profile uuid, p_kind text, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  rid uuid;
begin
  if not exists (
    select 1 from app.story_people sp
    where sp.profile_id = p_profile and app.story_access(me, sp.story_id) is not null
  ) then
    perform app.not_found('This person isn''t available.');
  end if;
  if app.role_for(me, p_profile) is not null then perform app.invalid('You already look after them.'); end if;
  if p_kind not in ('claim', 'manage') then perform app.invalid('Choose what you''re asking for.'); end if;
  if p_kind = 'claim' and exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('That profile already belongs to someone.');
  end if;
  if char_length(app.clean(p_note)) > 200 then perform app.invalid('That note is too long.'); end if;
  if exists (select 1 from app.profile_requests where profile_id = p_profile and from_account = me and status = 'pending') then
    perform app.invalid('You''ve already asked. They haven''t answered yet.');
  end if;
  insert into app.profile_requests (profile_id, from_account, kind, note)
  values (p_profile, me, p_kind, app.clean(p_note)) returning id into rid;
  perform app.audit(me, 'profile.requested', p_profile);
  return rid;
end $$;

create function api.withdraw_request(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  update app.profile_requests set status = 'withdrawn', decided_at = now()
  where id = p_request and from_account = me and status = 'pending';
  if not found then perform app.not_found('This request isn''t available.'); end if;
end $$;

-- The owner answers. Approving "this is me" gives them the profile as their
-- own; approving "let me help" makes them a manager.
create function api.respond_request(p_request uuid, p_approve boolean, p_keep_me boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  r app.profile_requests;
begin
  select * into r from app.profile_requests where id = p_request for update;
  if r.id is null or app.role_for(me, r.profile_id) is distinct from 'owner' then
    perform app.not_found('This request isn''t available.');
  end if;
  if r.status <> 'pending' then perform app.invalid('This request has been answered.'); end if;
  if p_approve then
    if r.kind = 'claim' then
      perform app.adopt_self(r.from_account, r.profile_id);
      perform app.give_profile(r.profile_id, me, r.from_account, coalesce(p_keep_me, true));
    elsif app.role_for(r.from_account, r.profile_id) is null then
      insert into app.profile_access (profile_id, account_id, role, granted_by) values (r.profile_id, r.from_account, 'manager', me);
      perform app.audit(me, 'access.granted', r.profile_id, null, r.from_account);
    end if;
  end if;
  update app.profile_requests
  set status = case when p_approve then 'approved' else 'declined' end, decided_at = now(), decided_by = me
  where id = r.id;
end $$;

-- ---------------------------------------------------------------------------
-- What's waiting: offers to me, requests to me, and my own requests
-- ---------------------------------------------------------------------------

-- Works before onboarding too, so a new user can see "this is you" offers.
create function api.waiting() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  has_account boolean := exists (select 1 from app.accounts where id = uid);
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  return jsonb_build_object(
    'offers', coalesce((
      select jsonb_agg(app.offer_json(o) order by o.created_at)
      from app.profile_offers o
      where o.to_email = app.my_email() and o.status = 'pending' and o.expires_at > now()
        and app.role_for(o.from_account, o.profile_id) = 'owner'
    ), '[]'::jsonb),
    'requests', case when has_account then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'kind', r.kind,
        'profileId', r.profile_id,
        'profileName', app.display_name(uid, r.profile_id),
        'fromName', app.account_name(r.from_account),
        'note', r.note,
        'createdAt', r.created_at
      ) order by r.created_at)
      from app.profile_requests r
      where r.status = 'pending' and app.role_for(uid, r.profile_id) = 'owner'
    ), '[]'::jsonb) else '[]'::jsonb end,
    'myRequests', case when has_account then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'kind', r.kind, 'profileId', r.profile_id, 'status', r.status, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from app.profile_requests r
      where r.from_account = uid and (r.status = 'pending' or r.decided_at > now() - interval '30 days')
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- The owner sees the live offer on a profile, to show or cancel it.
create or replace function api.get_profile(p_profile uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null then perform app.not_found('This person isn''t available.'); end if;
  return app.profile_json(me, p_profile) || jsonb_build_object(
    'owner', (
      select jsonb_build_object('id', pa.account_id, 'displayName', app.account_name(pa.account_id))
      from app.profile_access pa where pa.profile_id = p_profile and pa.role = 'owner'
    ),
    'managers', coalesce((
      select jsonb_agg(jsonb_build_object('id', pa.account_id, 'displayName', app.account_name(pa.account_id))
        order by pa.granted_at)
      from app.profile_access pa where pa.profile_id = p_profile and pa.role = 'manager'
    ), '[]'::jsonb),
    'pendingOffer', case when app.role_for(me, p_profile) = 'owner' then (
      select jsonb_build_object('id', o.id, 'email', o.to_email, 'kind', o.kind, 'keepSender', o.keep_sender, 'expiresAt', o.expires_at)
      from app.profile_offers o
      where o.profile_id = p_profile and o.status = 'pending' and o.expires_at > now()
    ) end
  );
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

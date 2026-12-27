-- Round 5, batch 1A: who is signing in, and what an invitation does
-- (SEC-1, NEW-3, REL-7, NEW-11, REL-9).
--
-- * The app signs people in with emailed codes only, but Auth also has a
--   password door. A page can be waiting for an email address, so an address
--   counts only once it is confirmed, and only in a session opened with a
--   code: app.signed_in_by_code reads the token's "amr" claim, which Auth
--   signs and always sets. This holds even if the Auth settings are wrong.
-- * app.live_offer_for_me compared with <>, which is null, and so skipped the
--   refusal, for anyone without an email here (a closing account until now;
--   an unconfirmed one too from now on). Any offer id was then accepted. It
--   compares with "is distinct from".
-- * A page named only by what the sender calls someone takes that person's own
--   name when they claim it at sign-up. Offers say so (nameIsNickname).
-- * Accepting the same invite again returns the story to the person who used
--   it, if they can still read it.
-- * "Not in the future" allows today anywhere on earth.
--
-- Copied from, and otherwise the same as:
--   app.current_account, api.cancel_account_closure  20261213030101_closure_hardening.sql
--   app.my_email, api.me                             20261213010300_account_closure.sql
--   app.live_offer_for_me, api.complete_onboarding   20261212000200_offers_and_paging.sql
--   app.offer_json                                   20261213030102_authorship.sql
--   api.accept_story_invite                          20261212060100_memory_fixes.sql
--   api.accept_story_invite_code                     20261213030103_invite_code.sql
--   app.validate_occurred                            20261212050600_optional_date.sql
--   api.waiting                                      20261212050700_closed_requests.sql

-- ---------------------------------------------------------------------------
-- Only an emailed code proves an address (SEC-1)
-- ---------------------------------------------------------------------------

-- Was this session opened with an emailed code? A token without the claim
-- passes: Auth always sets it, and a caller can't change a signed token.
create function app.signed_in_by_code() returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when not coalesce(auth.jwt() ? 'amr', false) then true
    when jsonb_typeof(auth.jwt() -> 'amr') <> 'array' then false
    else exists (select 1 from jsonb_array_elements(auth.jwt() -> 'amr') m where m ->> 'method' = 'otp')
  end
$$;

create or replace function app.current_account() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not app.signed_in_by_code() then perform app.deny('Sign in with the code from your email.'); end if;
  if not exists (select 1 from app.accounts where id = uid) then
    perform app.deny('Finish setting up your account first.');
  end if;
  if exists (select 1 from app.accounts where id = uid and closing_at is not null) then
    raise exception 'Your account is set to close. Keep it to carry on.'
      using errcode = '42501', hint = 'account_closing';
  end if;
  return uid;
end $$;

-- Null unless the address is confirmed and this session was opened with a code.
create or replace function app.my_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and app.signed_in_by_code()
    and not exists (select 1 from app.accounts a where a.id = u.id and a.closing_at is not null)
$$;

-- Null (as before setting up) for a session not opened with a code.
create or replace function api.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id,
    'displayName', a.display_name,
    'selfProfileId', a.self_profile_id,
    'email', u.email,
    'closesAfter', a.closes_after
  )
  from app.accounts a join auth.users u on u.id = a.id
  where a.id = auth.uid() and app.signed_in_by_code()
$$;

create or replace function api.cancel_account_closure() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not app.signed_in_by_code() then perform app.deny('Sign in with the code from your email.'); end if;
  update app.accounts set closing_at = null, closes_after = null, erase_self_on_close = false
  where id = uid and closing_at is not null;
  if not found then perform app.invalid('Your account isn''t set to close.'); end if;
  perform app.audit(uid, 'account.closing_cancelled');
end $$;

-- Doesn't go through app.current_account (someone with no account yet has
-- offers), so it makes the check itself. Whatever replaces it must keep that
-- line; identity.test.sql fails without it.
create or replace function api.waiting() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  has_account boolean := exists (select 1 from app.accounts where id = uid);
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not app.signed_in_by_code() then perform app.deny('Sign in with the code from your email.'); end if;
  return jsonb_build_object(
    'offers', coalesce((
      select jsonb_agg(app.offer_json(o) order by o.created_at)
      from app.profile_offers o
      where o.to_email = app.my_email() and app.offer_is_live(o)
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
        'id', r.id, 'kind', r.kind, 'profileId', r.profile_id, 'profileName', r.profile_name,
        'status', r.status, -- Only that it is closed, never why: the asker may not know the person died.
        'closedReason', case when r.closed_reason is not null then 'closed' end, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from app.profile_requests r
      where r.from_account = uid and (r.status = 'pending' or r.decided_at > now() - interval '30 days')
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- "is distinct from", not <>: with no email here the answer must be no.
create or replace function app.live_offer_for_me(p_offer uuid) returns app.profile_offers
language plpgsql security definer set search_path = '' as $$
declare o app.profile_offers;
begin
  select * into o from app.profile_offers where id = p_offer for update;
  if o.id is null or o.to_email is distinct from app.my_email() then perform app.not_found('This offer isn''t available.'); end if;
  if not app.offer_is_live(o) then perform app.invalid('This offer has ended.'); end if;
  return o;
end $$;

-- ---------------------------------------------------------------------------
-- The name on a claimed page (NEW-3)
-- ---------------------------------------------------------------------------

-- Is the page's name only what this account calls the person?
create function app.page_name_is_label_of(p_profile uuid, p_account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.profiles p
    join app.relationship_labels l on l.profile_id = p.id and l.account_id = p_account
    where p.id = p_profile and lower(l.label) = lower(p.name)
  )
$$;

create or replace function app.offer_json(o app.profile_offers) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id,
    'kind', o.kind,
    'profileId', o.profile_id,
    'profileName', (select name from app.profiles where id = o.profile_id),
    'nameIsNickname', app.page_name_is_label_of(o.profile_id, o.from_account),
    -- Then the note on the page they have now can't come with them (app.finish_adoption).
    'pageHasNote', exists (select 1 from app.profiles where id = o.profile_id and bio <> ''),
    'fromName', app.account_name(o.from_account),
    'keepSender', o.keep_sender,
    'storyCount', (select count(*) from app.story_people where profile_id = o.profile_id),
    'expiresAt', o.expires_at,
    'selfHasStories', o.kind = 'claim' and exists (
      select 1 from app.accounts a
      where a.id = auth.uid() and a.self_profile_id is not null and (
        app.has_stories_to_join(a.self_profile_id)
        or exists (select 1 from app.profile_access pa where pa.profile_id = a.self_profile_id and pa.account_id <> a.id)
      )
    )
  )
$$;

create or replace function api.complete_onboarding(p_display_name text, p_full_name text default null, p_claim_offer uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  pid uuid;
  full_name text := coalesce(nullif(app.clean(p_full_name), ''), app.clean(p_display_name));
  o app.profile_offers;
  new_name text;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not app.signed_in_by_code()
     or not exists (select 1 from auth.users where id = uid and email_confirmed_at is not null) then
    perform app.deny('Sign in with the code from your email.');
  end if;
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
    -- The name they give for the page; else their own name if the page only has
    -- what the sender calls them; else no change. Worked out before
    -- app.give_profile, which can delete the sender's label.
    new_name := coalesce(nullif(app.clean(p_full_name), ''),
      case when app.page_name_is_label_of(o.profile_id, o.from_account) then app.clean(p_display_name) end);
    insert into app.accounts (id, display_name, self_profile_id) values (uid, app.clean(p_display_name), o.profile_id);
    update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
    perform app.give_profile(o.profile_id, o.from_account, uid, o.keep_sender);
    update app.profiles set name = new_name where id = o.profile_id and name is distinct from new_name and new_name is not null;
    if found then perform app.audit(uid, 'profile.updated', o.profile_id); end if;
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
-- Accepting an invite again (REL-7, NEW-11)
-- ---------------------------------------------------------------------------

create or replace function api.accept_story_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_self uuid;
  inv app.story_invites;
  s app.stories;
  neutral constant text := 'This invite link has expired or was already used.';
begin
  select * into inv from app.story_invites where token_hash = app.invite_hash(p_token) for update;
  -- The answer to an earlier try may have been lost: the person who used this
  -- link gets the story again, as long as they can still read it.
  if inv.accepted_by = me and app.story_access(me, inv.story_id) is not null then return inv.story_id; end if;
  if inv.id is null or inv.revoked or inv.accepted_at is not null or inv.expires_at <= now() or inv.created_by is null then
    perform app.invalid(neutral);
  end if;
  select * into s from app.stories where id = inv.story_id for update;
  if s.id is null or s.is_deleted or s.is_memory then perform app.invalid(neutral); end if;
  -- The maker must still be allowed to share it today.
  if app.role_for(inv.created_by, (app.latest_content(s.id)).teller_profile_id) is null then
    perform app.invalid(neutral);
  end if;

  if app.story_access(me, s.id) is not null then return s.id; end if;

  select self_profile_id into my_self from app.accounts where id = me;
  if my_self is null then perform app.invalid(neutral); end if;

  insert into app.story_audience (story_id, profile_id, added_by) values (s.id, my_self, inv.created_by);
  update app.story_invites set accepted_by = me, accepted_at = now() where id = inv.id;
  insert into app.connections (account_a, account_b, via_story)
  values (least(me, inv.created_by), greatest(me, inv.created_by), s.id)
  on conflict do nothing;
  perform app.audit(inv.created_by, 'story.shared', my_self, s.id, me);
  perform app.audit(me, 'story.invite_accepted', my_self, s.id, inv.created_by);
  return s.id;
end $$;

create or replace function api.accept_story_invite_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_self uuid;
  inv app.story_invites;
  s app.stories;
  neutral constant text := 'That code didn''t work. Check it, or ask whoever sent it for a new one.';
begin
  -- One try at a time per account, so parallel tries can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended('invite_code:' || me::text, 0));
  delete from app.invite_code_tries where account_id = me and tried_at < now() - interval '1 day';
  if (select count(*) from app.invite_code_tries where account_id = me and tried_at > now() - interval '1 hour') >= 10 then
    perform app.invalid('Too many tries for now. Wait an hour, then try the code again.');
  end if;

  if length(app.invite_code_normal(p_code)) = 8 then
    select * into inv from app.story_invites where code_hash = app.invite_code_hash(p_code) for update;
  end if;
  -- As for a link: the person who used this code gets the story again, as long
  -- as they can still read it. Not a wrong try.
  if inv.accepted_by = me and app.story_access(me, inv.story_id) is not null then
    return jsonb_build_object('storyId', inv.story_id);
  end if;
  if inv.id is not null and not inv.revoked and inv.accepted_at is null and inv.expires_at > now()
     and inv.created_by is not null then
    select * into s from app.stories where id = inv.story_id for update;
    if s.id is not null and (s.is_deleted or s.is_memory) then
      s := null;
    end if;
    -- The maker must still be allowed to share it today.
    if s.id is not null then
      if app.role_for(inv.created_by, (app.latest_content(s.id)).teller_profile_id) is null then
        s := null;
      end if;
    end if;
  end if;
  if s.id is null then
    insert into app.invite_code_tries (account_id) values (me);
    return jsonb_build_object('refused', neutral);
  end if;

  if app.story_access(me, s.id) is not null then return jsonb_build_object('storyId', s.id); end if;

  select self_profile_id into my_self from app.accounts where id = me;
  if my_self is null then
    insert into app.invite_code_tries (account_id) values (me);
    return jsonb_build_object('refused', neutral);
  end if;

  insert into app.story_audience (story_id, profile_id, added_by) values (s.id, my_self, inv.created_by);
  update app.story_invites set accepted_by = me, accepted_at = now() where id = inv.id;
  insert into app.connections (account_a, account_b, via_story)
  values (least(me, inv.created_by), greatest(me, inv.created_by), s.id)
  on conflict do nothing;
  perform app.audit(inv.created_by, 'story.shared', my_self, s.id, me);
  perform app.audit(me, 'story.invite_accepted', my_self, s.id, inv.created_by);
  return jsonb_build_object('storyId', s.id);
end $$;

-- ---------------------------------------------------------------------------
-- Today, wherever the writer is (REL-9)
-- ---------------------------------------------------------------------------

create or replace function app.validate_occurred(o jsonb) returns void
language plpgsql stable set search_path = '' as $$
declare
  -- The latest date anywhere on earth. The phone checks its own date exactly.
  latest date := (now() at time zone 'Pacific/Kiritimati')::date;
  today int := extract(year from latest)::int * 10000
    + extract(month from latest)::int * 100 + extract(day from latest)::int;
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

revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.finish_account_closures() to service_role;
revoke execute on function api.me(), api.waiting(), api.cancel_account_closure(), api.complete_onboarding(text, text, uuid),
  api.accept_story_invite(text), api.accept_story_invite_code(text) from public, anon;
grant execute on function api.me(), api.waiting(), api.cancel_account_closure(), api.complete_onboarding(text, text, uuid),
  api.accept_story_invite(text), api.accept_story_invite_code(text) to authenticated;

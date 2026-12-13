-- Helping and handing over are offers the other person accepts (audit
-- 2026-12-12: FN-12, FN-16, ACT-12; owner decisions accepted 2026-12-12).
--
-- FN-12: api.grant_manager and api.transfer_ownership used to change roles at
-- once, with no say from the person given them, while handing over by offer
-- (2026-11-26) already waited for a yes. Now:
--   * api.grant_manager(profile, email) leaves a pending offer of the new kind
--     'manager' ("help look after them"). Nothing changes until the person who
--     uses that email accepts it under Waiting. The answer is the same whether
--     or not that email has an account yet (decision 1), which also ends the
--     "No Stories account uses that email yet" reply. Only an email that
--     already belongs to someone on this page is refused, with a sentence; the
--     owner already sees those people listed.
--   * api.transfer_ownership(profile, account | email) leaves a pending 'owner'
--     offer through api.offer_profile. Like the old transfer, the sender steps
--     away when it is accepted (keep_sender false). When the owner chose
--     someone by account (an existing helper), the offer remembers that
--     account, and the owner is shown their name, never their email.
--   * A profile may have one pending "it's you" / "look after them" offer (as
--     before) and, alongside it, one pending "help" offer per email.
--   * Accepting a 'manager' offer adds the account as a manager (audited as
--     access.granted by the owner who offered it, to the account).
--   * api.get_profile returns the owner's pending "help" offers as
--     pendingHelpers, so the page can show them with Cancel (api.cancel_offer
--     already works for any offer the caller owns).
--
-- FN-16: approving a "let me help" request from someone who already helps (or
-- owns) is refused with a sentence. Such requests are closed whenever the
-- asker gains a role (accepting a help offer, or becoming the owner), and the
-- ones left pending before this migration are closed here, so the refusal is
-- only met in a race.
--
-- ACT-12: an offer saying "this is you" can't be accepted by an account whose
-- own profile already has stories (merging is not built, decision 2 interim).
-- api.waiting's offers now say so (selfHasStories), so the app can say it
-- plainly instead of offering a button certain to fail. The server refusal in
-- app.adopt_self is unchanged.

-- ---------------------------------------------------------------------------
-- Offers to help
-- ---------------------------------------------------------------------------

alter table app.profile_offers drop constraint profile_offers_kind_check;
alter table app.profile_offers add constraint profile_offers_kind_check check (kind in ('claim', 'owner', 'manager'));
-- The account the owner picked by name, if they did; then that name is shown
-- to the owner instead of the account's email.
alter table app.profile_offers add column to_account uuid references app.accounts (id) on delete cascade;

drop index app.profile_offers_one_pending;
create unique index profile_offers_one_pending on app.profile_offers (profile_id)
  where status = 'pending' and kind in ('claim', 'owner');
create unique index profile_offers_one_pending_helper on app.profile_offers (profile_id, to_email)
  where status = 'pending' and kind = 'manager';

-- Who an offer is for, as its sender may see it: the email they typed, or the
-- name of the account they picked.
create function app.offer_who(o app.profile_offers) returns text
language sql stable security definer set search_path = '' as $$
  select case when o.to_account is not null then app.account_name(o.to_account) else o.to_email end
$$;

create function app.sent_offer_json(o app.profile_offers) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'email', app.offer_who(o), 'kind', o.kind, 'keepSender', o.keep_sender,
    'expiresAt', o.expires_at, 'toAccount', o.to_account is not null)
$$;

-- Requests from an account that now has a role on the profile have been
-- answered by that role. "Let me help" is approved; "this is me" is approved
-- only if the profile is now their own, else closed without an answer.
create function app.close_requests_of(p_profile uuid, p_account uuid, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update app.profile_requests r
  set status = case
        when r.kind = 'manage' or exists (select 1 from app.accounts a where a.id = p_account and a.self_profile_id = p_profile)
        then 'approved' else 'withdrawn' end,
      decided_at = now(), decided_by = p_by
  where r.profile_id = p_profile and r.from_account = p_account and r.status = 'pending';
end $$;

-- As 20261212000200_offers_and_paging.sql, and the new owner's own requests
-- for the profile are closed.
create or replace function app.give_profile(p_profile uuid, p_from uuid, p_to uuid, p_keep_sender boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from app.profile_access where profile_id = p_profile for update;
  perform app.end_pending_offers(p_profile, p_from);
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
  perform app.close_requests_of(p_profile, p_to, p_from);
  perform app.audit(p_from, 'ownership.transferred', p_profile, null, p_to);
end $$;

-- As 20261126020000_offers_and_requests.sql, except that a new "it's you" /
-- "look after them" offer replaces only the previous one of those, never a
-- pending "help" offer, and the replaced offer is audited as
-- profile.offer_cancelled, like any other offer that ends early.
create or replace function api.offer_profile(p_profile uuid, p_email text, p_kind text, p_keep_me boolean default true) returns jsonb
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
  where profile_id = p_profile and status = 'pending' and kind in ('claim', 'owner');
  if found then perform app.audit(me, 'profile.offer_cancelled', p_profile); end if;
  insert into app.profile_offers (profile_id, from_account, to_email, kind, keep_sender)
  values (p_profile, me, email, p_kind, coalesce(p_keep_me, true))
  returning * into o;
  perform app.audit(me, 'profile.offered', p_profile);
  return jsonb_build_object('id', o.id, 'email', o.to_email, 'kind', o.kind, 'keepSender', o.keep_sender, 'expiresAt', o.expires_at);
end $$;

-- Ask whoever uses this email to help look after the profile. Nothing changes
-- until they accept.
create or replace function api.grant_manager(p_profile uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  email text := app.clean_email(p_email);
  target uuid;
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can add managers.'); end if;
  if email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform app.invalid('Enter an email address.'); end if;
  if email = app.my_email() then perform app.invalid('That''s your own email.'); end if;
  target := app.account_by_email(email);
  if target is not null and app.role_for(target, p_profile) is not null then
    perform app.invalid('They already help look after ' || app.display_name(me, p_profile) || '.');
  end if;
  -- Asking again starts a fresh offer.
  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and kind = 'manager' and to_email = email and status = 'pending';
  insert into app.profile_offers (profile_id, from_account, to_email, kind, keep_sender)
  values (p_profile, me, email, 'manager', true);
  perform app.audit(me, 'access.offered', p_profile);
end $$;

-- Offer the profile to someone to look after in your place: an existing
-- account (usually a helper, picked by name) or an email. Nothing changes
-- until they accept; then the sender steps away, as a transfer always did.
create or replace function api.transfer_ownership(p_profile uuid, p_account uuid default null, p_email text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  email text;
  sent jsonb;
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can transfer.'); end if;
  if p_account is not null then
    if p_account = me then perform app.invalid('You already look after this page.'); end if;
    select lower(u.email) into email from app.accounts a join auth.users u on u.id = a.id where a.id = p_account;
    if email is null then perform app.invalid('That person isn''t available.'); end if;
  else
    email := app.clean_email(p_email);
    if email = app.my_email() then perform app.invalid('You already look after this page.'); end if;
  end if;
  sent := api.offer_profile(p_profile, email, 'owner', false);
  if p_account is not null then
    update app.profile_offers set to_account = p_account where id = (sent ->> 'id')::uuid;
  end if;
end $$;

-- As 20261212010000_decline_offer_before_onboarding.sql, plus "help" offers.
create or replace function api.respond_offer(p_offer uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  me uuid;
  o app.profile_offers;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if p_accept then me := app.current_account(); end if;
  o := app.live_offer_for_me(p_offer);
  if not p_accept then
    update app.profile_offers set status = 'declined', decided_at = now() where id = o.id;
    perform app.audit(uid, 'profile.offer_declined', o.profile_id);
    return;
  end if;
  update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
  if o.kind = 'manager' then
    perform 1 from app.profile_access where profile_id = o.profile_id for update;
    if app.role_for(me, o.profile_id) is null then
      insert into app.profile_access (profile_id, account_id, role, granted_by) values (o.profile_id, me, 'manager', o.from_account);
      perform app.audit(o.from_account, 'access.granted', o.profile_id, null, me);
    end if;
    perform app.close_requests_of(o.profile_id, me, o.from_account);
    return;
  end if;
  if o.kind = 'claim' then perform app.adopt_self(me, o.profile_id); end if;
  perform app.give_profile(o.profile_id, o.from_account, me, o.keep_sender);
end $$;

-- An offer as its recipient sees it. selfHasStories: for "this is you", the
-- caller's own profile already has stories or other people, so saying yes
-- would be refused (merging two profiles is not built).
create or replace function app.offer_json(o app.profile_offers) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id,
    'kind', o.kind,
    'profileId', o.profile_id,
    'profileName', (select name from app.profiles where id = o.profile_id),
    'fromName', app.account_name(o.from_account),
    'keepSender', o.keep_sender,
    'storyCount', (select count(*) from app.story_people where profile_id = o.profile_id),
    'expiresAt', o.expires_at,
    'selfHasStories', o.kind = 'claim' and exists (
      select 1 from app.accounts a
      where a.id = auth.uid() and a.self_profile_id is not null and (
        exists (select 1 from app.story_involvement i where i.profile_id = a.self_profile_id)
        or exists (select 1 from app.profile_access pa where pa.profile_id = a.self_profile_id and pa.account_id <> a.id)
      )
    )
  )
$$;

-- ---------------------------------------------------------------------------
-- Requests
-- ---------------------------------------------------------------------------

-- As 20261126020000_offers_and_requests.sql, except that "let me help" from
-- someone who already has a role is refused with a sentence.
create or replace function api.respond_request(p_request uuid, p_approve boolean, p_keep_me boolean default true) returns void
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
    elsif app.role_for(r.from_account, r.profile_id) is not null then
      perform app.invalid('They already help look after ' || app.display_name(me, r.profile_id) || '.');
    else
      insert into app.profile_access (profile_id, account_id, role, granted_by) values (r.profile_id, r.from_account, 'manager', me);
      perform app.audit(me, 'access.granted', r.profile_id, null, r.from_account);
    end if;
  end if;
  update app.profile_requests
  set status = case when p_approve then 'approved' else 'declined' end, decided_at = now(), decided_by = me
  where id = r.id;
end $$;

-- "Let me help" requests left pending by someone who already has a role.
update app.profile_requests r
set status = 'approved', decided_at = now()
where r.status = 'pending' and r.kind = 'manage' and app.role_for(r.from_account, r.profile_id) is not null;

-- ---------------------------------------------------------------------------
-- The person's page
-- ---------------------------------------------------------------------------

-- As 20261212030100_names_and_refusals.sql, except: pendingOffer is the
-- "it's you" / "look after them" offer only; pendingHelpers lists the owner's
-- pending "help" offers; and an offer made to an account picked by name shows
-- that name, not the account's email.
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
      select app.sent_offer_json(o)
      from app.profile_offers o
      where o.profile_id = p_profile and o.kind in ('claim', 'owner') and o.from_account = me and app.offer_is_live(o)
    ) end,
    'pendingHelpers', case when app.role_for(me, p_profile) = 'owner' then coalesce((
      select jsonb_agg(app.sent_offer_json(o) order by o.created_at)
      from app.profile_offers o
      where o.profile_id = p_profile and o.kind = 'manager' and o.from_account = me and app.offer_is_live(o)
    ), '[]'::jsonb) else '[]'::jsonb end,
    'lastOfferAnswer', case when app.role_for(me, p_profile) = 'owner' then (
      -- Only if no other offer on this profile came at the same time or later.
      select jsonb_build_object('kind', o.kind, 'who', app.offer_who(o), 'decidedAt', o.decided_at)
      from app.profile_offers o
      where o.profile_id = p_profile
        and o.from_account = me and o.status = 'declined' and o.decided_at > now() - interval '30 days'
        and not exists (
          select 1 from app.profile_offers x
          where x.profile_id = p_profile and x.id <> o.id and x.created_at >= o.created_at
        )
      order by o.decided_at desc
      limit 1
    ) end
  );
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

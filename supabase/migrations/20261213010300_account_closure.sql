-- Closing an account (US-SELF-07, audit JOY-04; owner decisions 2026-12-13,
-- docs/decisions.md "Closing an account").
--
-- * Stories they wrote stay with the people in them. Nothing about a story's
--   people or audience changes; the saved teller_display stays on each version.
-- * Pages they look after: a page they own with at least one helper passes,
--   when the account closes, to the helper who has helped longest (earliest
--   grant), audited as ownership.transferred. A page they own with no helper
--   (their own page included) blocks closing until it is handed over, gets a
--   helper, or is erased with api.erase_page. Helper roles they hold
--   elsewhere simply end.
-- * Timing: api.request_account_closure sets closing_at and closes_after
--   (14 days). While closing the account can do nothing but keep the account
--   (api.cancel_account_closure) or sign out: app.current_account refuses it.
--   Others see "Someone" for its name and the saved teller name in stories;
--   it is left out of connections; it receives no offers (app.my_email is
--   null for it, so api.waiting shows none and none can be accepted); its
--   pending offers and requests end at once, without a refusal.
-- * app.finish_account_closures (pg_cron, daily; never callable by app users)
--   erases accounts past closes_after: the hand-off again, then access,
--   labels, connections, its unused invite links, the account row and the
--   login (auth.users). Audited as account.closed with no actor or target.
--   Nothing here touches backups.

alter table app.accounts
  add column closing_at timestamptz,
  add column closes_after timestamptz,
  add constraint accounts_closing_check check ((closing_at is null) = (closes_after is null));
create index accounts_closes_after on app.accounts (closes_after) where closes_after is not null;

-- A request can now also close because the page's owner left or the page was erased.
alter table app.profile_requests drop constraint profile_requests_closed_reason_check;
alter table app.profile_requests add constraint profile_requests_closed_reason_check
  check (closed_reason is null or closed_reason in ('remembered', 'closed'));

-- ---------------------------------------------------------------------------
-- A closing account is quiet
-- ---------------------------------------------------------------------------

-- As 20261031000000_core_schema.sql, and a closing account can't act.
create or replace function app.current_account() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not exists (select 1 from app.accounts where id = uid) then
    perform app.deny('Finish setting up your account first.');
  end if;
  if exists (select 1 from app.accounts where id = uid and closing_at is not null) then
    perform app.deny('Your account is set to close. Keep it to carry on.');
  end if;
  return uid;
end $$;

-- As 20261126020000_offers_and_requests.sql, except that a closing account
-- has no email to receive offers at.
create or replace function app.my_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u
  where u.id = auth.uid()
    and not exists (select 1 from app.accounts a where a.id = u.id and a.closing_at is not null)
$$;

-- As 20261031000000_core_schema.sql, except that a closing account's name isn't shown.
create or replace function app.account_name(p_account uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when closing_at is null then display_name else 'Someone' end
  from app.accounts where id = p_account
$$;

-- As 20261126030000_names_are_nicknames.sql, except that the own page of a
-- closing account shows, to anyone who doesn't look after it, the name the
-- story saved for its teller (or the writer's text for a mention).
create or replace function app.visible_name(p_viewer uuid, p_profile uuid, p_body text, p_teller_text text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select label from app.relationship_labels where account_id = p_viewer and profile_id = p_profile),
    case
      when exists (select 1 from app.accounts a where a.self_profile_id = p_profile and a.closing_at is not null)
        and app.role_for(p_viewer, p_profile) is null
      then coalesce(
        p_teller_text,
        (regexp_match(coalesce(p_body, ''), '@\[([^\]\n]+)\]\(p:' || p_profile::text || '\)'))[1])
      else (select name from app.profiles where id = p_profile)
    end,
    'Someone'
  )
$$;

-- As 20261212050100_story_invites.sql, leaving out closing accounts.
create or replace function api.list_connections() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'accountId', o.id,
      'displayName', o.display_name,
      'selfProfileId', o.self_profile_id,
      'connectedAt', c.made_at
    ) order by c.made_at, o.id)
    from app.connections c
    join app.accounts o on o.id = case when c.account_a = me then c.account_b else c.account_a end
    where me in (c.account_a, c.account_b) and o.closing_at is null
  ), '[]'::jsonb);
end $$;

-- As 20261031000100_api.sql, plus closesAfter (null unless set to close).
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
  where a.id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- Pages that need a home
-- ---------------------------------------------------------------------------

-- Pages the account owns that nobody else (not closing) helps look after.
create function app.pages_needing_home(p_account uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select pa.profile_id from app.profile_access pa
  where pa.account_id = p_account and pa.role = 'owner'
    and not exists (
      select 1 from app.profile_access h
      join app.accounts ha on ha.id = h.account_id
      where h.profile_id = pa.profile_id and h.account_id <> p_account and ha.closing_at is null
    )
$$;

-- End what is waiting to or from an account, without a refusal: its offers
-- (sent, or to its email), its own requests, and requests to pages it owns.
create function app.end_closing_ties(p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare email text := (select lower(u.email) from auth.users u where u.id = p_account);
begin
  update app.profile_offers set status = 'cancelled', decided_at = now()
  where status = 'pending' and (from_account = p_account or to_account = p_account or to_email = email);
  update app.profile_requests set status = 'withdrawn', decided_at = now()
  where status = 'pending' and from_account = p_account;
  update app.profile_requests r set status = 'declined', decided_at = now(), closed_reason = 'closed'
  where r.status = 'pending' and app.role_for(p_account, r.profile_id) = 'owner';
end $$;

-- What closing needs from me: the pages that still need a home.
create function api.account_closure() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return jsonb_build_object('needsHome', coalesce((
    select jsonb_agg(jsonb_build_object(
      'profileId', p.id,
      'name', app.display_name(me, p.id),
      'isSelf', exists (select 1 from app.accounts a where a.id = me and a.self_profile_id = p.id),
      'offerPending', exists (
        select 1 from app.profile_offers o
        where o.profile_id = p.id and o.from_account = me and o.kind in ('claim', 'owner') and app.offer_is_live(o))
    ) order by app.display_name(me, p.id), p.id)
    from app.profiles p
    where p.id in (select app.pages_needing_home(me))
  ), '[]'::jsonb));
end $$;

-- Erase a page I alone look after. Stories with it that no one else can see,
-- and that have nobody else in them who is still looked after (apart from my
-- own page), are erased as api.purge_story would. Any other story stays; the
-- page then stays only as a name in those stories, looked after by nobody.
create function api.erase_page(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_role text := app.role_for(me, p_profile);
  my_self uuid := (select self_profile_id from app.accounts where id = me);
  gone uuid[];
  s uuid;
begin
  if my_role is null then perform app.not_found('This person isn''t available.'); end if;
  if my_role <> 'owner' then perform app.deny('Only the person who looks after this page can erase it.'); end if;
  perform 1 from app.profile_access where profile_id = p_profile for update;
  if not exists (select 1 from app.pages_needing_home(me) h where h = p_profile) then
    perform app.invalid('Someone else helps look after this page, so it can''t be erased.');
  end if;

  select coalesce(array_agg(i.story_id), '{}') into gone
  from app.story_involvement i
  where i.profile_id = p_profile
    and not exists (
      select 1 from app.story_people sp join app.profile_access pa on pa.profile_id = sp.profile_id
      where sp.story_id = i.story_id and pa.account_id <> me)
    and not exists (
      select 1 from app.story_audience au join app.profile_access pa on pa.profile_id = au.profile_id
      where au.story_id = i.story_id and pa.account_id <> me)
    and not exists (
      select 1 from app.story_involvement j
      where j.story_id = i.story_id and j.profile_id <> p_profile and j.profile_id is distinct from my_self
        and exists (select 1 from app.profile_access pa where pa.profile_id = j.profile_id));
  foreach s in array gone loop
    delete from app.stories where id = s;
    perform app.audit(me, 'story.purged', null, s);
  end loop;

  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and status = 'pending';
  update app.profile_requests set status = 'declined', decided_at = now(), decided_by = me, closed_reason = 'closed'
  where profile_id = p_profile and status = 'pending';
  update app.accounts set self_profile_id = null where self_profile_id = p_profile;
  if exists (select 1 from app.story_involvement where profile_id = p_profile) then
    delete from app.relationship_labels where profile_id = p_profile;
    delete from app.profile_access where profile_id = p_profile;
    update app.profiles set bio = '' where id = p_profile;
  else
    delete from app.profiles where id = p_profile;
  end if;
  perform app.audit(me, 'profile.erased', p_profile);
end $$;

-- ---------------------------------------------------------------------------
-- Closing, changing your mind, finishing
-- ---------------------------------------------------------------------------

create function api.request_account_closure() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  after timestamptz := now() + interval '14 days';
begin
  perform 1 from app.accounts where id = me for update;
  perform 1 from app.profile_access where account_id = me and role = 'owner' for update;
  if exists (select 1 from app.pages_needing_home(me)) then
    perform app.invalid('Some pages still need a home before your account can close.');
  end if;
  update app.accounts set closing_at = now(), closes_after = after where id = me;
  perform app.end_closing_ties(me);
  perform app.audit(me, 'account.closing');
  return jsonb_build_object('closesAfter', after);
end $$;

-- Keep my account. Works while signed in during the window (before the
-- closure is finished), when every other call is refused.
create function api.cancel_account_closure() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  update app.accounts set closing_at = null, closes_after = null where id = uid and closing_at is not null;
  if not found then perform app.invalid('Your account isn''t set to close.'); end if;
  perform app.audit(uid, 'account.closing_cancelled');
end $$;

-- Erase one account that asked to close. Internal.
create function app.finish_account_closure(p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid;
  heir uuid;
begin
  perform app.end_closing_ties(p_account);
  for p in
    select profile_id from app.profile_access where account_id = p_account and role = 'owner' order by profile_id
  loop
    select h.account_id into heir
    from app.profile_access h join app.accounts ha on ha.id = h.account_id
    where h.profile_id = p and h.role = 'manager' and h.account_id <> p_account and ha.closing_at is null
    order by h.granted_at, h.account_id
    limit 1;
    -- A page whose helpers all left in the meantime stays, looked after by nobody.
    if heir is not null then perform app.give_profile(p, p_account, heir, false); end if;
  end loop;
  update app.story_invites set revoked = true where created_by = p_account and accepted_at is null and not revoked;
  delete from app.connections where p_account in (account_a, account_b);
  delete from app.relationship_labels where account_id = p_account;
  delete from app.profile_access where account_id = p_account;
  delete from app.accounts where id = p_account;
  delete from auth.users where id = p_account;
  perform app.audit(null, 'account.closed');
end $$;

-- Finish every closure past its 14 days. Returns how many. Run by pg_cron
-- daily (below); never callable by app users (no grant on schema app).
create function app.finish_account_closures() returns int
language plpgsql security definer set search_path = '' as $$
declare
  acc uuid;
  n int := 0;
begin
  for acc in
    select id from app.accounts where closes_after <= now() order by closes_after for update skip locked
  loop
    perform app.finish_account_closure(acc);
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
grant usage on schema app to service_role;
grant execute on function app.finish_account_closures() to service_role;
revoke execute on function api.account_closure(), api.erase_page(uuid), api.request_account_closure(),
  api.cancel_account_closure(), api.me(), api.list_connections() from public, anon;
grant execute on function api.account_closure(), api.erase_page(uuid), api.request_account_closure(),
  api.cancel_account_closure(), api.me(), api.list_connections() to authenticated;

-- Daily at 03:30 UTC, where pg_cron is available (it is in the local stack).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('finish-account-closures', '30 3 * * *', 'select app.finish_account_closures()');
  end if;
end $$;

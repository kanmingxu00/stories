-- Closing an account, hardened (feature review 2026-12-13: AC-1, MC-4, AC-2,
-- AC-3, INV-1, CL-5, AC-4, AC-5, CL-2). Follows the owner decisions in
-- docs/decisions.md "Closing an account"; nothing about who can read a story
-- changes.
--
-- * A closing account is invisible to others everywhere: it can't be
--   mentioned as a connection (app.is_connected_self), and an email lookup
--   (app.account_by_email: share_story, grant_manager, offers) answers as for
--   an email with no account.
-- * api.story_invites names people through app.account_name ("Someone" while
--   closing). The account's unused invite links end at once with its other
--   waiting things (app.end_closing_ties), so they get the neutral sentence.
-- * api.erase_page no longer erases your own page. Your own page is erased
--   only as part of the closure: api.request_account_closure(true) lets
--   closing start without a helper for it, and it is erased when the closure
--   finishes (nothing is erased during the 14 days; keeping the account
--   keeps the page).
-- * Erasing a page also removes the name-only pages left with nothing: no
--   story, nobody looking after them, nobody's own page.
-- * The refusal for a closing account carries hint 'account_closing', so the
--   app can tell it from other refusals and show the closing screen.

alter table app.accounts add column erase_self_on_close boolean not null default false;

-- As 20261213010300_account_closure.sql, with a recognisable hint on the
-- closing refusal.
create or replace function app.current_account() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not exists (select 1 from app.accounts where id = uid) then
    perform app.deny('Finish setting up your account first.');
  end if;
  if exists (select 1 from app.accounts where id = uid and closing_at is not null) then
    raise exception 'Your account is set to close. Keep it to carry on.'
      using errcode = '42501', hint = 'account_closing';
  end if;
  return uid;
end $$;

-- As 20261213010200_mention_connections.sql, leaving out closing accounts.
create or replace function app.is_connected_self(p_actor uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from app.connections c
    join app.accounts o on o.id = case when c.account_a = p_actor then c.account_b else c.account_a end
    where p_actor in (c.account_a, c.account_b)
      and o.self_profile_id = p_profile
      and o.closing_at is null
  )
$$;

-- As 20261031000100_api.sql, except that a closing account answers like an
-- email nobody uses.
create or replace function app.account_by_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.id from app.accounts a join auth.users u on u.id = a.id
  where lower(u.email) = lower(btrim(p_email)) and a.closing_at is null
$$;

-- As 20261213010100_manage_invites.sql, naming people with app.account_name.
create or replace function api.story_invites(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.require_story_sharer(me, p_story, 'This story isn''t available.');
  teller uuid := (app.latest_content(p_story)).teller_profile_id;
begin
  return jsonb_build_object(
    'open', case when s.is_deleted or s.is_memory then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'createdAt', i.created_at,
        'expiresAt', i.expires_at,
        'createdByName', app.account_name(i.created_by)
      ) order by i.created_at, i.id)
      from app.story_invites i
      join app.accounts a on a.id = i.created_by
      where i.story_id = p_story
        and not i.revoked
        and i.accepted_at is null
        and i.expires_at > now()
        and a.closing_at is null
        -- The same test accept_story_invite makes: the maker may still share it.
        and app.role_for(i.created_by, teller) is not null
    ), '[]'::jsonb) end,
    'joined', coalesce((
      select jsonb_agg(jsonb_build_object(
        'acceptedByName', app.account_name(i.accepted_by),
        'acceptedAt', i.accepted_at
      ) order by i.accepted_at, i.id)
      from app.story_invites i
      where i.story_id = p_story
        and i.accepted_by is not null
        and i.accepted_at > now() - interval '30 days'
    ), '[]'::jsonb)
  );
end $$;

-- As 20261213010300_account_closure.sql, and the account's unused invite
-- links end too.
create or replace function app.end_closing_ties(p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare email text := (select lower(u.email) from auth.users u where u.id = p_account);
begin
  update app.profile_offers set status = 'cancelled', decided_at = now()
  where status = 'pending' and (from_account = p_account or to_account = p_account or to_email = email);
  update app.profile_requests set status = 'withdrawn', decided_at = now()
  where status = 'pending' and from_account = p_account;
  update app.profile_requests r set status = 'declined', decided_at = now(), closed_reason = 'closed'
  where r.status = 'pending' and app.role_for(p_account, r.profile_id) = 'owner';
  update app.story_invites set revoked = true
  where created_by = p_account and accepted_at is null and not revoked;
end $$;

-- As 20261213010300_account_closure.sql, and a waiting "help look after"
-- offer counts as waiting too.
create or replace function api.account_closure() returns jsonb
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
        where o.profile_id = p.id and o.from_account = me and o.kind in ('claim', 'owner', 'manager') and app.offer_is_live(o))
    ) order by app.display_name(me, p.id), p.id)
    from app.profiles p
    where p.id in (select app.pages_needing_home(me))
  ), '[]'::jsonb));
end $$;

-- The erasing itself, for api.erase_page and for a finished closure. Stories
-- with the page that no one else can see, and that have nobody else in them
-- who is still looked after (apart from the actor's own page), are erased as
-- api.purge_story would. Any other story stays; the page then stays only as a
-- name in those stories, looked after by nobody. Name-only pages that the
-- erased stories leave with nothing (no story, nobody looking after them,
-- nobody's own page) go too.
create function app.erase_page_now(p_actor uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor_self uuid := (select self_profile_id from app.accounts where id = p_actor);
  gone uuid[];
  left_behind uuid[];
  s uuid;
begin
  select coalesce(array_agg(i.story_id), '{}') into gone
  from app.story_involvement i
  where i.profile_id = p_profile
    and not exists (
      select 1 from app.story_people sp join app.profile_access pa on pa.profile_id = sp.profile_id
      where sp.story_id = i.story_id and pa.account_id <> p_actor)
    and not exists (
      select 1 from app.story_audience au join app.profile_access pa on pa.profile_id = au.profile_id
      where au.story_id = i.story_id and pa.account_id <> p_actor)
    and not exists (
      select 1 from app.story_involvement j
      where j.story_id = i.story_id and j.profile_id <> p_profile and j.profile_id is distinct from actor_self
        and exists (select 1 from app.profile_access pa where pa.profile_id = j.profile_id));
  select coalesce(array_agg(distinct j.profile_id), '{}') into left_behind
  from app.story_involvement j
  where j.story_id = any (gone) and j.profile_id <> p_profile;

  foreach s in array gone loop
    delete from app.stories where id = s;
    perform app.audit(p_actor, 'story.purged', null, s);
  end loop;

  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and status = 'pending';
  update app.profile_requests set status = 'declined', decided_at = now(), decided_by = p_actor, closed_reason = 'closed'
  where profile_id = p_profile and status = 'pending';
  update app.accounts set self_profile_id = null where self_profile_id = p_profile;
  if exists (select 1 from app.story_involvement where profile_id = p_profile) then
    delete from app.relationship_labels where profile_id = p_profile;
    delete from app.profile_access where profile_id = p_profile;
    update app.profiles set bio = '' where id = p_profile;
  else
    delete from app.profiles where id = p_profile;
  end if;

  delete from app.profiles p
  where p.id = any (left_behind)
    and not exists (select 1 from app.story_involvement i where i.profile_id = p.id)
    and not exists (select 1 from app.profile_access pa where pa.profile_id = p.id)
    and not exists (select 1 from app.accounts a where a.self_profile_id = p.id);
  perform app.audit(p_actor, 'profile.erased', p_profile);
end $$;

-- As 20261213010300_account_closure.sql, except that your own page can't be
-- erased here: it is erased only when your account closes.
create or replace function api.erase_page(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_role text := app.role_for(me, p_profile);
begin
  if my_role is null then perform app.not_found('This person isn''t available.'); end if;
  if my_role <> 'owner' then perform app.deny('Only the person who looks after this page can erase it.'); end if;
  if exists (select 1 from app.accounts where id = me and self_profile_id = p_profile) then
    perform app.invalid('Your own page is erased only when your account closes.');
  end if;
  perform 1 from app.profile_access where profile_id = p_profile for update;
  if not exists (select 1 from app.pages_needing_home(me) h where h = p_profile) then
    perform app.invalid('Someone else helps look after this page, so it can''t be erased.');
  end if;
  perform app.erase_page_now(me, p_profile);
end $$;

-- As 20261213010300_account_closure.sql, plus p_erase_own_page: with it, your
-- own page doesn't need a home first, and it is erased when the closure
-- finishes (unless you keep your account).
drop function api.request_account_closure();
create function api.request_account_closure(p_erase_own_page boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_self uuid := (select self_profile_id from app.accounts where id = me);
  after timestamptz := now() + interval '14 days';
begin
  perform 1 from app.accounts where id = me for update;
  perform 1 from app.profile_access where account_id = me and role = 'owner' for update;
  if exists (
    select 1 from app.pages_needing_home(me) h
    where not (coalesce(p_erase_own_page, false) and h is not distinct from my_self)
  ) then
    perform app.invalid('Some pages still need a home before your account can close.');
  end if;
  update app.accounts
  set closing_at = now(), closes_after = after, erase_self_on_close = coalesce(p_erase_own_page, false)
  where id = me;
  perform app.end_closing_ties(me);
  perform app.audit(me, 'account.closing');
  return jsonb_build_object('closesAfter', after);
end $$;

-- As 20261213010300_account_closure.sql; keeping the account also keeps its page.
create or replace function api.cancel_account_closure() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  update app.accounts set closing_at = null, closes_after = null, erase_self_on_close = false
  where id = uid and closing_at is not null;
  if not found then perform app.invalid('Your account isn''t set to close.'); end if;
  perform app.audit(uid, 'account.closing_cancelled');
end $$;

-- As 20261213010300_account_closure.sql, and the account's own page, when it
-- asked for that and nobody helps with it, is erased.
create or replace function app.finish_account_closure(p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid;
  heir uuid;
  acc app.accounts := (select a from app.accounts a where a.id = p_account);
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
    if heir is not null then
      perform app.give_profile(p, p_account, heir, false);
    elsif acc.erase_self_on_close and p = acc.self_profile_id then
      perform app.erase_page_now(p_account, p);
    end if;
    -- Any other page whose helpers all left in the meantime stays, looked after by nobody.
  end loop;
  delete from app.connections where p_account in (account_a, account_b);
  delete from app.relationship_labels where account_id = p_account;
  delete from app.profile_access where account_id = p_account;
  delete from app.accounts where id = p_account;
  delete from auth.users where id = p_account;
  perform app.audit(null, 'account.closed');
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.finish_account_closures() to service_role;
revoke execute on function api.request_account_closure(boolean), api.erase_page(uuid), api.account_closure(),
  api.cancel_account_closure(), api.story_invites(uuid) from public, anon;
grant execute on function api.request_account_closure(boolean), api.erase_page(uuid), api.account_closure(),
  api.cancel_account_closure(), api.story_invites(uuid) to authenticated;

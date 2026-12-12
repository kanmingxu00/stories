-- Answers name the person, refusals reach the sender, and marking someone
-- remembered leaves a record of what it closed (audit 2026-12-12 round 2:
-- FN-R2-01, JOY-R2-02, ACT-R2-01, FN-R2-06).
--
-- FN-R2-01 / JOY-R2-02: someone who asked to help look after a person (or
-- said "this is me") usually can't open that person's page, so an answer read
-- "They said no thanks to you helping look after them". A request now keeps
-- the name the asker saw for the person when they asked (what they would see
-- in the story: their own name for them, or the person's name), and
-- api.waiting returns it with the asker's own requests only. Nothing new
-- about the person is revealed: a later rename doesn't reach the asker, and
-- who answered is still not named.
--
-- ACT-R2-01: when "Not me" or "No thanks" refuses an offer, the owner who
-- sent it is told on the person's page. api.get_profile returns
-- lastOfferAnswer only to the owner who sent the offer, only for the latest
-- offer on the profile (a new offer clears it), only if it was declined, and
-- only for 30 days. It names the email the sender typed, nothing else.
--
-- FN-R2-06: api.set_remembered closes pending "this is me" requests and
-- "this is you" offers. Each closed request is now audited as
-- profile.request_declined (with the asker as target), and a closed offer as
-- profile.offer_cancelled, like other decisions on requests and offers.

-- ---------------------------------------------------------------------------
-- The name the asker saw
-- ---------------------------------------------------------------------------

alter table app.profile_requests add column profile_name text;

create function app.remember_asked_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.profile_name := app.display_name(new.from_account, new.profile_id);
  return new;
end $$;

create trigger requests_remember_asked_name
  before insert on app.profile_requests
  for each row execute function app.remember_asked_name();

-- Earlier requests: fill in the name only where the asker can still see the
-- person (in a story they can open, or because they look after them now), so
-- this tells no one anything they can't already see.
update app.profile_requests r
set profile_name = app.display_name(r.from_account, r.profile_id)
where r.profile_name is null
  and (app.role_for(r.from_account, r.profile_id) is not null or exists (
    select 1 from app.story_people sp
    where sp.profile_id = r.profile_id and app.story_access(r.from_account, sp.story_id) is not null
  ));

create or replace function api.waiting() returns jsonb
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
        'status', r.status, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from app.profile_requests r
      where r.from_account = uid and (r.status = 'pending' or r.decided_at > now() - interval '30 days')
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- ---------------------------------------------------------------------------
-- A refused offer, told to the owner who sent it
-- ---------------------------------------------------------------------------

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
      where o.profile_id = p_profile and o.from_account = me and app.offer_is_live(o)
    ) end,
    'lastOfferAnswer', case when app.role_for(me, p_profile) = 'owner' then (
      -- Only if no other offer on this profile came at the same time or later.
      select jsonb_build_object('kind', o.kind, 'who', o.to_email, 'decidedAt', o.decided_at)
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

-- ---------------------------------------------------------------------------
-- Marking someone remembered: audit what it closes
-- ---------------------------------------------------------------------------

create or replace function api.set_remembered(p_profile uuid, p_remembered boolean, p_year int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_role text := app.role_for(me, p_profile);
  closed record;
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
  if found then perform app.audit(me, 'profile.offer_cancelled', p_profile); end if;
  for closed in
    update app.profile_requests set status = 'declined', decided_at = now(), decided_by = me
    where profile_id = p_profile and kind = 'claim' and status = 'pending'
    returning from_account
  loop
    perform app.audit(me, 'profile.request_declined', p_profile, null, closed.from_account);
  end loop;
  perform app.audit(me, 'profile.remembered', p_profile);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.waiting(), api.get_profile(uuid), api.set_remembered(uuid, boolean, int) from public, anon;
grant execute on function api.waiting(), api.get_profile(uuid), api.set_remembered(uuid, boolean, int) to authenticated;

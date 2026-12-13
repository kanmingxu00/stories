-- A request closed because the person was marked remembered reads as closed,
-- not as a refusal (audit 2026-12-12 round 2: FN-R2-06, owner decision).
--
-- api.set_remembered closes pending "this is me" requests. They were stored
-- as 'declined', so the asker read "no thanks", as if someone had refused
-- them. Each request now carries a closed_reason: 'remembered' when marking
-- the person closed it, null otherwise. api.waiting returns it as
-- closedReason with the asker's own requests only, and the app shows
-- "This request is closed." without saying why. Nothing new about the person
-- is revealed: the reason is a fixed word, never shown as text.
--
-- set_remembered is otherwise unchanged from 20261212030100: same checks,
-- same locks, and the same audit rows (profile.offer_cancelled,
-- profile.request_declined per closed request naming the asker,
-- profile.remembered). api.waiting is unchanged apart from closedReason.

alter table app.profile_requests add column closed_reason text
  check (closed_reason is null or closed_reason = 'remembered');

-- Earlier closures: set_remembered stamped decided_at and remembered_at with
-- the same transaction time, so only those requests match.
update app.profile_requests r
set closed_reason = 'remembered'
from app.profiles p
where p.id = r.profile_id and r.kind = 'claim' and r.status = 'declined'
  and p.remembered_at is not null and r.decided_at = p.remembered_at and r.decided_by is not null;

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
    update app.profile_requests
    set status = 'declined', decided_at = now(), decided_by = me, closed_reason = 'remembered'
    where profile_id = p_profile and kind = 'claim' and status = 'pending'
    returning from_account
  loop
    perform app.audit(me, 'profile.request_declined', p_profile, null, closed.from_account);
  end loop;
  perform app.audit(me, 'profile.remembered', p_profile);
end $$;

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
        'status', r.status, -- Only that it is closed, never why: the asker may not know the person died.
        'closedReason', case when r.closed_reason is not null then 'closed' end, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from app.profile_requests r
      where r.from_account = uid and (r.status = 'pending' or r.decided_at > now() - interval '30 days')
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.waiting(), api.set_remembered(uuid, boolean, int) from public, anon;
grant execute on function api.waiting(), api.set_remembered(uuid, boolean, int) to authenticated;

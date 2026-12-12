-- Offers end when the owner changes, and "Load more" only when there is more
-- (audit 2026-12-12, FN-04 and FN-17).
--
-- FN-04: an offer to hand a profile over is the owner's offer. Before this,
-- transferring the profile (or giving it by accepting a request) left the old
-- owner's offer pending: the new owner saw it as their own, and if the profile
-- came back to the old owner the recipient could accept an offer they had been
-- told had ended. live_offer_for_me also tried to mark such an offer
-- cancelled and then raised, which rolled the cancel back.
--
-- Now:
--   * every change of owner (api.transfer_ownership, app.give_profile) ends
--     the profile's pending offer, audited as profile.offer_cancelled;
--   * accepting an offer marks it accepted before ownership moves, so it is
--     not also recorded as cancelled;
--   * an offer is live only while its sender has held ownership continuously
--     since sending it (their owner grant is no newer than the offer), which
--     also covers offers left pending before this migration, without
--     rewriting them;
--   * live_offer_for_me only reads and raises, it no longer updates;
--   * get_profile shows the pending offer only to the owner who sent it.
--
-- FN-17: list_stories fetched exactly page_size rows and returned a cursor
-- whenever the page was full, so an exactly full last page was followed by an
-- empty one. It now fetches page_size + 1 and returns a cursor only when that
-- extra row exists.

-- ---------------------------------------------------------------------------
-- Offers
-- ---------------------------------------------------------------------------

-- Is this offer still one its sender can stand behind?
create function app.offer_is_live(o app.profile_offers) returns boolean
language sql stable security definer set search_path = '' as $$
  select o.status = 'pending' and o.expires_at > now() and exists (
    select 1 from app.profile_access pa
    where pa.profile_id = o.profile_id and pa.account_id = o.from_account
      and pa.role = 'owner' and pa.granted_at <= o.created_at
  )
$$;

-- End whatever offer is pending on a profile because its owner is changing.
create function app.end_pending_offers(p_profile uuid, p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from app.profile_offers where profile_id = p_profile and status = 'pending'
  ) then
    update app.profile_offers set status = 'cancelled', decided_at = now()
    where profile_id = p_profile and status = 'pending';
    perform app.audit(p_actor, 'profile.offer_cancelled', p_profile);
  end if;
end $$;

create or replace function app.live_offer_for_me(p_offer uuid) returns app.profile_offers
language plpgsql security definer set search_path = '' as $$
declare o app.profile_offers;
begin
  select * into o from app.profile_offers where id = p_offer for update;
  if o.id is null or o.to_email <> app.my_email() then perform app.not_found('This offer isn''t available.'); end if;
  if not app.offer_is_live(o) then perform app.invalid('This offer has ended.'); end if;
  return o;
end $$;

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
  perform app.audit(p_from, 'ownership.transferred', p_profile, null, p_to);
end $$;

create or replace function api.transfer_ownership(p_profile uuid, p_account uuid default null, p_email text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  target uuid := coalesce(p_account, app.account_by_email(p_email));
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can transfer.'); end if;
  if target is null or not exists (select 1 from app.accounts where id = target) then
    perform app.invalid('No Stories account uses that email yet.');
  end if;
  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('A profile someone has as their own can''t be handed over.');
  end if;
  if target = me then perform app.invalid('You already own this profile.'); end if;
  -- Lock the profile's grants so concurrent transfers serialise.
  perform 1 from app.profile_access where profile_id = p_profile for update;
  perform app.end_pending_offers(p_profile, me);
  delete from app.profile_access where profile_id = p_profile and account_id in (me, target);
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (p_profile, target, 'owner', me);
  delete from app.relationship_labels where profile_id = p_profile and account_id = me;
  perform app.audit(me, 'ownership.transferred', p_profile, null, target);
end $$;

-- Accept or decline an offer made to the caller's email. The accepted offer
-- is settled first, so the change of owner doesn't also cancel it.
create or replace function api.respond_offer(p_offer uuid, p_accept boolean) returns void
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
  update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
  if o.kind = 'claim' then perform app.adopt_self(me, o.profile_id); end if;
  perform app.give_profile(o.profile_id, o.from_account, me, o.keep_sender);
end $$;

create or replace function api.complete_onboarding(p_display_name text, p_full_name text default null, p_claim_offer uuid default null)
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
    update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
    perform app.give_profile(o.profile_id, o.from_account, uid, o.keep_sender);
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
        'id', r.id, 'kind', r.kind, 'profileId', r.profile_id, 'status', r.status, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from app.profile_requests r
      where r.from_account = uid and (r.status = 'pending' or r.decided_at > now() - interval '30 days')
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- The owner sees the live offer they sent on a profile, to show or cancel it.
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
    ) end
  );
end $$;

-- ---------------------------------------------------------------------------
-- Paging
-- ---------------------------------------------------------------------------

create or replace function api.list_stories(
  p_profile uuid default null,
  p_with uuid default null,
  p_sort text default 'created',
  p_dir text default 'desc',
  p_cursor jsonb default null,
  p_limit int default 20
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  key_expr text;
  cmp text;
  key_type text;
  page_size int := least(greatest(coalesce(p_limit, 20), 1), 50);
  rows jsonb;
  page jsonb;
  sql text;
begin
  if p_sort not in ('created', 'occurred') then perform app.invalid('Unknown sort.'); end if;
  if p_dir not in ('asc', 'desc') then perform app.invalid('Unknown direction.'); end if;
  if p_profile is not null and app.role_for(me, p_profile) is null then
    perform app.not_found('This person isn''t available.');
  end if;
  key_expr := case p_sort when 'created' then 's.created_at' else 's.occurred_sort' end;
  key_type := case p_sort when 'created' then 'timestamptz' else 'int' end;
  cmp := case p_dir when 'desc' then '<' else '>' end;

  -- One row past the page says whether another page exists; only its id and
  -- key are fetched for it, never shown.
  sql := format($q$
    select coalesce(jsonb_agg(jsonb_build_object(
        'story', case when x.rn <= $6 then app.story_json($1, x.id) end, 'id', x.id, 'k', x.k
      ) order by x.rn), '[]'::jsonb)
    from (
      select s.id, %1$s as k, row_number() over (order by %1$s %2$s, s.id %2$s) as rn
      from app.stories s
      where (exists (
          select 1 from app.story_people sp
          join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = $1
          where sp.story_id = s.id)
        or exists (
          select 1 from app.story_audience a
          join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = $1
          where a.story_id = s.id))
        and ($2::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $2))
        and ($3::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $3))
        and ($4::jsonb is null or (%1$s, s.id) %3$s (($4->>'k')::%4$s, ($4->>'id')::uuid))
      order by %1$s %2$s, s.id %2$s
      limit $5
    ) x
  $q$, key_expr, p_dir, cmp, key_type);

  execute sql into rows using me, p_profile, p_with, p_cursor, page_size + 1, page_size;

  page := coalesce((
    select jsonb_agg(r.value order by r.ordinality)
    from jsonb_array_elements(rows) with ordinality r
    where r.ordinality <= page_size
  ), '[]'::jsonb);

  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(r.value -> 'story' order by r.ordinality)
                       from jsonb_array_elements(page) with ordinality r), '[]'::jsonb),
    'nextCursor', case when jsonb_array_length(rows) > page_size then
      jsonb_build_object('k', page -> -1 -> 'k', 'id', page -> -1 -> 'id')
    end
  );
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

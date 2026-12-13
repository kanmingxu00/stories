-- Consent follow-ups (consent/CR-1, CR-2, CR-3).
--   get_profile: a refused hand-over and a refused helper ask are told to the
--     owner separately (lastOfferAnswer, lastHelperAnswer), and pendingHelpers
--     leaves out anyone who already has a role on the page.
--   respond_request: letting someone help ends the owner's waiting ask to them.
--   grant_manager: asking the same email again audits the replaced ask.

-- As 20261212050900_reconcile_decisions.sql, except as above.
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
        -- Someone who already helps isn't still being asked.
        and app.role_for(coalesce(o.to_account, app.account_by_email(o.to_email)), p_profile) is null
    ), '[]'::jsonb) else '[]'::jsonb end,
    -- The latest "this is you" / "look after them" offer refused in the last
    -- 30 days, only if no such offer on this profile came at the same time or later.
    'lastOfferAnswer', case when app.role_for(me, p_profile) = 'owner' then (
      select jsonb_build_object('kind', o.kind, 'who', app.offer_who(o), 'decidedAt', o.decided_at)
      from app.profile_offers o
      where o.profile_id = p_profile and o.kind in ('claim', 'owner')
        and o.from_account = me and o.status = 'declined' and o.decided_at > now() - interval '30 days'
        and not exists (
          select 1 from app.profile_offers x
          where x.profile_id = p_profile and x.id <> o.id and x.created_at >= o.created_at
            and x.kind in ('claim', 'owner')
        )
      order by o.decided_at desc
      limit 1
    ) end,
    -- The latest ask to help look after them refused in the last 30 days, only
    -- if the same email hasn't been asked again since.
    'lastHelperAnswer', case when app.role_for(me, p_profile) = 'owner' then (
      select jsonb_build_object('kind', o.kind, 'who', app.offer_who(o), 'decidedAt', o.decided_at)
      from app.profile_offers o
      where o.profile_id = p_profile and o.kind = 'manager'
        and o.from_account = me and o.status = 'declined' and o.decided_at > now() - interval '30 days'
        and not exists (
          select 1 from app.profile_offers x
          where x.profile_id = p_profile and x.id <> o.id and x.created_at >= o.created_at
            and x.kind = 'manager' and x.to_email = o.to_email
        )
      order by o.decided_at desc
      limit 1
    ) end
  );
end $$;

-- As 20261212050500_offers_for_roles.sql, except that letting someone help
-- also ends the owner's own waiting ask to them, audited like any offer that
-- ends early.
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
      update app.profile_offers o set status = 'cancelled', decided_at = now()
      where o.profile_id = r.profile_id and o.kind = 'manager' and o.status = 'pending'
        and (o.to_account = r.from_account
             or o.to_email = (select lower(u.email) from auth.users u where u.id = r.from_account));
      if found then perform app.audit(me, 'profile.offer_cancelled', r.profile_id); end if;
    end if;
  end if;
  update app.profile_requests
  set status = case when p_approve then 'approved' else 'declined' end, decided_at = now(), decided_by = me
  where id = r.id;
end $$;

-- As 20261212050500_offers_for_roles.sql, except that the ask it replaces is
-- audited as profile.offer_cancelled.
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
  if found then perform app.audit(me, 'profile.offer_cancelled', p_profile); end if;
  insert into app.profile_offers (profile_id, from_account, to_email, kind, keep_sender)
  values (p_profile, me, email, 'manager', true);
  perform app.audit(me, 'access.offered', p_profile);
end $$;

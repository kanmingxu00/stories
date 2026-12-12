-- "Not me" is remembered (audit 2026-12-12, JOY-01; US-CLAIM-06).
--
-- A new account sees a "this is you" offer on the welcome screen, before it
-- has finished setting up (no app.accounts row yet). Declining used to need
-- an account, so "Not me" was only hidden for that session and the same offer
-- came back on Home and under You. Now the person an offer was sent to (the
-- signed-in email, as api.waiting already uses before onboarding) can decline
-- it before setting up. Accepting still needs a finished account: a claim at
-- sign-up goes through api.complete_onboarding.
--
-- Nothing is revealed or granted by declining; the check is the same
-- app.live_offer_for_me (offer sent to my email and still live).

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
  if o.kind = 'claim' then perform app.adopt_self(me, o.profile_id); end if;
  perform app.give_profile(o.profile_id, o.from_account, me, o.keep_sender);
end $$;

revoke execute on function api.respond_offer(uuid, boolean) from public, anon;
grant execute on function api.respond_offer(uuid, boolean) to authenticated;

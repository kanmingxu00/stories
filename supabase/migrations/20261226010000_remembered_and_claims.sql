-- Three things the app said that weren't true (review of round 5, batch 4D).
--
-- 1. Marking someone as remembered while a permanent delete of a story about
--    them was waiting stopped it only on the day it was due. Until then the
--    notice named a date that would not come, and nobody else could restore the
--    story. It now stops at once, by the same rule as before (app.purge_block):
--    not when whoever started it looks after everyone in the story that anyone
--    looks after. app.finish_story_purges still checks again by itself.
-- 2. The same when whoever started it stops looking after one of those people
--    but keeps a place in the story.
-- 3. "This is me" was refused with "Your own profile already has stories" when
--    the reason was a helper on that page, and also to the owner who answered
--    the request, about whose own page it says nothing.
--
-- Copied from their last definitions, and changed only as said above each:
--   api.set_remembered          20261212050700
--   app.purges_follow_access    20261225010400
--   app.adopt_self              20261225010300

-- Stop every waiting permanent delete that counts this person and that whoever
-- started it could not start now. Nobody chose to stop it, so nobody is named.
create function app.stop_blocked_purges(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  for s in
    select id from app.stories
    where purge_after is not null
      and p_profile in (select app.removal_pages(id))
      and app.purge_block(purge_by, id) is not null
    order by id
  loop
    perform app.stop_purge(null, s);
  end loop;
end $$;

-- Changed: the last line.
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
  perform app.stop_blocked_purges(p_profile);
end $$;

-- Changed: also when the story is about someone who has died and they no longer
-- look after everyone in it.
create or replace function app.purges_follow_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  for s in
    select id from app.stories
    where purge_after is not null and (purge_by = old.account_id or purge_by is null)
      and (not app.may_erase(purge_by, id) or app.purge_block(purge_by, id) is not null)
  loop
    perform app.stop_purge(null, s);
  end loop;
  return null;
end $$;

-- Changed: why it is refused. The person themselves is told the real reason;
-- the owner answering their request only that the two pages can't be joined.
create or replace function app.adopt_self(p_account uuid, p_profile uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  old uuid;
  has_stories boolean;
begin
  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('That profile already belongs to someone.');
  end if;
  select self_profile_id into old from app.accounts where id = p_account;
  has_stories := old is not null and app.has_stories_to_join(old);
  if has_stories or exists (select 1 from app.profile_access where profile_id = old and account_id <> p_account) then
    if p_account is distinct from auth.uid() then
      perform app.invalid('They already have a page of their own that can''t be joined with this one yet.');
    elsif has_stories then
      perform app.invalid('Your own profile already has stories. Joining two profiles into one isn''t possible yet.');
    end if;
    perform app.invalid('Someone else helps look after your own page. Joining two pages into one isn''t possible yet.');
  end if;
  update app.accounts set self_profile_id = p_profile where id = p_account;
  return old;
end $$;

revoke execute on function app.stop_blocked_purges(uuid) from public, anon, authenticated;

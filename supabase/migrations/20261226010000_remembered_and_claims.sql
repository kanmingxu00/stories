-- Five things the app said that weren't true (review of round 5, batch 4D).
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
-- 4. Marking someone while an erase was being started could miss it, and the
--    notice came back. Starting one now holds who looks after the people in it,
--    so the two wait for each other. A stop that finds nothing to stop leaves no
--    line in the trail.
-- 5. A memory someone told as themselves before they said "that's me" about
--    another page was shown as written down by somebody. Their earlier page now
--    remembers whose it was, and until when. Pages claimed before this are
--    filled in from the trail (app.remember_earlier_pages).
-- 6. Saying "that's me" erased the note a person had written on their own page.
--    It now moves to the new page, unless that has one.
-- 7. Changing only a page's name also sent its note back as the phone had last
--    seen it, over one somebody else had written since. Each can now be sent alone.
-- 8. Someone who reads a story because they look after a reader's page was told
--    that it was shared with them. story_json now says with whom.
--
-- Copied from their last definitions, and changed only as said above each:
--   api.set_remembered          20261212050700
--   app.purges_follow_access    20261225010400
--   app.adopt_self              20261225010300
--   app.stop_purge              20261225010400
--   api.purge_story             20261225010400
--   app.finish_adoption         20261225010300
--   app.story_json              20261225020000
--   api.update_profile          20261126000000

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

-- Changed: only when it is waiting. The daily job may have erased it, or
-- someone stopped it, while this waited for the story.
create or replace function app.stop_purge(p_actor uuid, p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update app.stories set purge_after = null, purge_by = null where id = p_story and purge_after is not null;
  if not found then return; end if;
  delete from app.story_notice_dismissals where story_id = p_story;
  perform app.audit(p_actor, 'story.purge_cancelled', null, p_story);
end $$;

-- Changed: holds who looks after the pages that count, so that marking someone,
-- or a helper leaving, happens before this looks or after it is done.
create or replace function api.purge_story(p_story uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories;
  block text;
  erases_at timestamptz := now() + interval '30 days';
begin
  -- Before the story, in the order api.set_remembered takes them.
  perform 1 from app.profile_access where profile_id in (select app.removal_pages(p_story))
  order by profile_id, account_id for share;
  s := app.lock_story(me, p_story);
  if not s.is_deleted then perform app.invalid('Delete the story first.'); end if;
  if s.purge_after is not null then
    -- Asking again changes nothing: the date never moves.
    if s.purge_by is distinct from me then perform app.deny_purge_waiting(s); end if;
    return jsonb_build_object('erasesAt', s.purge_after);
  end if;
  block := app.purge_block(me, p_story);
  -- Everyone who was ever in it counts, so editing someone out can't unlock this.
  if block = 'people' then
    perform app.invalid('Stories with three or more people need a removal request. Coming soon.');
  elsif block = 'remembered' then
    if exists (select 1 from app.removal_pages(p_story) r(id) join app.profiles p on p.id = r.id where p.remembered_at is not null) then
      perform app.invalid('This story is about someone who has died, so one person can''t erase it. It stays deleted.');
    end if;
    perform app.invalid('Someone in this story was marked as having died until recently, so one person can''t erase it yet. It stays deleted.');
  end if;
  if not exists (select 1 from app.purge_others(me, p_story)) then
    delete from app.stories where id = p_story;
    perform app.audit(me, 'story.purged', null, p_story);
    return jsonb_build_object('erasesAt', null);
  end if;
  update app.stories set purge_after = erases_at, purge_by = me where id = p_story;
  perform app.audit(me, 'story.purge_started', null, p_story);
  return jsonb_build_object('erasesAt', erases_at);
end $$;

-- The page an account called its own before another became it. Kept only while
-- memories need it as their teller (app.finish_adoption).
alter table app.profiles
  add column was_self_of uuid references app.accounts (id) on delete set null,
  add column was_self_until timestamptz;
create index profiles_by_was_self_of on app.profiles (was_self_of) where was_self_of is not null;

-- Changed: a page that is kept remembers whose own it was, and the note on it
-- moves to a page that has none.
create or replace function app.finish_adoption(p_account uuid, p_old uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  moved uuid[] := array(select story_id from app.story_audience where profile_id = p_old);
begin
  if p_old is null or p_old = p_profile then return; end if;
  update app.profiles p set bio = mine.bio
  from app.profiles mine
  where p.id = p_profile and p.bio = '' and mine.id = p_old and mine.bio <> '';
  if found then
    update app.profiles set bio = '' where id = p_old;
    perform app.audit(p_account, 'profile.updated', p_profile);
  end if;
  insert into app.story_audience (story_id, profile_id, added_by, added_at, account_id)
  select story_id, p_profile, added_by, added_at, p_account
  from app.story_audience
  where profile_id = p_old and (account_id is null or account_id = p_account)
  on conflict do nothing;
  delete from app.story_audience where profile_id = p_old;
  -- The old page no longer reaches those stories itself, so what it told about
  -- them is theirs too, whoever may help with that page later.
  update app.story_people sp set account_id = p_account
  from app.stories s
  where s.id = sp.story_id and s.is_memory and s.reply_to = any (moved)
    and sp.profile_id = p_old and sp.is_teller;
  if not exists (select 1 from app.story_involvement where profile_id = p_old) then
    delete from app.profiles where id = p_old;
  else
    update app.profiles set was_self_of = p_account, was_self_until = now() where id = p_old;
  end if;
end $$;

-- Did this account write as itself: is the teller its own page, or was it when
-- this was written? Not once somebody else has that page as their own: the words
-- must not pass for theirs.
create function app.told_as_self(p_writer uuid, p_teller uuid, p_written timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.accounts a where a.id = p_writer and a.self_profile_id = p_teller)
    or (exists (select 1 from app.profiles p
          where p.id = p_teller and p.was_self_of = p_writer and p_written <= p.was_self_until)
        and not exists (select 1 from app.accounts a where a.self_profile_id = p_teller))
$$;

-- For everyone who said "that's me" before this: their earlier page is the one
-- they signed up with, if they still look after it, nobody has it as their own
-- and it was never handed over. What they told from it until the claim is theirs
-- alone, as app.finish_adoption would have made it: not where the page's helpers
-- can open the story it answers. A function so that it can be tested.
create function app.remember_earlier_pages() returns void
language sql security definer set search_path = '' as $$
  update app.profiles p set was_self_of = a.id, was_self_until = claim.at
  from app.accounts a
  join app.audit_events made on made.actor_id = a.id and made.action = 'account.created'
  cross join lateral (
    select max(e.at) as at from app.audit_events e
    where e.action = 'ownership.transferred' and e.profile_id = a.self_profile_id and e.target_account_id = a.id) claim
  where p.id = made.profile_id and p.was_self_of is null and claim.at is not null
    and a.self_profile_id <> p.id
    and exists (select 1 from app.profile_access pa where pa.profile_id = p.id and pa.account_id = a.id and pa.role = 'owner')
    and not exists (select 1 from app.accounts x where x.self_profile_id = p.id)
    and not exists (select 1 from app.audit_events e where e.action = 'ownership.transferred' and e.profile_id = p.id);
  update app.story_people sp set account_id = p.was_self_of
  from app.profiles p, app.stories s
  where p.id = sp.profile_id and s.id = sp.story_id and sp.is_teller and sp.account_id is null
    and s.is_memory and s.created_by = p.was_self_of and s.created_at <= p.was_self_until
    and not exists (select 1 from app.story_people o where o.story_id = s.reply_to and o.profile_id = p.id)
    and not exists (select 1 from app.story_audience au where au.story_id = s.reply_to and au.profile_id = p.id and au.account_id is null)
$$;
select app.remember_earlier_pages();

-- The page a reader's share came through, when it isn't their own: they read it
-- because they look after that page. Picks the share app.story_shared_by names.
create function app.story_shared_with(p_viewer uuid, p_story uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when a.profile_id is distinct from me.self_profile_id then app.display_name(p_viewer, a.profile_id) end
  from app.story_audience a
  join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = p_viewer
  left join app.accounts me on me.id = p_viewer
  where a.story_id = p_story and (a.account_id is null or a.account_id = pa.account_id)
  order by (a.profile_id = me.self_profile_id) desc nulls last, a.added_at
  limit 1
$$;

-- Changed: null leaves the name or the note as it is; and with p_bio_was, the
-- note the writer started from, a note changed since is not written over.
drop function api.update_profile(uuid, text, text);
create function api.update_profile(p_profile uuid, p_name text, p_bio text, p_bio_was text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  p app.profiles;
begin
  if app.role_for(me, p_profile) is null then perform app.deny('Only owners and managers can edit.'); end if;
  if p_name is not null and char_length(app.clean(p_name)) = 0 then perform app.invalid('Add a name.'); end if;
  if char_length(app.clean(p_name)) > 80 then perform app.invalid('That name is too long.'); end if;
  if char_length(app.clean(p_bio)) > 500 then perform app.invalid('That note is too long.'); end if;
  select * into p from app.profiles where id = p_profile for update;
  if p_bio is not null and p.bio <> app.clean(p_bio_was) and p_bio_was is not null then
    perform app.invalid('Someone else changed this note while you were writing. Copy your words, then tap Cancel to see theirs.');
  end if;
  update app.profiles
  set name = case when p_name is null then p.name else app.clean(p_name) end,
      bio = case when p_bio is null then p.bio else app.clean(p_bio) end
  where id = p_profile;
  perform app.audit(me, 'profile.updated', p_profile);
end $$;
revoke execute on function api.update_profile(uuid, text, text, text) from public, anon;
grant execute on function api.update_profile(uuid, text, text, text) to authenticated;

-- Changed: writerIsTeller, by app.told_as_self; sharedWithName; and canChange,
-- the answer app.lock_story gives, so no one is shown an Edit that is refused.
create or replace function app.story_json(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (select * from app.stories where id = p_story),
  c as (select * from app.latest_content(p_story)),
  last as (
    select v.* from app.story_versions v where v.story_id = p_story order by v.number desc limit 1
  ),
  a as (
    select app.story_access(p_viewer, s.id) as access,
      -- Only someone who may change a deleted story is told about erasing it.
      s.is_deleted and app.may_erase(p_viewer, s.id) as may_erase
    from s
  ),
  e as (select case when a.may_erase then app.purge_block(p_viewer, p_story) end as block from a)
  select jsonb_build_object(
    'id', s.id,
    'createdAt', s.created_at,
    'createdByName', app.account_name(s.created_by),
    'createdByMe', s.created_by = p_viewer,
    'writerIsTeller', case when s.is_deleted then null else app.told_as_self(s.created_by, c.teller_profile_id, s.created_at) end,
    'isDeleted', s.is_deleted,
    'versionCount', s.current_version,
    'lastEditedAt', last.created_at,
    'lastEditorName', app.account_name(last.editor_id),
    'lastEditedByMe', last.editor_id = p_viewer,
    'title', case when s.is_deleted then null else c.title end,
    'body', case when s.is_deleted then null else c.body end,
    'occurred', case when s.is_deleted then null else c.occurred end,
    'tellerProfileId', case when s.is_deleted then null else c.teller_profile_id end,
    'currentVersionId', c.id,
    'photos', case when s.is_deleted then '[]'::jsonb else app.version_photos(c.id) end,
    'people', case when s.is_deleted and a.access is distinct from 'coowner' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sp.profile_id,
        'displayName', app.visible_name(p_viewer, sp.profile_id, c.body, case when sp.is_teller then c.teller_display end),
        'isTeller', sp.is_teller and t.told,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null
      ) || case when app.role_for(p_viewer, sp.profile_id) is not null and app.face_of(sp.profile_id) is not null
        then jsonb_build_object('face', app.face_of(sp.profile_id)) else '{}'::jsonb end
      order by (sp.is_teller and t.told) desc, case when s.is_deleted then sp.profile_id end)
      from app.story_people sp
      cross join lateral (
        select not s.is_deleted or (s.is_memory and app.role_for(p_viewer, sp.profile_id) is not null) as told) t
      where sp.story_id = s.id
    ), '[]'::jsonb) end,
    'access', a.access,
    'sharedWithName', case when a.access = 'reader' then app.story_shared_with(p_viewer, s.id) end,
    -- The teller's side may widen the audience (B6); a memory is never shared further.
    'canShare', not s.is_deleted and not s.is_memory and app.role_for(p_viewer, c.teller_profile_id) is not null,
    'canChange', coalesce(a.access = 'coowner' and app.may_change_story(p_viewer, s.id), false),
    'canPurge', a.may_erase and e.block is null and s.purge_after is null,
    'purgeBlocked', e.block,
    'purgeWaits', a.may_erase and e.block is null
      and exists (select 1 from app.purge_others(p_viewer, s.id)),
    'erasesAt', case when a.access = 'coowner' then s.purge_after end,
    'erasesByName', case when a.access = 'coowner' and s.purge_after is not null then app.account_name(s.purge_by) end,
    'erasesByMe', coalesce(a.access = 'coowner' and s.purge_by = p_viewer, false),
    'seenBy', case when s.is_deleted then null else app.story_seen_by(p_viewer, s.id) end,
    'isMemory', s.is_memory,
    -- The original, only for a viewer who can open it.
    'replyTo', case when s.reply_to is not null and app.story_access(p_viewer, s.reply_to) is not null
      then s.reply_to end
  )
  from s, c, last, a, e
$$;

revoke execute on function app.stop_blocked_purges(uuid), app.told_as_self(uuid, uuid, timestamptz),
  app.remember_earlier_pages(), app.story_shared_with(uuid, uuid) from public, anon, authenticated;

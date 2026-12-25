-- Round 5, batch 1A (REL-6, US-OFFLINE-06).
--
-- api.create_story is 20261126010000_teller_names_and_readers.sql's and
-- api.add_memory is 20261212050300_add_your_memory.sql's, each with one new
-- optional argument, p_key. Older apps that don't send it work as before.
-- To undo: drop both functions, app.saved_before and the column, and create
-- the old signatures again.
--
-- Trying Save again never makes a second story (US-OFFLINE-06). The app sends
-- the same random key with every try of one draft; the key is looked up only
-- among the caller's own stories. Who can see or change a story is unchanged.
alter table app.stories add column save_key uuid;
create unique index stories_save_key on app.stories (created_by, save_key) where save_key is not null;

-- The caller's story already saved with this key, or null. If the words were
-- changed between tries, the change is saved as an ordinary edit, with every
-- check api.edit_story makes. p_story is the story a memory answers, null for
-- a story: a key already used for something else is refused, because
-- returning that id would report a save that never happened.
create function app.saved_before(
  p_actor uuid, p_key uuid, p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  saved app.stories;
begin
  if p_key is null then return null; end if;
  -- One try at a time per key, so two at once can't both insert.
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text || p_key::text, 0));
  select * into saved from app.stories where created_by = p_actor and save_key = p_key;
  sid := saved.id;
  if sid is null then return null; end if;
  -- A memory whose story was erased since (no reply_to) has nothing to compare.
  if saved.is_memory <> (p_story is not null)
     or (saved.reply_to is not null and saved.reply_to is distinct from
       (select coalesce(s.reply_to, s.id) from app.stories s where s.id = p_story)) then
    perform app.invalid('This was already saved somewhere else. Start a new one to save it here.');
  end if;
  -- Same words as the caller's own last save, or as now: nothing to do. (Their
  -- own last, so a repeat never undoes an edit someone else made since, and
  -- going back to earlier words is still saved.)
  if exists (
    select 1 from app.story_versions v
    where v.story_id = sid and v.kind = 'content'
      and v.id in (
        (app.latest_content(sid)).id,
        (select m.id from app.story_versions m
         where m.story_id = sid and m.kind = 'content' and m.editor_id = p_actor
         order by m.number desc limit 1)
      )
      and v.teller_profile_id = p_teller and v.title = app.clean(p_title)
      and v.body = app.clean(p_body) and v.occurred is not distinct from p_occurred
  ) then return sid; end if;
  perform api.edit_story(sid, p_teller, p_title, p_body, p_occurred);
  return sid;
end $$;

-- As 20261126010000, plus p_key. Dropped first: a second signature would make
-- calls with four named arguments ambiguous.
drop function api.create_story(uuid, text, text, jsonb);
create function api.create_story(p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_key uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  sid uuid := app.saved_before(me, p_key, null, p_teller, p_title, p_body, p_occurred);
  others uuid[];
begin
  if sid is not null then return sid; end if;
  others := app.validate_draft(me, p_teller, p_title, p_body, p_occurred);
  insert into app.stories (created_by, occurred_sort, save_key)
  values (me, app.occurred_sort(p_occurred), p_key) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred);
  perform app.set_story_people(sid, p_teller, others);
  perform app.audit(me, 'story.created', null, sid);
  return sid;
end $$;

-- As 20261212050300, plus p_key.
drop function api.add_memory(uuid, uuid, text, text, jsonb);
create function api.add_memory(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_key uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  root app.stories;
  sid uuid := app.saved_before(me, p_key, p_story, p_teller, p_title, p_body, p_occurred);
begin
  if sid is not null then return sid; end if;
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  select o.* into root from app.stories s join app.stories o on o.id = coalesce(s.reply_to, s.id)
  where s.id = p_story;
  if root.id is null or app.story_access(me, root.id) is null then
    perform app.not_found('This story isn''t available.');
  end if;
  -- Hold the original still while its people are copied.
  perform 1 from app.stories where id = root.id for update;
  if root.is_deleted then perform app.invalid('This story has been deleted, so it can''t take new memories.'); end if;
  -- Only if the story it answered was erased: memories don't take memories of their own.
  if root.is_memory then perform app.invalid('This memory can''t take memories of its own.'); end if;
  perform app.validate_memory(me, array(select profile_id from app.story_people where story_id = root.id),
    p_teller, p_title, p_body, p_occurred);
  insert into app.stories (created_by, occurred_sort, reply_to, is_memory, save_key)
  values (me, app.occurred_sort(p_occurred), root.id, true, p_key) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred);
  perform app.set_story_people(sid, p_teller, '{}');
  perform app.audit(me, 'story.memory_added', null, sid);
  return sid;
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.finish_account_closures() to service_role;
revoke execute on function api.create_story(uuid, text, text, jsonb, uuid),
  api.add_memory(uuid, uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function api.create_story(uuid, text, text, jsonb, uuid),
  api.add_memory(uuid, uuid, text, text, jsonb, uuid) to authenticated;

-- ACT-04: "Add your memory" (decision B7, narrowed by the owner on 2026-12-12).
--
-- A memory is its own story, told by the person adding it, linked to the story
-- it answers (stories.reply_to). The owner chose the narrower audience: a
-- memory is seen by the original story's people only. So:
--   * Its people are exactly the original's people, plus whoever tells it (so
--     a reader who adds a memory can read their own words). Mentions in it are
--     just names: they never add anyone.
--   * When the original's people change, its memories follow.
--   * It is never shared further: nothing can add a reader to a memory.
--   * Anyone who can read the original (people in it and readers) can add one.
-- A memory of a memory is added to the original instead. No access rule for
-- ordinary stories changes.

alter table app.stories
  add column reply_to uuid references app.stories (id) on delete set null,
  -- Stays true if the original is ever erased, so a memory never becomes shareable.
  add column is_memory boolean not null default false;
create index stories_by_reply_to on app.stories (reply_to, created_at, id) where reply_to is not null;

-- Who a memory is with besides its teller: the original's people, or (if the
-- original was erased) the people it already had.
create function app.memory_people(p_story uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(sp.profile_id), '{}')
  from app.stories s
  join app.story_people sp on sp.story_id = coalesce(s.reply_to, s.id)
    and (s.reply_to is not null or not sp.is_teller)
  where s.id = p_story
$$;

-- Every write of a story's people goes through here. For a memory the
-- mentions passed in are ignored; afterwards the story's memories follow it.
create or replace function app.set_story_people(p_story uuid, p_teller uuid, p_others uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  others uuid[] := p_others;
  m record;
begin
  if exists (select 1 from app.stories where id = p_story and is_memory) then
    others := app.memory_people(p_story);
  end if;
  delete from app.story_people where story_id = p_story;
  insert into app.story_people (story_id, profile_id, is_teller)
  select p_story, p_teller, true
  union all
  select p_story, id, false from unnest(others) id where id <> p_teller;
  insert into app.story_involvement (story_id, profile_id)
  select p_story, id from unnest(array_append(others, p_teller)) id
  on conflict do nothing;
  for m in
    select r.id, (app.latest_content(r.id)).teller_profile_id as teller
    from app.stories r where r.reply_to = p_story
  loop
    perform app.set_story_people(m.id, m.teller, '{}');
  end loop;
end $$;

-- The checks for a memory's content. Like app.validate_draft, but no mention
-- is needed (it is already about the original's people), and the teller is
-- the writer themself or someone already in the story they look after.
create function app.validate_memory(
  p_actor uuid, p_people uuid[], p_teller uuid, p_title text, p_body text, p_occurred jsonb,
  p_prev_teller uuid default null, p_prev_mentions uuid[] default '{}'
) returns void language plpgsql stable security definer set search_path = '' as $$
declare
  blocked uuid;
  plain text;
begin
  if p_teller is null then perform app.invalid('Choose who is telling this story.'); end if;
  if p_teller is distinct from p_prev_teller then
    if app.role_for(p_actor, p_teller) is null then
      perform app.deny('You can only tell stories as people you own or manage.');
    end if;
    if not (p_teller = any (p_people))
       and p_teller is distinct from (select self_profile_id from app.accounts where id = p_actor) then
      perform app.deny('A memory is told by you, or by someone already in the story.');
    end if;
  end if;
  if char_length(app.clean(p_title)) > 120 then perform app.invalid('That title is too long.'); end if;
  plain := app.clean(app.plain_text(coalesce(p_body, '')));
  if plain = '' then perform app.invalid('Write the story.'); end if;
  if char_length(plain) > 20000 then perform app.invalid('That story is too long.'); end if;
  select id into blocked from unnest(app.mentioned_ids(p_body)) id
  where not (id = any (p_people)) and not (id = any (p_prev_mentions)) and app.role_for(p_actor, id) is null
  limit 1;
  if blocked is not null then perform app.deny('You''ve mentioned someone you don''t have access to.'); end if;
  perform app.validate_occurred(p_occurred);
end $$;

-- Add a memory to a story the caller can read. Returns the new story's id.
create function api.add_memory(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  root app.stories;
  sid uuid;
begin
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
  insert into app.stories (created_by, occurred_sort, reply_to, is_memory)
  values (me, app.occurred_sort(p_occurred), root.id, true) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred);
  perform app.set_story_people(sid, p_teller, '{}');
  perform app.audit(me, 'story.memory_added', null, sid);
  return sid;
end $$;

-- Memories added to a story that the caller can read, oldest first.
create function api.list_memories(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  return coalesce((
    select jsonb_agg(app.story_json(me, r.id) order by r.created_at, r.id)
    from app.stories r
    where r.reply_to = p_story and not r.is_deleted and app.story_access(me, r.id) is not null
  ), '[]'::jsonb);
end $$;

-- Editing a memory: the memory checks instead of the story ones; its people
-- stay the original's (app.set_story_people). Otherwise as before.
create or replace function api.edit_story(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  prev app.story_versions := app.latest_content(p_story);
  others uuid[] := '{}';
begin
  if s.is_deleted then perform app.invalid('Restore this story before editing it.'); end if;
  if s.is_memory then
    perform app.validate_memory(
      me, app.memory_people(p_story) || prev.teller_profile_id, p_teller, p_title, p_body, p_occurred,
      prev.teller_profile_id, app.mentioned_ids(prev.body)
    );
  else
    others := app.validate_draft(
      me, p_teller, p_title, p_body, p_occurred,
      prev.teller_profile_id, array_append(app.mentioned_ids(prev.body), prev.teller_profile_id)
    );
  end if;
  if prev.teller_profile_id = p_teller and prev.title = app.clean(p_title)
     and prev.body = app.clean(p_body) and prev.occurred = p_occurred then
    perform app.invalid('Nothing has changed.');
  end if;
  -- Keep the saved teller name unless the teller changes.
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (p_story, s.current_version + 1, me, 'content', p_teller,
    case when p_teller = prev.teller_profile_id then prev.teller_display else app.teller_display_for(me, p_teller) end, app.clean(p_title), app.clean(p_body), p_occurred);
  update app.stories set current_version = s.current_version + 1, occurred_sort = app.occurred_sort(p_occurred),
    updated_at = now() where id = p_story;
  perform app.set_story_people(p_story, p_teller, others);
  perform app.audit(me, 'story.edited', null, p_story);
end $$;

-- Restoring a memory's version: the memory checks, no mention needed.
create or replace function api.restore_version(p_story uuid, p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  src app.story_versions;
  cur app.story_versions;
begin
  select * into src from app.story_versions where id = p_version and story_id = p_story;
  if src.id is null or src.kind <> 'content' then perform app.invalid('That version has no content to restore.'); end if;
  select * into cur from app.story_versions where story_id = p_story and number = s.current_version;
  -- Only a teller and mentions the restorer could choose, or that are in the
  -- current content already.
  if s.is_memory then
    perform app.validate_memory(
      me, app.memory_people(p_story) || (app.latest_content(p_story)).teller_profile_id,
      src.teller_profile_id, src.title, src.body, src.occurred,
      (app.latest_content(p_story)).teller_profile_id, app.mentioned_ids((app.latest_content(p_story)).body)
    );
  else
    perform app.validate_draft(
      me, src.teller_profile_id, src.title, src.body, src.occurred,
      (app.latest_content(p_story)).teller_profile_id,
      array_append(app.mentioned_ids((app.latest_content(p_story)).body), (app.latest_content(p_story)).teller_profile_id)
    );
  end if;
  if cur.kind = 'content' and cur.teller_profile_id = src.teller_profile_id and cur.title = src.title
     and cur.body = src.body and cur.occurred = src.occurred then
    perform app.invalid('This is already the current version.');
  end if;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred, restored_from)
  values (p_story, s.current_version + 1, me, 'content', src.teller_profile_id, src.teller_display, src.title, src.body, src.occurred, src.id);
  update app.stories set current_version = s.current_version + 1, is_deleted = false,
    occurred_sort = app.occurred_sort(src.occurred), updated_at = now() where id = p_story;
  perform app.set_story_people(
    p_story, src.teller_profile_id,
    array(select id from unnest(app.mentioned_ids(src.body)) id where id <> src.teller_profile_id)
  );
  perform app.audit(me, 'story.restored', null, p_story);
end $$;

-- A memory stays with the original's people: no path (share_story, or any
-- later invite) can add a reader to it. Runs after the caller's access checks,
-- so it reveals nothing to someone who can't see the memory.
create function app.memories_stay_with_their_story() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from app.stories where id = new.story_id and is_memory) then
    perform app.invalid('A memory stays with the people in the story it was added to, so it can''t be shared further.');
  end if;
  return new;
end $$;
create trigger memories_are_not_shared before insert on app.story_audience
  for each row execute function app.memories_stay_with_their_story();

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.add_memory(uuid, uuid, text, text, jsonb), api.list_memories(uuid),
  api.edit_story(uuid, uuid, text, text, jsonb), api.restore_version(uuid, uuid) from public, anon;
grant execute on function api.add_memory(uuid, uuid, text, text, jsonb), api.list_memories(uuid),
  api.edit_story(uuid, uuid, text, text, jsonb), api.restore_version(uuid, uuid) to authenticated;

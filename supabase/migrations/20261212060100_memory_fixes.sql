-- Memory fixes from the 2026-12-12 decision review (access/F1-F4, merge/C2,
-- ux/F1). No rule for ordinary stories changes, and nobody gains access.
--
--   access/F1: a memory's people follow the original's people only while the
--     memory's teller can still open the original. Once they can't (unshared,
--     or they left), the memory is with its teller only, and stops learning
--     who the original is about. If the original is shared with them again,
--     the memory follows it again. Recomputed whenever the original's people
--     or audience change.
--   access/F2: a person's page leaves out a story they kept off it, and also
--     every memory of that story.
--   access/F3, ux/F1, merge/C2: get_story says isMemory and replyTo (the
--     original, only when the viewer can open it); canShare is false for a
--     memory; an invite link is never made for a memory, and accepting one
--     answers with the neutral sentence.
--   access/F4: a memory's teller changes only from the current teller's side
--     (edit_story and restore_version both go through app.validate_memory).

-- Who a memory is with besides its teller, for a given teller.
create function app.memory_people_for(p_story uuid, p_teller uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select case
    -- The original was erased: the people it already had.
    when s.reply_to is null then coalesce((
      select array_agg(sp.profile_id) from app.story_people sp
      where sp.story_id = s.id and not sp.is_teller), '{}')
    -- The teller can still open the original: its people.
    when exists (
      select 1 from app.profile_access pa
      where pa.profile_id = p_teller and app.story_access(pa.account_id, s.reply_to) is not null
    ) then coalesce((
      select array_agg(sp.profile_id) from app.story_people sp where sp.story_id = s.reply_to), '{}')
    -- Otherwise no one: the memory stays with its teller.
    else '{}'::uuid[]
  end
  from app.stories s
  where s.id = p_story
$$;

-- With the memory's current teller.
create or replace function app.memory_people(p_story uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select app.memory_people_for(p_story, (
    select sp.profile_id from app.story_people sp where sp.story_id = p_story and sp.is_teller limit 1))
$$;

-- From 20261212050300: as before, but a memory's people depend on its teller.
create or replace function app.set_story_people(p_story uuid, p_teller uuid, p_others uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  others uuid[] := p_others;
  m record;
begin
  if exists (select 1 from app.stories where id = p_story and is_memory) then
    others := app.memory_people_for(p_story, p_teller);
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

-- When a story's audience changes (shared, unshared, a reader leaves), its
-- memories' people are worked out again (access/F1).
create function app.memories_follow_their_audience() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  m record;
begin
  if tg_op = 'DELETE' then sid := old.story_id; else sid := new.story_id; end if;
  -- The story itself is being erased: its memories keep the people they have.
  if not exists (select 1 from app.stories where id = sid) then return null; end if;
  for m in
    select r.id, (app.latest_content(r.id)).teller_profile_id as teller
    from app.stories r where r.reply_to = sid
  loop
    perform app.set_story_people(m.id, m.teller, '{}');
  end loop;
  return null;
end $$;
create trigger memories_follow_audience after insert or delete on app.story_audience
  for each row execute function app.memories_follow_their_audience();

-- Bring existing memories in line with the rule above.
do $$
declare m record;
begin
  for m in
    select r.id, (app.latest_content(r.id)).teller_profile_id as teller
    from app.stories r where r.is_memory and r.reply_to is not null
  loop
    perform app.set_story_people(m.id, m.teller, '{}');
  end loop;
end $$;

-- From 20261212050300, plus access/F4: only the current teller's side may
-- change who tells a memory, so no one in the original can take a reader's
-- memory away from them.
create or replace function app.validate_memory(
  p_actor uuid, p_people uuid[], p_teller uuid, p_title text, p_body text, p_occurred jsonb,
  p_prev_teller uuid default null, p_prev_mentions uuid[] default '{}'
) returns void language plpgsql stable security definer set search_path = '' as $$
declare
  blocked uuid;
  plain text;
begin
  if p_teller is null then perform app.invalid('Choose who is telling this story.'); end if;
  if p_teller is distinct from p_prev_teller then
    if p_prev_teller is not null and app.role_for(p_actor, p_prev_teller) is null then
      perform app.deny('Only whoever told this memory, or someone who looks after them, can change who tells it.');
    end if;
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

-- From 20261126010000, plus isMemory, replyTo and no sharing for a memory.
create or replace function app.story_json(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (select * from app.stories where id = p_story),
  c as (select * from app.latest_content(p_story)),
  last as (
    select v.* from app.story_versions v where v.story_id = p_story order by v.number desc limit 1
  )
  select jsonb_build_object(
    'id', s.id,
    'createdAt', s.created_at,
    'createdByName', app.account_name(s.created_by),
    'createdByMe', s.created_by = p_viewer,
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
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sp.profile_id,
        'displayName', app.visible_name(p_viewer, sp.profile_id, c.body, case when sp.is_teller then c.teller_display end),
        'isTeller', sp.is_teller,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null
      ) order by sp.is_teller desc)
      from app.story_people sp where sp.story_id = s.id
    ), '[]'::jsonb),
    'access', app.story_access(p_viewer, s.id),
    -- The teller's side may widen the audience (B6); a memory is never shared further.
    'canShare', not s.is_deleted and not s.is_memory and app.role_for(p_viewer, c.teller_profile_id) is not null,
    'canPurge', s.is_deleted and (select count(*) from app.story_involvement i where i.story_id = s.id) <= 2,
    'isMemory', s.is_memory,
    -- The original, only for a viewer who can open it.
    'replyTo', case when s.reply_to is not null and app.story_access(p_viewer, s.reply_to) is not null
      then s.reply_to end
  )
  from s, c, last
$$;

-- From 20261212050100, plus: never for a memory.
create or replace function api.create_story_invite(p_story uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  token text;
begin
  if s.is_deleted then perform app.invalid('Restore this story before sharing it.'); end if;
  if s.is_memory then perform app.invalid('A memory can''t be shared further.'); end if;
  if app.role_for(me, (app.latest_content(p_story)).teller_profile_id) is null then
    perform app.deny('Only the teller''s side can share this story.');
  end if;
  -- Two random v4 UUIDs: 244 random bits, 64 hex characters.
  token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into app.story_invites (story_id, token_hash, created_by) values (p_story, app.invite_hash(token), me);
  perform app.audit(me, 'story.invite_created', null, p_story);
  return token;
end $$;

-- From 20261212050100, plus: a link to a memory gets the neutral sentence.
create or replace function api.accept_story_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_self uuid;
  inv app.story_invites;
  s app.stories;
  neutral constant text := 'This invite link has expired or was already used.';
begin
  select * into inv from app.story_invites where token_hash = app.invite_hash(p_token) for update;
  if inv.id is null or inv.revoked or inv.accepted_at is not null or inv.expires_at <= now() or inv.created_by is null then
    perform app.invalid(neutral);
  end if;
  select * into s from app.stories where id = inv.story_id for update;
  if s.id is null or s.is_deleted or s.is_memory then perform app.invalid(neutral); end if;
  -- The maker must still be allowed to share it today.
  if app.role_for(inv.created_by, (app.latest_content(s.id)).teller_profile_id) is null then
    perform app.invalid(neutral);
  end if;

  if app.story_access(me, s.id) is not null then return s.id; end if;

  select self_profile_id into my_self from app.accounts where id = me;
  if my_self is null then perform app.invalid(neutral); end if;

  insert into app.story_audience (story_id, profile_id, added_by) values (s.id, my_self, inv.created_by);
  update app.story_invites set accepted_by = me, accepted_at = now() where id = inv.id;
  insert into app.connections (account_a, account_b, via_story)
  values (least(me, inv.created_by), greatest(me, inv.created_by), s.id)
  on conflict do nothing;
  perform app.audit(inv.created_by, 'story.shared', my_self, s.id, me);
  perform app.audit(me, 'story.invite_accepted', my_self, s.id, inv.created_by);
  return s.id;
end $$;

-- From 20261212050900, plus access/F2: a page also leaves out memories of a
-- story kept off it.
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
  key_expr := case
    when p_sort = 'created' then 's.created_at'
    when p_dir = 'desc' then 'coalesce(s.occurred_sort, -1)'
    else 'coalesce(s.occurred_sort, 2147483647)'
  end;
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
        -- A person's page leaves out the stories they asked to keep off it,
        -- and the memories added to them.
        and ($2::uuid is null or not exists (
          select 1 from app.story_hidden_from_profile h
          where h.profile_id = $2 and (h.story_id = s.id or h.story_id = s.reply_to)))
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
revoke execute on function api.create_story_invite(uuid), api.accept_story_invite(text),
  api.list_stories(uuid, uuid, text, text, jsonb, int) from public, anon;
grant execute on function api.create_story_invite(uuid), api.accept_story_invite(text),
  api.list_stories(uuid, uuid, text, text, jsonb, int) to authenticated;

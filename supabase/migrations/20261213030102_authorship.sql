-- Who may change a story or a memory (owner decisions 2026-12-13; see
-- docs/decisions.md "2026-12-13 — Round 4 owner decisions").
--
-- MC-1: someone mentioned in a story (a connection, or anyone who looks after
-- a mentioned page) could edit the story and make themselves its teller, then
-- share the writer's story. Changing who tells a story now also needs a role on
-- the current teller, as app.validate_memory already requires for memories.
-- app.validate_draft is called by api.edit_story and api.restore_version.
--
-- FN-R4-03: only a memory's writer (its teller's side) may edit, delete,
-- restore or erase it. Everyone else in the original keeps "Keep off my page".
-- The check sits in app.lock_story, which every story-changing api.* function
-- already calls first.
--
-- FN-R4-04: a memory's writer can always delete their own memory. For a memory
-- the removal-request count is its teller side plus the pages mentioned in the
-- memory itself (across every version, so editing someone out still doesn't
-- unlock it), not the original's people it follows.
--
-- ACT-R4-02: memories don't count as "having stories" for "That's me"
-- (offer_json.selfHasStories, app.adopt_self) until joining pages is built.
-- A page that tells memories is kept, still looked after by the same account,
-- so those memories keep their teller; nothing is moved or deleted.

-- ---------------------------------------------------------------------------
-- MC-1: replaces the last definition (20261213010200_mention_connections.sql);
-- the only change is the previous-teller check.
-- ---------------------------------------------------------------------------
create or replace function app.validate_draft(
  p_actor uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb,
  p_prev_teller uuid default null, p_prev_people uuid[] default '{}'
) returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare
  others uuid[];
  blocked uuid;
  plain text;
begin
  if p_teller is null then perform app.invalid('Choose who is telling this story.'); end if;
  if p_teller is distinct from p_prev_teller then
    -- Only the teller's side changes who tells it (MC-1).
    if p_prev_teller is not null and app.role_for(p_actor, p_prev_teller) is null then
      perform app.deny('Only whoever tells this story, or someone who looks after them, can change who tells it.');
    end if;
    if app.role_for(p_actor, p_teller) is null then
      perform app.deny('You can only tell stories as people you own or manage.');
    end if;
  end if;
  if char_length(app.clean(p_title)) > 120 then perform app.invalid('That title is too long.'); end if;
  plain := app.clean(app.plain_text(coalesce(p_body, '')));
  if plain = '' then perform app.invalid('Write the story.'); end if;
  if char_length(plain) > 20000 then perform app.invalid('That story is too long.'); end if;

  select coalesce(array_agg(id), '{}') into others
  from unnest(app.mentioned_ids(p_body)) id where id <> p_teller;
  if cardinality(others) = 0 then
    perform app.invalid('Stories here are always about someone. Mention at least one other person with @.');
  end if;
  select id into blocked from unnest(others) id
  where not (id = any (p_prev_people))
    and app.role_for(p_actor, id) is null
    and not app.is_connected_self(p_actor, id)
  limit 1;
  if blocked is not null then perform app.deny('You''ve mentioned someone you don''t have access to.'); end if;

  perform app.validate_occurred(p_occurred);
  return others;
end $$;

-- ---------------------------------------------------------------------------
-- FN-R4-03: a memory is changed only by its writer.
-- ---------------------------------------------------------------------------

-- True unless p_story is a memory p_actor has no role on the teller of.
create function app.may_change_story(p_actor uuid, p_story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not s.is_memory or app.role_for(p_actor, (app.latest_content(s.id)).teller_profile_id) is not null
    from app.stories s where s.id = p_story
  ), false)
$$;

-- As 20261126010000_teller_names_and_readers.sql, plus the memory writer check.
-- Callers: api.edit_story, api.delete_story, api.restore_version,
-- api.purge_story, api.create_story_invite.
create or replace function app.lock_story(p_actor uuid, p_story uuid) returns app.stories
language plpgsql security definer set search_path = '' as $$
declare s app.stories;
begin
  select * into s from app.stories where id = p_story for update;
  if s.id is null or app.story_access(p_actor, p_story) is null then
    perform app.not_found('This story isn''t available.');
  end if;
  if app.story_access(p_actor, p_story) = 'reader' then
    perform app.deny('Only the people in a story can change it.');
  end if;
  if not app.may_change_story(p_actor, p_story) then
    perform app.deny('Only whoever told this memory can change it.');
  end if;
  return s;
end $$;

-- ---------------------------------------------------------------------------
-- FN-R4-04: who counts towards "three or more people need a removal request".
-- ---------------------------------------------------------------------------

-- A story: everyone who was ever in it (app.story_involvement). A memory: its
-- teller side and the pages mentioned in it, across every version.
create function app.removal_count(p_story uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select case when s.is_memory then (
      select count(distinct p.id)
      from app.story_versions v
      cross join lateral unnest(array_append(app.mentioned_ids(v.body), v.teller_profile_id)) as p(id)
      where v.story_id = s.id and v.kind = 'content' and p.id is not null)
    else (select count(*) from app.story_involvement i where i.story_id = s.id)
  end
  from app.stories s where s.id = p_story
$$;

-- As 20261126000000_rules_hardening.sql, with app.removal_count.
create or replace function api.purge_story(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
begin
  if not s.is_deleted then perform app.invalid('Delete the story first.'); end if;
  -- Everyone who was ever in it counts, so editing someone out can't unlock this.
  if app.removal_count(p_story) > 2 then
    perform app.invalid('Stories with three or more people need a removal request. Coming soon.');
  end if;
  delete from app.stories where id = p_story;
  perform app.audit(me, 'story.purged', null, p_story);
end $$;

-- As 20261213020104_written_down_by.sql; only canPurge changes (app.removal_count,
-- and a memory only for its writer).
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
    'writerIsTeller', exists (
      select 1 from app.accounts a where a.id = s.created_by and a.self_profile_id = c.teller_profile_id),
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
    'canPurge', s.is_deleted and app.may_change_story(p_viewer, s.id) and app.removal_count(s.id) <= 2,
    'isMemory', s.is_memory,
    -- The original, only for a viewer who can open it.
    'replyTo', case when s.reply_to is not null and app.story_access(p_viewer, s.reply_to) is not null
      then s.reply_to end
  )
  from s, c, last
$$;

-- ---------------------------------------------------------------------------
-- ACT-R4-02: memories don't block "That's me" until joining pages is built.
-- ---------------------------------------------------------------------------

-- Does a page have stories that would need joining two pages? Memories don't count.
create function app.has_stories_to_join(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.story_involvement i join app.stories s on s.id = i.story_id
    where i.profile_id = p_profile and not s.is_memory)
$$;

-- As 20261126020000_offers_and_requests.sql, except: memories don't block the
-- switch, and an earlier own page that tells memories is kept (still looked
-- after by the same account) instead of removed, so they keep their teller.
create or replace function app.adopt_self(p_account uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare old uuid;
begin
  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('That profile already belongs to someone.');
  end if;
  select self_profile_id into old from app.accounts where id = p_account;
  if old is not null and (
    app.has_stories_to_join(old)
    or exists (select 1 from app.profile_access where profile_id = old and account_id <> p_account)
  ) then
    perform app.invalid('Your own profile already has stories. Joining two profiles into one isn''t possible yet.');
  end if;
  update app.accounts set self_profile_id = p_profile where id = p_account;
  if old is not null then
    -- Stories shared with them follow them to the profile they now call their own.
    insert into app.story_audience (story_id, profile_id, added_by, added_at)
    select story_id, p_profile, added_by, added_at from app.story_audience where profile_id = old
    on conflict do nothing;
    if not exists (select 1 from app.story_involvement where profile_id = old) then
      delete from app.profiles where id = old;
    end if;
  end if;
end $$;

-- As 20261212050500_offers_for_roles.sql; selfHasStories leaves out memories.
create or replace function app.offer_json(o app.profile_offers) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id,
    'kind', o.kind,
    'profileId', o.profile_id,
    'profileName', (select name from app.profiles where id = o.profile_id),
    'fromName', app.account_name(o.from_account),
    'keepSender', o.keep_sender,
    'storyCount', (select count(*) from app.story_people where profile_id = o.profile_id),
    'expiresAt', o.expires_at,
    'selfHasStories', o.kind = 'claim' and exists (
      select 1 from app.accounts a
      where a.id = auth.uid() and a.self_profile_id is not null and (
        app.has_stories_to_join(a.self_profile_id)
        or exists (select 1 from app.profile_access pa where pa.profile_id = a.self_profile_id and pa.account_id <> a.id)
      )
    )
  )
$$;

revoke execute on function app.may_change_story(uuid, uuid) from public, anon, authenticated;
revoke execute on function app.removal_count(uuid) from public, anon, authenticated;
revoke execute on function app.has_stories_to_join(uuid) from public, anon, authenticated;

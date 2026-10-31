-- Public API (schema `api`). Every function:
--   * is SECURITY DEFINER with an empty search_path,
--   * resolves the caller with app.current_account() (or auth.uid() for onboarding),
--   * checks permissions itself, so no client-side check is trusted.
-- Reads return JSON shaped for the app (camelCase); see src/api/types.ts.

-- ---------------------------------------------------------------------------
-- Account
-- ---------------------------------------------------------------------------

create function api.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id,
    'displayName', a.display_name,
    'selfProfileId', a.self_profile_id,
    'email', u.email
  )
  from app.accounts a join auth.users u on u.id = a.id
  where a.id = auth.uid()
$$;

-- First sign-in: create the account and the profile that represents them.
create function api.complete_onboarding(p_display_name text, p_full_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  pid uuid;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if exists (select 1 from app.accounts where id = uid) then return api.me(); end if;
  if char_length(btrim(coalesce(p_display_name, ''))) = 0 then perform app.invalid('Add your name.'); end if;
  if char_length(btrim(coalesce(p_full_name, ''))) = 0 then perform app.invalid('Add your full name.'); end if;

  insert into app.accounts (id, display_name) values (uid, btrim(p_display_name));
  insert into app.profiles (name, created_by) values (btrim(p_full_name), uid) returning id into pid;
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (pid, uid, 'owner', uid);
  update app.accounts set self_profile_id = pid where id = uid;
  perform app.audit(uid, 'account.created', pid);
  return api.me();
end $$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create function app.profile_json(p_viewer uuid, p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'bio', p.bio,
    'label', (select label from app.relationship_labels where account_id = p_viewer and profile_id = p.id),
    'role', pa.role,
    'isGhost', not exists (select 1 from app.accounts a where a.self_profile_id = p.id),
    'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = p.id),
    'storyCount', (select count(*) from app.story_people sp where sp.profile_id = p.id)
  )
  from app.profiles p
  join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
  where p.id = p_profile
$$;

-- Profiles the caller owns or manages; self first.
create function api.list_profiles() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return coalesce((
    select jsonb_agg(app.profile_json(me, pa.profile_id) order by
      (a.self_profile_id = pa.profile_id) desc nulls last,
      app.display_name(me, pa.profile_id))
    from app.profile_access pa
    join app.accounts a on a.id = me
    where pa.account_id = me
  ), '[]'::jsonb);
end $$;

create function api.get_profile(p_profile uuid) returns jsonb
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
    ), '[]'::jsonb)
  );
end $$;

create function api.create_profile(p_name text, p_label text default null, p_bio text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  pid uuid;
begin
  if char_length(btrim(coalesce(p_name, ''))) = 0 then perform app.invalid('Add a name.'); end if;
  if char_length(btrim(p_name)) > 80 then perform app.invalid('That name is too long.'); end if;
  if char_length(btrim(coalesce(p_label, ''))) > 40 then perform app.invalid('That relationship is too long.'); end if;
  if char_length(btrim(coalesce(p_bio, ''))) > 500 then perform app.invalid('That note is too long.'); end if;

  insert into app.profiles (name, bio, created_by)
  values (btrim(p_name), btrim(coalesce(p_bio, '')), me) returning id into pid;
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (pid, me, 'owner', me);
  if btrim(coalesce(p_label, '')) <> '' then
    insert into app.relationship_labels (account_id, profile_id, label) values (me, pid, btrim(p_label));
  end if;
  perform app.audit(me, 'profile.created', pid);
  return pid;
end $$;

create function api.update_profile(p_profile uuid, p_name text, p_bio text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null then perform app.deny('Only owners and managers can edit.'); end if;
  if char_length(btrim(coalesce(p_name, ''))) = 0 then perform app.invalid('Add a name.'); end if;
  if char_length(btrim(p_name)) > 80 then perform app.invalid('That name is too long.'); end if;
  if char_length(btrim(coalesce(p_bio, ''))) > 500 then perform app.invalid('That note is too long.'); end if;
  update app.profiles set name = btrim(p_name), bio = btrim(coalesce(p_bio, '')) where id = p_profile;
  perform app.audit(me, 'profile.updated', p_profile);
end $$;

-- Labels are private to the caller; an empty label clears it.
create function api.set_label(p_profile uuid, p_label text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null then perform app.deny('You don''t have access to this person.'); end if;
  if char_length(btrim(coalesce(p_label, ''))) > 40 then perform app.invalid('That relationship is too long.'); end if;
  if btrim(coalesce(p_label, '')) = '' then
    delete from app.relationship_labels where account_id = me and profile_id = p_profile;
  else
    insert into app.relationship_labels (account_id, profile_id, label) values (me, p_profile, btrim(p_label))
    on conflict (account_id, profile_id) do update set label = excluded.label;
  end if;
end $$;

create function app.account_by_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.id from app.accounts a join auth.users u on u.id = a.id
  where lower(u.email) = lower(btrim(p_email))
$$;

-- Owner only. Managers act on stories but can't change who manages.
create function api.grant_manager(p_profile uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  target uuid;
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can add managers.'); end if;
  target := app.account_by_email(p_email);
  if target is null then perform app.invalid('No Stories account uses that email yet.'); end if;
  if app.role_for(target, p_profile) is not null then perform app.invalid('They already have access.'); end if;
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (p_profile, target, 'manager', me);
  perform app.audit(me, 'access.granted', p_profile, null, target);
end $$;

-- The owner removes anyone; a manager may only step down.
create function api.revoke_manager(p_profile uuid, p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  target_role text := app.role_for(p_account, p_profile);
begin
  if app.role_for(me, p_profile) is null then perform app.deny('You don''t have access to this person.'); end if;
  if target_role = 'owner' then perform app.deny('The owner can''t be removed; transfer ownership instead.'); end if;
  if target_role is distinct from 'manager' then perform app.invalid('They aren''t a manager.'); end if;
  if me <> p_account and app.role_for(me, p_profile) <> 'owner' then
    perform app.deny('Only the owner can remove managers.');
  end if;
  delete from app.profile_access where profile_id = p_profile and account_id = p_account;
  perform app.audit(me, 'access.revoked', p_profile, null, p_account);
end $$;

-- Hand a profile over. New owner gets everything; previous owner keeps no
-- access unless re-granted. Target by account id (an existing manager) or email.
create function api.transfer_ownership(p_profile uuid, p_account uuid default null, p_email text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  target uuid := coalesce(p_account, app.account_by_email(p_email));
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can transfer.'); end if;
  if target is null then perform app.invalid('No Stories account uses that email yet.'); end if;
  if target = me then perform app.invalid('You already own this profile.'); end if;
  -- Lock the profile's grants so concurrent transfers serialise.
  perform 1 from app.profile_access where profile_id = p_profile for update;
  delete from app.profile_access where profile_id = p_profile and account_id in (me, target);
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (p_profile, target, 'owner', me);
  perform app.audit(me, 'ownership.transferred', p_profile, null, target);
end $$;

-- ---------------------------------------------------------------------------
-- Stories
-- ---------------------------------------------------------------------------

create function app.story_json(p_viewer uuid, p_story uuid) returns jsonb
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
    'title', c.title,
    'body', c.body,
    'occurred', c.occurred,
    'tellerProfileId', c.teller_profile_id,
    'currentVersionId', c.id,
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sp.profile_id,
        'displayName', app.display_name(p_viewer, sp.profile_id),
        'isTeller', sp.is_teller,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null
      ) order by sp.is_teller desc)
      from app.story_people sp where sp.story_id = s.id
    ), '[]'::jsonb),
    'canPurge', s.is_deleted and (select count(*) from app.story_people sp where sp.story_id = s.id) <= 2
  )
  from s, c, last
$$;

create function api.get_story(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if not app.can_view_story(me, p_story) then perform app.not_found('This story isn''t available.'); end if;
  return app.story_json(me, p_story);
end $$;

-- Keyset-paginated story list. Visible stories only; optional filters to one
-- person, or to stories involving two people ("me and Dad").
--   p_sort: 'created' | 'occurred'; p_dir: 'desc' | 'asc'
--   p_cursor: {"k": <sort key>, "id": <uuid>} from the previous page.
create function api.list_stories(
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

  sql := format($q$
    select coalesce(jsonb_agg(jsonb_build_object('story', app.story_json($1, x.id), 'k', x.k) order by x.rn), '[]'::jsonb)
    from (
      select s.id, %1$s as k, row_number() over (order by %1$s %2$s, s.id %2$s) as rn
      from app.stories s
      where exists (
          select 1 from app.story_people sp
          join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = $1
          where sp.story_id = s.id)
        and ($2::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $2))
        and ($3::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $3))
        and ($4::jsonb is null or (%1$s, s.id) %3$s (($4->>'k')::%4$s, ($4->>'id')::uuid))
      order by %1$s %2$s, s.id %2$s
      limit $5
    ) x
  $q$, key_expr, p_dir, cmp, key_type);

  execute sql into rows using me, p_profile, p_with, p_cursor, page_size;

  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(r -> 'story') from jsonb_array_elements(rows) r), '[]'::jsonb),
    'nextCursor', case when jsonb_array_length(rows) = page_size then
      jsonb_build_object('k', rows -> -1 -> 'k', 'id', rows -> -1 -> 'story' -> 'id')
    end
  );
end $$;

create function api.story_history(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if not app.can_view_story(me, p_story) then perform app.not_found('This story isn''t available.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', v.id,
      'number', v.number,
      'kind', v.kind,
      'createdAt', v.created_at,
      'editorName', app.account_name(v.editor_id),
      'editedByMe', v.editor_id = me,
      'title', v.title,
      'body', v.body,
      'occurred', v.occurred,
      'tellerProfileId', v.teller_profile_id,
      'tellerName', case when v.teller_profile_id is not null then app.display_name(me, v.teller_profile_id) end,
      'tellerIsMe', exists (select 1 from app.accounts a where a.id = me and a.self_profile_id = v.teller_profile_id),
      'restoredFromNumber', (select r.number from app.story_versions r where r.id = v.restored_from)
    ) order by v.number desc)
    from app.story_versions v where v.story_id = p_story
  ), '[]'::jsonb);
end $$;

create function api.create_story(p_teller uuid, p_title text, p_body text, p_occurred jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  others uuid[] := app.validate_draft(me, p_teller, p_title, p_body, p_occurred);
  sid uuid;
begin
  insert into app.stories (created_by, occurred_sort) values (me, app.occurred_sort(p_occurred)) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, btrim(coalesce(p_title, '')), btrim(p_body), p_occurred);
  perform app.set_story_people(sid, p_teller, others);
  perform app.audit(me, 'story.created', null, sid);
  return sid;
end $$;

-- Lock the story row and check the caller can act on it.
create function app.lock_story(p_actor uuid, p_story uuid) returns app.stories
language plpgsql security definer set search_path = '' as $$
declare s app.stories;
begin
  select * into s from app.stories where id = p_story for update;
  if s.id is null or not app.can_view_story(p_actor, p_story) then
    perform app.not_found('This story isn''t available.');
  end if;
  return s;
end $$;

create function api.edit_story(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  prev app.story_versions := app.latest_content(p_story);
  others uuid[];
begin
  if s.is_deleted then perform app.invalid('Restore this story before editing it.'); end if;
  others := app.validate_draft(
    me, p_teller, p_title, p_body, p_occurred,
    prev.teller_profile_id, array_append(app.mentioned_ids(prev.body), prev.teller_profile_id)
  );
  if prev.teller_profile_id = p_teller and prev.title = btrim(coalesce(p_title, ''))
     and prev.body = btrim(p_body) and prev.occurred = p_occurred then
    perform app.invalid('Nothing has changed.');
  end if;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, title, body, occurred)
  values (p_story, s.current_version + 1, me, 'content', p_teller, btrim(coalesce(p_title, '')), btrim(p_body), p_occurred);
  update app.stories set current_version = s.current_version + 1, occurred_sort = app.occurred_sort(p_occurred),
    updated_at = now() where id = p_story;
  perform app.set_story_people(p_story, p_teller, others);
  perform app.audit(me, 'story.edited', null, p_story);
end $$;

-- Deletion appends a tombstone; people involved are kept so owners/managers
-- can still find, restore or permanently delete it.
create function api.delete_story(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
begin
  if s.is_deleted then perform app.invalid('This story is already deleted.'); end if;
  insert into app.story_versions (story_id, number, editor_id, kind)
  values (p_story, s.current_version + 1, me, 'deleted');
  update app.stories set current_version = s.current_version + 1, is_deleted = true, updated_at = now()
  where id = p_story;
  perform app.audit(me, 'story.deleted', null, p_story);
end $$;

-- Restoring copies an earlier content version forward as a new version.
create function api.restore_version(p_story uuid, p_version uuid) returns void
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
  if cur.kind = 'content' and cur.teller_profile_id = src.teller_profile_id and cur.title = src.title
     and cur.body = src.body and cur.occurred = src.occurred then
    perform app.invalid('This is already the current version.');
  end if;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, title, body, occurred, restored_from)
  values (p_story, s.current_version + 1, me, 'content', src.teller_profile_id, src.title, src.body, src.occurred, src.id);
  update app.stories set current_version = s.current_version + 1, is_deleted = false,
    occurred_sort = app.occurred_sort(src.occurred), updated_at = now() where id = p_story;
  perform app.set_story_people(
    p_story, src.teller_profile_id,
    array(select id from unnest(app.mentioned_ids(src.body)) id where id <> src.teller_profile_id)
  );
  perform app.audit(me, 'story.restored', null, p_story);
end $$;

-- Permanently erase a deleted story and all versions. 3+ people need a
-- removal request instead (not built yet).
create function api.purge_story(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
begin
  if not s.is_deleted then perform app.invalid('Delete the story first.'); end if;
  if (select count(*) from app.story_people where story_id = p_story) > 2 then
    perform app.invalid('Stories with three or more people need a removal request. Coming soon.');
  end if;
  delete from app.stories where id = p_story;
  perform app.audit(me, 'story.purged', null, p_story);
end $$;

-- ---------------------------------------------------------------------------
-- Grants: only signed-in users may call the API; nothing else is reachable.
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

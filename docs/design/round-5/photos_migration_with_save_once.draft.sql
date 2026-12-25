-- Photos (US-MEDIA-01 to -04, US-DELETE-13, US-SELF-04 photo part).
--
-- * app.photos: one row per picture. It belongs to one story, or is one page's
--   face, or is still waiting to be saved. It never moves between stories.
-- * app.story_version_photos: which photos, in which order and with which
--   words, each version of a story has.
-- * Bucket "photos" is private. Files: <photo id>/card.jpg, <photo id>/full.jpg.
--   The app may add a file only for a photo it just started, may read one only
--   while api.can_read_photo says so, and may never change or delete one.
-- * app.sweep_photos (pg_cron, every 5 minutes) removes files whose photo row
--   is gone, whatever removed it, and photos never saved within a day.
--
-- For a database that already has the save_once migration.
-- Needs [storage] enabled = true. Replaces the last definitions of
-- api.create_story, api.add_memory, api.edit_story, api.restore_version,
-- api.story_history, app.story_json, app.profile_json, app.erase_page_now.

create table app.photos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  made_by uuid references app.accounts (id) on delete set null,
  story_id uuid references app.stories (id) on delete cascade,
  profile_id uuid references app.profiles (id) on delete cascade,
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  check (story_id is null or profile_id is null)
);
create unique index photos_one_face on app.photos (profile_id) where profile_id is not null;
create index photos_by_story on app.photos (story_id) where story_id is not null;
create index photos_by_maker on app.photos (made_by, created_at);
alter table app.photos enable row level security;

create table app.story_version_photos (
  version_id uuid not null references app.story_versions (id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  photo_id uuid not null references app.photos (id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 200),
  primary key (version_id, position),
  unique (version_id, photo_id)
);
create index story_version_photos_by_photo on app.story_version_photos (photo_id);
alter table app.story_version_photos enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function app.face_of(p_profile uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from app.photos where profile_id = p_profile
$$;

-- A version's photos as the app shows them.
create function app.version_photos(p_version uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'caption', vp.caption, 'width', p.width, 'height', p.height) order by vp.position), '[]'::jsonb)
  from app.story_version_photos vp join app.photos p on p.id = vp.photo_id
  where vp.version_id = p_version
$$;

-- The same photos as [{id, caption}], for comparing and copying.
create function app.photo_list(p_version uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', vp.photo_id, 'caption', vp.caption) order by vp.position), '[]'::jsonb)
  from app.story_version_photos vp where vp.version_id = p_version
$$;

-- Every named file is there, is a JPEG and is within 3 MB. The bucket checks
-- type and size on upload; this checks again before anything is saved.
create function app.photo_uploaded(p_photo uuid, p_sizes text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = cardinality(p_sizes)
  from storage.objects o
  where o.bucket_id = 'photos'
    and o.name = any (select p_photo::text || '/' || z || '.jpg' from unnest(p_sizes) z)
    and o.metadata ->> 'mimetype' = 'image/jpeg'
    and (o.metadata ->> 'size')::bigint between 1 and 3145728
$$;

-- Checks the photos sent with a story and returns them as [{id, caption}].
-- A photo must already be in this story, or be one the caller just added and
-- has not used anywhere: seeing a photo never lets anyone put it elsewhere.
create function app.check_photos(p_actor uuid, p_story uuid, p_photos jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  pid uuid;
  words text;
  ph app.photos;
  seen uuid[] := '{}';
  result jsonb := '[]'::jsonb;
  gone constant text := 'One of these photos isn''t available any more. Remove it and add it again.';
begin
  if p_photos is null or p_photos = 'null'::jsonb then return result; end if;
  if jsonb_typeof(p_photos) <> 'array' then perform app.invalid('Those photos couldn''t be read.'); end if;
  if jsonb_array_length(p_photos) > 4 then perform app.invalid('A story can hold up to 4 photos.'); end if;
  for item in select e.value from jsonb_array_elements(p_photos) with ordinality e order by e.ordinality loop
    if jsonb_typeof(item) <> 'object'
       or coalesce(item ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform app.invalid('Those photos couldn''t be read.');
    end if;
    pid := (item ->> 'id')::uuid;
    words := coalesce(app.clean(item ->> 'caption'), '');
    if char_length(words) > 200 then perform app.invalid('Those words about a photo are too long.'); end if;
    if pid = any (seen) then perform app.invalid('The same photo is there twice.'); end if;
    seen := seen || pid;
    select * into ph from app.photos where id = pid for update;
    if ph.id is null then perform app.invalid(gone); end if;
    if ph.story_id is not null and ph.story_id = p_story then
      null;
    elsif ph.story_id is null and ph.profile_id is null and ph.made_by = p_actor then
      if not app.photo_uploaded(pid, array['card', 'full']) then
        perform app.invalid('A photo didn''t finish uploading. Try again.');
      end if;
    else
      perform app.invalid(gone);
    end if;
    result := result || jsonb_build_object('id', pid, 'caption', words);
  end loop;
  return result;
end $$;

-- Files keep no link to who uploaded them, so erasing an account is never
-- blocked by, or leaves its id on, a file.
create function app.disown_photo_files(p_photos uuid[]) returns void
language sql security definer set search_path = '' as $$
  update storage.objects set owner = null, owner_id = null
  where bucket_id = 'photos'
    and name = any (select id::text || '/' || z || '.jpg' from unnest(p_photos) id, unnest(array['card', 'full']) z)
$$;

-- Puts checked photos on a version.
create function app.keep_photos(p_story uuid, p_version uuid, p_photos jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare fresh uuid[];
begin
  with taken as (
    update app.photos set story_id = p_story
    where story_id is null and profile_id is null
      and id in (select (e ->> 'id')::uuid from jsonb_array_elements(p_photos) e)
    returning id)
  select coalesce(array_agg(id), '{}') into fresh from taken;
  if cardinality(fresh) > 0 then perform app.disown_photo_files(fresh); end if;
  insert into app.story_version_photos (version_id, position, photo_id, caption)
  select p_version, e.ordinality, (e.value ->> 'id')::uuid, e.value ->> 'caption'
  from jsonb_array_elements(p_photos) with ordinality e;
end $$;

-- ---------------------------------------------------------------------------
-- API
-- ---------------------------------------------------------------------------

-- Before uploading: makes the photo and returns its id. The app then uploads
-- <id>/card.jpg and <id>/full.jpg within the hour.
create function api.start_photo(p_width int, p_height int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  pid uuid;
begin
  if p_width is null or p_height is null or p_width not between 1 and 10000 or p_height not between 1 and 10000 then
    perform app.invalid('That photo couldn''t be read. Try another one.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('photo:' || me::text, 0));
  if (select count(*) from app.photos where made_by = me and created_at > now() - interval '1 hour') >= 60 then
    perform app.invalid('That''s a lot of photos at once. Wait an hour, then add more.');
  end if;
  insert into app.photos (made_by, width, height) values (me, p_width, p_height) returning id into pid;
  return pid;
end $$;

-- Owner or helper: the page's face. null takes it off. The old one is erased.
create function api.set_face(p_profile uuid, p_photo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  ph app.photos;
begin
  if app.role_for(me, p_profile) is null then perform app.not_found('This person isn''t available.'); end if;
  perform 1 from app.profiles where id = p_profile for update;
  if p_photo is not null then
    select * into ph from app.photos where id = p_photo for update;
    if ph.id is null or ph.made_by is distinct from me or ph.story_id is not null or ph.profile_id is not null
       or not app.photo_uploaded(p_photo, array['card']) then
      perform app.invalid('That photo didn''t finish uploading. Try again.');
    end if;
  end if;
  delete from app.photos where profile_id = p_profile;
  if p_photo is null then
    perform app.audit(me, 'profile.photo_removed', p_profile);
    return;
  end if;
  update app.photos set profile_id = p_profile where id = p_photo;
  perform app.disown_photo_files(array[p_photo]);
  perform app.audit(me, 'profile.photo_set', p_profile);
end $$;

-- Storage asks these two for every file (policies below). They live in api, not
-- app, because every migration ends by revoking execute on schema app. Called
-- directly they answer only true or false about the caller, and false is the
-- same for a hidden photo and one that never existed.
create function api.can_read_photo(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  ph app.photos;
  access text;
begin
  if me is null or p_path !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(card|full)\.jpg$' then return false; end if;
  if not exists (select 1 from app.accounts where id = me and closing_at is null) then return false; end if;
  select * into ph from app.photos where id = split_part(p_path, '/', 1)::uuid;
  if ph.profile_id is not null then return app.role_for(me, ph.profile_id) is not null; end if;
  if ph.story_id is null then return false; end if;
  access := app.story_access(me, ph.story_id);
  -- The people in it see every version (History), deleted or not.
  if access = 'coowner' then return true; end if;
  -- Someone it was shared with sees only what the story shows today.
  if access = 'reader' then
    return exists (
      select 1 from app.stories s
      join app.story_version_photos vp on vp.version_id = (app.latest_content(s.id)).id
      where s.id = ph.story_id and not s.is_deleted and vp.photo_id = ph.id);
  end if;
  return false;
end $$;

create function api.can_add_photo(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or p_path !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(card|full)\.jpg$' then return false; end if;
  return exists (
    select 1 from app.photos p join app.accounts a on a.id = p.made_by
    where p.id = split_part(p_path, '/', 1)::uuid and p.made_by = me and a.closing_at is null
      and p.story_id is null and p.profile_id is null and p.created_at > now() - interval '1 hour');
end $$;

-- New arguments need new functions: with both kept, a call without photos
-- would match two.
drop function api.create_story(uuid, text, text, jsonb, uuid);
drop function api.add_memory(uuid, uuid, text, text, jsonb, uuid);
drop function app.saved_before(uuid, uuid, uuid, text, text, jsonb);
drop function api.edit_story(uuid, uuid, text, text, jsonb);

create function app.saved_before(
  p_actor uuid, p_key uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_photos jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if p_key is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text || p_key::text, 0));
  select id into sid from app.stories where created_by = p_actor and save_key = p_key;
  if sid is null then return null; end if;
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
      -- Photos already saved with this story pass this check.
      and (p_photos is null or app.photo_list(v.id) = app.check_photos(p_actor, sid, p_photos))
  ) then return sid; end if;
  -- Null leaves the photos alone: a draft reopened after a restart has lost its
  -- photos, but the first try may have saved them.
  perform api.edit_story(sid, p_teller, p_title, p_body, p_occurred, p_photos);
  return sid;
end $$;

create or replace function api.create_story(p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_key uuid default null, p_photos jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  sid uuid := app.saved_before(me, p_key, p_teller, p_title, p_body, p_occurred, p_photos);
  others uuid[];
  vid uuid;
  photos jsonb;
begin
  if sid is not null then return sid; end if;
  others := app.validate_draft(me, p_teller, p_title, p_body, p_occurred);
  photos := app.check_photos(me, null, p_photos);
  insert into app.stories (created_by, occurred_sort, save_key)
  values (me, app.occurred_sort(p_occurred), p_key) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred)
  returning id into vid;
  perform app.keep_photos(sid, vid, photos);
  perform app.set_story_people(sid, p_teller, others);
  perform app.audit(me, 'story.created', null, sid);
  return sid;
end $$;

create or replace function api.add_memory(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_key uuid default null, p_photos jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  root app.stories;
  sid uuid := app.saved_before(me, p_key, p_teller, p_title, p_body, p_occurred, p_photos);
  vid uuid;
  photos jsonb;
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
  photos := app.check_photos(me, null, p_photos);
  insert into app.stories (created_by, occurred_sort, reply_to, is_memory, save_key)
  values (me, app.occurred_sort(p_occurred), root.id, true, p_key) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred)
  returning id into vid;
  perform app.keep_photos(sid, vid, photos);
  perform app.set_story_people(sid, p_teller, '{}');
  perform app.audit(me, 'story.memory_added', null, sid);
  return sid;
end $$;

create or replace function api.edit_story(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_photos jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  prev app.story_versions := app.latest_content(p_story);
  others uuid[] := '{}';
  vid uuid;
  photos jsonb;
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
  -- Left out: the photos stay as they are. An empty list takes them all off.
  photos := case when p_photos is null or p_photos = 'null'::jsonb then app.photo_list(prev.id) else app.check_photos(me, p_story, p_photos) end;
  if prev.teller_profile_id = p_teller and prev.title = app.clean(p_title)
     and prev.body = app.clean(p_body) and prev.occurred is not distinct from p_occurred
     and app.photo_list(prev.id) = photos then
    perform app.invalid('Nothing has changed.');
  end if;
  -- Keep the saved teller name unless the teller changes.
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (p_story, s.current_version + 1, me, 'content', p_teller,
    case when p_teller = prev.teller_profile_id then prev.teller_display else app.teller_display_for(me, p_teller) end, app.clean(p_title), app.clean(p_body), p_occurred)
  returning id into vid;
  perform app.keep_photos(p_story, vid, photos);
  update app.stories set current_version = s.current_version + 1, occurred_sort = app.occurred_sort(p_occurred),
    updated_at = now() where id = p_story;
  perform app.set_story_people(p_story, p_teller, others);
  perform app.audit(me, 'story.edited', null, p_story);
end $$;

create or replace function api.restore_version(p_story uuid, p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  src app.story_versions;
  cur app.story_versions;
  vid uuid;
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
     and cur.body = src.body and cur.occurred is not distinct from src.occurred
     and app.photo_list(cur.id) = app.photo_list(src.id) then
    perform app.invalid('This is already the current version.');
  end if;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred, restored_from)
  values (p_story, s.current_version + 1, me, 'content', src.teller_profile_id, src.teller_display, src.title, src.body, src.occurred, src.id)
  returning id into vid;
  perform app.keep_photos(p_story, vid, app.photo_list(src.id));
  update app.stories set current_version = s.current_version + 1, is_deleted = false,
    occurred_sort = app.occurred_sort(src.occurred), updated_at = now() where id = p_story;
  perform app.set_story_people(
    p_story, src.teller_profile_id,
    array(select id from unnest(app.mentioned_ids(src.body)) id where id <> src.teller_profile_id)
  );
  perform app.audit(me, 'story.restored', null, p_story);
end $$;

create or replace function api.story_history(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  -- Readers see the current version only.
  if app.story_access(me, p_story) = 'reader' then perform app.deny('Only the people in a story can see its history.'); end if;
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
      'photos', app.version_photos(v.id),
      'tellerProfileId', v.teller_profile_id,
      'tellerName', case when v.teller_profile_id is not null then app.visible_name(me, v.teller_profile_id, v.body, v.teller_display) end,
      'tellerIsMe', exists (select 1 from app.accounts a where a.id = me and a.self_profile_id = v.teller_profile_id),
      'restoredFromNumber', (select r.number from app.story_versions r where r.id = v.restored_from)
    ) order by v.number desc)
    from app.story_versions v where v.story_id = p_story
  ), '[]'::jsonb);
end $$;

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
    'photos', case when s.is_deleted then '[]'::jsonb else app.version_photos(c.id) end,
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sp.profile_id,
        'displayName', app.visible_name(p_viewer, sp.profile_id, c.body, case when sp.is_teller then c.teller_display end),
        'isTeller', sp.is_teller,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null,
        -- Their face, only for someone who can open their page.
        'face', case when app.role_for(p_viewer, sp.profile_id) is not null then app.face_of(sp.profile_id) end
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

create or replace function app.profile_json(p_viewer uuid, p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'bio', p.bio,
    'label', (select label from app.relationship_labels where account_id = p_viewer and profile_id = p.id),
    'role', pa.role,
    'isGhost', not exists (select 1 from app.accounts a where a.self_profile_id = p.id),
    'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = p.id),
    'storyCount', (select count(*) from app.story_people sp where sp.profile_id = p.id),
    'isRemembered', p.remembered_at is not null,
    'passedYear', p.passed_year,
    'face', app.face_of(p.id)
  )
  from app.profiles p
  join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
  where p.id = p_profile
$$;

create or replace function app.erase_page_now(p_actor uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor_self uuid := (select self_profile_id from app.accounts where id = p_actor);
  gone uuid[];
  left_behind uuid[];
  s uuid;
begin
  select coalesce(array_agg(i.story_id), '{}') into gone
  from app.story_involvement i
  where i.profile_id = p_profile
    and not exists (
      select 1 from app.story_people sp join app.profile_access pa on pa.profile_id = sp.profile_id
      where sp.story_id = i.story_id and pa.account_id <> p_actor)
    and not exists (
      select 1 from app.story_audience au join app.profile_access pa on pa.profile_id = au.profile_id
      where au.story_id = i.story_id and pa.account_id <> p_actor)
    and not exists (
      select 1 from app.story_involvement j
      where j.story_id = i.story_id and j.profile_id <> p_profile and j.profile_id is distinct from actor_self
        and exists (select 1 from app.profile_access pa where pa.profile_id = j.profile_id));
  select coalesce(array_agg(distinct j.profile_id), '{}') into left_behind
  from app.story_involvement j
  where j.story_id = any (gone) and j.profile_id <> p_profile;

  foreach s in array gone loop
    delete from app.stories where id = s;
    perform app.audit(p_actor, 'story.purged', null, s);
  end loop;

  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and status = 'pending';
  update app.profile_requests set status = 'declined', decided_at = now(), decided_by = p_actor, closed_reason = 'closed'
  where profile_id = p_profile and status = 'pending';
  update app.accounts set self_profile_id = null where self_profile_id = p_profile;
  if exists (select 1 from app.story_involvement where profile_id = p_profile) then
    delete from app.relationship_labels where profile_id = p_profile;
    delete from app.profile_access where profile_id = p_profile;
    update app.profiles set bio = '' where id = p_profile;
    -- The page stays only as a name, so its face goes too.
    delete from app.photos where profile_id = p_profile;
  else
    delete from app.profiles where id = p_profile;
  end if;

  delete from app.profiles p
  where p.id = any (left_behind)
    and not exists (select 1 from app.story_involvement i where i.profile_id = p.id)
    and not exists (select 1 from app.profile_access pa where pa.profile_id = p.id)
    and not exists (select 1 from app.accounts a where a.self_profile_id = p.id);
  perform app.audit(p_actor, 'profile.erased', p_profile);
end $$;

-- ---------------------------------------------------------------------------
-- Private bucket and its two policies. No update or delete policy: a saved
-- photo can't be swapped, and only the sweep removes files.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and api.can_read_photo(name));
create policy photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and api.can_add_photo(name));

-- ---------------------------------------------------------------------------
-- Clean-up
-- ---------------------------------------------------------------------------

-- Erasing an account drops its unsaved photos and its id on their files.
create function app.accounts_release_photos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare waiting uuid[];
begin
  select coalesce(array_agg(id), '{}') into waiting
  from app.photos where made_by = old.id and story_id is null and profile_id is null;
  perform app.disown_photo_files(waiting);
  delete from app.photos where id = any (waiting);
  return old;
end $$;
create trigger accounts_release_photos before delete on app.accounts
  for each row execute function app.accounts_release_photos();

-- Files are deleted through the Storage API (deleting the row in SQL would
-- leave the file behind). A file whose photo is gone is asked for again every
-- run until it is gone. Returns how many were asked for, or -1 when the two
-- secrets are missing.
create function app.sweep_photos() returns int
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  key text;
  f record;
  n int := 0;
begin
  delete from app.photos
  where story_id is null and profile_id is null and created_at < now() - interval '24 hours';
  select decrypted_secret into base from vault.decrypted_secrets where name = 'photos_api_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'photos_service_key';
  if base is null or key is null then
    raise warning 'Photo files are not being erased: set photos_api_url and photos_service_key in Vault.';
    return -1;
  end if;
  for f in
    select o.name from storage.objects o
    where o.bucket_id = 'photos'
      and not exists (select 1 from app.photos p where p.id::text = split_part(o.name, '/', 1))
    order by random() limit 200
  loop
    perform net.http_delete(
      url := base || '/storage/v1/object/photos/' || f.name,
      headers := jsonb_build_object('apikey', key),
      timeout_milliseconds := 10000);
    n := n + 1;
  end loop;
  return n;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sweep-photos', '*/5 * * * *', 'select app.sweep_photos()');
  end if;
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;
grant execute on function app.finish_account_closures() to service_role;

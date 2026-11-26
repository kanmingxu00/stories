-- Teller names saved on stories, and the read-only reader role (owner input
-- 2026-11-26; decision B5 of 2026-11-25). See docs/decisions.md.

-- What the writer called the teller when the version was written ("Dad").
-- Readers who can't open the teller's profile see this instead of "Someone".
alter table app.story_versions
  add column teller_display text check (char_length(teller_display) <= 80);

update app.story_versions v set teller_display = coalesce(
  (select label from app.relationship_labels l where l.account_id = v.editor_id and l.profile_id = v.teller_profile_id),
  (select name from app.profiles p where p.id = v.teller_profile_id))
where v.kind = 'content';

-- Readers: profiles a story is shared with. Whoever owns or manages an
-- audience profile can read the story but not change it. Kept only while the
-- story exists.
create table app.story_audience (
  story_id uuid not null references app.stories (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  added_by uuid references app.accounts (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);
create index story_audience_by_profile on app.story_audience (profile_id, story_id);
alter table app.story_audience enable row level security;

-- The name the actor sees for a teller when writing: their label, else the name.
create function app.teller_display_for(p_actor uuid, p_teller uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(coalesce(
    (select label from app.relationship_labels where account_id = p_actor and profile_id = p_teller),
    (select name from app.profiles where id = p_teller)), 80)
$$;

-- 'coowner' (owns or manages someone in the story), 'reader' (owns or manages
-- a profile it is shared with), or null.
create function app.story_access(p_viewer uuid, p_story uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when app.can_view_story(p_viewer, p_story) then 'coowner'
    when exists (
      select 1 from app.story_audience a
      join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = p_viewer
      where a.story_id = p_story) then 'reader'
  end
$$;

-- Names follow access (decision 9), now with the teller's saved name: label,
-- else the profile name if the viewer can open it, else the writer's text for
-- a mention, else the claimed account's chosen name, else the saved teller
-- name, else "Someone".
create function app.visible_name(p_viewer uuid, p_profile uuid, p_body text, p_teller_text text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select label from app.relationship_labels where account_id = p_viewer and profile_id = p_profile),
    (select p.name from app.profiles p
      join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
      where p.id = p_profile),
    (regexp_match(coalesce(p_body, ''), '@\[([^\]\n]+)\]\(p:' || p_profile::text || '\)'))[1],
    (select display_name from app.accounts where self_profile_id = p_profile),
    p_teller_text,
    'Someone'
  )
$$;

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
  return s;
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
    -- The teller's side may widen the audience (B6).
    'canShare', not s.is_deleted and app.role_for(p_viewer, c.teller_profile_id) is not null,
    'canPurge', s.is_deleted and (select count(*) from app.story_involvement i where i.story_id = s.id) <= 2
  )
  from s, c, last
$$;

create or replace function api.get_story(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  return app.story_json(me, p_story);
end $$;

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
      'tellerProfileId', v.teller_profile_id,
      'tellerName', case when v.teller_profile_id is not null then app.visible_name(me, v.teller_profile_id, v.body, v.teller_display) end,
      'tellerIsMe', exists (select 1 from app.accounts a where a.id = me and a.self_profile_id = v.teller_profile_id),
      'restoredFromNumber', (select r.number from app.story_versions r where r.id = v.restored_from)
    ) order by v.number desc)
    from app.story_versions v where v.story_id = p_story
  ), '[]'::jsonb);
end $$;

create or replace function api.create_story(p_teller uuid, p_title text, p_body text, p_occurred jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  others uuid[] := app.validate_draft(me, p_teller, p_title, p_body, p_occurred);
  sid uuid;
begin
  insert into app.stories (created_by, occurred_sort) values (me, app.occurred_sort(p_occurred)) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred);
  perform app.set_story_people(sid, p_teller, others);
  perform app.audit(me, 'story.created', null, sid);
  return sid;
end $$;

create or replace function api.edit_story(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb)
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
  perform app.validate_draft(
    me, src.teller_profile_id, src.title, src.body, src.occurred,
    (app.latest_content(p_story)).teller_profile_id,
    array_append(app.mentioned_ids((app.latest_content(p_story)).body), (app.latest_content(p_story)).teller_profile_id)
  );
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


-- The old three-argument form has no callers left.
drop function app.visible_name(uuid, uuid, text);

-- ---------------------------------------------------------------------------
-- Sharing with readers
-- ---------------------------------------------------------------------------

-- Share a story with the person who uses an email. Only the teller's side
-- (owners/managers of the teller profile) may widen the audience (B6).
create function api.share_story(p_story uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  target uuid := app.account_by_email(p_email);
  target_self uuid;
begin
  if s.is_deleted then perform app.invalid('Restore this story before sharing it.'); end if;
  if app.role_for(me, (app.latest_content(p_story)).teller_profile_id) is null then
    perform app.deny('Only the teller''s side can share this story.');
  end if;
  select self_profile_id into target_self from app.accounts where id = target;
  if target_self is null then perform app.invalid('No Stories account uses that email yet.'); end if;
  if app.story_access(target, p_story) is not null then perform app.invalid('They can already see it.'); end if;
  insert into app.story_audience (story_id, profile_id, added_by) values (p_story, target_self, me);
  perform app.audit(me, 'story.shared', target_self, p_story, target);
end $$;

-- Stop sharing with a reader. Anyone in the story may narrow the audience, and
-- a reader may leave.
create function api.unshare_story(p_story uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  access text := app.story_access(me, p_story);
begin
  if access is null then perform app.not_found('This story isn''t available.'); end if;
  if access = 'reader' and app.role_for(me, p_profile) is null then
    perform app.deny('Only the people in a story can change who it''s shared with.');
  end if;
  if not exists (select 1 from app.story_audience where story_id = p_story and profile_id = p_profile) then
    perform app.invalid('It isn''t shared with them.');
  end if;
  delete from app.story_audience where story_id = p_story and profile_id = p_profile;
  perform app.audit(me, 'story.unshared', p_profile, p_story);
end $$;

-- Who a story is shared with. For the people in the story only.
create function api.story_audience(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  if app.story_access(me, p_story) = 'reader' then perform app.deny('Only the people in a story can see who it''s shared with.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profileId', a.profile_id,
      'displayName', app.visible_name(me, a.profile_id, null, null),
      'addedAt', a.added_at
    ) order by a.added_at)
    from app.story_audience a where a.story_id = p_story
  ), '[]'::jsonb);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

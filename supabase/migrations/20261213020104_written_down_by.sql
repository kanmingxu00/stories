-- Bylines say who wrote a story and whose story it is (US-HOME-07, JOY-R4-02).
-- As 20261212060100_memory_fixes.sql, plus writerIsTeller: whether the account
-- that wrote the story down has the teller as its own profile. The client then
-- says "written down by <writer>" only when someone else wrote it down, and the
-- About you card never names a teller (who may have died) as its writer.
-- Only a boolean is added, and only to a story the viewer can already read.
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
    'canPurge', s.is_deleted and (select count(*) from app.story_involvement i where i.story_id = s.id) <= 2,
    'isMemory', s.is_memory,
    -- The original, only for a viewer who can open it.
    'replyTo', case when s.reply_to is not null and app.story_access(p_viewer, s.reply_to) is not null
      then s.reply_to end
  )
  from s, c, last
$$;

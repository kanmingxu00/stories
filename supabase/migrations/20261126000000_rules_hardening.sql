-- Rules hardening (decisions 2026-11-25: 3, 4, 5, 8, 9-labels; validation gaps
-- found by tests/e2e). Redefines the affected functions; see docs/decisions.md.

-- Whitespace-only input (spaces, tabs, line breaks) counts as empty.
create function app.clean(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(coalesce(t, ''), E' \t\r\n\f\v')
$$;

-- Everyone who has ever appeared in a story, across all versions (decision 4).
-- Insert-only; removed only with the story (purge).
create table app.story_involvement (
  story_id uuid not null references app.stories (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  primary key (story_id, profile_id)
);
alter table app.story_involvement enable row level security;

insert into app.story_involvement (story_id, profile_id)
select distinct v.story_id, p.id
from app.story_versions v
cross join lateral unnest(array_append(app.mentioned_ids(v.body), v.teller_profile_id)) as p(id)
where v.kind = 'content'
on conflict do nothing;

-- Labels exist only while the access they were set under lasts (decision 9).
delete from app.relationship_labels l
where not exists (
  select 1 from app.profile_access pa where pa.account_id = l.account_id and pa.profile_id = l.profile_id
);

-- What a viewer is shown for a person in a story (decision 9, names follow
-- access): their own label, else the profile name if they can open it, else
-- the writer's text from the story ("Mom"), else, for a teller who has
-- claimed their profile, the name they chose to be called. Never the full
-- name of a profile the viewer cannot open.
create function app.visible_name(p_viewer uuid, p_profile uuid, p_body text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select label from app.relationship_labels where account_id = p_viewer and profile_id = p_profile),
    (select p.name from app.profiles p
      join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
      where p.id = p_profile),
    (regexp_match(coalesce(p_body, ''), '@\[([^\]
]+)\]\(p:' || p_profile::text || '\)'))[1],
    (select display_name from app.accounts where self_profile_id = p_profile),
    'Someone'
  )
$$;

create or replace function app.validate_point(p jsonb, label text) returns void
language plpgsql immutable set search_path = '' as $$
declare y int; m int; d int;
begin
  if p is null or jsonb_typeof(p) <> 'object' then perform app.invalid(label || ' needs a year.'); end if;
  if exists (select 1 from jsonb_object_keys(p) k where k not in ('year', 'month', 'day')) then
    perform app.invalid(label || ' has unexpected fields.');
  end if;
  if jsonb_typeof(p -> 'year') is distinct from 'number' then perform app.invalid(label || ' needs a year.'); end if;
  if p ? 'month' and jsonb_typeof(p -> 'month') <> 'number' then perform app.invalid(label || ' has an invalid month.'); end if;
  if p ? 'day' and jsonb_typeof(p -> 'day') <> 'number' then perform app.invalid(label || ' has an invalid day.'); end if;
  if (p ->> 'year')::numeric % 1 <> 0 then perform app.invalid(label || ' needs a whole year.'); end if;
  if p ? 'month' and (p ->> 'month')::numeric % 1 <> 0 then perform app.invalid(label || ' has an invalid month.'); end if;
  if p ? 'day' and (p ->> 'day')::numeric % 1 <> 0 then perform app.invalid(label || ' has an invalid day.'); end if;
  y := (p ->> 'year')::int;
  m := (p ->> 'month')::int;
  d := (p ->> 'day')::int;
  if y < 1000 then perform app.invalid('That year is too early.'); end if;
  if d is not null and m is null then perform app.invalid(label || ' has a day but no month.'); end if;
  if m is not null and (m < 1 or m > 12) then perform app.invalid(label || ' has an invalid month.'); end if;
  if d is not null then
    begin
      perform make_date(y, m, d);
    exception when others then
      perform app.invalid(label || ' has an invalid day.');
    end;
  end if;
end $$;

create or replace function app.validate_occurred(o jsonb) returns void
language plpgsql stable set search_path = '' as $$
declare today int := extract(year from current_date)::int * 10000
  + extract(month from current_date)::int * 100 + extract(day from current_date)::int;
begin
  if o is null or jsonb_typeof(o) <> 'object' then perform app.invalid('Add when it happened.'); end if;
  if exists (select 1 from jsonb_object_keys(o) k where k not in ('from', 'to', 'decade', 'circa')) then
    perform app.invalid('The date has unexpected fields.');
  end if;
  perform app.validate_point(o -> 'from', 'The date');
  if app.occurred_sort(o) > today then perform app.invalid('A story can''t happen in the future.'); end if;
  if o ? 'to' then
    perform app.validate_point(o -> 'to', 'The end date');
    if ((o -> 'to' ->> 'year')::int * 10000 + coalesce((o -> 'to' ->> 'month')::int, 1) * 100
        + coalesce((o -> 'to' ->> 'day')::int, 1))
       < ((o -> 'from' ->> 'year')::int * 10000 + coalesce((o -> 'from' ->> 'month')::int, 1) * 100
        + coalesce((o -> 'from' ->> 'day')::int, 1)) then
      perform app.invalid('The end date is before the start.');
    end if;
    if ((o -> 'to' ->> 'year')::int * 10000 + coalesce((o -> 'to' ->> 'month')::int, 1) * 100
        + coalesce((o -> 'to' ->> 'day')::int, 1)) > today then
      perform app.invalid('A story can''t end in the future.');
    end if;
  end if;
end $$;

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
  if p_teller is distinct from p_prev_teller and app.role_for(p_actor, p_teller) is null then
    perform app.deny('You can only tell stories as people you own or manage.');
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
  where not (id = any (p_prev_people)) and app.role_for(p_actor, id) is null
  limit 1;
  if blocked is not null then perform app.deny('You''ve mentioned someone you don''t have access to.'); end if;

  perform app.validate_occurred(p_occurred);
  return others;
end $$;

create or replace function app.set_story_people(p_story uuid, p_teller uuid, p_others uuid[]) returns void
language sql security definer set search_path = '' as $$
  delete from app.story_people where story_id = p_story;
  insert into app.story_people (story_id, profile_id, is_teller)
  select p_story, p_teller, true
  union all
  select p_story, id, false from unnest(p_others) id where id <> p_teller;
  insert into app.story_involvement (story_id, profile_id)
  select p_story, id from unnest(array_append(p_others, p_teller)) id
  on conflict do nothing;
$$;

create or replace function api.complete_onboarding(p_display_name text, p_full_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  pid uuid;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if exists (select 1 from app.accounts where id = uid) then return api.me(); end if;
  if app.clean(p_display_name) = '' then perform app.invalid('Add your name.'); end if;
  if app.clean(p_full_name) = '' then perform app.invalid('Add your full name.'); end if;
  if char_length(app.clean(p_display_name)) > 80 then perform app.invalid('That name is too long.'); end if;
  if char_length(app.clean(p_full_name)) > 80 then perform app.invalid('That name is too long.'); end if;

  insert into app.accounts (id, display_name) values (uid, app.clean(p_display_name));
  insert into app.profiles (name, created_by) values (app.clean(p_full_name), uid) returning id into pid;
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (pid, uid, 'owner', uid);
  update app.accounts set self_profile_id = pid where id = uid;
  perform app.audit(uid, 'account.created', pid);
  return api.me();
end $$;

create or replace function api.create_profile(p_name text, p_label text default null, p_bio text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  pid uuid;
begin
  if char_length(app.clean(p_name)) = 0 then perform app.invalid('Add a name.'); end if;
  if char_length(app.clean(p_name)) > 80 then perform app.invalid('That name is too long.'); end if;
  if char_length(app.clean(p_label)) > 40 then perform app.invalid('That relationship is too long.'); end if;
  if char_length(app.clean(p_bio)) > 500 then perform app.invalid('That note is too long.'); end if;

  insert into app.profiles (name, bio, created_by)
  values (app.clean(p_name), app.clean(p_bio), me) returning id into pid;
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (pid, me, 'owner', me);
  if app.clean(p_label) <> '' then
    insert into app.relationship_labels (account_id, profile_id, label) values (me, pid, app.clean(p_label));
  end if;
  perform app.audit(me, 'profile.created', pid);
  return pid;
end $$;

create or replace function api.update_profile(p_profile uuid, p_name text, p_bio text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null then perform app.deny('Only owners and managers can edit.'); end if;
  if char_length(app.clean(p_name)) = 0 then perform app.invalid('Add a name.'); end if;
  if char_length(app.clean(p_name)) > 80 then perform app.invalid('That name is too long.'); end if;
  if char_length(app.clean(p_bio)) > 500 then perform app.invalid('That note is too long.'); end if;
  update app.profiles set name = app.clean(p_name), bio = app.clean(p_bio) where id = p_profile;
  perform app.audit(me, 'profile.updated', p_profile);
end $$;

create or replace function api.set_label(p_profile uuid, p_label text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null then perform app.deny('You don''t have access to this person.'); end if;
  if char_length(app.clean(p_label)) > 40 then perform app.invalid('That relationship is too long.'); end if;
  if app.clean(p_label) = '' then
    delete from app.relationship_labels where account_id = me and profile_id = p_profile;
  else
    insert into app.relationship_labels (account_id, profile_id, label) values (me, p_profile, app.clean(p_label))
    on conflict (account_id, profile_id) do update set label = excluded.label;
  end if;
end $$;

create or replace function api.revoke_manager(p_profile uuid, p_account uuid) returns void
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
  delete from app.relationship_labels where profile_id = p_profile and account_id = p_account;
  perform app.audit(me, 'access.revoked', p_profile, null, p_account);
end $$;

create or replace function api.transfer_ownership(p_profile uuid, p_account uuid default null, p_email text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  target uuid := coalesce(p_account, app.account_by_email(p_email));
begin
  if app.role_for(me, p_profile) is distinct from 'owner' then perform app.deny('Only the owner can transfer.'); end if;
  if target is null or not exists (select 1 from app.accounts where id = target) then
    perform app.invalid('No Stories account uses that email yet.');
  end if;
  if exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('A profile someone has as their own can''t be handed over.');
  end if;
  if target = me then perform app.invalid('You already own this profile.'); end if;
  -- Lock the profile's grants so concurrent transfers serialise.
  perform 1 from app.profile_access where profile_id = p_profile for update;
  delete from app.profile_access where profile_id = p_profile and account_id in (me, target);
  insert into app.profile_access (profile_id, account_id, role, granted_by) values (p_profile, target, 'owner', me);
  delete from app.relationship_labels where profile_id = p_profile and account_id = me;
  perform app.audit(me, 'ownership.transferred', p_profile, null, target);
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
        'displayName', app.visible_name(p_viewer, sp.profile_id, c.body),
        'isTeller', sp.is_teller,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null
      ) order by sp.is_teller desc)
      from app.story_people sp where sp.story_id = s.id
    ), '[]'::jsonb),
    'canPurge', s.is_deleted and (select count(*) from app.story_involvement i where i.story_id = s.id) <= 2
  )
  from s, c, last
$$;

create or replace function api.story_history(p_story uuid) returns jsonb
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
      'tellerName', case when v.teller_profile_id is not null then app.visible_name(me, v.teller_profile_id, v.body) end,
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
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.clean(p_title), app.clean(p_body), p_occurred);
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
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, title, body, occurred)
  values (p_story, s.current_version + 1, me, 'content', p_teller, app.clean(p_title), app.clean(p_body), p_occurred);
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

create or replace function api.purge_story(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
begin
  if not s.is_deleted then perform app.invalid('Delete the story first.'); end if;
  -- Everyone who was ever in it counts, so editing someone out can't unlock this.
  if (select count(*) from app.story_involvement where story_id = p_story) > 2 then
    perform app.invalid('Stories with three or more people need a removal request. Coming soon.');
  end if;
  delete from app.stories where id = p_story;
  perform app.audit(me, 'story.purged', null, p_story);
end $$;


revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

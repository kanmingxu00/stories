-- A story's life: who sees its history, who may erase it and when, and who can
-- see it now (round 5, batch 1C: SEC-5, SEC-6, SEC-7, SEC-8, NEW-10; see
-- docs/decisions.md "2026-12-25 — Round 5, access and erasing").
--
-- Replaced here, each copied from its last definition, with only the changes
-- noted above it:
--   app.removal_count, api.purge_story, app.story_json  20261213030102_authorship.sql
--   api.story_history                                   20261126010000_teller_names_and_readers.sql
--   api.restore_version                                 20261212050900_reconcile_decisions.sql
--   api.waiting                                         20261212050700_closed_requests.sql
--   api.is_remembered                                   20261212020100_memorial_marker.sql
--   api.request_profile                                 20261126020000_offers_and_requests.sql

-- Null: the page and whoever looks after it. Set: only that account, through
-- that page (SEC-3). The same line is in 20261225010300, so each stands alone.
alter table app.story_audience add column if not exists account_id uuid references app.accounts (id) on delete cascade;

-- ---------------------------------------------------------------------------
-- SEC-5: a version is shown to the people who were in it, and to the teller's side
-- ---------------------------------------------------------------------------

-- May p_actor read this content version? Yes with a role on the version's
-- teller, on anyone mentioned in it (for a memory: in the memory itself), or on
-- the story's current teller; or when it is what a live story they can read
-- says now. A memory that belongs to one account (app.story_people.account_id,
-- 20261225010300) has only that account on its teller's side: helping with the
-- page it is told from opens nothing. So for a version told from such a page.
create function app.can_see_version(p_actor uuid, p_version uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from app.story_versions v
    join app.stories s on s.id = v.story_id
    where v.id = p_version and v.kind = 'content' and (
      exists (
        select 1 from app.profile_access pa
        where pa.account_id = p_actor
          and pa.profile_id = any (app.mentioned_ids(v.body)))
      or (
        not exists (
          select 1 from app.story_people sp
          where sp.story_id = s.id and sp.is_teller and sp.account_id <> p_actor)
        and exists (
          select 1
          from unnest(array[v.teller_profile_id, (app.latest_content(v.story_id)).teller_profile_id]) t(id)
          join app.profile_access pa on pa.profile_id = t.id and pa.account_id = p_actor
          where coalesce(app.memory_teller_account(s.id, t.id), p_actor) = p_actor))
      or (not s.is_deleted
        and v.id = (app.latest_content(v.story_id)).id
        and app.story_access(p_actor, v.story_id) is not null)
    )
  )
$$;

-- Changed: only versions app.can_see_version allows, and restoredFromNumber
-- says nothing about a hidden one. Deletion entries carry no words and stay.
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
      'restoredFromNumber', (select r.number from app.story_versions r where r.id = v.restored_from and app.can_see_version(me, r.id))
    ) order by v.number desc)
    from app.story_versions v
    where v.story_id = p_story and (v.kind = 'deleted' or app.can_see_version(me, v.id))
  ), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- SEC-6, SEC-7: who may erase a story, and the 30 days
-- ---------------------------------------------------------------------------

-- A permanent delete that is waiting, and who started it. It ends with their
-- place in the story (app.purges_follow_access below).
alter table app.stories
  add column purge_after timestamptz,
  add column purge_by uuid references app.accounts (id) on delete set null,
  add constraint stories_purge_only_when_deleted check (purge_after is null or is_deleted);
create index stories_by_purge_after on app.stories (purge_after) where purge_after is not null;

-- Who has put away the notice that a story is going. Who is told is worked out
-- when they look (api.waiting), so someone who starts helping during the 30 days
-- is told too.
create table app.story_notice_dismissals (
  story_id uuid not null references app.stories (id) on delete cascade,
  account_id uuid not null references app.accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (story_id, account_id)
);
create index story_notice_dismissals_by_account on app.story_notice_dismissals (account_id);
alter table app.story_notice_dismissals enable row level security;

-- The pages that count when erasing. A story: everyone who was ever in it. A
-- memory: its teller side and the pages mentioned in it, across every version
-- (FN-R4-04), not the original's people it follows.
create function app.removal_pages(p_story uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select i.profile_id
  from app.story_involvement i join app.stories s on s.id = i.story_id
  where i.story_id = p_story and not s.is_memory
  union
  select p.id
  from app.stories s
  join app.story_versions v on v.story_id = s.id and v.kind = 'content'
  cross join lateral unnest(array_append(app.mentioned_ids(v.body), v.teller_profile_id)) as p(id)
  where s.id = p_story and s.is_memory and p.id is not null
$$;

-- Same answer as before, now counted from app.removal_pages so the two can't differ.
create or replace function app.removal_count(p_story uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from app.removal_pages(p_story)
$$;

-- Why p_actor can't erase this story, or null. 'people': three or more people
-- were in it. 'remembered': one of them has died, and p_actor doesn't look
-- after every page in it that anyone looks after (decision A4, 2026-11-25). A
-- mark still counts for 30 days after it is cleared, so its owner can't clear it
-- just to erase the story.
create function app.purge_block(p_actor uuid, p_story uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when app.removal_count(p_story) > 2 then 'people'
    when exists (
      select 1 from app.removal_pages(p_story) r(id) join app.profiles p on p.id = r.id
      where p.remembered_at is not null or exists (
        select 1 from app.audit_events ev
        where ev.profile_id = p.id and ev.action = 'profile.remembered_cleared' and ev.at > now() - interval '30 days')
    ) and exists (
      select 1 from app.removal_pages(p_story) r(id)
      where exists (select 1 from app.profile_access pa where pa.profile_id = r.id)
        and app.role_for(p_actor, r.id) is null
    ) then 'remembered'
  end
$$;

-- The other accounts that look after a page that counts. If there are any,
-- erasing waits 30 days and they are told (decision item 8, 2026-11-25).
create function app.purge_others(p_actor uuid, p_story uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct pa.account_id
  from app.removal_pages(p_story) r(id) join app.profile_access pa on pa.profile_id = r.id
  where pa.account_id is distinct from p_actor
    -- A page can be in a memory for one account only (20261225010300). A page
    -- that counts may have no row here: a memory's rows are the original's
    -- people, and the one it mentions may never have been, or no longer be, there.
    and not exists (select 1 from app.story_people sp where sp.story_id = p_story and sp.profile_id = r.id
      and sp.account_id is not null and sp.account_id <> pa.account_id)
$$;

-- "Sam is erasing this story on January 24, 2027. Only they can stop it."
-- "Someone" is an account set to close: it can still come back and stop it.
create function app.deny_purge_waiting(s app.stories) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.deny(coalesce(app.account_name(s.purge_by), 'Someone') || ' is erasing this story on '
    || to_char(s.purge_after at time zone 'UTC', 'FMMonth FMDD, YYYY') || '. Only they can stop it.');
end $$;

-- Stop a waiting permanent delete. p_actor is null when the daily job stops it.
create function app.stop_purge(p_actor uuid, p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update app.stories set purge_after = null, purge_by = null where id = p_story;
  delete from app.story_notice_dismissals where story_id = p_story;
  perform app.audit(p_actor, 'story.purge_cancelled', null, p_story);
end $$;

-- May p_actor change, and so erase, this story now? False for no account.
create function app.may_erase(p_actor uuid, p_story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.story_access(p_actor, p_story) = 'coowner' and app.may_change_story(p_actor, p_story), false)
$$;

-- When whoever started a permanent delete no longer has a place in the story (a
-- helper removed or stepping down, an account closed), it stops: they couldn't
-- start it now, and otherwise nobody left could stop it. The story stays
-- deleted, and its people may restore or erase it. Waits for the end of the
-- transaction, as a hand-over removes a role and gives it back.
create function app.purges_follow_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  for s in
    select id from app.stories
    where purge_after is not null and (purge_by = old.account_id or purge_by is null)
      and not app.may_erase(purge_by, id)
  loop
    perform app.stop_purge(null, s);
  end loop;
  return null;
end $$;
create constraint trigger purges_follow_access after delete on app.profile_access
  deferrable initially deferred for each row execute function app.purges_follow_access();

-- Changed: app.purge_block instead of the count alone; erases at once only when
-- nobody else looks after a page that counts, otherwise after 30 days. Returns
-- {"erasesAt": null} when it is gone, else the date.
drop function api.purge_story(uuid);
create function api.purge_story(p_story uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  block text;
  erases_at timestamptz := now() + interval '30 days';
begin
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

-- Only whoever started it can stop it.
create function api.cancel_purge(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
begin
  if s.purge_after is null then perform app.invalid('This story isn''t waiting to be erased.'); end if;
  if s.purge_by is distinct from me then perform app.deny_purge_waiting(s); end if;
  perform app.stop_purge(me, p_story);
end $$;

-- "OK" on the notice. Says nothing about whether there was one.
create function api.dismiss_story_notice(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  insert into app.story_notice_dismissals (story_id, account_id)
  select s.id, me from app.stories s
  where s.id = p_story and s.purge_after is not null and app.story_access(me, s.id) = 'coowner'
  on conflict do nothing;
end $$;

-- Erase every story past its 30 days. One that may no longer be erased (someone
-- in it was marked as remembered since, or whoever started it has no place in it
-- any more) stays deleted instead. Returns how many
-- were erased. Run by pg_cron daily (below); never callable by app users.
create function app.finish_story_purges() returns int
language plpgsql security definer set search_path = '' as $$
declare
  s app.stories;
  n int := 0;
begin
  for s in
    select * from app.stories where purge_after <= now() order by purge_after for update skip locked
  loop
    if not app.may_erase(s.purge_by, s.id) or app.purge_block(s.purge_by, s.id) is not null then
      perform app.stop_purge(null, s.id);
    else
      delete from app.stories where id = s.id;
      perform app.audit(s.purge_by, 'story.purged', null, s.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Changed: a version the caller may not see answers like a missing one; while
-- a permanent delete is waiting only its starter may restore, which stops it.
create or replace function api.restore_version(p_story uuid, p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  src app.story_versions;
  cur app.story_versions;
begin
  if s.purge_after is not null and s.purge_by is distinct from me then perform app.deny_purge_waiting(s); end if;
  select * into src from app.story_versions where id = p_version and story_id = p_story;
  if src.id is null or src.kind <> 'content' or not app.can_see_version(me, src.id) then
    perform app.invalid('That version has no content to restore.');
  end if;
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
     and cur.body = src.body and cur.occurred is not distinct from src.occurred then
    perform app.invalid('This is already the current version.');
  end if;
  if s.purge_after is not null then perform app.stop_purge(me, p_story); end if;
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

-- Changed: goingStories, the stories somebody else is erasing. Only for an
-- account that may use the app now (app.current_account) that is one of the
-- story's people and looks after a page that counts. A title is given only if they may
-- see the version it comes from.
create or replace function api.waiting() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  has_account boolean := exists (select 1 from app.accounts where id = uid);
  going jsonb := '[]'::jsonb;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if not app.signed_in_by_code() then perform app.deny('Sign in with the code from your email.'); end if;
  if exists (select 1 from app.accounts where id = uid and closing_at is null) then
    perform app.current_account();
    going := coalesce((
      select jsonb_agg(jsonb_build_object(
        'storyId', s.id,
        'title', case when app.can_see_version(uid, c.id) then coalesce(c.title, '') else '' end,
        -- Who it is about, for a story with no title: "a story about Dad".
        'about', coalesce((
          select case when a.self_profile_id = sp.profile_id then 'you'
            else app.visible_name(uid, sp.profile_id,
              case when app.can_see_version(uid, c.id) then c.body end,
              case when sp.is_teller then c.teller_display end) end
          from app.story_people sp join app.accounts a on a.id = uid
          where sp.story_id = s.id and sp.profile_id in (select app.removal_pages(s.id))
          order by sp.is_teller, sp.profile_id limit 1), 'someone'),
        'byName', coalesce(app.account_name(s.purge_by), 'Someone'),
        'erasesAt', s.purge_after
      ) order by s.purge_after, s.id)
      from app.stories s
      cross join lateral app.latest_content(s.id) c
      where s.purge_after is not null and s.purge_by is distinct from uid
        and s.id in (
          select sp.story_id from app.story_people sp join app.profile_access pa on pa.profile_id = sp.profile_id
          where pa.account_id = uid)
        and app.story_access(uid, s.id) = 'coowner'
        and uid in (select app.purge_others(s.purge_by, s.id))
        and not exists (select 1 from app.story_notice_dismissals d where d.story_id = s.id and d.account_id = uid)
    ), '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'offers', coalesce((
      select jsonb_agg(app.offer_json(o) order by o.created_at)
      from app.profile_offers o
      where o.to_email = app.my_email() and app.offer_is_live(o)
    ), '[]'::jsonb),
    'requests', case when has_account then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'kind', r.kind,
        'profileId', r.profile_id,
        'profileName', app.display_name(uid, r.profile_id),
        'fromName', app.account_name(r.from_account),
        'note', r.note,
        'createdAt', r.created_at
      ) order by r.created_at)
      from app.profile_requests r
      where r.status = 'pending' and app.role_for(uid, r.profile_id) = 'owner'
    ), '[]'::jsonb) else '[]'::jsonb end,
    'myRequests', case when has_account then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'kind', r.kind, 'profileId', r.profile_id, 'profileName', r.profile_name,
        'status', r.status, -- Only that it is closed, never why: the asker may not know the person died.
        'closedReason', case when r.closed_reason is not null then 'closed' end, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from app.profile_requests r
      where r.from_account = uid and (r.status = 'pending' or r.decided_at > now() - interval '30 days')
    ), '[]'::jsonb) else '[]'::jsonb end,
    'goingStories', going
  );
end $$;

-- ---------------------------------------------------------------------------
-- NEW-10: who can see a story now
-- ---------------------------------------------------------------------------

-- Who can read this now, as far as the viewer may be told; null unless they are
-- one of its people. Accounts are named only through pages the viewer can open,
-- where api.get_profile already names them. A page the viewer can't open says
-- nothing about whether anyone has an account (kind 'page'), except where they
-- are told already: a connection, and a writer who told it as themselves.
create function app.story_seen_by(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with pages as (
    select sp.profile_id, false as shared, sp.account_id as share_account
    from app.story_people sp where sp.story_id = p_story
    union all
    select a.profile_id, true, a.account_id from app.story_audience a
    where a.story_id = p_story
      and not exists (select 1 from app.story_people sp where sp.story_id = p_story and sp.profile_id = a.profile_id)
  ),
  c as (select body, teller_profile_id, teller_display from app.latest_content(p_story)),
  known as (
    select p.profile_id, p.shared, p.share_account,
           app.role_for(p_viewer, p.profile_id) is not null as can_open,
           exists (select 1 from app.accounts v where v.id = p_viewer and v.self_profile_id = p.profile_id) as mine,
           app.visible_name(p_viewer, p.profile_id, c.body,
             case when p.profile_id = c.teller_profile_id then c.teller_display end) as name
    from pages p cross join c
  ),
  -- A share that belongs to one account doesn't reach the page's other helpers.
  people as (
    select pa.account_id, coalesce(app.account_name(pa.account_id), 'Someone') as name,
           bool_and(k.shared) as read_only,
           bool_or(k.mine) as helps_you,
           coalesce(jsonb_agg(k.name order by k.shared, k.name) filter (where not k.mine), '[]'::jsonb) as pages,
           min(pa.granted_at) as since
    from known k
    join app.profile_access pa on pa.profile_id = k.profile_id
      and (k.share_account is null or k.share_account = pa.account_id)
    where k.can_open and pa.account_id <> p_viewer
    group by pa.account_id
  ),
  -- The one account story_json already ties to a page: a writer who told the
  -- story as themselves (createdByName with writerIsTeller). Not while closing.
  writer as (
    select a.id, a.self_profile_id
    from app.stories s join app.accounts a on a.id = s.created_by, c
    where s.id = p_story and a.self_profile_id = c.teller_profile_id and a.closing_at is null
  ),
  others as (
    select k.name, case
        when k.shared then 'shared'
        when exists (select 1 from writer w join people pe on pe.account_id = w.id where w.self_profile_id = k.profile_id)
          or exists (select 1 from people pe join app.accounts a on a.id = pe.account_id
                     where a.self_profile_id = k.profile_id and app.is_connected_self(p_viewer, k.profile_id)) then 'listed'
        when exists (select 1 from writer w where w.self_profile_id = k.profile_id)
          or app.is_connected_self(p_viewer, k.profile_id) then 'person'
        else 'page' end as kind
    from known k where not k.can_open
  )
  select case when app.story_access(p_viewer, p_story) = 'coowner' then jsonb_build_object(
    'people', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'pages', pages, 'helpsYou', helps_you, 'readOnly', read_only)
                                         order by since, name) from people), '[]'::jsonb),
    'others', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'kind', kind)
                                         order by kind, name) from others), '[]'::jsonb)
  ) end
$$;

-- Changed: seenBy; the permanent-delete fields; canPurge needs one of the
-- story's people, no block and nothing waiting; and a deleted story no longer
-- says who told it (nor by the order of its people), and gives readers no
-- people at all (SEC-8). One exception: a deleted memory still tells its own
-- teller's side, on the page they look after, which is how the app knows that
-- they may restore, open the history of, or erase it (FN-R4-03).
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
    'writerIsTeller', case when s.is_deleted then null else exists (
      select 1 from app.accounts a where a.id = s.created_by and a.self_profile_id = c.teller_profile_id) end,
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
    'people', case when s.is_deleted and a.access is distinct from 'coowner' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sp.profile_id,
        'displayName', app.visible_name(p_viewer, sp.profile_id, c.body, case when sp.is_teller then c.teller_display end),
        'isTeller', sp.is_teller and t.told,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null
      ) order by (sp.is_teller and t.told) desc, case when s.is_deleted then sp.profile_id end)
      from app.story_people sp
      cross join lateral (
        select not s.is_deleted or (s.is_memory and app.role_for(p_viewer, sp.profile_id) is not null) as told) t
      where sp.story_id = s.id
    ), '[]'::jsonb) end,
    'access', a.access,
    -- The teller's side may widen the audience (B6); a memory is never shared further.
    'canShare', not s.is_deleted and not s.is_memory and app.role_for(p_viewer, c.teller_profile_id) is not null,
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

-- ---------------------------------------------------------------------------
-- SEC-8: asking about someone in a story
-- ---------------------------------------------------------------------------

-- Is this person in a story the viewer is told the people of? A deleted one
-- tells its readers nobody, so it must not confirm a guess either.
create function app.sees_in_a_story(p_viewer uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.story_people sp
    join app.stories s on s.id = sp.story_id
    cross join lateral app.story_access(p_viewer, sp.story_id) as access
    where sp.profile_id = p_profile and (access = 'coowner' or (access = 'reader' and not s.is_deleted)))
$$;

-- Changed: app.sees_in_a_story.
create or replace function api.is_remembered(p_profile uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.role_for(me, p_profile) is null and not app.sees_in_a_story(me, p_profile) then
    perform app.not_found('This person isn''t available.');
  end if;
  return app.is_remembered(p_profile);
end $$;

-- Changed: app.sees_in_a_story.
create or replace function api.request_profile(p_profile uuid, p_kind text, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  rid uuid;
begin
  if not app.sees_in_a_story(me, p_profile) then
    perform app.not_found('This person isn''t available.');
  end if;
  if app.role_for(me, p_profile) is not null then perform app.invalid('You already look after them.'); end if;
  if p_kind not in ('claim', 'manage') then perform app.invalid('Choose what you''re asking for.'); end if;
  if p_kind = 'claim' and exists (select 1 from app.accounts where self_profile_id = p_profile) then
    perform app.invalid('That profile already belongs to someone.');
  end if;
  if char_length(app.clean(p_note)) > 200 then perform app.invalid('That note is too long.'); end if;
  if exists (select 1 from app.profile_requests where profile_id = p_profile and from_account = me and status = 'pending') then
    perform app.invalid('You''ve already asked. They haven''t answered yet.');
  end if;
  insert into app.profile_requests (profile_id, from_account, kind, note)
  values (p_profile, me, p_kind, app.clean(p_note)) returning id into rid;
  perform app.audit(me, 'profile.requested', p_profile);
  return rid;
end $$;

-- ---------------------------------------------------------------------------
-- Grants and the daily job
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.finish_story_purges() to service_role;
revoke execute on function api.purge_story(uuid), api.cancel_purge(uuid), api.dismiss_story_notice(uuid),
  api.story_history(uuid), api.restore_version(uuid, uuid), api.waiting() from public, anon;
grant execute on function api.purge_story(uuid), api.cancel_purge(uuid), api.dismiss_story_notice(uuid),
  api.story_history(uuid), api.restore_version(uuid, uuid), api.waiting() to authenticated;

-- Daily at 03:45 UTC, where pg_cron is available (it is in the local stack).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('finish-story-purges', '45 3 * * *', 'select app.finish_story_purges()');
  end if;
end $$;

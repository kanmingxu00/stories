-- Sharing follows the person, not the page (round 5, batch 1B: SEC-2, SEC-3,
-- SEC-4, SEC-8 list part, NEW-3 for existing accounts, NEW-5, REL-11).
--
-- SEC-3: saying "That's me" to a page copied every story shared with that
-- person onto the page, so whoever else looks after it could read them too.
-- SEC-4: the old share stayed as well, so "stop sharing" ended only one of two.
-- Now a share moves with the person and is bound to their account.
--
-- app.story_audience.account_id: null = the page and everyone who looks after
-- it, as before; set = only that account, and only while it has a role on that
-- page. A bound share never passes to a new owner and ends with the account.
--
-- app.story_people.account_id does the same for a memory's teller. Someone who
-- can open a story only through a bound share may add a memory to it from the
-- page they claimed. The memory names the people in that story, so the page's
-- helpers, who can't open the story, can't read or change the memory either.
--
-- What this can't undo: a story already widened by an earlier claim looks the
-- same as one shared with the page on purpose, so those shares stay as they
-- are. The teller's side can still end each one under "Who can see this".
-- Shares left on the page someone called their own before are cleaned up where
-- the same story is shared with their page now, or was and has been stopped.
--
-- Not changed, on purpose:
--   * api.share_story, api.accept_story_invite and api.accept_story_invite_code
--     only add a share for a page its person calls their own, and stop early
--     when that person can already read the story.
--   * api.story_audience lists every share, bound or not.
--
-- Copied from the last definitions by filename, changed only where said:
--   app.story_access, api.unshare_story      20261126010000
--   app.story_shared_by                      20261212000100
--   api.search_stories                       20261212040100
--   api.respond_offer                        20261212050500
--   api.list_stories, app.memories_follow_their_audience  20261212060100
--   api.respond_request                      20261212060200
--   app.erase_page_now                       20261213030101
--   app.can_view_story                       20261031000000
--   app.story_looked_after_by                20261212000100
--   app.set_story_people                     20261212060100
--   app.profile_json (storyCount only)       20261212020100
--   app.memory_people_for                    20261213020103
--   app.may_change_story                     20261213030102
--   app.adopt_self                           20261213030102

alter table app.story_audience add column if not exists account_id uuid references app.accounts (id) on delete cascade;
create index if not exists story_audience_by_account on app.story_audience (account_id) where account_id is not null;

-- Null = everyone who looks after the page, as before; only a memory's teller
-- row is ever bound. No foreign key on purpose: when the account is gone the row
-- must stay bound, or whoever looks after the page next could read the memory.
alter table app.story_people add column if not exists account_id uuid;

-- ---------------------------------------------------------------------------
-- A memory's teller row can be bound to one account
-- ---------------------------------------------------------------------------

create or replace function app.can_view_story(p_account uuid, p_story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.story_people sp
    join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = p_account
    where sp.story_id = p_story and (sp.account_id is null or sp.account_id = pa.account_id)
  )
$$;

-- The one account a memory told from p_teller belongs to, or null for everyone
-- who looks after that page. Null whenever they can all open the original: the
-- page is in it, or it is shared with the page. Otherwise the account whose
-- bound share reaches it, and once bound it stays so (share stopped, original
-- erased, account closed): losing a story never shows its memories to more people.
create function app.memory_teller_account(p_story uuid, p_teller uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when not (
      exists (select 1 from app.story_people o where o.story_id = s.reply_to and o.profile_id = p_teller)
      or exists (
        select 1 from app.story_audience a
        where a.story_id = s.reply_to and a.profile_id = p_teller and a.account_id is null))
    then coalesce(
      (select a.account_id from app.story_audience a where a.story_id = s.reply_to and a.profile_id = p_teller),
      (select sp.account_id from app.story_people sp where sp.story_id = s.id and sp.profile_id = p_teller and sp.is_teller))
  end
  from app.stories s
  where s.id = p_story and s.is_memory
$$;

-- For a bound teller only their own access counts. If they no longer look after
-- the page (their account closed), it is as if nobody did: the memory keeps the
-- people it has.
create or replace function app.memory_people_for(p_story uuid, p_teller uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  with tellers as (
    select pa.account_id
    from app.profile_access pa
    cross join (select app.memory_teller_account(p_story, p_teller) as id) bound
    where pa.profile_id = p_teller and (bound.id is null or bound.id = pa.account_id)
  )
  select case
    -- The original was erased, or nobody looks after the teller's page any
    -- more: the people it already had.
    when s.reply_to is null or not exists (select 1 from tellers) then coalesce((
      select array_agg(sp.profile_id) from app.story_people sp
      where sp.story_id = s.id and not sp.is_teller), '{}')
    -- The teller can still open the original: its people.
    when exists (select 1 from tellers t where app.story_access(t.account_id, s.reply_to) is not null) then coalesce((
      select array_agg(sp.profile_id) from app.story_people sp where sp.story_id = s.reply_to), '{}')
    -- Otherwise no one: the memory stays with its teller.
    else '{}'::uuid[]
  end
  from app.stories s
  where s.id = p_story
$$;

create or replace function app.set_story_people(p_story uuid, p_teller uuid, p_others uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  others uuid[] := p_others;
  bound uuid;
  m record;
begin
  if exists (select 1 from app.stories where id = p_story and is_memory) then
    others := app.memory_people_for(p_story, p_teller);
    bound := app.memory_teller_account(p_story, p_teller);
  end if;
  delete from app.story_people where story_id = p_story;
  insert into app.story_people (story_id, profile_id, is_teller, account_id)
  select p_story, p_teller, true, bound
  union all
  select p_story, id, false, null from unnest(others) id where id <> p_teller;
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

-- Someone who reads a memory through another page they look after can't change
-- it by also helping with its teller's page.
create or replace function app.may_change_story(p_actor uuid, p_story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not s.is_memory or (
      app.role_for(p_actor, (app.latest_content(s.id)).teller_profile_id) is not null
      and not exists (
        select 1 from app.story_people sp
        where sp.story_id = s.id and sp.is_teller and sp.account_id <> p_actor))
    from app.stories s where s.id = p_story
  ), false)
$$;

create or replace function app.story_looked_after_by(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(n.name order by n.first_granted, n.name), '[]'::jsonb)
  from (
    select app.account_name(pa.account_id) as name, min(pa.granted_at) as first_granted
    from app.story_people sp
    join app.profile_access mine on mine.profile_id = sp.profile_id and mine.account_id = p_viewer
    join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id <> p_viewer
    where sp.story_id = p_story and (sp.account_id is null or sp.account_id = pa.account_id)
    group by pa.account_id
  ) n
  where n.name is not null
$$;

-- storyCount leaves out a memory the viewer can't open.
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
    'storyCount', (
      select count(*) from app.story_people sp
      where sp.profile_id = p.id and (sp.account_id is null or app.can_view_story(p_viewer, sp.story_id))),
    'isRemembered', p.remembered_at is not null,
    'passedYear', p.passed_year
  )
  from app.profiles p
  join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
  where p.id = p_profile
$$;

-- ---------------------------------------------------------------------------
-- Everyone who reads app.story_audience: a share counts for an account only if it is
-- not bound, or bound to that account.
-- ---------------------------------------------------------------------------

create or replace function app.story_access(p_viewer uuid, p_story uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when app.can_view_story(p_viewer, p_story) then 'coowner'
    when exists (
      select 1 from app.story_audience a
      join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = p_viewer
      where a.story_id = p_story and (a.account_id is null or a.account_id = pa.account_id)) then 'reader'
  end
$$;

create or replace function app.story_shared_by(p_viewer uuid, p_story uuid) returns text
language sql stable security definer set search_path = '' as $$
  select app.account_name(a.added_by)
  from app.story_audience a
  join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = p_viewer
  left join app.accounts me on me.id = p_viewer
  where a.story_id = p_story and (a.account_id is null or a.account_id = pa.account_id)
  -- The viewer's own profile first, then the earliest share.
  order by (a.profile_id = me.self_profile_id) desc nulls last, a.added_at
  limit 1
$$;

-- A reader may leave only through a share that counts for them. Somebody else's
-- bound share on a page they help with gets the same answer as no share at all,
-- so it can't be used to find out who else was shown the story.
create or replace function api.unshare_story(p_story uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  access text := app.story_access(me, p_story);
begin
  if access is null then perform app.not_found('This story isn''t available.'); end if;
  if access = 'reader' and app.role_for(me, p_profile) is null then
    perform app.deny('Only the people in a story can change who it''s shared with.');
  end if;
  if not exists (
    select 1 from app.story_audience a
    where a.story_id = p_story and a.profile_id = p_profile
      and (access = 'coowner' or a.account_id is null or a.account_id = me)
  ) then
    perform app.invalid('It isn''t shared with them.');
  end if;
  delete from app.story_audience where story_id = p_story and profile_id = p_profile;
  perform app.audit(me, 'story.unshared', p_profile, p_story);
end $$;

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
      where sp.story_id = i.story_id and pa.account_id <> p_actor
        and (sp.account_id is null or sp.account_id = pa.account_id))
    and not exists (
      select 1 from app.story_audience au join app.profile_access pa on pa.profile_id = au.profile_id
      where au.story_id = i.story_id and pa.account_id <> p_actor
        and (au.account_id is null or au.account_id = pa.account_id))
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

-- SEC-8: a deleted story is ordered, compared and paged as if it had no date.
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
    when p_dir = 'desc' then 'case when s.is_deleted then -1 else coalesce(s.occurred_sort, -1) end'
    else 'case when s.is_deleted then 2147483647 else coalesce(s.occurred_sort, 2147483647) end'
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
          where sp.story_id = s.id and (sp.account_id is null or sp.account_id = pa.account_id))
        or exists (
          select 1 from app.story_audience a
          join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = $1
          where a.story_id = s.id and (a.account_id is null or a.account_id = pa.account_id)))
        and ($2::uuid is null or exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $2))
        -- A reader of a deleted story isn't told who was in it.
        and ($3::uuid is null or (
          exists (select 1 from app.story_people sp where sp.story_id = s.id and sp.profile_id = $3)
          and (not s.is_deleted or app.story_access($1, s.id) = 'coowner')))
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

-- REL-11: search a page at a time, newest first. Same matching and limits as
-- api.search_stories (20261212040100), plus the cursor.
create function api.search_stories_page(p_query text, p_cursor jsonb default null, p_limit int default 20) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  q text := left(btrim(coalesce(p_query, '')), 100);
  page_size int := least(greatest(coalesce(p_limit, 20), 1), 50);
  pat text;
  ids uuid[];
  last_at timestamptz;
begin
  if char_length(q) < 2 then return jsonb_build_object('items', '[]'::jsonb, 'nextCursor', null); end if;
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  -- One id past the page says whether another page exists; it is never shown.
  select array_agg(x.id order by x.created_at desc, x.id desc) into ids
  from (
    select s.id, s.created_at
    from app.stories s
    join app.story_versions v on v.story_id = s.id and v.number = s.current_version
    where not s.is_deleted
      and (exists (
          select 1 from app.story_people sp
          join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = me
          where sp.story_id = s.id and (sp.account_id is null or sp.account_id = pa.account_id))
        or exists (
          select 1 from app.story_audience a
          join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = me
          where a.story_id = s.id and (a.account_id is null or a.account_id = pa.account_id)))
      -- Match the words people see: "@[Dad](p:<id>)" is searched as "Dad".
      and (v.title ilike pat escape '\'
        or regexp_replace(v.body, '@\[([^]]*)\]\(p:[^)]*\)', '\1', 'g') ilike pat escape '\')
      and (p_cursor is null
        or (s.created_at, s.id) < ((p_cursor ->> 'k')::timestamptz, (p_cursor ->> 'id')::uuid))
    order by s.created_at desc, s.id desc
    limit page_size + 1
  ) x;
  if cardinality(ids) > page_size then
    select created_at into last_at from app.stories where id = ids[page_size];
  end if;
  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(app.story_json(me, i.id) order by i.n)
      from unnest(ids[1:page_size]) with ordinality as i(id, n)), '[]'::jsonb),
    'nextCursor', case when last_at is not null then jsonb_build_object('k', last_at, 'id', ids[page_size]) end
  );
end $$;

-- Kept for apps that don't page yet: the first page, as a plain list.
create or replace function api.search_stories(p_query text, p_limit int default 20) returns jsonb
language sql stable security definer set search_path = '' as $$
  select api.search_stories_page(p_query, null, p_limit) -> 'items'
$$;

-- ---------------------------------------------------------------------------
-- "That's me": shares move with the person (SEC-3, SEC-4)
-- ---------------------------------------------------------------------------
-- Finishing a closure deletes the account, which ends its bound shares. That
-- must not change who can read a memory (MD-1), so this now does nothing while
-- a closure is being finished, as app.memories_follow_access already does.
create or replace function app.memories_follow_their_audience() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  m record;
begin
  if coalesce(current_setting('app.finishing_closure', true), '') = 'on' then
    return null;
  end if;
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

-- Returns the page they called their own until now. Its shares, and the page
-- itself, wait for app.finish_adoption: moving them before the new page is
-- theirs would cut the person off for a moment, and their memories would then
-- keep nobody but themselves.
drop function app.adopt_self(uuid, uuid);
create function app.adopt_self(p_account uuid, p_profile uuid) returns uuid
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
  return old;
end $$;

-- Call after app.give_profile. Order matters: the new share must count before
-- the old one goes.
create function app.finish_adoption(p_account uuid, p_old uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  moved uuid[] := array(select story_id from app.story_audience where profile_id = p_old);
begin
  if p_old is null or p_old = p_profile then return; end if;
  insert into app.story_audience (story_id, profile_id, added_by, added_at, account_id)
  select story_id, p_profile, added_by, added_at, p_account
  from app.story_audience
  where profile_id = p_old and (account_id is null or account_id = p_account)
  on conflict do nothing;
  delete from app.story_audience where profile_id = p_old;
  -- The old page no longer reaches those stories itself, so what it told about
  -- them is theirs too, whoever may help with that page later.
  update app.story_people sp set account_id = p_account
  from app.stories s
  where s.id = sp.story_id and s.is_memory and s.reply_to = any (moved)
    and sp.profile_id = p_old and sp.is_teller;
  if not exists (select 1 from app.story_involvement where profile_id = p_old) then
    delete from app.profiles where id = p_old;
  end if;
end $$;

-- NEW-3: "Dad" is what Alex calls him, not his name. Decide before
-- app.give_profile, which can delete that label.
create function app.page_name_is_only_a_label(p_account uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.profiles p
    join app.relationship_labels l on l.profile_id = p.id and l.account_id = p_account
    where p.id = p_profile and lower(btrim(l.label)) = lower(btrim(p.name)))
$$;

-- The name on the page they called their own until now is the one they gave in
-- full. Call before app.finish_adoption, which can delete that page.
create function app.name_page_after(p_account uuid, p_old uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  own_name text := coalesce(
    (select name from app.profiles where id = p_old), (select display_name from app.accounts where id = p_account));
begin
  update app.profiles set name = own_name where id = p_profile and name <> own_name;
  if found then perform app.audit(p_account, 'profile.updated', p_profile); end if;
end $$;

create or replace function api.respond_offer(p_offer uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  me uuid;
  o app.profile_offers;
  old_page uuid;
  nickname boolean := false;
begin
  if uid is null then perform app.deny('Sign in first.'); end if;
  if p_accept then me := app.current_account(); end if;
  o := app.live_offer_for_me(p_offer);
  if not p_accept then
    update app.profile_offers set status = 'declined', decided_at = now() where id = o.id;
    perform app.audit(uid, 'profile.offer_declined', o.profile_id);
    return;
  end if;
  update app.profile_offers set status = 'accepted', decided_at = now() where id = o.id;
  if o.kind = 'manager' then
    perform 1 from app.profile_access where profile_id = o.profile_id for update;
    if app.role_for(me, o.profile_id) is null then
      insert into app.profile_access (profile_id, account_id, role, granted_by) values (o.profile_id, me, 'manager', o.from_account);
      perform app.audit(o.from_account, 'access.granted', o.profile_id, null, me);
    end if;
    perform app.close_requests_of(o.profile_id, me, o.from_account);
    return;
  end if;
  if o.kind = 'claim' then
    nickname := app.page_name_is_only_a_label(o.from_account, o.profile_id);
    old_page := app.adopt_self(me, o.profile_id);
  end if;
  perform app.give_profile(o.profile_id, o.from_account, me, o.keep_sender);
  if nickname then perform app.name_page_after(me, old_page, o.profile_id); end if;
  if o.kind = 'claim' then perform app.finish_adoption(me, old_page, o.profile_id); end if;
end $$;

create or replace function api.respond_request(p_request uuid, p_approve boolean, p_keep_me boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  r app.profile_requests;
  old_page uuid;
  nickname boolean := false;
begin
  select * into r from app.profile_requests where id = p_request for update;
  if r.id is null or app.role_for(me, r.profile_id) is distinct from 'owner' then
    perform app.not_found('This request isn''t available.');
  end if;
  if r.status <> 'pending' then perform app.invalid('This request has been answered.'); end if;
  if p_approve then
    if r.kind = 'claim' then
      nickname := app.page_name_is_only_a_label(me, r.profile_id);
      old_page := app.adopt_self(r.from_account, r.profile_id);
      perform app.give_profile(r.profile_id, me, r.from_account, coalesce(p_keep_me, true));
      if nickname then perform app.name_page_after(r.from_account, old_page, r.profile_id); end if;
      perform app.finish_adoption(r.from_account, old_page, r.profile_id);
    elsif app.role_for(r.from_account, r.profile_id) is not null then
      perform app.invalid('They already help look after ' || app.display_name(me, r.profile_id) || '.');
    else
      insert into app.profile_access (profile_id, account_id, role, granted_by) values (r.profile_id, r.from_account, 'manager', me);
      perform app.audit(me, 'access.granted', r.profile_id, null, r.from_account);
      update app.profile_offers o set status = 'cancelled', decided_at = now()
      where o.profile_id = r.profile_id and o.kind = 'manager' and o.status = 'pending'
        and (o.to_account = r.from_account
             or o.to_email = (select lower(u.email) from auth.users u where u.id = r.from_account));
      if found then perform app.audit(me, 'profile.offer_cancelled', r.profile_id); end if;
    end if;
  end if;
  update app.profile_requests
  set status = case when p_approve then 'approved' else 'declined' end, decided_at = now(), decided_by = me
  where id = r.id;
end $$;

-- What past claims left behind (SEC-4): a share with the page someone called
-- their own before, next to the one with their own page now. Shares are only
-- ever made with a page its person calls their own, so it was meant for the same
-- person. It goes when the story is shared with their own page as well, or when
-- that share has been stopped since: whoever stopped it meant to end both. Only
-- pages they made and never handed over. A function so that it can be tested.
create function app.end_leftover_shares() returns void
language sql security definer set search_path = '' as $$
  delete from app.story_audience other
  using app.accounts acc, app.profile_access pa, app.profiles p
  where acc.self_profile_id <> other.profile_id
    and pa.profile_id = other.profile_id and pa.account_id = acc.id and pa.role = 'owner'
    and p.id = other.profile_id and p.created_by = acc.id
    and not exists (select 1 from app.accounts x where x.self_profile_id = other.profile_id)
    and not exists (
      select 1 from app.audit_events e
      where e.action = 'ownership.transferred' and e.profile_id = other.profile_id)
    and (
      exists (
        select 1 from app.story_audience own
        where own.story_id = other.story_id and own.profile_id = acc.self_profile_id)
      or exists (
        select 1 from app.audit_events e
        where e.action = 'story.unshared' and e.story_id = other.story_id
          and e.profile_id = acc.self_profile_id and e.at >= other.added_at))
$$;
select app.end_leftover_shares();

-- ---------------------------------------------------------------------------
-- SEC-2: only the teller's side, or the account that wrote the story, adds a
-- person to it (owner answer 1, 2026-12-25)
-- ---------------------------------------------------------------------------
-- Everyone else in the story can still change its words and take mentions out.
-- This sits on the versions table, not in app.validate_draft, because
-- validate_draft isn't told which story it is checking and so can't know who
-- wrote it. Edit, restore and anything added later all pass through here.
-- validate_draft still decides whom each of them may choose. Memories have
-- their own rule: only their teller's side changes them.
create function app.only_tellers_side_adds_people() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  prev app.story_versions := app.latest_content(new.story_id);
begin
  if new.kind <> 'content' or prev.id is null then return new; end if;
  if exists (
    select 1 from app.stories s
    where s.id = new.story_id and (s.is_memory or s.created_by = new.editor_id)
  ) or app.role_for(new.editor_id, prev.teller_profile_id) is not null then
    return new;
  end if;
  if not (array_append(app.mentioned_ids(new.body), new.teller_profile_id)
          <@ array_append(app.mentioned_ids(prev.body), prev.teller_profile_id)) then
    perform app.deny('Only whoever tells this story can add someone new to it.');
  end if;
  return new;
end $$;
create trigger only_tellers_side_adds_people before insert on app.story_versions
  for each row execute function app.only_tellers_side_adds_people();

-- ---------------------------------------------------------------------------
-- NEW-5: people already in a story the caller can read
-- ---------------------------------------------------------------------------
-- So that writing "@Dad" can point to the Dad in Alex's story instead of
-- quietly making a second one. Only names the caller can already see, and no
-- page id (A5). Leaves out memories, which can't take memories of their own.
create function api.people_in_my_stories() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return coalesce((
    with readable as (
      select s.id, s.created_at, c.body, c.teller_profile_id, c.teller_display
      from app.stories s
      cross join lateral app.latest_content(s.id) c
      where not s.is_deleted and not s.is_memory and app.story_access(me, s.id) is not null
    ),
    seen as (
      select r.*, sp.profile_id, sp.is_teller,
        row_number() over (partition by sp.profile_id order by r.created_at desc, r.id desc) as nth
      from readable r
      join app.story_people sp on sp.story_id = r.id
      where app.role_for(me, sp.profile_id) is null and not app.is_connected_self(me, sp.profile_id)
    ),
    words as (
      select m[2]::uuid as profile_id, btrim(m[1]) as word
      from readable r cross join lateral regexp_matches(r.body, app.mention_pattern(), 'g') as m
    ),
    named as (
      select n.id, n.created_at, n.profile_id,
        app.visible_name(me, n.teller_profile_id, n.body, n.teller_display) as told_by,
        (select jsonb_agg(x.name order by x.pos, x.name)
         from (
           select name, min(pos) as pos
           from (
             select app.visible_name(me, n.profile_id, n.body, case when n.is_teller then n.teller_display end) as name, 0 as pos
             union all
             select w.word, 1 from words w where w.profile_id = n.profile_id
           ) every_name
           -- What visible_name says when there is no name to show.
           where name not in ('', 'Someone')
           group by name
         ) x) as names
      from seen n
      where n.nth = 1
    )
    select jsonb_agg(jsonb_build_object('names', p.names, 'storyId', p.id, 'toldBy', p.told_by)
      order by p.created_at desc, p.id desc, p.names ->> 0)
    from (
      select * from named where names is not null
      order by created_at desc, id desc, profile_id limit 200
    ) p
  ), '[]'::jsonb);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.search_stories_page(text, jsonb, int), api.search_stories(text, int),
  api.people_in_my_stories(), api.list_stories(uuid, uuid, text, text, jsonb, int),
  api.unshare_story(uuid, uuid), api.respond_offer(uuid, boolean), api.respond_request(uuid, boolean, boolean)
  from public, anon;
grant execute on function api.search_stories_page(text, jsonb, int), api.search_stories(text, int),
  api.people_in_my_stories(), api.list_stories(uuid, uuid, text, text, jsonb, int),
  api.unshare_story(uuid, uuid), api.respond_offer(uuid, boolean), api.respond_request(uuid, boolean, boolean)
  to authenticated;

-- "Keep off my page" (audit 2026-12-12, ACT-03; G1.4; decision B4, owner
-- accepted option A).
--
-- The person a story is about can keep it off their own page. Only someone
-- whose own profile (accounts.self_profile_id) is one of the story's people,
-- and who is not its teller, can do this. It changes one thing: that
-- profile's page (api.list_stories with p_profile = that profile) leaves the
-- story out. The story stays readable to everyone who could read it, stays in
-- Home feeds and in other people's pages, and is not deleted. The teller is
-- not told: no notification, no audit row they can see. Asking for removal
-- comes later.
--
-- get_story adds keptOffMyPage: true when the viewer's own profile has kept
-- this story off its page.

create table app.story_hidden_from_profile (
  story_id uuid not null references app.stories (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  hidden_by uuid references app.accounts (id) on delete set null,
  hidden_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);
create index story_hidden_by_profile on app.story_hidden_from_profile (profile_id, story_id);
alter table app.story_hidden_from_profile enable row level security;

create function app.kept_off_my_page(p_viewer uuid, p_story uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.story_hidden_from_profile h
    join app.accounts a on a.self_profile_id = h.profile_id and a.id = p_viewer
    where h.story_id = p_story)
$$;

create function api.keep_off_my_page(p_story uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  mine uuid;
begin
  -- Same answer as get_story for a story the caller can't see (decision 1).
  if app.story_access(me, p_story) is null then
    perform app.not_found('This story isn''t available.');
  end if;
  select a.self_profile_id into mine from app.accounts a where a.id = me;
  if mine is null or not exists (
    select 1 from app.story_people sp
    where sp.story_id = p_story and sp.profile_id = mine and not sp.is_teller
  ) then
    perform app.deny('Only someone this story is about can keep it off their page.');
  end if;
  if coalesce(p_hidden, true) then
    insert into app.story_hidden_from_profile (story_id, profile_id, hidden_by)
    values (p_story, mine, me)
    on conflict (story_id, profile_id) do nothing;
  else
    delete from app.story_hidden_from_profile where story_id = p_story and profile_id = mine;
  end if;
end $$;

create or replace function api.get_story(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  access text := app.story_access(me, p_story);
begin
  if access is null then perform app.not_found('This story isn''t available.'); end if;
  return app.story_json(me, p_story) || jsonb_build_object(
    'lookedAfterBy', case when access = 'coowner' then app.story_looked_after_by(me, p_story) else '[]'::jsonb end,
    'sharedByName', case when access = 'reader' then app.story_shared_by(me, p_story) end,
    'keptOffMyPage', app.kept_off_my_page(me, p_story)
  );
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
  page jsonb;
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
        -- A person's page leaves out the stories they asked to keep off it.
        and ($2::uuid is null or not exists (
          select 1 from app.story_hidden_from_profile h where h.story_id = s.id and h.profile_id = $2))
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
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;

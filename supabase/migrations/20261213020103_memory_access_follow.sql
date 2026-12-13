-- A memory stays with its teller once the teller loses the original through a
-- change of who looks after whom (FN-R4-02, US-MEMORY-04; decision 2026-12-12
-- memory_fixes access/F1). Nobody gains access here.
--
-- 20261212060100_memory_fixes.sql recomputes a memory's people when the
-- original's audience or people change. Losing the original can also happen
-- through app.profile_access: a helper removed (api.revoke_manager), a helper
-- stepping down (the same call), or a hand-over that drops the sender
-- (app.give_profile). Gaining it back (asked to help again) works the same
-- way in reverse.
--
-- The recompute is a deferred constraint trigger: it runs once the whole
-- transaction is done, so app.give_profile (which deletes, then inserts, the
-- page's access rows) and account closure (which hands pages over, then
-- removes the account's access) never collapse a memory half way through.
--
-- Closing an account (decision 2026-12-13): "stories they wrote stay for the
-- people in them". A page looked after by nobody (erased while still in other
-- people's stories, or every helper left) keeps the memories it tells with
-- the people they already have, as with an erased original; it stops
-- following the original's people.

-- From 20261212060100_memory_fixes.sql, plus: a teller page looked after by
-- nobody keeps the people it already has.
create or replace function app.memory_people_for(p_story uuid, p_teller uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select case
    -- The original was erased, or nobody looks after the teller's page any
    -- more: the people it already had.
    when s.reply_to is null
      or not exists (select 1 from app.profile_access pa where pa.profile_id = p_teller) then coalesce((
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

-- When an account gains or loses a page, work out again the people of every
-- memory told by that page or by any page the account still looks after
-- (those are the tellers whose access to an original may have changed).
create function app.memories_follow_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  m record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  for m in
    select s.id, (app.latest_content(s.id)).teller_profile_id as teller
    from app.stories s
    where s.is_memory and s.reply_to is not null
      and exists (
        select 1 from app.story_people sp
        where sp.story_id = s.id and sp.is_teller
          and (sp.profile_id = r.profile_id
            or sp.profile_id in (select pa.profile_id from app.profile_access pa where pa.account_id = r.account_id)))
  loop
    perform app.set_story_people(m.id, m.teller, '{}');
  end loop;
  return null;
end $$;

create constraint trigger memories_follow_access
  after insert or delete on app.profile_access
  deferrable initially deferred
  for each row execute function app.memories_follow_access();

-- Bring existing memories in line: a teller who already lost the original
-- through a role change before this migration.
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

revoke execute on all functions in schema app from public, anon, authenticated;

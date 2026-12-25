-- US-MEMORY-04 (FN-R4-02, decision 2026-12-12 memory_fixes access/F1): a memory
-- follows the original's people only while its teller can still open the
-- original. Losing the original through a change of who looks after whom
-- (helper removed, helper steps down, hand-over that drops the sender) leaves
-- the memory with its teller only, and the original's people lose it.
-- The recompute is deferred to the end of the transaction, so this file
-- flushes it with "set constraints all immediate" after each change.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000002', 'sam@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000003', 'priya@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'dddddddd-0000-4000-8000-000000000001'
    when 'sam' then 'dddddddd-0000-4000-8000-000000000002'
    when 'priya' then 'dddddddd-0000-4000-8000-000000000003' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

-- The people of a story, as stored.
create function pg_temp.people(story_k text) returns uuid[] language sql as $$
  select array_agg(profile_id order by is_teller desc, profile_id) from app.story_people
  where story_id = current_setting('t.' || story_k)::uuid
$$;

-- The pending offer on a page for an email.
create function pg_temp.offer_to(p uuid, email text) returns uuid language sql as $$
  select id from app.profile_offers where profile_id = p and to_email = email and status = 'pending'
$$;

-- Whether the caller sees a memory under a story.
create function pg_temp.memory_listed(story_k text, mem_k text) returns boolean language sql as $$
  select exists (
    select 1 from jsonb_array_elements(api.list_memories(current_setting('t.' || story_k)::uuid)) m
    where m ->> 'id' = current_setting('t.' || mem_k))
$$;
grant execute on function pg_temp.memory_listed(text, text) to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures: Alex looks after Dad and June; Sam looks after Ray.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select set_config('t.sam', (api.complete_onboarding('Sam', 'Sam Rivera') ->> 'selfProfileId'), true);
select set_config('t.ray', api.create_profile('Ray Rivera', 'Uncle Ray')::text, true);
reset role;
select pg_temp.as_user('priya');
select set_config('t.priya', (api.complete_onboarding('Priya', 'Priya Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.june', api.create_profile('June Rivera', 'Grandma')::text, true);
-- Sam is asked to help with Dad and with June.
select api.grant_manager(pg_temp.id('dad'), 'sam@test.local');
select api.grant_manager(pg_temp.id('june'), 'sam@test.local');
reset role;
select set_config('t.o1', pg_temp.offer_to(pg_temp.id('dad'), 'sam@test.local')::text, true);
select set_config('t.o2', pg_temp.offer_to(pg_temp.id('june'), 'sam@test.local')::text, true);
select pg_temp.as_user('sam');
select api.respond_offer(pg_temp.id('o1'), true);
select api.respond_offer(pg_temp.id('o2'), true);
-- Sam asks Alex to help with Ray.
select api.grant_manager(pg_temp.id('ray'), 'alex@test.local');
reset role;
select set_config('t.o3', pg_temp.offer_to(pg_temp.id('ray'), 'alex@test.local')::text, true);
select pg_temp.as_user('alex');
select api.respond_offer(pg_temp.id('o3'), true);
-- Three stories Sam is not in and that are not shared with him.
select set_config('t.boat', api.create_story(pg_temp.id('alex'), 'The boat',
  format('@[Dad](p:%s) fixed the boat.', pg_temp.id('dad')), '{"from":{"year":1979}}')::text, true);
select set_config('t.pie', api.create_story(pg_temp.id('alex'), 'Pie',
  format('@[Grandma](p:%s) made pie.', pg_temp.id('june')), '{"from":{"year":1985}}')::text, true);
-- Told in Ray's words by Alex, who helps look after him.
select set_config('t.porch', api.create_story(pg_temp.id('ray'), 'The porch',
  format('I built the porch with @[Grandma](p:%s).', pg_temp.id('june')), '{"from":{"year":1990}}')::text, true);
reset role;
select pg_temp.as_user('sam');
select set_config('t.m_boat', api.add_memory(pg_temp.id('boat'), pg_temp.id('sam'), '', 'It was my boat too.', '{"from":{"year":1979}}')::text, true);
select set_config('t.m_pie', api.add_memory(pg_temp.id('pie'), pg_temp.id('sam'), '', 'Cherry, every time.', '{"from":{"year":1985}}')::text, true);
select set_config('t.m_porch', api.add_memory(pg_temp.id('porch'), pg_temp.id('sam'), '', 'I painted it.', '{"from":{"year":1990}}')::text, true);
reset role;
set constraints all immediate;
set constraints all deferred;
select is(pg_temp.people('m_boat'), array[pg_temp.id('sam')] || (select array_agg(x order by x) from unnest(array[pg_temp.id('alex'), pg_temp.id('dad')]) x),
  'fixture: Sam''s memory is with the original''s people');

-- ---------------------------------------------------------------------------
-- A helper removed
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select api.revoke_manager(pg_temp.id('dad'), 'dddddddd-0000-4000-8000-000000000002');
reset role;
select ok(pg_temp.id('dad') = any (pg_temp.people('m_boat')), 'nothing changes half way through the transaction');
set constraints all immediate;
set constraints all deferred;
select is(pg_temp.people('m_boat'), array[pg_temp.id('sam')], 'US-MEMORY-04: a removed helper''s memory stays with them only');
select pg_temp.as_user('sam');
select throws_ok($$ select api.get_story(pg_temp.id('boat')) $$, 'P0002', null, 'Sam can no longer open the original');
select is(jsonb_array_length(api.get_story(pg_temp.id('m_boat')) -> 'people'), 1, 'Sam still reads his own memory, with himself only');
reset role;
select pg_temp.as_user('alex');
select throws_ok($$ select api.get_story(pg_temp.id('m_boat')) $$, 'P0002', null, 'the original''s people lose the memory');
select ok(not pg_temp.memory_listed('boat', 'm_boat'), 'and it is no longer under the story');
reset role;

-- Asked to help again: the memory follows the original again.
select pg_temp.as_user('alex');
select api.grant_manager(pg_temp.id('dad'), 'sam@test.local');
reset role;
select set_config('t.o4', pg_temp.offer_to(pg_temp.id('dad'), 'sam@test.local')::text, true);
select pg_temp.as_user('sam');
select api.respond_offer(pg_temp.id('o4'), true);
reset role;
set constraints all immediate;
set constraints all deferred;
select ok(pg_temp.id('dad') = any (pg_temp.people('m_boat')), 'a helper asked back finds their memory with the original''s people again');
select pg_temp.as_user('alex');
select ok(pg_temp.memory_listed('boat', 'm_boat'), 'and Alex sees it under the story again');
reset role;

-- ---------------------------------------------------------------------------
-- A helper steps down
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select api.revoke_manager(pg_temp.id('june'), 'dddddddd-0000-4000-8000-000000000002');
reset role;
set constraints all immediate;
set constraints all deferred;
select is(pg_temp.people('m_pie'), array[pg_temp.id('sam')], 'US-MEMORY-04: a helper who steps down keeps only their own memory');
select pg_temp.as_user('alex');
select throws_ok($$ select api.get_story(pg_temp.id('m_pie')) $$, 'P0002', null, 'and the original''s people lose it');
reset role;

-- ---------------------------------------------------------------------------
-- A hand-over that drops the sender
-- ---------------------------------------------------------------------------
select ok(pg_temp.id('ray') = any (pg_temp.people('m_porch')), 'before: Sam''s memory is with Ray''s story''s people');
select pg_temp.as_user('sam');
select api.offer_profile(pg_temp.id('ray'), 'alex@test.local', 'owner', false);
reset role;
select set_config('t.o5', pg_temp.offer_to(pg_temp.id('ray'), 'alex@test.local')::text, true);
select pg_temp.as_user('alex');
select api.respond_offer(pg_temp.id('o5'), true);
reset role;
select ok(pg_temp.id('ray') = any (pg_temp.people('m_porch')), 'the hand-over does not collapse the memory half way through');
set constraints all immediate;
set constraints all deferred;
select is(pg_temp.people('m_porch'), array[pg_temp.id('sam')], 'US-MEMORY-04: after handing a page over, the sender''s memory stays with them only');
select pg_temp.as_user('alex');
select throws_ok($$ select api.get_story(pg_temp.id('m_porch')) $$, 'P0002', null, 'and the new owner no longer sees it');
reset role;

-- ---------------------------------------------------------------------------
-- A hand-over that keeps the sender, to a helper (give_profile deletes the
-- helper row, then inserts the owner row): the memory never moves.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select api.grant_manager(pg_temp.id('june'), 'priya@test.local');
reset role;
select set_config('t.o6', pg_temp.offer_to(pg_temp.id('june'), 'priya@test.local')::text, true);
select pg_temp.as_user('priya');
select api.respond_offer(pg_temp.id('o6'), true);
select set_config('t.m_pie2', api.add_memory(pg_temp.id('pie'), pg_temp.id('priya'), '', 'Grandma let me roll the crust.', '{"from":{"year":1985}}')::text, true);
reset role;
set constraints all immediate;
set constraints all deferred;
select pg_temp.as_user('alex');
select api.offer_profile(pg_temp.id('june'), 'priya@test.local', 'owner', true);
reset role;
select set_config('t.o7', pg_temp.offer_to(pg_temp.id('june'), 'priya@test.local')::text, true);
select pg_temp.as_user('priya');
select api.respond_offer(pg_temp.id('o7'), true);
reset role;
set constraints all immediate;
set constraints all deferred;
select ok(pg_temp.id('june') = any (pg_temp.people('m_pie2')) and pg_temp.id('alex') = any (pg_temp.people('m_pie2')),
  'a helper who becomes the owner keeps their memory with the original''s people');
select pg_temp.as_user('alex');
select ok(pg_temp.memory_listed('pie', 'm_pie2'), 'and Alex, now helping, still sees it');
reset role;

-- ---------------------------------------------------------------------------
-- Closing an account (decision 2026-12-13): a page left looked after by
-- nobody keeps its memories with the people they have.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select api.share_story(pg_temp.id('pie'), 'sam@test.local');
reset role;
set constraints all immediate;
set constraints all deferred;
select ok(pg_temp.id('june') = any (pg_temp.people('m_pie')), 'fixture: shared again, Sam''s memory follows the original');
update app.accounts set closing_at = now() - interval '15 days', closes_after = now() - interval '1 day'
where id = 'dddddddd-0000-4000-8000-000000000002';
select app.finish_account_closure('dddddddd-0000-4000-8000-000000000002');
set constraints all immediate;
set constraints all deferred;
select is(coalesce(current_setting('app.finishing_closure', true), ''), '',
  'MD-1: the closure''s "leave memories as they are" flag ends with the closure');
select is((select count(*)::int from app.profile_access where profile_id = pg_temp.id('sam')), 0,
  'fixture: Sam''s own page is looked after by nobody');
select ok(pg_temp.id('june') = any (pg_temp.people('m_pie')), 'his memory stays with the people it had');
select pg_temp.as_user('alex');
select ok(pg_temp.memory_listed('pie', 'm_pie'), 'Alex still sees it under the story');
reset role;
select is(pg_temp.people('m_boat'), array[pg_temp.id('sam')] || (select array_agg(x order by x) from unnest(array[pg_temp.id('alex'), pg_temp.id('dad')]) x),
  'a memory he could still open the original of keeps its people too');

select * from finish();
rollback;

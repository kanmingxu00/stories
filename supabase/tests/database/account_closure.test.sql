-- US-SELF-07 / JOY-04: closing an account (owner decisions 2026-12-13).
-- Pages with a helper pass to the longest-serving helper; a page with no
-- helper must be handed over or erased first; 14 days to change your mind;
-- then the account, its access, connections and login are erased, and its
-- stories stay with the people in them. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000003', 'sam@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000004', 'ray@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000005', 'dev@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'dddddddd-0000-4000-8000-000000000001'
    when 'priya' then 'dddddddd-0000-4000-8000-000000000002'
    when 'sam' then 'dddddddd-0000-4000-8000-000000000003'
    when 'ray' then 'dddddddd-0000-4000-8000-000000000004'
    when 'dev' then 'dddddddd-0000-4000-8000-000000000005' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;
create function pg_temp.offer_to(p uuid, email text) returns uuid language sql as $$
  select id from app.profile_offers where profile_id = p and to_email = email and status = 'pending'
$$;
create function pg_temp.owner_of(p uuid) returns uuid language sql as $$
  select account_id from app.profile_access where profile_id = p and role = 'owner'
$$;

select set_config('t.alex', 'dddddddd-0000-4000-8000-000000000001', true);
select set_config('t.priya', 'dddddddd-0000-4000-8000-000000000002', true);
select set_config('t.sam', 'dddddddd-0000-4000-8000-000000000003', true);

select pg_temp.as_user('priya');
select api.complete_onboarding('Priya', 'Priya Rivera');
reset role;
select pg_temp.as_user('sam');
select set_config('t.sam_self', (api.complete_onboarding('Sam', 'Sam Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('ray');
select api.complete_onboarding('Ray', 'Ray Rivera');
reset role;

-- Alex looks after Walter (Dad) and June (Grandma), and tells three stories.
select pg_temp.as_user('alex');
select set_config('t.alex_self', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.walter', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.june', api.create_profile('June Rivera', 'Grandma')::text, true);
select set_config('t.walter_story', api.create_story(pg_temp.id('alex_self'), 'Fishing',
  format('@[Dad](p:%s) taught me to fish.', pg_temp.id('walter')), '{"from":{"year":1990}}')::text, true);
select set_config('t.june_story', api.create_story(pg_temp.id('alex_self'), 'Pie',
  format('@[Grandma](p:%s) made pie.', pg_temp.id('june')), '{"from":{"year":1999}}')::text, true);
select set_config('t.both_story', api.create_story(pg_temp.id('alex_self'), 'Sunday',
  format('@[Dad](p:%s) and @[Grandma](p:%s) at lunch.', pg_temp.id('walter'), pg_temp.id('june')), '{"from":{"year":2001}}')::text, true);
-- Priya, then Sam, are asked to help with Walter.
select api.grant_manager(pg_temp.id('walter'), 'priya@test.local');
select api.grant_manager(pg_temp.id('walter'), 'sam@test.local');
-- An invite link Ray accepts (a connection) and one nobody has used.
select set_config('t.token', api.create_story_invite(pg_temp.id('walter_story')), true);
select set_config('t.token2', api.create_story_invite(pg_temp.id('walter_story')), true);
reset role;

select set_config('t.priya_offer', pg_temp.offer_to(pg_temp.id('walter'), 'priya@test.local')::text, true);
select set_config('t.sam_offer', pg_temp.offer_to(pg_temp.id('walter'), 'sam@test.local')::text, true);
select pg_temp.as_user('priya');
select api.respond_offer(pg_temp.id('priya_offer'), true);
reset role;
select pg_temp.as_user('sam');
select api.respond_offer(pg_temp.id('sam_offer'), true);
reset role;
select pg_temp.as_user('ray');
select api.accept_story_invite(current_setting('t.token'));
reset role;
-- Priya has helped with Walter longest.
update app.profile_access set granted_at = now() - interval '2 days'
where profile_id = pg_temp.id('walter') and account_id = pg_temp.id('priya');
update app.profile_access set granted_at = now() - interval '1 day'
where profile_id = pg_temp.id('walter') and account_id = pg_temp.id('sam');

-- 1. A page with no helper blocks closing.
select pg_temp.as_user('alex');
select is((select jsonb_agg(x ->> 'profileId') from jsonb_array_elements(api.account_closure() -> 'needsHome') x),
  jsonb_build_array(pg_temp.id('alex_self'), pg_temp.id('june')),
  'Alex''s own page and June, who have no helper, need a home; Walter doesn''t');
select throws_ok($$ select api.request_account_closure() $$, '22023', null,
  'closing is refused while a page still needs a home');
select is(api.me() -> 'closesAfter', 'null'::jsonb, 'and nothing changed');

-- Erasing June: the story only about her that no one else can see goes; the
-- one with Walter in it stays with Walter's helpers.
select lives_ok($$ select api.erase_page(pg_temp.id('june')) $$, 'Alex erases June''s page');
reset role;
select is((select count(*)::int from app.stories where id = pg_temp.id('june_story')), 0,
  'the story only about June is erased');
select is((select count(*)::int from app.stories where id = pg_temp.id('both_story')), 1,
  'the story with Walter in it stays');
select is((select count(*)::int from app.profile_access where profile_id = pg_temp.id('june')), 0,
  'nobody looks after June''s page any more');

-- Sam agrees to help with Alex's own page, so it has a home too.
select pg_temp.as_user('alex');
select api.grant_manager(pg_temp.id('alex_self'), 'sam@test.local');
reset role;
select set_config('t.sam_self_offer', pg_temp.offer_to(pg_temp.id('alex_self'), 'sam@test.local')::text, true);
select pg_temp.as_user('sam');
select api.respond_offer(pg_temp.id('sam_self_offer'), true);
reset role;

-- 2. Request closing; 14 days to change your mind.
select pg_temp.as_user('alex');
select lives_ok($$ select api.request_account_closure() $$, 'with every page at home, closing can start');
select is((api.me() ->> 'closesAfter')::timestamptz, now() + interval '14 days', 'it closes in 14 days');
select throws_ok($$ select api.list_profiles() $$, '42501', null, 'a closing account can''t do anything else');
reset role;

-- While closing: others see "Someone" for the account, and it gets no offers.
select pg_temp.as_user('priya');
select is(api.get_story(pg_temp.id('walter_story')) ->> 'createdByName', 'Someone',
  'while closing, others don''t see the account''s name');
reset role;
select pg_temp.as_user('sam');
select lives_ok($$ select api.grant_manager(pg_temp.id('sam_self'), 'alex@test.local') $$,
  'asking a closing account to help gets the same answer as any email');
reset role;
select pg_temp.as_user('ray');
select is(jsonb_array_length(api.list_connections()), 0, 'a closing account is left out of connections');
reset role;
select pg_temp.as_user('alex');
select is(api.waiting() -> 'offers', '[]'::jsonb, 'a closing account receives no new offers');
reset role;

-- 3. Keep my account restores everything.
select pg_temp.as_user('alex');
select lives_ok($$ select api.cancel_account_closure() $$, 'Alex keeps the account');
select is(api.me() -> 'closesAfter', 'null'::jsonb, 'it is no longer set to close');
select is(app_role.r, 'owner', 'Alex still looks after Walter')
from (select (api.get_profile(pg_temp.id('walter')) ->> 'role') as r) app_role;
reset role;
select pg_temp.as_user('ray');
select is(jsonb_array_length(api.list_connections()), 1, 'the connection is back');
reset role;

-- 4. Only the service can finish closures.
select pg_temp.as_user('alex');
select api.request_account_closure();
reset role;
update app.accounts set closes_after = now() - interval '1 minute' where id = pg_temp.id('alex');
select pg_temp.as_user('ray');
select throws_ok($$ select app.finish_account_closures() $$, '42501', null, 'a stranger can''t finish closures');
reset role;
select pg_temp.as_user('alex');
select throws_ok($$ select app.finish_account_closures() $$, '42501', null, 'nor can the closing account');
reset role;

select is(app.finish_account_closures(), 1, 'the service finishes one closure');

-- 5. After: the account, its access, connections and login are gone.
select is((select count(*)::int from app.accounts where id = pg_temp.id('alex')), 0, 'the account is gone');
select is((select count(*)::int from auth.users where id = pg_temp.id('alex')), 0, 'and the login');
select is((select count(*)::int from app.profile_access where account_id = pg_temp.id('alex')), 0, 'and its access');
select is((select count(*)::int from app.connections where pg_temp.id('alex') in (account_a, account_b)), 0,
  'and its connections');
select is((select count(*)::int from app.story_invites where created_by is null and not revoked and accepted_at is null), 0,
  'its unused invite links no longer work');
select is(pg_temp.owner_of(pg_temp.id('walter')), pg_temp.id('priya'), 'Walter passes to Priya, his longest-serving helper');
select is(pg_temp.owner_of(pg_temp.id('alex_self')), pg_temp.id('sam'), 'Alex''s own page passes to Sam, its helper');
select ok(exists (select 1 from app.audit_events where action = 'account.closed' and actor_id is null and target_account_id is null and profile_id is null),
  'the closure is audited without saying whose');

-- Stories stay readable by the people in them, told by the saved name.
select pg_temp.as_user('priya');
select is((select p ->> 'displayName' from jsonb_array_elements(api.get_story(pg_temp.id('walter_story')) -> 'people') p
  where (p ->> 'isTeller')::boolean), 'Alex Rivera', 'Priya still reads Fishing, told by Alex');
reset role;

-- 6. MD-1: a memory told as the closing writer's own page keeps its people.
-- Dev (the writer) has Ray helping with his own page; Sam helps with Dev's
-- Dad and Grandma. Dev tells a story as Dad mentioning Grandma, then adds a
-- memory told as himself. When the closure finishes, Dev's page passes to
-- Ray (who can't open the story) and Dad and Grandma to Sam: nothing about
-- who can read the memory changes.
select pg_temp.as_user('dev');
select set_config('t.dev_self', (api.complete_onboarding('Dev', 'Dev Rivera') ->> 'selfProfileId'), true);
select set_config('t.dev_dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.dev_june', api.create_profile('June Rivera', 'Grandma')::text, true);
select api.grant_manager(pg_temp.id('dev_self'), 'ray@test.local');
select api.grant_manager(pg_temp.id('dev_dad'), 'sam@test.local');
select api.grant_manager(pg_temp.id('dev_june'), 'sam@test.local');
reset role;
select set_config('t.d_o1', pg_temp.offer_to(pg_temp.id('dev_self'), 'ray@test.local')::text, true);
select set_config('t.d_o2', pg_temp.offer_to(pg_temp.id('dev_dad'), 'sam@test.local')::text, true);
select set_config('t.d_o3', pg_temp.offer_to(pg_temp.id('dev_june'), 'sam@test.local')::text, true);
select pg_temp.as_user('ray');
select api.respond_offer(pg_temp.id('d_o1'), true);
reset role;
select pg_temp.as_user('sam');
select api.respond_offer(pg_temp.id('d_o2'), true);
select api.respond_offer(pg_temp.id('d_o3'), true);
reset role;
select pg_temp.as_user('dev');
select set_config('t.garden', api.create_story(pg_temp.id('dev_dad'), 'The garden',
  format('I planted the garden with @[Grandma](p:%s).', pg_temp.id('dev_june')), '{"from":{"year":1975}}')::text, true);
select set_config('t.m_garden', api.add_memory(pg_temp.id('garden'), pg_temp.id('dev_self'), '',
  'I watered the tomatoes.', '{"from":{"year":1975}}')::text, true);
reset role;
set constraints all immediate;
set constraints all deferred;
select ok(pg_temp.id('dev_dad') = any (select profile_id from app.story_people where story_id = pg_temp.id('m_garden')),
  'fixture: Dev''s memory is with the story''s people');

select pg_temp.as_user('dev');
select api.request_account_closure();
reset role;
update app.accounts set closes_after = now() - interval '1 minute' where id = 'dddddddd-0000-4000-8000-000000000005';
select is(app.finish_account_closures(), 1, 'the service finishes Dev''s closure');
set constraints all immediate;
set constraints all deferred;
select is(pg_temp.owner_of(pg_temp.id('dev_self')), 'dddddddd-0000-4000-8000-000000000004'::uuid,
  'fixture: Dev''s own page passes to Ray, its helper');
select is((select array_agg(profile_id order by profile_id) from app.story_people
    where story_id = pg_temp.id('m_garden') and not is_teller),
  (select array_agg(x order by x) from unnest(array[pg_temp.id('dev_dad'), pg_temp.id('dev_june')]) x),
  'MD-1: the memory keeps its people after the closure');
select pg_temp.as_user('sam');
select lives_ok($$ select api.get_story(pg_temp.id('m_garden')) $$, 'Sam, who helps with Dad and Grandma, can still open it');
reset role;

select * from finish();
rollback;

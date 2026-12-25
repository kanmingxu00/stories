-- ACT-03 / US-CONSENT-03: someone a story is about can keep it off their own
-- page. Only they can (not the teller, a reader or a stranger); the story
-- leaves that page for everyone, and stays readable and on every other list.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- ---------------------------------------------------------------------------
-- Fixtures: Alex writes about Dad; Walter claims Dad as his own profile;
-- Sam is shown the story; Priya can't see it.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'walter@test.local', 'authenticated', 'authenticated', now()),
  ('bbbbbbbb-0000-4000-8000-000000000003', 'sam@test.local', 'authenticated', 'authenticated', now()),
  ('bbbbbbbb-0000-4000-8000-000000000004', 'priya@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'bbbbbbbb-0000-4000-8000-000000000001'
    when 'walter' then 'bbbbbbbb-0000-4000-8000-000000000002'
    when 'sam' then 'bbbbbbbb-0000-4000-8000-000000000003'
    when 'priya' then 'bbbbbbbb-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

-- Whether the story is on a list: a person's page (k = profile key) or Home (k = null).
create function pg_temp.listed(k text) returns boolean language sql as $$
  select exists (
    select 1 from jsonb_array_elements(api.list_stories(
      case when k is null then null else current_setting('t.' || k)::uuid end) -> 'items') r
    where r ->> 'id' = current_setting('t.story'))
$$;
grant execute on function pg_temp.listed(text) to authenticated, anon;

select pg_temp.as_user('sam');
select api.complete_onboarding('Sam', 'Sam Rivera');
reset role;
select pg_temp.as_user('priya');
select api.complete_onboarding('Priya', 'Priya');
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.story', api.create_story(pg_temp.id('alex'), 'The boat in the flood',
  format('@[Dad](p:%s) rowed us to the church.', pg_temp.id('dad')), '{"from":{"year":1972}}')::text, true);
select api.share_story(pg_temp.id('story'), 'sam@test.local');
select set_config('t.offer', (api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', true) ->> 'id'), true);
reset role;
select pg_temp.as_user('walter');
select set_config('t.walter', (api.complete_onboarding('Walter', null, pg_temp.id('offer')) ->> 'selfProfileId'), true);
reset role;
select is(pg_temp.id('walter'), pg_temp.id('dad'), 'fixture: Walter has Dad as his own profile');
select set_config('t.audits', (select count(*)::text from app.audit_events where story_id = pg_temp.id('story')), true);

-- ---------------------------------------------------------------------------
-- Who may
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select throws_ok($$ select api.keep_off_my_page(pg_temp.id('story'), true) $$, '42501', null,
  'the teller cannot keep it off a page');
select is(api.get_story(pg_temp.id('story')) -> 'keptOffMyPage', 'false'::jsonb, 'the teller sees keptOffMyPage false');
reset role;
select pg_temp.as_user('sam');
select throws_ok($$ select api.keep_off_my_page(pg_temp.id('story'), true) $$, '42501', null,
  'a reader who is not in the story cannot');
reset role;
select pg_temp.as_user('priya');
select throws_ok($$ select api.keep_off_my_page(pg_temp.id('story'), true) $$, 'P0002', 'This story isn''t available.',
  'someone who cannot see the story gets the same answer as a missing one');
select throws_ok($$ select api.keep_off_my_page(gen_random_uuid(), true) $$, 'P0002', 'This story isn''t available.',
  'a missing story answers the same');
reset role;
set local role anon;
select throws_ok($$ select api.keep_off_my_page(pg_temp.id('story'), true) $$, '42501', null, 'anon cannot');
reset role;

select pg_temp.as_user('walter');
select ok(pg_temp.listed('walter'), 'before: the story is on Walter''s page');
select lives_ok($$ select api.keep_off_my_page(pg_temp.id('story'), true) $$, 'the person it is about can keep it off their page');
select lives_ok($$ select api.keep_off_my_page(pg_temp.id('story'), true) $$, 'doing it twice is fine');
select is(api.get_story(pg_temp.id('story')) -> 'keptOffMyPage', 'true'::jsonb, 'Walter sees it is kept off his page');

-- ---------------------------------------------------------------------------
-- What changes: only Walter's page
-- ---------------------------------------------------------------------------
select ok(not pg_temp.listed('walter'), 'it is no longer on Walter''s page');
select ok(pg_temp.listed(null), 'it is still on Walter''s Home');
select is(api.get_story(pg_temp.id('story')) ->> 'title', 'The boat in the flood', 'Walter can still read it');
reset role;
select pg_temp.as_user('alex');
select ok(not pg_temp.listed('dad'), 'it is off Walter''s page for Alex too');
select ok(pg_temp.listed('alex'), 'it is still on Alex''s page');
select ok(pg_temp.listed(null), 'it is still on Alex''s Home');
select is(api.get_story(pg_temp.id('story')) ->> 'isDeleted', 'false', 'it is not deleted');
select is(api.get_story(pg_temp.id('story')) -> 'keptOffMyPage', 'false'::jsonb, 'Alex is not told');
reset role;
select pg_temp.as_user('sam');
select ok(pg_temp.listed(null), 'the reader still has it on Home');
select is(api.get_story(pg_temp.id('story')) ->> 'title', 'The boat in the flood', 'the reader can still read it');
reset role;
select is((select count(*)::text from app.audit_events where story_id = pg_temp.id('story')), current_setting('t.audits'),
  'nothing is recorded that the teller could be shown');
select pg_temp.as_user('walter');
select throws_ok($$ select * from app.story_hidden_from_profile $$, '42501', null, 'clients cannot read the table directly');
reset role;

-- ---------------------------------------------------------------------------
-- Undo
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter');
select lives_ok($$ select api.keep_off_my_page(pg_temp.id('story'), false) $$, 'Walter can put it back');
select ok(pg_temp.listed('walter'), 'it is on Walter''s page again');
select is(api.get_story(pg_temp.id('story')) -> 'keptOffMyPage', 'false'::jsonb, 'and no longer shows as kept off');
reset role;

select * from finish();
rollback;

-- ACT-10 (composer half): someone I'm connected with through an accepted
-- invite link can be mentioned by their own profile, and then reads the story
-- as one of its people. A stranger can't be mentioned (same neutral refusal),
-- a connection can't be the teller, and a connection's other pages stay out of
-- reach. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000003', 'dev@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'dddddddd-0000-4000-8000-000000000001'
    when 'priya' then 'dddddddd-0000-4000-8000-000000000002'
    when 'dev' then 'dddddddd-0000-4000-8000-000000000003' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

select pg_temp.as_user('priya');
select set_config('t.priya_self', (api.complete_onboarding('Priya', 'Priya Rivera') ->> 'selfProfileId'), true);
select set_config('t.nana', api.create_profile('Rosa Rivera', 'Nana')::text, true);
reset role;
select pg_temp.as_user('dev');
select set_config('t.dev_self', (api.complete_onboarding('Dev', 'Dev Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex_self', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.walter', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.kite', api.create_story(pg_temp.id('alex_self'), 'Kite',
  format('@[Dad](p:%s) flew a kite.', pg_temp.id('walter')), null)::text, true);

-- Before any connection, Priya's own profile can't be mentioned.
select throws_ok(format($$ select api.create_story(%L, 'Lake', '@[Priya](p:%s) swam.', null) $$,
  pg_temp.id('alex_self'), pg_temp.id('priya_self')), '42501',
  'You''ve mentioned someone you don''t have access to.', 'no connection: Priya can''t be mentioned yet');

-- Alex invites Priya to the kite story; she accepts, which connects them.
select set_config('t.invite', api.create_story_invite(pg_temp.id('kite')), true);
reset role;
select pg_temp.as_user('priya');
select api.accept_story_invite(current_setting('t.invite'));
reset role;

select pg_temp.as_user('alex');
select lives_ok(format($$ select set_config('t.lake', api.create_story(%L, 'Lake', '@[Priya](p:%s) swam across.', null)::text, true) $$,
  pg_temp.id('alex_self'), pg_temp.id('priya_self')), 'a connection''s own profile can be mentioned');
select throws_ok(format($$ select api.create_story(%L, 'Pier', '@[Dev](p:%s) fished.', null) $$,
  pg_temp.id('alex_self'), pg_temp.id('dev_self')), '42501',
  'You''ve mentioned someone you don''t have access to.', 'a stranger''s own profile still can''t (same neutral refusal)');
select throws_ok(format($$ select api.create_story(%L, 'Pie', '@[Nana](p:%s) baked.', null) $$,
  pg_temp.id('alex_self'), pg_temp.id('nana')), '42501',
  'You''ve mentioned someone you don''t have access to.', 'a page a connection looks after is not opened by the connection');
select throws_ok(format($$ select api.create_story(%L, 'Bike', '@[Dad](p:%s) fixed a bike.', null) $$,
  pg_temp.id('priya_self'), pg_temp.id('walter')), '42501',
  'You can only tell stories as people you own or manage.', 'a connection can''t be chosen as teller');
-- Editing the story to make Priya the teller is refused too.
select throws_ok(format($$ select api.edit_story(%L, %L, 'Lake', '@[Dad](p:%s) swam.', null) $$,
  pg_temp.id('lake'), pg_temp.id('priya_self'), pg_temp.id('walter')), '42501',
  'You can only tell stories as people you own or manage.', 'nor made the teller by an edit');
select lives_ok(format($$ select api.edit_story(%L, %L, 'Lake', '@[Priya](p:%s) swam across, twice.', null) $$,
  pg_temp.id('lake'), pg_temp.id('alex_self'), pg_temp.id('priya_self')), 'an edit keeps the mention');
reset role;

-- Priya reads it as one of its people.
select pg_temp.as_user('priya');
select is(api.get_story(pg_temp.id('lake')) ->> 'access', 'coowner', 'Priya reads it as one of its people');
select ok(exists (select 1 from jsonb_array_elements(api.get_story(pg_temp.id('lake')) -> 'people') p
  where (p ->> 'id')::uuid = pg_temp.id('priya_self')), 'she is listed among its people');
-- The connection works both ways.
select lives_ok(format($$ select api.create_story(%L, 'Kites', '@[Alex](p:%s) ran with the kite.', null) $$,
  pg_temp.id('priya_self'), pg_temp.id('alex_self')), 'Priya can mention Alex too');
reset role;

-- Dev, unconnected, still can't open it.
select pg_temp.as_user('dev');
select throws_ok(format($$ select api.get_story(%L) $$, pg_temp.id('lake')), 'P0002', null, 'a stranger still can''t open it');
reset role;

select * from finish();
rollback;

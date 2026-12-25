-- ACT-R4-01, US-INVITE-01 (owner decision 2026-12-13): each invite link also
-- has a short code to type after installing.
--   The code is 8 characters from an alphabet with no 0/O/1/I/L, grouped 'XXXX-XXXX'.
--   Only a hash is stored. Case, dashes and spaces don't matter.
--   A code works once (and spends the link too); used, cancelled, expired and
--   made-up codes all get one neutral sentence.
--   Failed tries are counted per account: after 10 in an hour the next is refused plainly.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- ---------------------------------------------------------------------------
-- Fixtures: Alex writes about Dad and makes invites; Priya and Ray join with
-- codes; Dev has an account only and makes wrong guesses.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('c0de0000-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('c0de0000-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('c0de0000-0000-4000-8000-000000000003', 'dev@test.local', 'authenticated', 'authenticated', now()),
  ('c0de0000-0000-4000-8000-000000000004', 'ray@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'c0de0000-0000-4000-8000-000000000001'
    when 'priya' then 'c0de0000-0000-4000-8000-000000000002'
    when 'dev' then 'c0de0000-0000-4000-8000-000000000003'
    when 'ray' then 'c0de0000-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;
-- An invite made below: {"token": ..., "code": ...}.
create function pg_temp.inv(k text) returns jsonb language sql as $$ select current_setting('t.' || k)::jsonb $$;
grant execute on function pg_temp.inv(text) to authenticated, anon;

select pg_temp.as_user('priya');
select api.complete_onboarding('Priya', 'Priya Rivera');
reset role;
select pg_temp.as_user('dev');
select api.complete_onboarding('Dev', 'Dev Rivera');
reset role;
select pg_temp.as_user('ray');
select api.complete_onboarding('Ray', 'Ray Rivera');
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.story', api.create_story(pg_temp.id('alex'), 'The kite',
  format('@[Dad](p:%s) built a kite from newspaper.', pg_temp.id('dad')), '{"from":{"year":1981}}')::text, true);
select set_config('t.one', api.create_story_invite_with_code(pg_temp.id('story'))::text, true);
select set_config('t.cancel', api.create_story_invite_with_code(pg_temp.id('story'))::text, true);
select set_config('t.later', api.create_story_invite_with_code(pg_temp.id('story'))::text, true);
select set_config('t.rays', api.create_story_invite_with_code(pg_temp.id('story'))::text, true);
select set_config('t.own', api.create_story_invite_with_code(pg_temp.id('story'))::text, true);

-- The shape of what comes back.
select matches(pg_temp.inv('one') ->> 'code', '^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$',
  'the code is 8 unambiguous characters, grouped in fours');
select is(length(pg_temp.inv('one') ->> 'token'), 64, 'the link token comes back with it');
select isnt(pg_temp.inv('one') ->> 'code', pg_temp.inv('cancel') ->> 'code', 'each invite has its own code');
select is(api.accept_story_invite_code(pg_temp.inv('own') ->> 'code') ->> 'storyId', pg_temp.id('story')::text,
  'typing your own code just opens the story');
reset role;

-- Stored only as a hash.
create function pg_temp.row_for(k text) returns app.story_invites language sql security definer as $$
  select * from app.story_invites where token_hash = app.invite_hash(pg_temp.inv(k) ->> 'token')
$$;
select is((pg_temp.row_for('one')).code_hash, app.invite_code_hash(pg_temp.inv('one') ->> 'code'),
  'the code is kept as its hash');
select ok(not exists (
    select 1 from app.story_invites i
    where i.story_id = pg_temp.id('story')
      and (row_to_json(i)::text ilike '%' || replace(pg_temp.inv('one') ->> 'code', '-', '') || '%'
        or row_to_json(i)::text ilike '%' || (pg_temp.inv('one') ->> 'code') || '%')),
  'the code itself is stored nowhere');
select ok((pg_temp.row_for('own')).accepted_at is null, 'opening your own code leaves it unused');

-- Who can make one: the same rule as a link.
set local role anon;
select throws_ok($$ select api.create_story_invite_with_code(pg_temp.id('story')) $$, '42501', null, 'anon cannot make a code');
select throws_ok($$ select api.accept_story_invite_code('AAAA-BBBB') $$, '42501', null, 'anon cannot type a code');
reset role;

select pg_temp.as_user('dev');
select throws_ok($$ select api.create_story_invite_with_code(pg_temp.id('story')) $$, 'P0002', 'This story isn''t available.',
  'someone who cannot see the story cannot make a code for it');

-- Priya types it in lower case without the dash.
reset role;
select pg_temp.as_user('priya');
select is(api.accept_story_invite_code(lower(replace(pg_temp.inv('one') ->> 'code', '-', ''))) ->> 'storyId',
  pg_temp.id('story')::text, 'a lower-case code without the dash works');
reset role;
select ok(app.story_access('c0de0000-0000-4000-8000-000000000002', pg_temp.id('story')) is not null,
  'Priya can now read the story');
select ok((pg_temp.row_for('one')).accepted_by = 'c0de0000-0000-4000-8000-000000000002', 'the invite is marked used by Priya');

-- Alex cancels one; one runs out.
select pg_temp.as_user('alex');
select is(api.revoke_story_invite((pg_temp.row_for('cancel')).id), null, 'fixture: Alex cancels a link');
reset role;
insert into app.story_invites (story_id, token_hash, code_hash, created_by, created_at, expires_at)
values (pg_temp.id('story'), app.invite_hash('old-link'), app.invite_code_hash('EXPD-2345'),
  'c0de0000-0000-4000-8000-000000000001', now() - interval '40 days', now() - interval '10 days');

-- Dev: used, cancelled, expired and made up all get the same sentence.
select pg_temp.as_user('dev');
select is(api.accept_story_invite_code(pg_temp.inv('one') ->> 'code'),
  '{"refused": "That code didn''t work. Check it, or ask whoever sent it for a new one."}'::jsonb,
  'a used code gets the neutral sentence');
select is(api.accept_story_invite_code(' ' || lower(pg_temp.inv('cancel') ->> 'code') || ' '),
  '{"refused": "That code didn''t work. Check it, or ask whoever sent it for a new one."}'::jsonb,
  'a cancelled code gets the same sentence');
select is(api.accept_story_invite_code('expd 2345'),
  '{"refused": "That code didn''t work. Check it, or ask whoever sent it for a new one."}'::jsonb,
  'an expired code gets the same sentence');
select throws_ok(format('select api.accept_story_invite(%L)', pg_temp.inv('one') ->> 'token'), '22023',
  'This invite link has expired or was already used.', 'using the code also used the link');
-- Seven more made-up guesses: ten failed tries in all.
select is((select count(*)::int from generate_series(1, 7) g
  where api.accept_story_invite_code('ZZZZ-ZZZ' || g) ? 'refused'), 7, 'made-up codes are refused');
reset role;
select is((select count(*)::int from app.invite_code_tries where account_id = 'c0de0000-0000-4000-8000-000000000003'), 10,
  'each failed try is counted for Dev');

-- The eleventh try within the hour is refused before the code is looked at, even a good one.
select pg_temp.as_user('dev');
select throws_ok(format('select api.accept_story_invite_code(%L)', pg_temp.inv('later') ->> 'code'), '22023',
  'Too many tries for now. Wait an hour, then try the code again.', 'too many tries in an hour are refused plainly');
reset role;

-- Another account is not held back by Dev's guesses.
select pg_temp.as_user('ray');
select is(api.accept_story_invite_code(pg_temp.inv('rays') ->> 'code') ->> 'storyId', pg_temp.id('story')::text,
  'the limit is per account');
reset role;

-- An hour on, Dev can try again, and the good code still works.
update app.invite_code_tries set tried_at = now() - interval '2 hours'
where account_id = 'c0de0000-0000-4000-8000-000000000003';
select pg_temp.as_user('dev');
select is(api.accept_story_invite_code(pg_temp.inv('later') ->> 'code') ->> 'storyId', pg_temp.id('story')::text,
  'after an hour the code works');
reset role;

select * from finish();
rollback;

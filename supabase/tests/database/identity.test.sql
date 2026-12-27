-- Round 5, batch 1A: who is signing in, and what an invitation does.
--   SEC-1: only an emailed code proves an address. An unconfirmed login, or a
--     session opened with a password, gets no offers and no account
--     (US-AUTH-01, US-AUTH-02, US-CLAIM-06).
--   An offer can be answered only by the login it was sent to, also when that
--     login has no usable email (US-CLAIM-06).
--   NEW-3: a page named only by what the sender calls them takes the person's
--     own name when they claim it at sign-up (US-CLAIM-07).
--   REL-7, NEW-11: accepting an invite twice opens the story again (US-INVITE-01).
--   REL-9: today is accepted wherever the writer is (US-DATE-03).
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(69);

-- ---------------------------------------------------------------------------
-- Fixtures: Alex looks after everyone. Walter, June, Ray and Iris claim pages
-- at sign-up. Mal never confirmed his email. Cole closes his account.
-- ---------------------------------------------------------------------------
create function pg_temp.uid(who text) returns uuid language sql as $$
  select ('1de00000-0000-4000-8000-0000000000' || case who
    when 'alex' then '01' when 'walter' then '02' when 'june' then '03' when 'ray' then '04'
    when 'mal' then '05' when 'cole' then '06' when 'priya' then '07' when 'iris' then '08' when 'dev' then '09' end)::uuid
$$;
insert into auth.users (id, email, aud, role, email_confirmed_at)
select pg_temp.uid(w), w || '@test.local', 'authenticated', 'authenticated', case when w <> 'mal' then now() end
from unnest(array['alex', 'walter', 'june', 'ray', 'mal', 'cole', 'priya', 'iris', 'dev']) w;

-- amr is how Auth says a session was opened; null leaves it out of the token.
create function pg_temp.as_user(who text, amr jsonb default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', (jsonb_build_object('sub', pg_temp.uid(who), 'role', 'authenticated')
    || case when amr is null then '{}' else jsonb_build_object('amr', amr) end)::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.uid(text), pg_temp.as_user(text, jsonb) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
create function pg_temp.s(k text) returns text language sql as $$ select current_setting('t.' || k) $$;
grant execute on function pg_temp.id(text), pg_temp.s(text) to authenticated, anon;
create function pg_temp.page_name(k text) returns text language sql security definer as $$
  select name from app.profiles where id = pg_temp.id(k)
$$;
create function pg_temp.offer_status(k text) returns text language sql security definer as $$
  select status from app.profile_offers where id = pg_temp.id(k)
$$;

select pg_temp.as_user('cole');
select set_config('t.cole', (api.complete_onboarding('Cole', 'Cole Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('priya');
select set_config('t.priya', (api.complete_onboarding('Priya', 'Priya Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('dev');
select set_config('t.dev', (api.complete_onboarding('Dev', 'Dev Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('dad', 'Dad')::text, true);            -- only what Alex calls him
select set_config('t.gran', api.create_profile('June Rivera', 'Gran')::text, true);  -- a real name
select set_config('t.uncle', api.create_profile('Uncle Ray', 'Uncle Ray')::text, true);
select set_config('t.aunt', api.create_profile('Aunt Iris')::text, true);            -- no label at all
select set_config('t.mals', api.create_profile('Mal Rivera', 'Mal')::text, true);
select set_config('t.o_dad', api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', false) ->> 'id', true);
select set_config('t.o_gran', api.offer_profile(pg_temp.id('gran'), 'june@test.local', 'claim', true) ->> 'id', true);
select set_config('t.o_uncle', api.offer_profile(pg_temp.id('uncle'), 'ray@test.local', 'claim', true) ->> 'id', true);
select set_config('t.o_aunt', api.offer_profile(pg_temp.id('aunt'), 'iris@test.local', 'claim', true) ->> 'id', true);
select set_config('t.o_mal', api.offer_profile(pg_temp.id('mals'), 'mal@test.local', 'claim', true) ->> 'id', true);
reset role;

-- ---------------------------------------------------------------------------
-- SEC-1: an email nobody has confirmed
-- ---------------------------------------------------------------------------
select pg_temp.as_user('mal');
select is(api.waiting() -> 'offers', '[]'::jsonb, 'US-CLAIM-06: an unconfirmed login is shown no offer, even one to its own address');
select throws_ok($$ select api.complete_onboarding('Mal', null, pg_temp.id('o_mal')) $$, '42501', 'Sign in with the code from your email.',
  'it can''t claim the page offered to that address');
select throws_ok($$ select api.complete_onboarding('Mal', null, pg_temp.id('o_dad')) $$, '42501', 'Sign in with the code from your email.',
  'nor a page offered to somebody else, knowing the offer''s id');
select throws_ok($$ select api.respond_offer(pg_temp.id('o_mal'), false) $$, 'P0002', 'This offer isn''t available.',
  'it can''t decline the offer to its address');
select throws_ok($$ select api.respond_offer(pg_temp.id('o_dad'), false) $$, 'P0002', 'This offer isn''t available.',
  'nor one to somebody else by id');
select throws_ok($$ select api.complete_onboarding('Mal') $$, '42501', 'Sign in with the code from your email.',
  'US-AUTH-02: it can''t set up an account');
reset role;
select ok(not exists (select 1 from app.accounts where id = pg_temp.uid('mal')), 'no account was made');
select is(pg_temp.offer_status('o_mal') || ' ' || pg_temp.offer_status('o_dad'), 'pending pending', 'both offers still wait');
select is((select account_id from app.profile_access where profile_id = pg_temp.id('dad') and role = 'owner'), pg_temp.uid('alex'),
  'and Dad''s page is still Alex''s');

-- The check underneath, on its own: with no usable email nobody is "the person it was sent to".
select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.uid('mal'))::text, true);
select is(app.my_email(), null, 'an unconfirmed login has no email here');
select throws_ok($$ select app.live_offer_for_me(pg_temp.id('o_dad')) $$, 'P0002', 'This offer isn''t available.',
  'and matches no offer');

-- ---------------------------------------------------------------------------
-- SEC-1: a session opened with a password
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter', '[{"method": "password", "timestamp": 1}]');
select throws_ok($$ select api.waiting() $$, '42501', 'Sign in with the code from your email.',
  'US-AUTH-01: a password session is not told what is waiting');
select throws_ok($$ select api.complete_onboarding('Walter', null, pg_temp.id('o_dad')) $$, '42501', 'Sign in with the code from your email.',
  'it can''t claim a page');
select throws_ok($$ select api.complete_onboarding('Walter') $$, '42501', 'Sign in with the code from your email.',
  'or set up an account');
select throws_ok($$ select api.respond_offer(pg_temp.id('o_dad'), false) $$, 'P0002', 'This offer isn''t available.', 'or say no to an offer');
reset role;
-- Priya's private note waits for Alex.
insert into app.profile_requests (profile_id, profile_name, from_account, kind, note)
values (pg_temp.id('gran'), 'June Rivera', pg_temp.uid('priya'), 'manage', 'I have her letters.');
select pg_temp.as_user('alex');
select is(api.waiting() -> 'requests' -> 0 ->> 'note', 'I have her letters.', 'fixture: Alex can read a request');
reset role;
select pg_temp.as_user('priya', '[{"method": "password", "timestamp": 1}]');
select throws_ok($$ select api.waiting() $$, '42501', 'Sign in with the code from your email.',
  'US-AUTH-01: a password session can''t read what an account has asked for');
reset role;
select pg_temp.as_user('alex', '[{"method": "password", "timestamp": 1}]');
select throws_ok($$ select api.waiting() $$, '42501', 'Sign in with the code from your email.',
  'US-AUTH-01: or what others have asked it, and their notes');
select throws_ok($$ select api.list_profiles() $$, '42501', 'Sign in with the code from your email.',
  'US-AUTH-01: nor can it open an account that already exists');
select throws_ok($$ select api.create_profile('Nobody') $$, '42501', 'Sign in with the code from your email.', 'or write to it');
select throws_ok($$ select api.complete_onboarding('Alex') $$, '42501', 'Sign in with the code from your email.', 'or have it returned by onboarding');
select is(api.me(), null, 'or read whose it is');
reset role;

-- What counts as a code.
create function pg_temp.by_code(claims jsonb) returns boolean language plpgsql as $$
begin
  perform set_config('request.jwt.claims', claims::text, true);
  return app.signed_in_by_code();
end $$;
select is(pg_temp.by_code('{"amr": [{"method": "otp", "timestamp": 1}]}'), true, 'an emailed code counts');
select is(pg_temp.by_code('{"amr": [{"method": "password"}, {"method": "otp"}]}'), true, 'one of several methods is enough');
select is(pg_temp.by_code('{"sub": "x"}'), true, 'a token that doesn''t say is accepted: Auth always says');
select is(pg_temp.by_code('{"amr": [{"method": "password"}]}'), false, 'a password does not');
select is(pg_temp.by_code('{"amr": []}'), false, 'nor an empty list');
select is(pg_temp.by_code('{"amr": null}'), false, 'nor a list that is missing its value');
select is(pg_temp.by_code('{"amr": "otp"}'), false, 'nor something that isn''t a list');
select ok(not has_function_privilege('authenticated', 'app.signed_in_by_code()', 'execute'), 'the check is internal');

-- A code session works as before.
select pg_temp.as_user('alex', '[{"method": "otp", "timestamp": 1}]');
select lives_ok($$ select api.list_profiles() $$, 'a code session opens the account');
select is(api.me() ->> 'displayName', 'Alex', 'and says whose it is');
reset role;

-- ---------------------------------------------------------------------------
-- An account that is closing has no email either
-- ---------------------------------------------------------------------------
select pg_temp.as_user('cole');
select lives_ok($$ select api.request_account_closure(true) $$, 'fixture: Cole''s account is set to close');
select throws_ok($$ select api.respond_offer(pg_temp.id('o_dad'), false) $$, 'P0002', 'This offer isn''t available.',
  'US-CLAIM-06: a closing account can''t decline an offer addressed to somebody else');
reset role;
select is(pg_temp.offer_status('o_dad'), 'pending', 'Dad''s offer still waits');
select pg_temp.as_user('cole', '[{"method": "password"}]');
select throws_ok($$ select api.cancel_account_closure() $$, '42501', 'Sign in with the code from your email.',
  'US-SELF-07: a password session can''t stop someone''s account from closing');
reset role;
select pg_temp.as_user('cole');
select lives_ok($$ select api.cancel_account_closure() $$, 'signed in with a code, Cole keeps his account');
reset role;

-- ---------------------------------------------------------------------------
-- NEW-3: the name on a claimed page
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter');
select is(api.waiting() -> 'offers' -> 0 ->> 'nameIsNickname', 'true',
  'US-CLAIM-07: the offer says the name is only what Alex calls him, whatever the capitals');
select is(api.waiting() -> 'offers' -> 0 ->> 'profileName', 'dad', 'and still carries it');
select lives_ok($$ select api.complete_onboarding('Walter', null, pg_temp.id('o_dad')) $$, 'Walter says that''s him');
reset role;
select is(pg_temp.page_name('dad'), 'Walter', 'a nickname gives way to his own name, though Alex''s label left with Alex');
select is((select count(*)::int from app.audit_events where action = 'profile.updated' and profile_id = pg_temp.id('dad')
  and actor_id = pg_temp.uid('walter')), 1, 'and the change is on record');

select pg_temp.as_user('june');
select is(api.waiting() -> 'offers' -> 0 ->> 'nameIsNickname', 'false', 'a real name is not a nickname');
select lives_ok($$ select api.complete_onboarding('Junie', '  ', pg_temp.id('o_gran')) $$, 'June says that''s her');
reset role;
select is(pg_temp.page_name('gran'), 'June Rivera', 'a real name stays when she gives no other');
select is((select count(*)::int from app.audit_events where action = 'profile.updated' and profile_id = pg_temp.id('gran')), 0,
  'with nothing to record');

select pg_temp.as_user('ray');
select lives_ok($$ select api.complete_onboarding('Ray', ' Raymond Rivera ', pg_temp.id('o_uncle')) $$, 'Ray gives his full name');
select is((select p ->> 'name' from jsonb_array_elements(api.list_profiles()) p where (p ->> 'isSelf')::boolean), 'Raymond Rivera',
  'and the page takes it');
reset role;
select pg_temp.as_user('alex');
select is(api.get_profile(pg_temp.id('uncle')) ->> 'label', 'Uncle Ray', 'Alex still calls him what he always did');
reset role;

select pg_temp.as_user('iris');
select is(api.waiting() -> 'offers' -> 0 ->> 'nameIsNickname', 'false', 'without a label nobody can tell, so the name is taken as real');
select throws_ok($$ select api.complete_onboarding('Iris', repeat('x', 81), pg_temp.id('o_aunt')) $$, '22023', 'That name is too long.',
  'a full name has the same limit on a claim');
select lives_ok($$ select api.complete_onboarding('Iris', 'Iris Rivera', pg_temp.id('o_aunt')) $$, 'Iris gives her full name');
reset role;
select is(pg_temp.page_name('aunt'), 'Iris Rivera', 'a name she gives also replaces a real-looking one');

-- ---------------------------------------------------------------------------
-- REL-7, NEW-11: accepting twice
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select set_config('t.story', api.create_story(pg_temp.id('alex'), 'The kite',
  format('@[Uncle Ray](p:%s) built a kite.', pg_temp.id('uncle')), null)::text, true);
select set_config('t.link', api.create_story_invite(pg_temp.id('story')), true);
select set_config('t.coded', api.create_story_invite_with_code(pg_temp.id('story')) ->> 'code', true);
reset role;

select pg_temp.as_user('priya');
select is(api.accept_story_invite(pg_temp.s('link')), pg_temp.id('story'), 'fixture: Priya opens her link');
select is(api.accept_story_invite(pg_temp.s('link')), pg_temp.id('story'),
  'US-INVITE-01: the same link opens the story again for the person who used it');
reset role;
select is((select count(*)::int from app.story_audience where story_id = pg_temp.id('story') and profile_id = pg_temp.id('priya')), 1,
  'and shares it once');
select is((select count(*)::int from app.audit_events where action = 'story.invite_accepted' and story_id = pg_temp.id('story')), 1,
  'and is recorded once');

select pg_temp.as_user('dev');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('link')) $$, '22023', 'This invite link has expired or was already used.',
  'for anyone else a used link is used');
select is(api.accept_story_invite_code(pg_temp.s('coded')) ->> 'storyId', pg_temp.id('story')::text, 'fixture: Dev types his code');
select is(api.accept_story_invite_code(pg_temp.s('coded')) ->> 'storyId', pg_temp.id('story')::text,
  'US-INVITE-01: the same code opens the story again');
reset role;
select is((select count(*)::int from app.invite_code_tries where account_id = pg_temp.uid('dev')), 0, 'and is not a wrong try');

-- Taken off the story since: the used invite is not a way back.
select pg_temp.as_user('alex');
select lives_ok($$ select api.unshare_story(pg_temp.id('story'), pg_temp.id('priya')) $$, 'fixture: Alex stops sharing with Priya');
select lives_ok($$ select api.unshare_story(pg_temp.id('story'), pg_temp.id('dev')) $$, 'fixture: and with Dev');
reset role;
select pg_temp.as_user('priya');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('link')) $$, '22023', 'This invite link has expired or was already used.',
  'someone removed since gets the neutral sentence');
reset role;
select pg_temp.as_user('dev');
select ok(api.accept_story_invite_code(pg_temp.s('coded')) ? 'refused', 'by code too');
reset role;

-- ---------------------------------------------------------------------------
-- REL-9: today, wherever you are
-- ---------------------------------------------------------------------------
-- Here the database's own date is always behind the latest one on earth, so
-- comparing with current_date fails these at any hour.
set local time zone 'Etc/GMT+12';
create function pg_temp.day(plus int) returns jsonb language sql as $$
  select jsonb_build_object('year', extract(year from d)::int, 'month', extract(month from d)::int, 'day', extract(day from d)::int)
  from (select (now() at time zone 'Pacific/Kiritimati')::date + plus as d) x
$$;
select lives_ok($$ select app.validate_occurred(jsonb_build_object('from', pg_temp.day(0))) $$,
  'US-DATE-03: today is accepted, in the place on earth where it is latest');
select lives_ok($$ select app.validate_occurred(jsonb_build_object('from', '{"year": 1990}'::jsonb, 'to', pg_temp.day(0))) $$,
  'and as the end of a range');
select throws_ok($$ select app.validate_occurred(jsonb_build_object('from', pg_temp.day(1))) $$, '22023',
  'A story can''t happen in the future.', 'the day after is the future everywhere');
select throws_ok($$ select app.validate_occurred(jsonb_build_object('from', '{"year": 1990}'::jsonb, 'to', pg_temp.day(1))) $$, '22023',
  'A story can''t end in the future.', 'also as the end of a range');

select * from finish();
rollback;

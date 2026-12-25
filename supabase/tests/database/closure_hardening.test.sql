-- Closing an account, hardened (feature review 2026-12-13: AC-1, MC-4, AC-2,
-- AC-3, INV-1, CL-5, AC-4, AC-5, CL-2). A closing account is invisible to
-- others: it can't be mentioned as a connection, sharing to its email answers
-- as for an unknown email, its unused links stop working with the neutral
-- sentence, and invite lists show "Someone". Your own page is erased only as
-- part of the closure. Erasing a page leaves no name-only page behind with
-- nothing in it. The closing refusal carries hint 'account_closing'.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('eeeeeeee-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('eeeeeeee-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('eeeeeeee-0000-4000-8000-000000000003', 'dev@test.local', 'authenticated', 'authenticated', now()),
  ('eeeeeeee-0000-4000-8000-000000000004', 'sam@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'eeeeeeee-0000-4000-8000-000000000001'
    when 'priya' then 'eeeeeeee-0000-4000-8000-000000000002'
    when 'dev' then 'eeeeeeee-0000-4000-8000-000000000003'
    when 'sam' then 'eeeeeeee-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;
-- The hint a refused call carries.
create function pg_temp.hint_of(q text) returns text language plpgsql as $$
declare h text;
begin
  execute q;
  return null;
exception when others then
  get stacked diagnostics h = pg_exception_hint;
  return nullif(h, '');
end $$;
grant execute on function pg_temp.hint_of(text) to authenticated, anon;

select set_config('t.priya', 'eeeeeeee-0000-4000-8000-000000000002', true);

select pg_temp.as_user('dev');
select api.complete_onboarding('Dev', 'Dev Rivera');
reset role;
select pg_temp.as_user('sam');
select api.complete_onboarding('Sam', 'Sam Rivera');
reset role;
select pg_temp.as_user('priya');
select set_config('t.priya_self', (api.complete_onboarding('Priya', 'Priya Rivera') ->> 'selfProfileId'), true);
reset role;

-- Alex writes about Dad and shares it with Priya by link: they are connected.
select pg_temp.as_user('alex');
select set_config('t.alex_self', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.walter', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.kite', api.create_story(pg_temp.id('alex_self'), 'Kite',
  format('@[Dad](p:%s) flew a kite.', pg_temp.id('walter')), null)::text, true);
select set_config('t.token_a', api.create_story_invite(pg_temp.id('kite')), true);
reset role;
select pg_temp.as_user('priya');
select api.accept_story_invite(current_setting('t.token_a'));
-- Priya writes about Alex (a connection) and makes a link she never sends.
select set_config('t.bridge', api.create_story(pg_temp.id('priya_self'), 'Bridge',
  format('@[Alex](p:%s) crossed the bridge.', pg_temp.id('alex_self')), null)::text, true);
select set_config('t.token_p', api.create_story_invite(pg_temp.id('bridge')), true);
reset role;

-- 1. Your own page is erased only as part of closing (AC-4).
select pg_temp.as_user('priya');
select throws_ok(format('select api.erase_page(%L)', pg_temp.id('priya_self')), '22023',
  'Your own page is erased only when your account closes.',
  'erasing your own page outside closing is refused');
reset role;
select is((select self_profile_id from app.accounts where id = pg_temp.id('priya')), pg_temp.id('priya_self'),
  'and Priya still has her page');
select pg_temp.as_user('priya');
select throws_ok($$ select api.request_account_closure() $$, '22023', null,
  'without choosing to erase it, her own page still needs a home');
select lives_ok($$ select api.request_account_closure(true) $$,
  'choosing to have her page erased when the account closes lets closing start');
reset role;
select is((select count(*)::int from app.profile_access where profile_id = pg_temp.id('priya_self')), 1,
  'nothing is erased during the 14 days');
select pg_temp.as_user('priya');

-- 2. The closing refusal is recognisable (CL-2).
select is(pg_temp.hint_of('select api.list_profiles()'), 'account_closing',
  'a closing account''s refusal carries hint account_closing');
reset role;
select pg_temp.as_user('alex');
select is(pg_temp.hint_of(format('select api.erase_page(%L)', pg_temp.id('priya_self'))), null,
  'other refusals don''t');

-- 3. Invisible to others (AC-1, MC-4, AC-2, AC-3, INV-1, CL-5).
select throws_ok(format('select api.create_story(%L, %L, %L, null)', pg_temp.id('alex_self'), 'Tea',
  format('@[Priya](p:%s) made tea.', pg_temp.id('priya_self'))), '42501',
  'You''ve mentioned someone you don''t have access to.',
  'a closing connection can''t be mentioned');
select throws_ok(format('select api.share_story(%L, %L)', pg_temp.id('kite'), 'nobody@test.local'), '22023',
  'No Stories account uses that email yet.', 'sharing to an unknown email is refused');
select throws_ok(format('select api.share_story(%L, %L)', pg_temp.id('kite'), 'priya@test.local'), '22023',
  'No Stories account uses that email yet.', 'and to a closing account''s email, with the same answer');
select lives_ok(format('select api.grant_manager(%L, %L)', pg_temp.id('walter'), 'priya@test.local'),
  'asking a closing account to help answers as for any email');
select is(api.story_invites(pg_temp.id('kite')) -> 'joined' -> 0 ->> 'acceptedByName', 'Someone',
  'the invite list shows Someone for a closing account that joined');
reset role;
select is((select revoked from app.story_invites where story_id = pg_temp.id('bridge') and accepted_at is null), true,
  'a closing account''s unused links end at once');
select pg_temp.as_user('sam');
select throws_ok(format('select api.accept_story_invite(%L)', current_setting('t.token_p')), '22023',
  'This invite link has expired or was already used.', 'so they refuse with the neutral sentence');
reset role;

-- 4. Keep my account: visible again, and the page is no longer set to go.
select pg_temp.as_user('priya');
select api.cancel_account_closure();
reset role;
select is((select erase_self_on_close from app.accounts where id = pg_temp.id('priya')), false,
  'keeping the account keeps the page');
select pg_temp.as_user('alex');
select lives_ok(format('select api.create_story(%L, %L, %L, null)', pg_temp.id('alex_self'), 'Tea',
  format('@[Priya](p:%s) made tea.', pg_temp.id('priya_self'))), 'once kept, the connection can be mentioned again');
select is(api.story_invites(pg_temp.id('kite')) -> 'joined' -> 0 ->> 'acceptedByName', 'Priya',
  'and is named again');
reset role;

-- 5. The closure finishes: her own page is erased with it.
select pg_temp.as_user('priya');
select api.request_account_closure(true);
reset role;
update app.accounts set closes_after = now() - interval '1 minute' where id = pg_temp.id('priya');
select is(app.finish_account_closures(), 1, 'the closure finishes');
select is((select count(*)::int from app.profile_access where profile_id = pg_temp.id('priya_self')), 0,
  'nobody looks after Priya''s page any more');
select is((select bio from app.profiles where id = pg_temp.id('priya_self')), '',
  'it stays only as a name in the stories other people still have');

-- 6. Erased name-only pages don't linger (AC-5). Alex alone looks after
-- Grandma and Nana; one private story names both.
select pg_temp.as_user('alex');
select set_config('t.june', api.create_profile('June Rivera', 'Grandma')::text, true);
select set_config('t.rosa', api.create_profile('Rosa Rivera', 'Nana')::text, true);
select set_config('t.lunch', api.create_story(pg_temp.id('alex_self'), 'Lunch',
  format('@[Grandma](p:%s) and @[Nana](p:%s) at lunch.', pg_temp.id('june'), pg_temp.id('rosa')), null)::text, true);
select api.erase_page(pg_temp.id('june'));
reset role;
select is((select count(*)::int from app.stories where id = pg_temp.id('lunch')), 1,
  'erasing Grandma keeps the story while Nana is still looked after');
select pg_temp.as_user('alex');
select api.erase_page(pg_temp.id('rosa'));
reset role;
select is((select count(*)::int from app.stories where id = pg_temp.id('lunch')), 0,
  'erasing Nana erases the story');
select is((select count(*)::int from app.profiles where id in (pg_temp.id('june'), pg_temp.id('rosa'))), 0,
  'and neither name is left behind');

select * from finish();
rollback;

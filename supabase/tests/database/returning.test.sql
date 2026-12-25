-- A gentle reason to come back, and your name (round 5, batch 3C;
-- migration 20261225030000_returning.sql).
--   US-RESURF-01, -02: one older story from this month, only one I can read.
--   US-RESURF-04: what my own Home may bring up; private to me.
--   US-SELF-03: my name, and my page's while the two are the same.
-- Everyone here is fictional. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(89);

create function pg_temp.uid(who text) returns uuid language sql immutable as $$
  select ('3c3c3c3c-0000-4000-8000-0000000000' || lpad((array_position(
    array['anna', 'hal', 'rea', 'mal', 'cleo', 'walt'], who))::text, 2, '0'))::uuid $$;
insert into auth.users (id, email, aud, role, email_confirmed_at)
select pg_temp.uid(who), who || '@test.local', 'authenticated', 'authenticated', now()
from unnest(array['anna', 'hal', 'rea', 'mal', 'cleo', 'walt']) who;

-- p_method: how Auth says the session was opened; null leaves it out of the token.
create function pg_temp.as_user(who text, p_method text default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', (jsonb_build_object('sub', pg_temp.uid(who), 'role', 'authenticated')
    || case when p_method is null then '{}' else jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', p_method))) end)::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
create function pg_temp.keep(k text, v text) returns text language sql as $$ select set_config('t.' || k, v, true) $$;
create function pg_temp.tok(display text, k text) returns text language sql as $$ select format('@[%s](p:%s)', display, pg_temp.id(k)) $$;

-- Dates around today. The other day is always in this month, whatever today is.
create function pg_temp.other_day() returns int language sql stable as $$
  select case when extract(day from current_date) = 10 then 11 else 10 end $$;
create function pg_temp.happened(ago int, d int default null, extra jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object('from', jsonb_strip_nulls(jsonb_build_object(
    'year', extract(year from current_date)::int - ago, 'month', extract(month from current_date)::int, 'day', d))) || extra $$;
create function pg_temp.today() returns int language sql stable as $$ select extract(day from current_date)::int $$;

-- What the signed-in person's Home would bring back: the story's title, or null.
create function pg_temp.brings() returns text language sql as $$
  select api.story_from_this_month(current_date) ->> 'title' $$;
-- Tells the story with another date.
create function pg_temp.redate(k text, o jsonb) returns void language plpgsql as $$
declare s jsonb := api.get_story(pg_temp.id(k));
begin
  perform api.edit_story(pg_temp.id(k), (s ->> 'tellerProfileId')::uuid, s ->> 'title', s ->> 'body', o);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures. Anna looks after June (Hal helps) and Lou (nobody helps). Rea
-- reads what Anna shares with her. Mal is a stranger.
-- ---------------------------------------------------------------------------
do $$
declare who text;
begin
  foreach who in array array['anna', 'hal', 'rea', 'mal', 'cleo', 'walt'] loop
    perform pg_temp.as_user(who);
    perform pg_temp.keep(who, api.complete_onboarding(initcap(who)) ->> 'selfProfileId');
    reset role;
  end loop;
end $$;
select pg_temp.as_user('anna');
select pg_temp.keep('june', api.create_profile('June Marsh', 'Gran')::text);
select pg_temp.keep('lou', api.create_profile('Lou Marsh', 'Uncle Lou')::text);
select api.grant_manager(pg_temp.id('june'), 'hal@test.local');
select pg_temp.keep('jam', api.create_story(pg_temp.id('anna'), 'Jam', pg_temp.tok('Gran', 'june') || ' made plum jam.', pg_temp.happened(20, pg_temp.other_day()))::text);
select api.share_story(pg_temp.id('jam'), 'rea@test.local');
reset role;
select pg_temp.as_user('hal');
select api.respond_offer((o ->> 'id')::uuid, true) from jsonb_array_elements(api.waiting() -> 'offers') o;
reset role;

-- ---------------------------------------------------------------------------
-- US-RESURF-01: only an older story, and only one I can read
-- ---------------------------------------------------------------------------
select pg_temp.as_user('anna');
select is(pg_temp.brings(), null, 'US-RESURF-01: a story added today is not an older story');
reset role;
update app.stories set created_at = now() - interval '29 days' where id = pg_temp.id('jam');
select pg_temp.as_user('anna');
select is(pg_temp.brings(), null, 'nor one added 29 days ago');
reset role;
update app.stories set created_at = now() - interval '31 days' where id = pg_temp.id('jam');
select pg_temp.as_user('anna');
select is(pg_temp.brings(), 'Jam', 'US-RESURF-01: the owner gets it');
select is(api.story_from_this_month(current_date), api.get_story(pg_temp.id('jam')) - array['lookedAfterBy', 'sharedByName', 'keptOffMyPage'],
  'as the feed shows it');
reset role;
select pg_temp.as_user('hal');
select is(pg_temp.brings(), 'Jam', 'so does a helper');
reset role;
select pg_temp.as_user('rea');
select is(pg_temp.brings(), 'Jam', 'and a reader');
select is(api.story_from_this_month(current_date) ->> 'access', 'reader', 'who still only reads it');
reset role;
select pg_temp.as_user('mal');
select is(pg_temp.brings(), null, 'US-RESURF-01: a stranger gets nothing');
reset role;

-- The day comes from the phone, within a day of the server's.
select pg_temp.as_user('anna');
select is(api.story_from_this_month(current_date + 70) ->> 'title', 'Jam', 'a phone with the wrong date gets the server''s month');
select is(api.story_from_this_month(null) ->> 'title', 'Jam', 'so does one that sends no date');

-- Dates (US-RESURF-02).
select pg_temp.redate('jam', pg_temp.happened(0, 1));
select is(pg_temp.brings(), null, 'US-RESURF-01: not one from this year');
select pg_temp.redate('jam', jsonb_build_object('from', jsonb_build_object(
  'year', extract(year from current_date)::int - 20, 'month', (extract(month from current_date)::int % 12) + 1)));
select is(pg_temp.brings(), null, 'not one from another month');
select pg_temp.redate('jam', '{"from":{"year":1962}}');
select is(pg_temp.brings(), null, 'US-RESURF-02: never one with only a year');
select pg_temp.redate('jam', '{"from":{"year":1990},"decade":true}');
select is(pg_temp.brings(), null, 'never a decade');
select pg_temp.redate('jam', pg_temp.happened(20, 1, jsonb_build_object('to', jsonb_build_object('year', extract(year from current_date)::int - 19))));
select is(pg_temp.brings(), null, 'never a range');
select pg_temp.redate('jam', null);
select is(pg_temp.brings(), null, 'never one with no date');
select pg_temp.redate('jam', pg_temp.happened(20, null, '{"circa":true}'));
select is(pg_temp.brings(), 'Jam', 'US-RESURF-02: "about" this month is fine');
select pg_temp.redate('jam', pg_temp.happened(20));
select is(pg_temp.brings(), 'Jam', 'and so is a month with no day');
reset role;
-- January is what a missing month looks like in the sort order.
select is((select count(*)::int from app.stories s where s.occurred_sort = extract(year from current_date)::int * 10000 - 200000
  + extract(month from current_date)::int * 100 + 1 and s.id = pg_temp.id('jam')), 1, 'the sort order says the first of the month');

-- The same day comes before the same month, unless it is only "about".
select pg_temp.as_user('anna');
select pg_temp.keep('kite' || n, api.create_story(pg_temp.id('anna'), 'Kite ' || n, pg_temp.tok('Gran', 'june') || ' flew it.',
  pg_temp.happened(20 + n, pg_temp.other_day()))::text) from generate_series(1, 6) n;
select pg_temp.keep('today', api.create_story(pg_temp.id('anna'), 'Today', pg_temp.tok('Gran', 'june') || ' sang.', pg_temp.happened(5, pg_temp.today()))::text);
reset role;
update app.stories set created_at = now() - interval '40 days' where created_by = pg_temp.uid('anna');
select pg_temp.as_user('anna');
select is(pg_temp.brings(), 'Today', 'US-RESURF-02: a story from this very day comes first');
select is(pg_temp.brings(), pg_temp.brings(), 'and it is the same one each time');
select api.dont_bring_back(pg_temp.id('today'));
select isnt(pg_temp.brings(), 'Today', 'put away, it makes room for another');
select ok(pg_temp.brings() is not null, 'from this month');
select api.dont_bring_back(pg_temp.id('kite' || n)) from generate_series(1, 6) n;
select is(pg_temp.brings(), 'Jam', 'down to the last one');

-- A memory never comes back by itself.
select pg_temp.keep('mem', api.add_memory(pg_temp.id('jam'), pg_temp.id('anna'), 'A memory', 'I stirred.', pg_temp.happened(20, pg_temp.today()))::text);
reset role;
update app.stories set created_at = now() - interval '40 days' where id = pg_temp.id('mem');
select pg_temp.as_user('anna');
select is(pg_temp.brings(), 'Jam', 'US-RESURF-01: never a memory');

-- Deleted, and back.
select api.delete_story(pg_temp.id('jam'));
select is(pg_temp.brings(), null, 'US-RESURF-01: never a deleted story');
reset role;
select pg_temp.as_user('rea');
select is(pg_temp.brings(), null, 'for a reader either');
reset role;
select pg_temp.as_user('anna');
select api.restore_version(pg_temp.id('jam'), (api.get_story(pg_temp.id('jam')) ->> 'currentVersionId')::uuid);
select is(pg_temp.brings(), 'Jam', 'restored, it may come back');
reset role;

-- Kept off anyone's page.
insert into app.story_hidden_from_profile (story_id, profile_id) values (pg_temp.id('jam'), pg_temp.id('june'));
select pg_temp.as_user('anna');
select is(pg_temp.brings(), null, 'US-RESURF-01: never one somebody keeps off their page');
reset role;
delete from app.story_hidden_from_profile where story_id = pg_temp.id('jam');

-- Sharing stopped.
select pg_temp.as_user('anna');
select api.unshare_story(pg_temp.id('jam'), pg_temp.id('rea'));
reset role;
select pg_temp.as_user('rea');
select is(pg_temp.brings(), null, 'US-RESURF-01: once sharing stops, it no longer comes back');
reset role;

-- ---------------------------------------------------------------------------
-- US-RESURF-01: shared with a person is not shared with their page's helpers
-- (SEC-3). Anna keeps Walt's page and stays on to help after he claims it;
-- what Mal had shared with Walt is Walt's alone.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('mal');
select pg_temp.keep('aunt', api.create_profile('Bea Stone', 'Auntie')::text);
select pg_temp.keep('secret', api.create_story(pg_temp.id('mal'), 'Secret', pg_temp.tok('Auntie', 'aunt') || ' hid it.', pg_temp.happened(30, pg_temp.today()))::text);
select api.share_story(pg_temp.id('secret'), 'walt@test.local');
reset role;
update app.stories set created_at = now() - interval '40 days' where id = pg_temp.id('secret');
select pg_temp.as_user('anna');
select pg_temp.keep('waltpage', api.create_profile('Walter Marsh', 'Dad')::text);
select pg_temp.keep('claim', api.offer_profile(pg_temp.id('waltpage'), 'walt@test.local', 'claim', true) ->> 'id');
reset role;
select pg_temp.as_user('walt');
select api.respond_offer(pg_temp.id('claim'), true);
select is(pg_temp.brings(), 'Secret', 'US-RESURF-01: Walt gets what was shared with him');
reset role;
select is((select role from app.profile_access where profile_id = pg_temp.id('waltpage') and account_id = pg_temp.uid('anna')), 'manager', 'Anna helps with his page');
select pg_temp.as_user('anna');
select throws_ok(format($$ select api.get_story(%L) $$, pg_temp.id('secret')), 'P0002', null, 'Anna can''t open it');
select is(pg_temp.brings(), 'Jam', 'US-RESURF-01: and her Home never brings it to her');
select throws_ok(format($$ select api.dont_bring_back(%L) $$, pg_temp.id('secret')), 'P0002', 'This story isn''t available.', 'nor can she put it away');
reset role;

-- ---------------------------------------------------------------------------
-- US-RESURF-04: a story, put away
-- ---------------------------------------------------------------------------
select pg_temp.as_user('mal');
select throws_ok(format($$ select api.dont_bring_back(%L) $$, pg_temp.id('jam')), 'P0002', 'This story isn''t available.', 'US-RESURF-04: a stranger can''t put away a story');
select throws_ok($$ select api.dont_bring_back('3c3c3c3c-0000-4000-8000-00000000ffff') $$, 'P0002', 'This story isn''t available.', 'and is told the same about one that never was');
select throws_ok($$ select api.dont_bring_back(null) $$, 'P0002', 'This story isn''t available.', 'or about none');
reset role;
select is((select count(*)::int from app.home_stories_off where account_id = pg_temp.uid('mal')), 0, 'nothing was kept');
select pg_temp.as_user('anna');
select lives_ok(format($$ select api.dont_bring_back(%L) $$, pg_temp.id('jam')), 'US-RESURF-04: "Not this story"');
select lives_ok(format($$ select api.dont_bring_back(%L) $$, pg_temp.id('jam')), 'twice is fine');
select is(pg_temp.brings(), null, 'Home doesn''t bring it up again');
select is(api.get_story(pg_temp.id('jam')) ->> 'title', 'Jam', 'it stays everywhere else');
reset role;
select pg_temp.as_user('hal');
select isnt(pg_temp.brings(), null, 'US-RESURF-04: nobody else''s Home changes');
reset role;
delete from app.home_stories_off where story_id = pg_temp.id('jam');

-- ---------------------------------------------------------------------------
-- US-RESURF-04: a person
-- ---------------------------------------------------------------------------
select pg_temp.as_user('mal');
select throws_ok(format($$ select api.set_home_quiet(%L, true) $$, pg_temp.id('june')), 'P0002', 'This person isn''t available.', 'US-RESURF-04: a stranger can''t choose for someone else''s person');
select throws_ok($$ select api.set_home_quiet('3c3c3c3c-0000-4000-8000-00000000ffff', true) $$, 'P0002', 'This person isn''t available.', 'and is told the same about nobody');
select throws_ok($$ select api.set_home_quiet(null, true) $$, 'P0002', 'This person isn''t available.', 'or no id');
reset role;
select pg_temp.as_user('anna');
select throws_ok(format($$ select api.set_home_quiet(%L, null) $$, pg_temp.id('june')), '22023', 'Choose whether Home brings them up.', 'it has to be yes or no');
select is(api.home_quiet(), '[]'::jsonb, 'nobody is quiet to begin with');
select api.set_home_quiet(pg_temp.id('june'), true);
select is(api.home_quiet(), jsonb_build_array(pg_temp.id('june')), 'US-RESURF-04: June is');
select is(pg_temp.brings(), null, 'and no story with her in it comes back');
reset role;
select pg_temp.as_user('hal');
select is(api.home_quiet(), '[]'::jsonb, 'US-RESURF-04: her helper isn''t told');
select isnt(pg_temp.brings(), null, 'and his Home is as it was');
reset role;
select pg_temp.as_user('anna');
select is((select count(*)::int from jsonb_array_elements(api.list_stories() -> 'items') s where s ->> 'title' = 'Jam'), 1, 'the feed still has her stories');
select api.set_home_quiet(pg_temp.id('june'), false);
select is(api.home_quiet(), '[]'::jsonb, 'bringing her up again');
select is(pg_temp.brings(), 'Jam', 'brings her stories back');
reset role;
select is((select count(*)::int from app.audit_events where action like 'home%'), 0, 'choices about my own Home leave no trail');

-- Recently died: quiet unless I say otherwise.
create function pg_temp.passed(who text, y int, marked interval) returns void language sql as $$
  update app.profiles set remembered_at = now() - marked, passed_year = y where id = pg_temp.id(who) $$;
create function pg_temp.year() returns int language sql stable as $$ select extract(year from now())::int $$;
grant execute on function pg_temp.year() to authenticated;
select pg_temp.passed('lou', pg_temp.year(), '1 day');
select is(app.home_is_quiet(pg_temp.uid('anna'), pg_temp.id('lou')), true, 'US-RESURF-04: quiet by default when they died this year');
select pg_temp.passed('lou', pg_temp.year() - 1, '300 days');
select is(app.home_is_quiet(pg_temp.uid('anna'), pg_temp.id('lou')), true, 'or last year');
select pg_temp.passed('lou', pg_temp.year() - 2, '1 day');
select is(app.home_is_quiet(pg_temp.uid('anna'), pg_temp.id('lou')), false, 'not the year before');
select pg_temp.passed('lou', 1999, '1 day');
select is(app.home_is_quiet(pg_temp.uid('anna'), pg_temp.id('lou')), false, 'nor long ago, even if just marked');
select pg_temp.passed('lou', null, '91 days');
select is(app.home_is_quiet(pg_temp.uid('anna'), pg_temp.id('lou')), false, 'nor with no year, marked 91 days ago');
select pg_temp.passed('lou', null, '1 day');
select is(app.home_is_quiet(pg_temp.uid('anna'), pg_temp.id('lou')), true, 'but with no year, just marked, yes');
select pg_temp.as_user('anna');
select is(api.home_quiet(), jsonb_build_array(pg_temp.id('lou')), 'US-RESURF-04: Home is told so');
select api.set_home_quiet(pg_temp.id('lou'), false);
select is(api.home_quiet(), '[]'::jsonb, 'US-RESURF-04: my own choice wins over the default');
select api.set_home_quiet(pg_temp.id('lou'), true);
reset role;
select pg_temp.passed('lou', 1999, '900 days');
select pg_temp.as_user('anna');
select is(api.home_quiet(), jsonb_build_array(pg_temp.id('lou')), 'both ways, with no end date');
reset role;
-- A person I no longer look after is not named, whatever I chose.
delete from app.profile_access where profile_id = pg_temp.id('lou') and account_id = pg_temp.uid('anna');
select pg_temp.as_user('anna');
select is(api.home_quiet(), '[]'::jsonb, 'US-RESURF-04: never lists someone who isn''t on my list');
select is(pg_temp.brings(), 'Jam', 'and nothing else changes');
reset role;

-- ---------------------------------------------------------------------------
-- US-SELF-03: my name
-- ---------------------------------------------------------------------------
create function pg_temp.names(who text) returns text language sql as $$
  select a.display_name || ' / ' || p.name from app.accounts a join app.profiles p on p.id = a.self_profile_id where a.id = pg_temp.uid(who) $$;
create function pg_temp.trail(who text) returns text language sql as $$
  select coalesce(string_agg(action, ',' order by id), '') from app.audit_events
  where actor_id = pg_temp.uid(who) and action in ('account.renamed', 'profile.updated') $$;
select pg_temp.as_user('hal');
select is(api.set_my_name('  Hal Stone ') ->> 'displayName', 'Hal Stone', 'US-SELF-03: my name changes, and I am told what it is now');
reset role;
select is(pg_temp.names('hal'), 'Hal Stone / Hal Stone', 'US-SELF-03: my page''s name follows while they are the same');
select is(pg_temp.trail('hal'), 'profile.updated,account.renamed', 'one row for each');
select pg_temp.as_user('hal');
select api.set_my_name('Hal Stone');
select throws_ok($$ select api.set_my_name('  ') $$, '22023', 'Add your name.', 'US-SELF-03: blank is refused');
select throws_ok($$ select api.set_my_name(null) $$, '22023', 'Add your name.', 'so is none');
select throws_ok($$ select api.set_my_name(E'\n\t\n') $$, '22023', 'Add your name.', 'and only line breaks');
select throws_ok(format($$ select api.set_my_name(%L) $$, repeat('x', 81)), '22023', 'That name is too long.', 'and 81 characters');
reset role;
select is(pg_temp.names('hal') || pg_temp.trail('hal'), 'Hal Stone / Hal Stoneprofile.updated,account.renamed', 'none of that changed or recorded anything');
-- Walt's page was named by Anna, before he claimed it.
select is(pg_temp.names('walt'), 'Walt / Walter Marsh', 'someone whose page has another name');
select pg_temp.as_user('walt');
select api.set_my_name('Wally');
reset role;
select is(pg_temp.names('walt'), 'Wally / Walter Marsh', 'US-SELF-03: keeps their page''s name');
select is(pg_temp.trail('walt'), 'account.renamed', 'and only the account''s change is recorded');

-- ---------------------------------------------------------------------------
-- Who may call them
-- ---------------------------------------------------------------------------
create function pg_temp.calls() returns table (call text) language sql as $$
  select unnest(array['api.home_quiet()', format('api.set_home_quiet(%L, true)', pg_temp.id('cleo')),
    format('api.dont_bring_back(%L)', pg_temp.id('jam')), 'api.story_from_this_month(current_date)', 'api.set_my_name(''X'')']) $$;
create function pg_temp.refused(call text) returns text language plpgsql as $$
declare h text;
begin
  execute 'select ' || call;
  return 'allowed';
exception when others then
  get stacked diagnostics h = pg_exception_hint;
  return concat_ws(' ', sqlstate, nullif(h, ''), case when sqlerrm = 'Sign in with the code from your email.' then 'code only' end);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is(array_agg(distinct pg_temp.refused(call)), array['42501'], 'US-AUTH-04: signed out, none of them can be called') from pg_temp.calls();
reset role;
select is((select count(*)::int from unnest(array['api.home_quiet()', 'api.set_home_quiet(uuid, boolean)', 'api.dont_bring_back(uuid)',
  'api.story_from_this_month(date)', 'api.set_my_name(text)', 'app.home_is_quiet(uuid, uuid)']) f where has_function_privilege('anon', f, 'execute')), 0, 'by grant, not only by the check inside');
select is(has_function_privilege('authenticated', 'app.home_is_quiet(uuid, uuid)', 'execute'), false, 'the helper can''t be called at all');
select pg_temp.as_user('cleo', 'password');
select is(array_agg(distinct pg_temp.refused(call)), array['42501 code only'], 'US-AUTH-01: a session opened with a password can call none of them') from pg_temp.calls();
reset role;
select pg_temp.as_user('cleo', 'otp');
select is(pg_temp.refused('api.home_quiet()'), 'allowed', 'one opened with the emailed code can');
select api.set_home_quiet(pg_temp.id('cleo'), true);
select throws_ok('select * from app.home_people', '42501', null, 'US-PRIVACY-04: the choices can''t be read directly');
select throws_ok('select * from app.home_stories_off', '42501', null, 'nor the stories put away');
reset role;
select is((select count(*)::int from pg_class where oid in ('app.home_people'::regclass, 'app.home_stories_off'::regclass) and relrowsecurity), 2, 'both tables have row security');

-- Closing.
insert into app.home_stories_off (account_id, story_id) values (pg_temp.uid('cleo'), pg_temp.id('jam'));
select pg_temp.as_user('cleo');
select api.request_account_closure(true);
select is(array_agg(distinct pg_temp.refused(call)), array['42501 account_closing'], 'US-SELF-07: a closing account can call none of them') from pg_temp.calls();
reset role;
update app.accounts set closes_after = now() - interval '1 minute' where id = pg_temp.uid('cleo');
select app.finish_account_closures();
select is((select count(*)::int from app.home_people where account_id = pg_temp.uid('cleo'))
  + (select count(*)::int from app.home_stories_off where account_id = pg_temp.uid('cleo')), 0, 'US-SELF-07: closing the account clears its choices');

select * from finish();
rollback;

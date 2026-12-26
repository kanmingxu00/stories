-- Marking someone as remembered stops a waiting permanent delete there and
-- then, and "this is me" is refused with the real reason
-- (migration 20261226010000_remembered_and_claims.sql).
-- Everyone here is fictional. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('5b000000-0000-4000-8000-000000000001', 'anna@test.local', 'authenticated', 'authenticated', now()),
  ('5b000000-0000-4000-8000-000000000002', 'mal@test.local', 'authenticated', 'authenticated', now()),
  ('5b000000-0000-4000-8000-000000000003', 'kit@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.acc(who text) returns uuid language sql immutable as $$
  select ('5b000000-0000-4000-8000-00000000000' || array_position(array['anna', 'mal', 'kit'], who))::uuid
$$;
create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.acc(who), 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
create function pg_temp.tok(display text, k text) returns text language sql as $$
  select format('@[%s](p:%s)', display, current_setting('t.' || k))
$$;
create function pg_temp.story(k text) returns jsonb language sql as $$ select api.get_story(pg_temp.id(k)) $$;
create function pg_temp.going(k text) returns jsonb language sql as $$
  select g from jsonb_array_elements(api.waiting() -> 'goingStories') g where g ->> 'storyId' = current_setting('t.' || k)
$$;
-- Anna writes a story about someone; the caller of begin_erase deletes it and starts erasing it.
create function pg_temp.begin_erase(k text) returns timestamptz language plpgsql as $$
begin
  perform api.delete_story(pg_temp.id(k));
  return (api.purge_story(pg_temp.id(k)) ->> 'erasesAt')::timestamptz;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
-- As postgres.
create function pg_temp.waits(k text) returns boolean language sql as $$
  select purge_after is not null from app.stories where id = pg_temp.id(k)
$$;
create function pg_temp.stops(k text) returns uuid[] language sql as $$
  select array_agg(actor_id order by id) from app.audit_events where story_id = pg_temp.id(k) and action = 'story.purge_cancelled'
$$;
create function pg_temp.commits() returns void language plpgsql as $$
begin set constraints all immediate; set constraints all deferred; end $$;

-- ---------------------------------------------------------------------------
-- Fixtures: Anna keeps Gran and Cal, and Mal helps with both. Kit has only
-- their own page.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('mal');
select set_config('t.mal', api.complete_onboarding('Mal', 'Mal Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('kit');
select set_config('t.kit', api.complete_onboarding('Kit', 'Kit Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('anna');
select set_config('t.anna', api.complete_onboarding('Anna', 'Anna Marsh') ->> 'selfProfileId', true);
select set_config('t.gran', api.create_profile('June Marsh', 'Gran')::text, true);
select set_config('t.cal', api.create_profile('Cal Marsh')::text, true);
reset role;
insert into app.profile_access (profile_id, account_id, role) values
  (pg_temp.id('gran'), pg_temp.acc('mal'), 'manager'), (pg_temp.id('cal'), pg_temp.acc('mal'), 'manager');

select pg_temp.as_user('anna');
select set_config('t.quilt', api.create_story(pg_temp.id('anna'), 'Quilt', pg_temp.tok('Gran', 'gran') || ' sewed it.', null)::text, true);
select set_config('t.loom', api.create_story(pg_temp.id('anna'), 'Loom', pg_temp.tok('Gran', 'gran') || ' wove it.', null)::text, true);
select set_config('t.gate', api.create_story(pg_temp.id('anna'), 'Gate', pg_temp.tok('Cal', 'cal') || ' hung it.', null)::text, true);
-- A memory whose own words name nobody: only the story it is under is about Gran.
select set_config('t.lamp', api.create_story(pg_temp.id('anna'), 'Lamp', pg_temp.tok('Gran', 'gran') || ' read by it.', null)::text, true);
select set_config('t.wick', api.add_memory(pg_temp.id('lamp'), pg_temp.id('gran'), '', 'I trimmed the wick.', null)::text, true);
reset role;

-- ---------------------------------------------------------------------------
-- US-DELETE-09, US-MEMORIAL-06: it stops when they are marked
-- ---------------------------------------------------------------------------
-- Two sessions can't be run here, so this looks for the lock itself: a mark, or
-- a helper leaving, waits for an erase being started, and then sees it.
create function pg_temp.held(k text) returns boolean language sql as $$
  select bool_and(xmax <> 0) from app.profile_access where profile_id = pg_temp.id(k)
$$;
select is(pg_temp.held('gran'), false, 'fixture: nothing holds who looks after Gran');
select pg_temp.as_user('mal');
select isnt(pg_temp.begin_erase('quilt'), null, 'fixture: Mal is erasing a story about Gran in 30 days');
select isnt(pg_temp.begin_erase('gate'), null, 'fixture: and one about Cal');
reset role;
select is(pg_temp.held('gran'), true, 'US-DELETE-09: starting an erase holds who looks after the people in it, so a mark made meanwhile is not missed');
select pg_temp.as_user('anna');
select isnt(pg_temp.begin_erase('loom'), null, 'fixture: Anna, who looks after everyone in it, is erasing another about Gran');
select is(pg_temp.going('quilt') ->> 'byName', 'Mal', 'fixture: Anna is told about Mal''s');
select api.dismiss_story_notice(pg_temp.id('gate'));

select api.set_remembered(pg_temp.id('gran'), true, 2020);
select is(pg_temp.going('quilt'), null, 'US-DELETE-09: once Gran is marked as remembered, nobody is told of a date that won''t come');
select is(pg_temp.story('quilt') @> '{"isDeleted": true, "canPurge": true, "erasesAt": null, "erasesByName": null}', true,
  'US-DELETE-09: it is a plain deleted story again, at once');
reset role;
select is(pg_temp.waits('quilt'), false, 'US-MEMORIAL-06: the erase itself has stopped, not only the notice');
select is(pg_temp.stops('quilt'), array[null]::uuid[], 'US-DELETE-12: audited once, as nobody''s own choice');
select is(pg_temp.waits('loom'), true, 'US-MEMORIAL-06: one started by someone who looks after everyone in it goes on');
select is(pg_temp.waits('gate'), true, 'US-MEMORIAL-06: and so does one about somebody else');
select is((select count(*)::int from app.story_notice_dismissals where story_id = pg_temp.id('gate')), 1, 'US-DELETE-09: whose put-away notice stays put away');

select pg_temp.as_user('mal');
select is(pg_temp.story('quilt') @> '{"canPurge": false, "purgeBlocked": "remembered", "erasesAt": null, "erasesByMe": false}', true,
  'US-MEMORIAL-06: whoever started it is told why it won''t be erased');
select throws_ok($$ select api.purge_story(pg_temp.id('quilt')) $$, '22023',
  'This story is about someone who has died, so one person can''t erase it. It stays deleted.', 'US-MEMORIAL-06: and can''t start it again');
select is(pg_temp.going('loom') ->> 'byName', 'Anna', 'US-DELETE-09: Mal is still told about Anna''s');
reset role;

select set_config('t.quilt1', (select id from app.story_versions where story_id = pg_temp.id('quilt') and number = 1)::text, true);
select pg_temp.as_user('anna');
select lives_ok($$ select api.restore_version(pg_temp.id('quilt'), pg_temp.id('quilt1')) $$, 'US-DELETE-09: the others can restore it straight away');
-- Changing the year marks them again: nothing more happens.
select api.set_remembered(pg_temp.id('gran'), true, 2019);
select api.set_remembered(pg_temp.id('gran'), false);
reset role;
select is(pg_temp.waits('loom'), true, 'US-MEMORIAL-06: marking again or clearing the mark stops nothing that may go on');
select is(pg_temp.stops('quilt'), array[null]::uuid[], 'US-DELETE-12: nor is anything stopped twice');

-- One that has just finished, or was stopped by somebody else, isn't stopped again.
select app.stop_purge(null, pg_temp.id('quilt'));
select is(pg_temp.stops('quilt'), array[null]::uuid[], 'US-DELETE-12: and the trail never names a stop that stopped nothing');

-- Clearing the mark brings no erase back.
select pg_temp.as_user('mal');
select api.delete_story(pg_temp.id('quilt'));
reset role;
select is(pg_temp.waits('quilt'), false, 'US-DELETE-09: a cleared mark doesn''t start it again');

-- A memory counts only its own people (FN-R4-04): its teller, here Gran.
select pg_temp.as_user('anna');
select set_config('t.reed', api.create_story(pg_temp.id('anna'), 'Reed', pg_temp.tok('Cal', 'cal') || ' cut reeds.', null)::text, true);
select api.share_story(pg_temp.id('reed'), 'kit@test.local');
reset role;
select pg_temp.as_user('kit');
select set_config('t.pond', api.add_memory(pg_temp.id('reed'), pg_temp.id('kit'), '', 'I fell in.', null)::text, true);
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('kit'), pg_temp.acc('anna'), 'manager');
select pg_temp.as_user('kit');
select isnt(pg_temp.begin_erase('pond'), null, 'fixture: Kit is erasing a memory of a story about Cal');
reset role;

-- Two people in it, and the one who started it stops looking after one of them.
select pg_temp.as_user('mal');
select set_config('t.shed', api.create_story(pg_temp.id('gran'), 'Shed', pg_temp.tok('Cal', 'cal') || ' built it.', null)::text, true);
select isnt(pg_temp.begin_erase('shed'), null, 'fixture: Mal helps with everyone in this one');
reset role;

select pg_temp.as_user('anna');
select api.set_remembered(pg_temp.id('cal'), true, null);
reset role;
select is(pg_temp.waits('gate'), false, 'US-MEMORIAL-06: marking Cal stops the one about Cal');
select is((select count(*)::int from app.story_notice_dismissals where story_id = pg_temp.id('gate')), 0, 'US-DELETE-09: with what was put away about it');
select is(pg_temp.waits('pond'), true, 'US-MEMORY-01: a memory doesn''t count the people of the story it is under');
select is(pg_temp.waits('shed'), true, 'US-MEMORIAL-06: a helper with everyone in the story counts as looking after them all');

select pg_temp.as_user('anna');
select api.revoke_manager(pg_temp.id('gran'), pg_temp.acc('mal'));
reset role;
select pg_temp.commits();
select is(pg_temp.waits('shed'), false, 'US-MEMORIAL-06: until they no longer do: then it stops too, though they still have a place in it');
select is(pg_temp.waits('loom') and pg_temp.waits('pond'), true, 'US-DELETE-09: which stops nobody else''s');

-- The marker must be the owner, as before.
select pg_temp.as_user('mal');
select throws_ok($$ select api.set_remembered(pg_temp.id('cal'), true, null) $$, '42501', 'Only the owner can change this.', 'US-MEMORIAL-01: a helper can''t mark anyone');
reset role;

-- ---------------------------------------------------------------------------
-- US-CLAIM-07: why "this is me" is refused
-- ---------------------------------------------------------------------------
select pg_temp.as_user('anna');
select set_config('t.lookalike', api.create_profile('K. Marsh')::text, true);
select set_config('t.race', api.create_story(pg_temp.id('anna'), 'Race', pg_temp.tok('K.', 'lookalike') || ' won.', null)::text, true);
select api.share_story(pg_temp.id('race'), 'kit@test.local');
select set_config('t.offer', api.offer_profile(pg_temp.id('lookalike'), 'kit@test.local', 'claim', true) ->> 'id', true);
reset role;
select pg_temp.as_user('kit');
select set_config('t.ask', api.request_profile(pg_temp.id('lookalike'), 'claim', '')::text, true);
select throws_ok($$ select api.respond_offer(pg_temp.id('offer'), true) $$, '22023',
  'Someone else helps look after your own page. Joining two pages into one isn''t possible yet.',
  'US-CLAIM-07: with a helper and no stories, it says so');
reset role;
select pg_temp.as_user('anna');
select throws_ok($$ select api.respond_request(pg_temp.id('ask'), true) $$, '22023',
  'They already have a page of their own that can''t be joined with this one yet.',
  'US-CLAIM-07: whoever answers is not told that it is about their own page, nor what is on the other');
reset role;
select pg_temp.as_user('kit');
select set_config('t.pip', api.create_profile('Pip')::text, true);
select set_config('t.bark', api.create_story(pg_temp.id('kit'), 'Bark', pg_temp.tok('Pip', 'pip') || ' barked.', null)::text, true);
select throws_ok($$ select api.respond_offer(pg_temp.id('offer'), true) $$, '22023',
  'Your own profile already has stories. Joining two profiles into one isn''t possible yet.', 'US-CLAIM-08: with stories, it says that');
reset role;
select pg_temp.as_user('anna');
select throws_ok($$ select api.respond_request(pg_temp.id('ask'), true) $$, '22023',
  'They already have a page of their own that can''t be joined with this one yet.', 'US-CLAIM-08: and the owner hears the same as before, either way');
reset role;
select is((select self_profile_id from app.accounts where id = pg_temp.acc('kit')), pg_temp.id('kit'), 'US-CLAIM-07: nothing has changed hands');

-- ---------------------------------------------------------------------------
-- US-MOD-05, US-HOME-07: a memory told as themselves before "that's me"
-- ---------------------------------------------------------------------------
create function pg_temp.own_words(who text) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  perform pg_temp.as_user(who);
  v := api.get_story(pg_temp.id('sled')) -> 'writerIsTeller';
  reset role;
  return v;
end $$;
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('5b000000-0000-4000-8000-000000000004', 'ivy@test.local', 'authenticated', 'authenticated', now());
create or replace function pg_temp.acc(who text) returns uuid language sql immutable as $$
  select ('5b000000-0000-4000-8000-00000000000' || array_position(array['anna', 'mal', 'kit', 'ivy'], who))::uuid
$$;
select pg_temp.as_user('ivy');
select set_config('t.ivy', api.complete_onboarding('Ivy', 'Ivy Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('anna');
select set_config('t.ivys', api.create_profile('I. Marsh')::text, true);
select set_config('t.snow', api.create_story(pg_temp.id('anna'), 'Snow', pg_temp.tok('I.', 'ivys') || ' slid.', null)::text, true);
select api.share_story(pg_temp.id('snow'), 'ivy@test.local');
select set_config('t.ivyoffer', api.offer_profile(pg_temp.id('ivys'), 'ivy@test.local', 'claim', true) ->> 'id', true);
reset role;
select pg_temp.as_user('ivy');
select set_config('t.sled', api.add_memory(pg_temp.id('snow'), pg_temp.id('ivy'), '', 'I built the sled.', null)::text, true);
reset role;
select is(pg_temp.own_words('ivy'), 'true'::jsonb, 'fixture: Ivy tells a memory as herself');
select pg_temp.as_user('ivy');
select lives_ok($$ select api.respond_offer(pg_temp.id('ivyoffer'), true) $$, 'fixture: and then says another page is her');
reset role;
select is((select self_profile_id from app.accounts where id = pg_temp.acc('ivy')), pg_temp.id('ivys'), 'fixture: which is now her own');
select is(pg_temp.own_words('ivy'), 'true'::jsonb, 'US-MOD-05: the memory is still in her own words, not written down by somebody');
select is(pg_temp.own_words('anna'), 'true'::jsonb, 'US-MOD-05: for the others too');

-- Written as that page only after it stopped being hers: that is told.
update app.profiles set was_self_until = was_self_until - interval '1 hour' where id = pg_temp.id('ivy');
select is(pg_temp.own_words('anna'), 'false'::jsonb, 'US-MOD-05: what she writes as that page later says who wrote it');
update app.profiles set was_self_until = was_self_until + interval '1 hour' where id = pg_temp.id('ivy');
-- Somebody else has that page as their own now: her words must not pass for theirs.
update app.accounts set self_profile_id = pg_temp.id('ivy') where id = pg_temp.acc('mal');
select is(pg_temp.own_words('anna'), 'false'::jsonb, 'US-MOD-05: nor do her words pass for those of whoever has the page now');
update app.accounts set self_profile_id = pg_temp.id('mal') where id = pg_temp.acc('mal');
select is((select was_self_of from app.profiles where id = pg_temp.id('ivys')), null, 'US-MOD-05: a page someone has now is nobody''s earlier one');

select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'app' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  'US-PRIVACY-04: no internal helper is callable by app users');

select * from finish();
rollback;

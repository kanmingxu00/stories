-- US-OFFLINE-06 (REL-6): trying Save again never makes a second story.
--   The app sends the same random key with every try of one draft. A repeat
--   returns the same story; words changed in between become its next version,
--   through api.edit_story and its checks. A key only means something to the
--   account that sent it.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

-- ---------------------------------------------------------------------------
-- Fixtures: Alex looks after Dad and Gran; Sam helps with both.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('5a5a0000-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('5a5a0000-0000-4000-8000-000000000002', 'sam@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then '5a5a0000-0000-4000-8000-000000000001'
    when 'sam' then '5a5a0000-0000-4000-8000-000000000002' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

-- One save by the current user: about Dad, told by themselves.
create function pg_temp.save(teller text, words text, k uuid) returns uuid language sql as $$
  select api.create_story(pg_temp.id(teller), 'The lake', format('@[Dad](p:%s) %s', pg_temp.id('dad'), words), '{"from":{"year":1990}}', k)
$$;
grant execute on function pg_temp.save(text, text, uuid) to authenticated;
create function pg_temp.versions(k text) returns int language sql security definer as $$
  select count(*)::int from app.story_versions where story_id = pg_temp.id(k)
$$;
create function pg_temp.words(k text) returns text language sql security definer as $$
  select (app.latest_content(pg_temp.id(k))).body
$$;

select pg_temp.as_user('sam');
select set_config('t.sam', (api.complete_onboarding('Sam', 'Sam Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.gran', api.create_profile('June Rivera', 'Gran')::text, true);
select set_config('t.ray', api.create_profile('Ray Rivera', 'Uncle Ray')::text, true);
reset role;
insert into app.profile_access (profile_id, account_id, role, granted_by) values
  (pg_temp.id('dad'), '5a5a0000-0000-4000-8000-000000000002', 'manager', '5a5a0000-0000-4000-8000-000000000001'),
  (pg_temp.id('gran'), '5a5a0000-0000-4000-8000-000000000002', 'manager', '5a5a0000-0000-4000-8000-000000000001');

-- ---------------------------------------------------------------------------
-- 1. The same draft twice
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select set_config('t.one', pg_temp.save('alex', 'taught me to row.', '00000000-0000-4000-8000-0000000000a1')::text, true);
select is(pg_temp.save('alex', 'taught me to row.', '00000000-0000-4000-8000-0000000000a1'), pg_temp.id('one'),
  'US-OFFLINE-06: the same draft saved again is the same story');
reset role;
-- Only Alex's: the local database may hold other stories.
select is((select count(*)::int from app.stories where created_by = '5a5a0000-0000-4000-8000-000000000001'), 1, 'there is one story');
select is(pg_temp.versions('one'), 1, 'with one version');
select is((select count(*)::int from app.audit_events where action = 'story.created' and actor_id = '5a5a0000-0000-4000-8000-000000000001'), 1, 'made once in the audit trail');

-- ---------------------------------------------------------------------------
-- 2. Words changed between tries
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select is(pg_temp.save('alex', 'taught me to row and swim.', '00000000-0000-4000-8000-0000000000a1'), pg_temp.id('one'),
  'US-OFFLINE-06: changed words still land in the same story');
reset role;
select is(pg_temp.versions('one'), 2, 'as its second version');
select ok(pg_temp.words('one') like '%row and swim.', 'which is the current one');
select is((select count(*)::int from app.audit_events where action = 'story.edited' and story_id = pg_temp.id('one')), 1,
  'recorded as an ordinary edit');

-- ---------------------------------------------------------------------------
-- 3. Someone else edited since; and going back to earlier words
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select lives_ok(format($$ select api.edit_story(%L, %L, 'The lake', %L, '{"from":{"year":1990}}') $$,
  pg_temp.id('one'), pg_temp.id('alex'), format('@[Dad](p:%s) taught us both to row.', pg_temp.id('dad'))), 'fixture: Sam edits it');
reset role;
select pg_temp.as_user('alex');
select is(pg_temp.save('alex', 'taught me to row and swim.', '00000000-0000-4000-8000-0000000000a1'), pg_temp.id('one'),
  'repeating the last save after someone else''s edit returns the story');
reset role;
select is(pg_temp.versions('one'), 3, 'without a new version');
select ok(pg_temp.words('one') like '%taught us both to row.', 'and Sam''s edit stays current');

select pg_temp.as_user('alex');
select set_config('t.aba', pg_temp.save('alex', 'words A.', '00000000-0000-4000-8000-0000000000a2')::text, true);
select pg_temp.save('alex', 'words B.', '00000000-0000-4000-8000-0000000000a2');
select is(pg_temp.save('alex', 'words A.', '00000000-0000-4000-8000-0000000000a2'), pg_temp.id('aba'), 'A, B, then A again is one story');
reset role;
select ok(pg_temp.words('aba') like '%words A.', 'and A is current, because that is what was typed last');
select is(pg_temp.versions('aba'), 3, 'with each change kept');

-- ---------------------------------------------------------------------------
-- 4. A key belongs to the account that sent it
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select set_config('t.sams', pg_temp.save('sam', 'taught me to row.', '00000000-0000-4000-8000-0000000000a1')::text, true);
reset role;
select isnt(pg_temp.id('sams'), pg_temp.id('one'), 'another account using the same key gets a story of its own');
select ok(pg_temp.words('one') like '%taught us both to row.', 'and Alex''s story is untouched');

-- ---------------------------------------------------------------------------
-- 5. Memories
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
create function pg_temp.remember(words text) returns uuid language sql as $$
  select api.add_memory(pg_temp.id('one'), pg_temp.id('sam'), '', words, null, '00000000-0000-4000-8000-0000000000b1')
$$;
select set_config('t.memory', pg_temp.remember('The boat leaked.')::text, true);
select is(pg_temp.remember('The boat leaked.'), pg_temp.id('memory'), 'US-OFFLINE-06: the same memory added again is the same memory');
reset role;
select is((select count(*)::int from app.stories where reply_to = pg_temp.id('one')), 1, 'the story has one memory');
select is(pg_temp.versions('memory'), 1, 'with one version');
select pg_temp.as_user('sam');
select is(pg_temp.remember('The boat leaked, a lot.'), pg_temp.id('memory'), 'changed words land in the same memory');
reset role;
select ok(pg_temp.words('memory') = 'The boat leaked, a lot.' and pg_temp.versions('memory') = 2, 'as its next version');
select ok(exists (select 1 from app.story_involvement where story_id = pg_temp.id('memory') and profile_id = pg_temp.id('dad')),
  'and its people are still the story''s');

-- ---------------------------------------------------------------------------
-- 6. No key: as before
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select isnt(
  api.create_story(pg_temp.id('alex'), 'Twice', format('@[Dad](p:%s) sang.', pg_temp.id('dad')), null),
  api.create_story(pg_temp.id('alex'), 'Twice', format('@[Dad](p:%s) sang.', pg_temp.id('dad')), null),
  'without a key the four-argument call still works, and two saves are two stories');
reset role;
select is((select string_agg(p.proname::text, ' ' order by p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'api' and p.proname in ('create_story', 'add_memory')), 'add_memory create_story',
  'there is one create_story and one add_memory, so no call is ambiguous');

-- ---------------------------------------------------------------------------
-- 7. A repeat never gets past the checks an edit makes
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select set_config('t.lost', api.create_story(pg_temp.id('dad'), '', format('@[Gran](p:%s) danced.', pg_temp.id('gran')), null,
  '00000000-0000-4000-8000-0000000000c1')::text, true);
select throws_ok(format($$ select api.create_story(%L, '', '@[Uncle Ray](p:%s) danced.', null, '00000000-0000-4000-8000-0000000000c1') $$,
  pg_temp.id('dad'), pg_temp.id('ray')), '42501', 'You''ve mentioned someone you don''t have access to.',
  'a repeat can''t add someone the writer has no access to');
reset role;
delete from app.profile_access where account_id = '5a5a0000-0000-4000-8000-000000000002'
  and profile_id in (pg_temp.id('dad'), pg_temp.id('gran'));
select pg_temp.as_user('sam');
select throws_ok(format($$ select api.create_story(%L, '', '@[Gran](p:%s) danced all night.', null, '00000000-0000-4000-8000-0000000000c1') $$,
  pg_temp.id('dad'), pg_temp.id('gran')), 'P0002', 'This story isn''t available.',
  'after losing everyone in the story, changed words are refused');
reset role;
select is(pg_temp.versions('lost'), 1, 'and nothing was written');

-- ---------------------------------------------------------------------------
-- 8. A key used for something else is refused, never reported as saved
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select set_config('t.two', pg_temp.save('alex', 'built a shed.', '00000000-0000-4000-8000-0000000000d1')::text, true);
select set_config('t.mine', api.add_memory(pg_temp.id('two'), pg_temp.id('alex'), '', 'It leaned.', null,
  '00000000-0000-4000-8000-0000000000d2')::text, true);
select throws_ok(format($$ select api.add_memory(%L, %L, '', 'It leaned.', null, '00000000-0000-4000-8000-0000000000d2') $$,
  pg_temp.id('one'), pg_temp.id('alex')), '22023', 'This was already saved somewhere else. Start a new one to save it here.',
  'US-OFFLINE-06: a memory''s key can''t be used on another story');
select throws_ok(format($$ select api.add_memory(%L, %L, '', 'It leaned.', null, '00000000-0000-4000-8000-0000000000d1') $$,
  pg_temp.id('one'), pg_temp.id('alex')), '22023', 'This was already saved somewhere else. Start a new one to save it here.',
  'nor a story''s key for a memory');
select throws_ok(format($$ select api.create_story(%L, '', 'It leaned.', null, '00000000-0000-4000-8000-0000000000d2') $$,
  pg_temp.id('alex')), '22023', 'This was already saved somewhere else. Start a new one to save it here.',
  'nor a memory''s key for a story');
select is(api.add_memory(pg_temp.id('mine'), pg_temp.id('alex'), '', 'It leaned.', null, '00000000-0000-4000-8000-0000000000d2'),
  pg_temp.id('mine'), 'a repeat that names one of the story''s memories is still about the same story');
reset role;
select is(pg_temp.versions('two') || ' ' || pg_temp.versions('mine'), '1 1', 'and nothing was changed');
select is((select count(*)::int from app.stories where reply_to = pg_temp.id('two')), 1, 'or added');
-- The story is erased before the repeat arrives: the memory was still saved.
delete from app.stories where id = pg_temp.id('two');
select ok((select is_memory and reply_to is null from app.stories where id = pg_temp.id('mine')), 'fixture: the story is erased, its memory stays');
select pg_temp.as_user('alex');
select is(api.add_memory(pg_temp.id('two'), pg_temp.id('alex'), '', 'It leaned.', null, '00000000-0000-4000-8000-0000000000d2'),
  pg_temp.id('mine'), 'a repeat after the story was erased still returns the memory');
reset role;

-- ---------------------------------------------------------------------------
-- 9. Who may call what
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok(format($$ select api.create_story(%L, '', 'x', null, gen_random_uuid()) $$, pg_temp.id('alex')), '42501', null,
  'anon cannot save a story');
select throws_ok(format($$ select api.add_memory(%L, %L, '', 'x', null, gen_random_uuid()) $$, pg_temp.id('one'), pg_temp.id('alex')),
  '42501', null, 'anon cannot add a memory');
reset role;
select ok(not has_function_privilege('authenticated', 'app.saved_before(uuid, uuid, uuid, uuid, text, text, jsonb, jsonb)', 'execute'),
  'the lookup by key is internal');

-- ---------------------------------------------------------------------------
-- 10. An old draft never puts its words over newer ones
-- ---------------------------------------------------------------------------
create function pg_temp.w(t text) returns text language sql as $$ select '@[Dad](p:' || pg_temp.id('dad') || ') ' || t $$;
grant execute on function pg_temp.w(text) to authenticated;
select pg_temp.as_user('alex');
select set_config('t.kept', api.create_story(pg_temp.id('alex'), '', pg_temp.w('Walked to school.'), null, '00000000-0000-4000-8000-0000000000e1')::text, true);
select is(api.create_story(pg_temp.id('alex'), '', pg_temp.w('Walked to school, uphill.'), null, '00000000-0000-4000-8000-0000000000e1'), pg_temp.id('kept'),
  'words changed between two tries are saved');
select is(api.create_story(pg_temp.id('alex'), '', pg_temp.w('Walked to school, uphill both ways.'), null, '00000000-0000-4000-8000-0000000000e1'), pg_temp.id('kept'),
  'and again on a third try');
-- The answer was lost; Alex finds the story on Home and adds to it there.
select api.edit_story(pg_temp.id('kept'), pg_temp.id('alex'), '', pg_temp.w('Walked to school, uphill both ways. In snow.'), null);
select throws_ok(format($$ select api.create_story(%L, '', %L, null, '00000000-0000-4000-8000-0000000000e1') $$, pg_temp.id('alex'), pg_temp.w('Walked to school with Tom.')),
  '22023', 'This story was changed somewhere else since. Open it to change it, or start a new one.', 'the old draft does not replace the newer words');
reset role;
select is((app.latest_content(pg_temp.id('kept'))).body, pg_temp.w('Walked to school, uphill both ways. In snow.'), 'the newer words stay');
select is(pg_temp.versions('kept')::text, '4', 'and no version is added');

select * from finish();
rollback;

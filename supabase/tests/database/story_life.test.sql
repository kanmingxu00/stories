-- A story's life: its history, erasing it, and what is left when it is deleted
-- (SEC-5, SEC-6, SEC-7, SEC-8; migration 20261225010400_story_life.sql;
-- docs/decisions.md "2026-12-25 — Round 5, access and erasing").
-- Everyone here is fictional. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(111);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('51000000-0000-4000-8000-000000000001', 'anna@test.local', 'authenticated', 'authenticated', now()),
  ('51000000-0000-4000-8000-000000000002', 'sue@test.local', 'authenticated', 'authenticated', now()),
  ('51000000-0000-4000-8000-000000000003', 'mal@test.local', 'authenticated', 'authenticated', now()),
  ('51000000-0000-4000-8000-000000000004', 'kit@test.local', 'authenticated', 'authenticated', now()),
  ('51000000-0000-4000-8000-000000000005', 'dev@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.acc(who text) returns uuid language sql immutable as $$
  select ('51000000-0000-4000-8000-00000000000' || array_position(array['anna', 'sue', 'mal', 'kit', 'dev'], who))::uuid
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
-- The numbers of the versions the caller is shown, newest first.
create function pg_temp.numbers(k text) returns int[] language sql as $$
  select array_agg((v ->> 'number')::int) from jsonb_array_elements(api.story_history(pg_temp.id(k))) v
$$;
create function pg_temp.going(k text) returns jsonb language sql as $$
  select g from jsonb_array_elements(api.waiting() -> 'goingStories') g where g ->> 'storyId' = current_setting('t.' || k)
$$;
grant execute on all functions in schema pg_temp to authenticated, anon;
-- As postgres: a version's id, how many rows a story has, its audit trail.
create function pg_temp.version(k text, n int) returns uuid language sql as $$
  select id from app.story_versions where story_id = pg_temp.id(k) and number = n
$$;
create function pg_temp.there(k text) returns int language sql as $$ select count(*)::int from app.stories where id = pg_temp.id(k) $$;
-- A hand-over or a removed helper is one transaction in the app; end it here.
create function pg_temp.commits() returns void language plpgsql as $$
begin set constraints all immediate; set constraints all deferred; end $$;
create function pg_temp.audited(k text, what text) returns uuid[] language sql as $$
  select array_agg(actor_id order by id) from app.audit_events where story_id = pg_temp.id(k) and action = what
$$;

-- ---------------------------------------------------------------------------
-- Fixtures: Anna keeps Bea, Cal and Gran. Sue and Mal have their own pages and
-- are connected with Anna. Kit helps with pages where a test says so.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sue');
select set_config('t.sue', api.complete_onboarding('Sue', 'Sue Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('mal');
select set_config('t.mal', api.complete_onboarding('Mal', 'Mal Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('kit');
select set_config('t.kit', api.complete_onboarding('Kit', 'Kit Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('dev');
select set_config('t.dev', api.complete_onboarding('Dev', 'Dev Marsh') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('anna');
select set_config('t.anna', api.complete_onboarding('Anna', 'Anna Marsh') ->> 'selfProfileId', true);
select set_config('t.bea', api.create_profile('Bea Marsh', 'Aunt Bea')::text, true);
select set_config('t.cal', api.create_profile('Cal Marsh')::text, true);
select set_config('t.gran', api.create_profile('June Marsh', 'Gran')::text, true);
reset role;
insert into app.connections (account_a, account_b) values
  (pg_temp.acc('anna'), pg_temp.acc('sue')), (pg_temp.acc('anna'), pg_temp.acc('mal'));

-- ---------------------------------------------------------------------------
-- SEC-5: history
-- ---------------------------------------------------------------------------
select pg_temp.as_user('anna');
select set_config('t.cut', api.create_story(pg_temp.id('anna'), 'Supper', pg_temp.tok('Bea', 'bea') || ' cooked. SECRET-CUT about Mal.', null)::text, true);
select api.edit_story(pg_temp.id('cut'), pg_temp.id('anna'), 'Supper', pg_temp.tok('Bea', 'bea') || ' cooked.', null);
select api.edit_story(pg_temp.id('cut'), pg_temp.id('anna'), 'Supper', pg_temp.tok('Bea', 'bea') || ' cooked for ' || pg_temp.tok('Mal', 'mal') || '.', null);
select is(pg_temp.numbers('cut'), array[3, 2, 1], 'US-VERSION-03: the writer sees every version');
reset role;
select set_config('t.cut1', pg_temp.version('cut', 1)::text, true);
select pg_temp.as_user('mal');
select is(pg_temp.numbers('cut'), array[3], 'US-VERSION-03: someone added in version 3 is not sent versions 1 and 2');
select ok(api.story_history(pg_temp.id('cut'))::text not like '%SECRET-CUT%', 'US-VERSION-03: nor any words from them');
select throws_ok($$ select api.restore_version(pg_temp.id('cut'), pg_temp.id('cut1')) $$, '22023', 'That version has no content to restore.',
  'US-VERSION-12: a version they were not shown answers like a missing one');
select throws_ok($$ select api.restore_version(pg_temp.id('cut'), gen_random_uuid()) $$, '22023', 'That version has no content to restore.',
  'US-VERSION-12: word for word');
reset role;
select pg_temp.as_user('anna');
select api.delete_story(pg_temp.id('cut'));
reset role;
select pg_temp.as_user('mal');
select is(pg_temp.numbers('cut'), array[4, 3], 'US-VERSION-03: a deletion entry is shown to everyone in the story; it carries no words');
select ok((select bool_and(app_v ->> 'body' is null and app_v ->> 'title' is null) from jsonb_array_elements(api.story_history(pg_temp.id('cut'))) app_v
  where app_v ->> 'kind' = 'deleted'), 'US-VERSION-03: none at all');
reset role;

-- The current teller's side sees all of it, also from before they were in it.
select pg_temp.as_user('anna');
select set_config('t.told', api.create_story(pg_temp.id('anna'), 'Well', pg_temp.tok('Cal', 'cal') || ' dug a well.', null)::text, true);
select api.edit_story(pg_temp.id('told'), pg_temp.id('bea'), 'Well', pg_temp.tok('Anna', 'anna') || ' says Cal dug a well.', null);
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('bea'), pg_temp.acc('kit'), 'manager');
select pg_temp.as_user('kit');
select is(pg_temp.numbers('told'), array[2, 1], 'US-VERSION-03: whoever looks after the teller sees every version');
reset role;
-- Mentioned only: sees the version they are in, not the teller's drafts.
select pg_temp.as_user('anna');
select set_config('t.bed', api.create_story(pg_temp.id('anna'), 'Bed', pg_temp.tok('Cal', 'cal') || ' built a bed.', null)::text, true);
select api.edit_story(pg_temp.id('bed'), pg_temp.id('anna'), 'Bed', pg_temp.tok('Bea', 'bea') || ' built a bed.', null);
reset role;
select pg_temp.as_user('kit');
select is(pg_temp.numbers('bed'), array[2], 'US-VERSION-03: a helper of a mentioned page sees the versions that page is in');
reset role;
delete from app.profile_access where profile_id = pg_temp.id('bea') and account_id = pg_temp.acc('kit');

-- A memory: the original's people read it as it is now, not how it was.
select pg_temp.as_user('anna');
select set_config('t.orig', api.create_story(pg_temp.id('anna'), 'Fair', pg_temp.tok('Bea', 'bea') || ' won a goldfish.', null)::text, true);
select api.share_story(pg_temp.id('orig'), 'dev@test.local');
reset role;
select pg_temp.as_user('dev');
select set_config('t.mem', api.add_memory(pg_temp.id('orig'), pg_temp.id('dev'), '', 'I dropped it.', null)::text, true);
select api.edit_story(pg_temp.id('mem'), pg_temp.id('dev'), '', 'I dropped it. MEMORY-CUT', null);
reset role;
select set_config('t.mem1', pg_temp.version('mem', 1)::text, true);
select pg_temp.as_user('dev');
select api.restore_version(pg_temp.id('mem'), pg_temp.id('mem1'));
select is(pg_temp.numbers('mem'), array[3, 2, 1], 'US-MEMORY-01: a memory''s writer sees every version of it');
select is((api.story_history(pg_temp.id('mem')) -> 0 ->> 'restoredFromNumber')::int, 1, 'US-VERSION-04: and which one was restored');
reset role;
select pg_temp.as_user('anna');
select is(pg_temp.numbers('mem'), array[3], 'US-MEMORY-01: someone in the original sees only what it says now');
select is(api.story_history(pg_temp.id('mem')) -> 0 -> 'restoredFromNumber', 'null'::jsonb,
  'US-VERSION-03: which hidden version it came from is not told');
reset role;
select pg_temp.as_user('dev');
select api.delete_story(pg_temp.id('mem'));
-- The app offers Restore, History and Delete permanently from this
-- (src/domain/authorship.ts; the same JSON is in src/ui/__tests__/DeletedMemory.test.tsx).
select is((select jsonb_agg(p ->> 'id') from jsonb_array_elements(pg_temp.story('mem') -> 'people') p where (p ->> 'isTeller')::boolean and (p ->> 'canOpen')::boolean),
  jsonb_build_array(current_setting('t.dev')), 'US-MEMORY-01: a deleted memory still tells its writer that it is theirs');
select is(pg_temp.story('mem') -> 'people' -> 0 ->> 'id', current_setting('t.dev'), 'US-MEMORY-01: first, as when it was live');
select is(pg_temp.story('mem') -> 'canPurge', 'true'::jsonb, 'US-MEMORY-01: and that they may erase it');
reset role;
select pg_temp.as_user('anna');
select is(pg_temp.numbers('mem'), array[4], 'US-DELETE-14: once it is deleted, only that it was deleted');
select ok(jsonb_array_length(pg_temp.story('mem') -> 'people') = 3 and not pg_temp.story('mem') -> 'people' @> '[{"isTeller": true}]',
  'US-DELETE-14: the original''s people see who was in it, not who told it');
reset role;

-- ---------------------------------------------------------------------------
-- SEC-8: what a deleted story still says
-- ---------------------------------------------------------------------------
select pg_temp.as_user('anna');
select set_config('t.shared', api.create_story(pg_temp.id('anna'), 'Kiln', pg_temp.tok('Sue', 'sue') || ' lit the kiln.', null)::text, true);
select api.share_story(pg_temp.id('shared'), 'dev@test.local');
select is(pg_temp.story('shared') -> 'writerIsTeller', 'true'::jsonb, 'US-HOME-07: a live story says its writer told it');
select api.delete_story(pg_temp.id('shared'));
select is(pg_temp.story('shared') -> 'writerIsTeller', 'null'::jsonb, 'US-DELETE-14: a deleted one doesn''t');
select is((select array_agg((p ->> 'id')::uuid order by p ->> 'id') from jsonb_array_elements(pg_temp.story('shared') -> 'people') p),
  (select array_agg(x order by x::text) from unnest(array[pg_temp.id('anna'), pg_temp.id('sue')]) x), 'US-DELETE-14: its people still see who was in it');
select is((select bool_or((p ->> 'isTeller')::boolean) from jsonb_array_elements(pg_temp.story('shared') -> 'people') p), false,
  'US-DELETE-14: but not which of them told it');
select is((select array_agg(p ->> 'id') from jsonb_array_elements(pg_temp.story('shared') -> 'people') p),
  (select array_agg(p ->> 'id' order by (p ->> 'id')::uuid) from jsonb_array_elements(pg_temp.story('shared') -> 'people') p),
  'US-DELETE-14: nor by who comes first');
reset role;
select pg_temp.as_user('dev');
select is(pg_temp.story('shared') -> 'people', '[]'::jsonb, 'US-DELETE-14: a reader of a deleted story is given none of its people');
select is(pg_temp.story('shared') -> 'canPurge', 'false'::jsonb, 'US-AUD-04: and is not offered to erase it');
select is(pg_temp.story('shared') -> 'purgeWaits', 'false'::jsonb, 'US-AUD-04: or told how erasing would go');
select is(pg_temp.story('shared') -> 'purgeBlocked', 'null'::jsonb, 'US-AUD-04: or why not');
reset role;

-- ---------------------------------------------------------------------------
-- SEC-6: erasing waits when somebody else looks after a person in the story
-- ---------------------------------------------------------------------------
-- Nobody else: at once, as before.
select pg_temp.as_user('anna');
select set_config('t.mine', api.create_story(pg_temp.id('anna'), 'Mine', pg_temp.tok('Bea', 'bea') || ' slept.', null)::text, true);
select is(pg_temp.story('mine') -> 'purgeWaits', 'false'::jsonb, 'US-DELETE-03: a live story says nothing about erasing');
select api.delete_story(pg_temp.id('mine'));
select is(pg_temp.story('mine') - array['id'] @> '{"canPurge": true, "purgeWaits": false, "purgeBlocked": null, "erasesAt": null, "erasesByMe": false}', true,
  'US-DELETE-03: with nobody else looking after anyone in it, it can be erased now');
select is(api.purge_story(pg_temp.id('mine')), '{"erasesAt": null}'::jsonb, 'US-DELETE-03: erasing it answers with no date');
reset role;
select is(pg_temp.there('mine'), 0, 'US-DELETE-03: and it is gone');
select is(pg_temp.audited('mine', 'story.purged'), array[pg_temp.acc('anna')], 'US-DELETE-12: audited');

-- Sue, only mentioned, erases Anna's story.
select set_config('t.kiln3', pg_temp.version('shared', 1)::text, true);
select pg_temp.as_user('sue');
select is(pg_temp.story('shared') @> '{"canPurge": true, "purgeWaits": true, "purgeBlocked": null, "erasesAt": null}', true,
  'US-DELETE-09: either side may erase, and is told it would wait');
select is((api.purge_story(pg_temp.id('shared')) ->> 'erasesAt')::timestamptz, now() + interval '30 days', 'US-DELETE-09: it answers with a date 30 days away');
select is(pg_temp.story('shared') @> '{"isDeleted": true, "canPurge": false, "erasesByMe": true}', true, 'US-DELETE-09: the story is still there, deleted, erased by her');
select is((pg_temp.story('shared') ->> 'erasesAt')::timestamptz, now() + interval '30 days', 'US-DELETE-09: with the date');
select is((api.purge_story(pg_temp.id('shared')) ->> 'erasesAt')::timestamptz, now() + interval '30 days', 'US-DELETE-09: asking again changes nothing');
select is(api.waiting() -> 'goingStories', '[]'::jsonb, 'US-DELETE-09: she is not told of her own');
reset role;
select is(pg_temp.audited('shared', 'story.purge_started'), array[pg_temp.acc('sue')], 'US-DELETE-12: starting is audited, once');
select is(pg_temp.there('shared'), 1, 'US-DELETE-09: nothing is erased yet');

select pg_temp.as_user('anna');
select is(api.waiting() -> 'goingStories', jsonb_build_array(jsonb_build_object('storyId', current_setting('t.shared'), 'title', 'Kiln',
  'about', 'Sue Marsh', 'byName', 'Sue', 'erasesAt', now() + interval '30 days')), 'US-DELETE-09: the other side is told what, who and when');
select is(pg_temp.story('shared') @> '{"canPurge": false, "erasesByMe": false}', true, 'US-DELETE-09: and sees it is not hers to stop');
select is(pg_temp.story('shared') -> 'erasesByName', '"Sue"'::jsonb, 'US-DELETE-09: and whose it is');
select is((pg_temp.story('shared') ->> 'erasesAt')::timestamptz, now() + interval '30 days', 'US-DELETE-09: with the same date');
select ok(api.story_history(pg_temp.id('shared'))::text like '%lit the kiln%', 'US-DELETE-09: she can still read it in History');
select throws_ok($$ select api.restore_version(pg_temp.id('shared'), pg_temp.id('kiln3')) $$, '42501',
  'Sue is erasing this story on ' || to_char((now() + interval '30 days') at time zone 'UTC', 'FMMonth FMDD, YYYY') || '. Only they can stop it.',
  'US-DELETE-09: restoring is no veto');
select throws_ok($$ select api.cancel_purge(pg_temp.id('shared')) $$, '42501', null, 'US-DELETE-09: nor can she cancel it');
select throws_ok($$ select api.purge_story(pg_temp.id('shared')) $$, '42501', null, 'US-DELETE-09: nor start her own, to stop it later');
select throws_ok($$ select api.edit_story(pg_temp.id('shared'), pg_temp.id('anna'), 'x', pg_temp.tok('Sue', 'sue'), null) $$, '22023', null, 'US-DELETE-09: nor edit it');
select throws_ok($$ select api.share_story(pg_temp.id('shared'), 'kit@test.local') $$, '22023', null, 'US-DELETE-09: nor share it');
select lives_ok($$ select api.dismiss_story_notice(pg_temp.id('shared')) $$, 'US-DELETE-09: OK puts the notice away');
select is(api.waiting() -> 'goingStories', '[]'::jsonb, 'US-DELETE-09: for good');
select lives_ok($$ select api.dismiss_story_notice(pg_temp.id('shared')) $$, 'US-DELETE-09: twice is fine');
reset role;
select isnt((select purge_after from app.stories where id = pg_temp.id('shared')), null, 'US-DELETE-09: dismissing doesn''t stop anything');
select pg_temp.as_user('dev');
select is(pg_temp.story('shared') @> '{"erasesAt": null, "erasesByName": null}', true, 'US-AUD-04: a reader is not told it is being erased');
select throws_ok($$ select api.cancel_purge(pg_temp.id('shared')) $$, '42501', 'Only the people in a story can change it.', 'US-AUD-04: and can''t stop it');
reset role;
select pg_temp.as_user('kit');
select throws_ok($$ select api.cancel_purge(pg_temp.id('shared')) $$, 'P0002', 'This story isn''t available.', 'US-PRIVACY-02: an outsider learns nothing');
select throws_ok($$ select api.cancel_purge(gen_random_uuid()) $$, 'P0002', 'This story isn''t available.', 'US-PRIVACY-02: the same as for no story');
reset role;

-- Only Sue can stop it: by keeping it, or by restoring it.
select pg_temp.as_user('sue');
select lives_ok($$ select api.cancel_purge(pg_temp.id('shared')) $$, 'US-DELETE-09: whoever started it can keep it');
select is(pg_temp.story('shared') @> '{"isDeleted": true, "canPurge": true, "erasesAt": null, "erasesByMe": false}', true, 'US-DELETE-09: it is a plain deleted story again');
select throws_ok($$ select api.cancel_purge(pg_temp.id('shared')) $$, '22023', 'This story isn''t waiting to be erased.', 'US-DELETE-09: there is nothing left to stop');
select api.purge_story(pg_temp.id('shared'));
reset role;
select is(pg_temp.audited('shared', 'story.purge_cancelled'), array[pg_temp.acc('sue')], 'US-DELETE-12: stopping is audited');
select pg_temp.as_user('anna');
select is(pg_temp.going('shared') ->> 'byName', 'Sue', 'US-DELETE-09: starting again tells the other side again');
reset role;
select pg_temp.as_user('sue');
select lives_ok($$ select api.restore_version(pg_temp.id('shared'), pg_temp.id('kiln3')) $$, 'US-DELETE-09: restoring it stops it too');
select is(pg_temp.story('shared') @> '{"isDeleted": false, "erasesAt": null, "erasesByMe": false}', true, 'US-DELETE-09: and the story is back');
reset role;
select is((select count(*)::int from app.story_notice_dismissals where story_id = pg_temp.id('shared')), 0, 'US-DELETE-09: nothing is left behind');
select pg_temp.as_user('anna');
select is(api.waiting() -> 'goingStories', '[]'::jsonb, 'US-DELETE-09: nor shown');
reset role;

-- The daily job.
select pg_temp.as_user('sue');
select api.delete_story(pg_temp.id('shared'));
select api.purge_story(pg_temp.id('shared'));
reset role;
select is(app.finish_story_purges(), 0, 'US-DELETE-09: the job leaves a story alone before its date');
select is(pg_temp.there('shared'), 1, 'US-DELETE-09: it is still there');
update app.stories set purge_after = now() - interval '1 minute' where id = pg_temp.id('shared');
select is(app.finish_story_purges(), 1, 'US-DELETE-09: and erases it after');
select is(pg_temp.there('shared') + (select count(*)::int from app.story_versions where story_id = pg_temp.id('shared')), 0, 'US-DELETE-09: every version of it');
select is(pg_temp.audited('shared', 'story.purged'), array[pg_temp.acc('sue')], 'US-DELETE-12: audited as whoever started it');
select ok(not has_function_privilege('authenticated', 'app.finish_story_purges()', 'execute')
  and not has_function_privilege('anon', 'app.finish_story_purges()', 'execute'), 'US-DELETE-09: app users can''t run the job');
select ok(has_function_privilege('service_role', 'app.finish_story_purges()', 'execute'), 'US-DELETE-09: the server can');
select is((select count(*)::int from cron.job where jobname = 'finish-story-purges'), 1, 'US-DELETE-09: and does, daily');

-- Told by who looks after its people now: also a helper who starts during the 30 days.
select pg_temp.as_user('anna');
select set_config('t.boat', api.create_story(pg_temp.id('anna'), '', pg_temp.tok('Aunt Bea', 'bea') || ' sank a boat.', null)::text, true);
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('bea'), pg_temp.acc('kit'), 'manager');
select pg_temp.as_user('kit');
select api.delete_story(pg_temp.id('boat'));
select api.purge_story(pg_temp.id('boat'));
reset role;
select pg_temp.as_user('anna');
select is(pg_temp.going('boat') - array['erasesAt', 'storyId'], '{"title": "", "about": "Aunt Bea", "byName": "Kit"}'::jsonb,
  'US-DELETE-09: a story with no title is named by who it is about, in the reader''s own words');
reset role;
select pg_temp.as_user('dev');
select api.dismiss_story_notice(pg_temp.id('boat'));
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('bea'), pg_temp.acc('dev'), 'manager');
select pg_temp.as_user('dev');
select is(pg_temp.going('boat') ->> 'byName', 'Kit', 'US-DELETE-09: someone who starts helping during the 30 days is told too');
select api.dismiss_story_notice(pg_temp.id('boat'));
select is(pg_temp.going('boat'), null, 'US-DELETE-09: until they put it away');
reset role;
select pg_temp.as_user('anna');
select isnt(pg_temp.going('boat'), null, 'US-DELETE-09: for themselves only');
reset role;
delete from app.profile_access where profile_id = pg_temp.id('bea') and account_id = pg_temp.acc('dev');

-- A hand-over that keeps the starter as a helper changes nothing.
delete from app.profile_access where profile_id = pg_temp.id('bea') and account_id = pg_temp.acc('kit');
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('bea'), pg_temp.acc('kit'), 'manager');
select pg_temp.commits();
select is((select purge_by from app.stories where id = pg_temp.id('boat')), pg_temp.acc('kit'), 'US-DELETE-09: a role removed and given back at once stops nothing');

-- A helper who starts one and is then removed: it stops, and the story is the others' again.
select pg_temp.as_user('anna');
select api.revoke_manager(pg_temp.id('bea'), pg_temp.acc('kit'));
reset role;
select pg_temp.commits();
select is((select (purge_after is null, purge_by is null, is_deleted)::text from app.stories where id = pg_temp.id('boat')), '(t,t,t)',
  'US-DELETE-09: when whoever started it has no place in the story any more, it stops; the story stays deleted');
select is(pg_temp.audited('boat', 'story.purge_cancelled'), array[null]::uuid[], 'US-DELETE-12: audited, as nobody''s doing');
select pg_temp.as_user('kit');
select throws_ok($$ select api.cancel_purge(pg_temp.id('boat')) $$, 'P0002', 'This story isn''t available.', 'US-PRIVACY-02: the removed helper learns nothing');
reset role;
select set_config('t.boat1', pg_temp.version('boat', 1)::text, true);
select pg_temp.as_user('anna');
select is(pg_temp.going('boat'), null, 'US-DELETE-09: nobody is told of it');
select is(pg_temp.story('boat') @> '{"canPurge": true, "erasesAt": null, "erasesByName": null}', true, 'US-DELETE-09: it is a plain deleted story');
select lives_ok($$ select api.restore_version(pg_temp.id('boat'), pg_temp.id('boat1')) $$, 'US-DELETE-09: which its people may restore');
reset role;

-- The same when their account closes. Until it does, it can still come back.
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('bea'), pg_temp.acc('kit'), 'manager');
select pg_temp.as_user('kit');
select api.delete_story(pg_temp.id('boat'));
select api.purge_story(pg_temp.id('boat'));
reset role;
update app.accounts set closing_at = now(), closes_after = now() - interval '1 minute' where id = pg_temp.acc('kit');
select pg_temp.as_user('anna');
select is(pg_temp.going('boat') ->> 'byName', 'Someone', 'US-SELF-07: a closing account is not named');
select is(pg_temp.story('boat') -> 'erasesByName', '"Someone"'::jsonb, 'US-SELF-07: nor on the story');
reset role;
select is(app.finish_account_closures(), 1, 'fixture: Kit''s account closes');
select pg_temp.commits();
select pg_temp.as_user('anna');
select is(pg_temp.story('boat') @> '{"canPurge": true, "erasesAt": null, "erasesByMe": false}', true, 'US-SELF-07: what a closed account started stops');
reset role;
-- The job checks again by itself, whatever the row says.
update app.stories set purge_after = now() - interval '1 minute', purge_by = pg_temp.acc('dev') where id = pg_temp.id('boat');
select is(app.finish_story_purges(), 0, 'US-DELETE-09: the job never erases for someone with no place in the story');
select is(pg_temp.there('boat'), 1, 'US-DELETE-09: it is still there');
-- A story going again, for the closing account below.
select pg_temp.as_user('anna');
select set_config('t.pier', api.create_story(pg_temp.id('anna'), 'Pier', pg_temp.tok('Sue', 'sue') || ' fell in.', null)::text, true);
reset role;
select pg_temp.as_user('sue');
select api.delete_story(pg_temp.id('pier'));
select api.purge_story(pg_temp.id('pier'));
reset role;
select pg_temp.as_user('anna');
select isnt(pg_temp.going('pier'), null, 'fixture: Anna is told');
reset role;

-- An account that is closing is not handed other people's titles.
update app.accounts set closing_at = now(), closes_after = now() + interval '14 days' where id = pg_temp.acc('anna');
select pg_temp.as_user('anna');
select is(api.waiting() -> 'goingStories', '[]'::jsonb, 'US-SELF-07: a closing account sees no stories going');
reset role;
update app.accounts set closing_at = null, closes_after = null where id = pg_temp.acc('anna');

-- ---------------------------------------------------------------------------
-- SEC-7: stories about someone who has died
-- ---------------------------------------------------------------------------
insert into app.profile_access (profile_id, account_id, role) values
  (pg_temp.id('gran'), pg_temp.acc('mal'), 'manager'), (pg_temp.id('cal'), pg_temp.acc('mal'), 'manager');
select pg_temp.as_user('anna');
select api.set_remembered(pg_temp.id('gran'), true, 2020);
select set_config('t.quilt', api.create_story(pg_temp.id('anna'), 'Quilt', pg_temp.tok('Gran', 'gran') || ' sewed it.', null)::text, true);
select set_config('t.trio', api.create_story(pg_temp.id('anna'), 'Trio', pg_temp.tok('Bea', 'bea') || ' and ' || pg_temp.tok('Gran', 'gran') || ' sang.', null)::text, true);
select api.delete_story(pg_temp.id('trio'));
select is(pg_temp.story('trio') @> '{"canPurge": false, "purgeBlocked": "people", "purgeWaits": false}', true, 'US-DELETE-04: three people: the reason is "people"');
select throws_ok($$ select api.purge_story(pg_temp.id('trio')) $$, '22023', 'Stories with three or more people need a removal request. Coming soon.', 'US-DELETE-04: refused');
reset role;
select pg_temp.as_user('mal');
select api.delete_story(pg_temp.id('quilt'));
select is(pg_temp.story('quilt') @> '{"canPurge": false, "purgeBlocked": "remembered", "purgeWaits": false}', true,
  'US-MEMORIAL-06: a helper of someone who has died is told why they can''t erase it');
select throws_ok($$ select api.purge_story(pg_temp.id('quilt')) $$, '22023',
  'This story is about someone who has died, so one person can''t erase it. It stays deleted.', 'US-MEMORIAL-06: and is refused');
reset role;
select is(pg_temp.there('quilt'), 1, 'US-MEMORIAL-06: nothing is erased');
select pg_temp.as_user('anna');
select is(pg_temp.story('quilt') @> '{"canPurge": true, "purgeBlocked": null, "purgeWaits": true}', true,
  'US-MEMORIAL-06: someone who looks after every page in it may, after the 30 days');
reset role;
-- Clearing the mark first is no way round it.
select pg_temp.as_user('mal');
select set_config('t.nan', api.create_profile('Nan Marsh')::text, true);
select api.set_remembered(pg_temp.id('nan'), true, null);
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('nan'), pg_temp.acc('anna'), 'manager');
select pg_temp.as_user('anna');
select set_config('t.hymn', api.create_story(pg_temp.id('anna'), 'Hymn', pg_temp.tok('Nan', 'nan') || ' hummed.', null)::text, true);
reset role;
select pg_temp.as_user('mal');
select api.delete_story(pg_temp.id('hymn'));
select api.set_remembered(pg_temp.id('nan'), false);
select is(pg_temp.story('hymn') @> '{"canPurge": false, "purgeBlocked": "remembered"}', true, 'US-MEMORIAL-06: a mark cleared just now still counts');
select throws_ok($$ select api.purge_story(pg_temp.id('hymn')) $$, '22023',
  'Someone in this story was marked as having died until recently, so one person can''t erase it yet. It stays deleted.', 'US-MEMORIAL-06: and says so without calling them dead');
reset role;
update app.audit_events set at = now() - interval '31 days' where profile_id = pg_temp.id('nan') and action = 'profile.remembered_cleared';
select pg_temp.as_user('mal');
select is(pg_temp.story('hymn') @> '{"canPurge": true, "purgeBlocked": null, "purgeWaits": true}', true, 'US-MEMORIAL-06: for 30 days');
select api.purge_story(pg_temp.id('hymn'));
reset role;
-- Marking stops it at once (remembered_and_claims.test.sql). The job checks by
-- itself all the same, whatever the row says: here with a mark set and cleared.
select pg_temp.as_user('mal');
select api.set_remembered(pg_temp.id('nan'), true, null);
select api.set_remembered(pg_temp.id('nan'), false);
reset role;
update app.stories set purge_after = now() - interval '1 minute', purge_by = pg_temp.acc('mal') where id = pg_temp.id('hymn');
select is(app.finish_story_purges(), 0, 'US-MEMORIAL-06: the job counts a mark cleared just now too');
-- And with someone marked now.
select pg_temp.as_user('anna');
select set_config('t.gate', api.create_story(pg_temp.id('anna'), 'Gate', pg_temp.tok('Cal', 'cal') || ' hung a gate.', null)::text, true);
reset role;
select pg_temp.as_user('mal');
select api.delete_story(pg_temp.id('gate'));
select api.purge_story(pg_temp.id('gate'));
reset role;
select pg_temp.as_user('anna');
select api.set_remembered(pg_temp.id('cal'), true, null);
reset role;
update app.stories set purge_after = now() - interval '1 minute', purge_by = pg_temp.acc('mal') where id = pg_temp.id('gate');
select is(app.finish_story_purges(), 0, 'US-MEMORIAL-06: the job erases nothing about someone marked as remembered since');
select is((select (purge_after is null, purge_by is null, is_deleted)::text from app.stories where id = pg_temp.id('gate')), '(t,t,t)',
  'US-MEMORIAL-06: the story stays deleted, no longer waiting');

-- A memory counts only its own people (FN-R4-04).
select pg_temp.as_user('anna');
select set_config('t.lamp', api.create_story(pg_temp.id('anna'), 'Lamp', pg_temp.tok('Gran', 'gran') || ' read by a lamp.', null)::text, true);
select api.share_story(pg_temp.id('lamp'), 'dev@test.local');
reset role;
select pg_temp.as_user('dev');
select set_config('t.wick', api.add_memory(pg_temp.id('lamp'), pg_temp.id('dev'), '', 'I trimmed the wick.', null)::text, true);
select api.delete_story(pg_temp.id('wick'));
select is(pg_temp.story('wick') @> '{"canPurge": true, "purgeBlocked": null, "purgeWaits": false}', true,
  'US-MEMORY-01: a memory added to a story about someone who has died is still its writer''s to erase');
select is(api.purge_story(pg_temp.id('wick')), '{"erasesAt": null}'::jsonb, 'US-MEMORY-01: at once');
reset role;

-- ---------------------------------------------------------------------------
-- Surface
-- ---------------------------------------------------------------------------
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'app' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  'US-PRIVACY-04: no internal helper is callable by app users');
select ok(not has_function_privilege('anon', 'api.purge_story(uuid)', 'execute') and not has_function_privilege('anon', 'api.cancel_purge(uuid)', 'execute')
  and not has_function_privilege('anon', 'api.dismiss_story_notice(uuid)', 'execute'), 'US-PRIVACY-04: erasing needs a signed-in account');
select ok((select relrowsecurity from pg_class where oid = 'app.story_notice_dismissals'::regclass)
  and not has_table_privilege('authenticated', 'app.story_notice_dismissals', 'select'), 'US-PRIVACY-04: they can''t be read directly');

select * from finish();
rollback;

-- What the last review of round 5 found: ways round a wait, a binding or a
-- refusal that the other files already promise, and words that could be lost.
-- Everyone here is fictional. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.uid(who text) returns uuid language sql immutable as $$
  select ('5fe5fe5f-0000-4000-8000-0000000000' || lpad((array_position(
    array['alex', 'sue', 'walter', 'kit', 'hana', 'cat', 'jon', 'sam'], who))::text, 2, '0'))::uuid $$;
insert into auth.users (id, email, aud, role, email_confirmed_at)
select pg_temp.uid(who), who || '@test.local', 'authenticated', 'authenticated', now()
from unnest(array['alex', 'sue', 'walter', 'kit', 'hana', 'cat', 'jon', 'sam']) who;
create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.uid(who), 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
create function pg_temp.keep(k text, v text) returns text language sql as $$ select set_config('t.' || k, v, true) $$;
create function pg_temp.tok(k text) returns text language sql as $$ select format('@[%s](p:%s)', initcap(k), pg_temp.id(k)) $$;
create function pg_temp.says(k text) returns text[] language sql as $$
  select array_agg(v ->> 'body' order by (v ->> 'number')::int desc)
  from jsonb_array_elements(api.story_history(pg_temp.id(k))) v where v ->> 'kind' = 'content' $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
create function pg_temp.there(k text) returns int language sql as $$ select count(*)::int from app.stories where id = pg_temp.id(k) $$;
create function pg_temp.helps(who text, k text, r text default 'manager') returns void language sql as $$
  insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id(k), pg_temp.uid(who), r) $$;

do $$
declare who text;
begin
  foreach who in array array['alex', 'sue', 'walter', 'kit', 'hana', 'cat', 'jon', 'sam'] loop
    perform pg_temp.as_user(who);
    perform pg_temp.keep(who, api.complete_onboarding(initcap(who), initcap(who) || ' Tester') ->> 'selfProfileId');
    reset role;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- US-DELETE-09: a memory waits for everyone who looks after a page that counts,
-- also when that page is not in the story it was added to (any more)
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sue');
select pg_temp.keep('gran', api.create_profile('Gran Tester')::text);
reset role;
select pg_temp.helps('alex', 'gran');
select pg_temp.as_user('alex');
select pg_temp.keep('bea', api.create_profile('Bea Tester')::text);
select pg_temp.keep('orig', api.create_story(pg_temp.id('alex'), 'Supper', pg_temp.tok('gran') || ' and ' || pg_temp.tok('bea') || ' cooked.', null)::text);
select pg_temp.keep('mem', api.add_memory(pg_temp.id('orig'), pg_temp.id('alex'), '', pg_temp.tok('gran') || ' burned it.', null)::text);
select api.edit_story(pg_temp.id('orig'), pg_temp.id('alex'), 'Supper', pg_temp.tok('bea') || ' cooked.', null);
select api.delete_story(pg_temp.id('mem'));
select is(api.get_story(pg_temp.id('mem')) -> 'purgeWaits', 'true'::jsonb,
  'US-DELETE-09: editing someone out of the story doesn''t unlock erasing a memory about them');
select isnt(api.purge_story(pg_temp.id('mem')) ->> 'erasesAt', null, 'US-DELETE-09: it waits 30 days');
reset role;
select is(pg_temp.there('mem'), 1, 'US-DELETE-09: and is still there');
select pg_temp.as_user('sue');
select is(api.waiting() -> 'goingStories', '[]'::jsonb, 'US-DELETE-09: somebody who can''t open it isn''t told');
reset role;
-- She can open the next one, through Bea, though it is Gran's page that counts.
select pg_temp.helps('sue', 'bea');
select pg_temp.as_user('alex');
select pg_temp.keep('mem2', api.add_memory(pg_temp.id('orig'), pg_temp.id('alex'), 'Smoke', pg_temp.tok('gran') || ' laughed.', null)::text);
select api.delete_story(pg_temp.id('mem2'));
select isnt(api.purge_story(pg_temp.id('mem2')) ->> 'erasesAt', null, 'US-DELETE-09: a memory about someone who was never in the story waits too');
reset role;
select pg_temp.as_user('sue');
select ok(api.waiting() -> 'goingStories' @> jsonb_build_array(jsonb_build_object('storyId', pg_temp.id('mem2'), 'byName', 'Alex')),
  'US-DELETE-09: and whoever looks after them and can open it is told');
reset role;

-- ---------------------------------------------------------------------------
-- US-VERSION-03: a memory that belongs to one person isn't its page's helpers'
-- Sue's story about Bea is shared with Walter, who then claims Dad's page. Kit
-- helps with Bea only; Hana helps with Bea and Dad.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select pg_temp.keep('dad', api.create_profile('Dad Tester')::text);
reset role;
select pg_temp.helps('hana', 'dad'), pg_temp.helps('hana', 'bea'), pg_temp.helps('kit', 'bea');
select pg_temp.as_user('sue');
select pg_temp.keep('boat', api.create_story(pg_temp.id('sue'), 'Boat', pg_temp.tok('bea') || ' sailed.', null)::text);
select api.share_story(pg_temp.id('boat'), 'walter@test.local');
reset role;
select pg_temp.as_user('alex');
select pg_temp.keep('claim', api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', true) ->> 'id');
reset role;
select pg_temp.as_user('walter');
select api.respond_offer(pg_temp.id('claim'), true);
select pg_temp.keep('own', api.add_memory(pg_temp.id('boat'), pg_temp.id('dad'), '', 'PRIVATE first words', null)::text);
select pg_temp.keep('pic', api.start_photo(100, 80)::text);
reset role;
-- As if version 1 had shown a photo that was then taken off.
update app.photos set story_id = pg_temp.id('own'), profile_id = null where id = pg_temp.id('pic');
insert into app.story_version_photos (version_id, photo_id, position, caption)
select id, pg_temp.id('pic'), 1, '' from app.story_versions where story_id = pg_temp.id('own') and number = 1;
select pg_temp.as_user('walter');
select api.edit_story(pg_temp.id('own'), pg_temp.id('dad'), '', 'Softer words', null, '[]'::jsonb);
select is(pg_temp.says('own'), array['Softer words', 'PRIVATE first words'], 'US-VERSION-03: whoever told it sees every version');
select is(api.get_story(pg_temp.id('own')) -> 'canChange', 'true'::jsonb, 'US-MEMORY-01: and is offered Edit');
select ok(api.can_read_photo(pg_temp.id('pic') || '/card.jpg'), 'US-MEDIA-02: and the photo he took off');
reset role;
select is((select account_id from app.story_people where story_id = pg_temp.id('own') and is_teller), pg_temp.uid('walter'), 'fixture: it belongs to him alone');
select pg_temp.as_user('kit');
select is(pg_temp.says('own'), array['Softer words'], 'US-VERSION-03: someone in the story sees what it says now');
select is(api.get_story(pg_temp.id('own')) -> 'canChange', 'false'::jsonb, 'US-MEMORY-01: without being offered Edit');
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.says('own'), array['Softer words'], 'US-VERSION-03: and so does someone who also helps with his page');
select is(api.get_story(pg_temp.id('own')) -> 'canChange', 'false'::jsonb, 'US-MEMORY-01: who isn''t offered an Edit that would be refused');
select throws_ok(format('select api.edit_story(%L, %L, %L, %L, null)', pg_temp.id('own'), pg_temp.id('dad'), '', 'Hana''s words'), '42501', null, 'US-MEMORY-01: and is refused if she tries');
select is(api.get_story(pg_temp.id('boat')) -> 'canChange', 'true'::jsonb, 'US-MEMORY-01: the story itself is hers to change, being in it');
select ok(not api.can_read_photo(pg_temp.id('pic') || '/card.jpg'), 'US-MEDIA-02: who can''t open the photo he took off');
reset role;
-- Told by Bea now, whom he helps too; the version told from Dad's page is still his alone.
savepoint moved;
select pg_temp.helps('walter', 'bea'), pg_temp.helps('hana', 'sue');
delete from app.profile_access where profile_id = pg_temp.id('bea') and account_id = pg_temp.uid('hana');
select pg_temp.as_user('walter');
select api.edit_story(pg_temp.id('own'), pg_temp.id('bea'), '', 'Softer words', null, '[]'::jsonb);
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.says('own'), array['Softer words'], 'US-VERSION-03: changing who tells it opens nothing older');
reset role;
rollback to savepoint moved;
select pg_temp.as_user('walter');
select api.delete_story(pg_temp.id('own'));
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.says('own'), null, 'US-DELETE-14: once deleted, she sees only that it was');
reset role;

-- ---------------------------------------------------------------------------
-- US-AUD-04: whose page a shared story came through
-- ---------------------------------------------------------------------------
select pg_temp.helps('jon', 'cat');
select pg_temp.as_user('sue');
select api.share_story(pg_temp.id('boat'), 'cat@test.local');
reset role;
select pg_temp.as_user('cat');
select is(api.get_story(pg_temp.id('boat')) -> 'sharedWithName', 'null'::jsonb, 'US-AUD-04: shared with her: no other name');
reset role;
select pg_temp.as_user('jon');
select is(api.get_story(pg_temp.id('boat')) @> '{"access": "reader", "sharedByName": "Sue", "sharedWithName": "Cat Tester"}', true,
  'US-AUD-04: whoever looks after her page is told it was shared with her');
select is(api.list_stories() -> 'items' -> 0 ->> 'sharedWithName', 'Cat Tester', 'US-AUD-04: in a list too');
reset role;
select pg_temp.as_user('kit');
select is(api.get_story(pg_temp.id('boat')) -> 'sharedWithName', 'null'::jsonb, 'US-AUD-04: one of its people is told nothing by this');
reset role;

-- ---------------------------------------------------------------------------
-- US-DELETE-14: a reader of a deleted story can't confirm who was in it
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sue');
select pg_temp.keep('cy', api.create_profile('Cy Tester')::text);
select pg_temp.keep('gone', api.create_story(pg_temp.id('sue'), 'Gone', pg_temp.tok('cy') || ' left.', null)::text);
select api.share_story(pg_temp.id('gone'), 'cat@test.local');
reset role;
select pg_temp.as_user('cat');
select is(jsonb_array_length(api.list_stories(null, pg_temp.id('cy')) -> 'items'), 1, 'US-DELETE-14: a story she can read is found by who is in it');
select is(api.is_remembered(pg_temp.id('cy')), false, 'US-MEMORIAL-01: and she may ask about them');
reset role;
select pg_temp.as_user('sue');
select api.delete_story(pg_temp.id('gone'));
select is(jsonb_array_length(api.list_stories(null, pg_temp.id('cy')) -> 'items'), 1, 'US-DELETE-14: its own people still find it by who was in it');
reset role;
select pg_temp.as_user('cat');
select is(jsonb_array_length(api.list_stories(null, pg_temp.id('cy')) -> 'items'), 0, 'US-DELETE-14: once it is deleted, a reader can''t');
select throws_ok(format('select api.is_remembered(%L)', pg_temp.id('cy')), 'P0002', 'This person isn''t available.', 'US-DELETE-14: nor ask whether they have died');
select throws_ok(format('select api.request_profile(%L, ''manage'')', pg_temp.id('cy')), 'P0002', 'This person isn''t available.', 'US-DELETE-14: nor ask for their page');
select ok(api.list_stories() -> 'items' @> jsonb_build_array(jsonb_build_object('id', pg_temp.id('gone'), 'people', '[]'::jsonb)), 'US-DELETE-14: she still sees that it was deleted');
reset role;

-- ---------------------------------------------------------------------------
-- US-OFFLINE-06: saving again after the first copy was deleted is no success
-- ---------------------------------------------------------------------------
create function pg_temp.save(words text) returns uuid language sql as $$
  select api.create_story(pg_temp.id('sue'), 'Lake', pg_temp.tok('cy') || words, null, '00000000-0000-4000-8000-0000000000a1') $$;
create function pg_temp.save_memory(words text) returns uuid language sql as $$
  select api.add_memory(pg_temp.id('lake2'), pg_temp.id('sue'), '', words, null, '00000000-0000-4000-8000-0000000000b9') $$;
grant execute on function pg_temp.save(text), pg_temp.save_memory(text) to authenticated;
select pg_temp.as_user('sue');
select pg_temp.keep('lake', pg_temp.save(' swam.')::text);
select api.delete_story(pg_temp.id('lake'));
select throws_ok($$ select pg_temp.save(' swam.') $$, '22023', 'This was saved before and has been deleted since. Restore it, or start a new one.',
  'US-OFFLINE-06: the same words are not reported as saved');
select throws_ok($$ select pg_temp.save(' swam far.') $$, '22023', 'This was saved before and has been deleted since. Restore it, or start a new one.',
  'US-OFFLINE-06: nor are changed ones, and there is a way on');
select api.restore_version(pg_temp.id('lake'), (api.get_story(pg_temp.id('lake')) ->> 'currentVersionId')::uuid);
select is(pg_temp.save(' swam.'), pg_temp.id('lake'), 'US-OFFLINE-06: once it is restored, it is saved');
select pg_temp.keep('lake2', api.create_story(pg_temp.id('sue'), 'Lake 2', pg_temp.tok('cy') || ' rowed.', null)::text);
select pg_temp.keep('m', pg_temp.save_memory('It rained.')::text);
select api.delete_story(pg_temp.id('m'));
select throws_ok($$ select pg_temp.save_memory('It rained.') $$, '22023', 'This was saved before and has been deleted since. Restore it, or start a new one.',
  'US-OFFLINE-06: the same for a memory');
select throws_ok($$ select pg_temp.save_memory('It poured.') $$, '22023', 'This was saved before and has been deleted since. Restore it, or start a new one.',
  'US-OFFLINE-06: and a changed one');
reset role;

-- ---------------------------------------------------------------------------
-- US-MANAGE-02: changing a page's name leaves a note somebody else wrote alone
-- ---------------------------------------------------------------------------
create function pg_temp.page(k text) returns text language sql as $$ select name || ': ' || bio from app.profiles where id = pg_temp.id(k) $$;
select pg_temp.as_user('sue');
select api.update_profile(pg_temp.id('gran'), 'Gran Tester', 'Taught us to whistle.');
reset role;
select pg_temp.as_user('alex');
select api.update_profile(pg_temp.id('gran'), 'June Tester', null);
reset role;
select is(pg_temp.page('gran'), 'June Tester: Taught us to whistle.', 'US-MANAGE-02: no note sent, no note changed');
select pg_temp.as_user('alex');
select api.update_profile(pg_temp.id('gran'), null, 'Taught us to whistle and row.', 'Taught us to whistle.');
reset role;
select is(pg_temp.page('gran'), 'June Tester: Taught us to whistle and row.', 'US-MANAGE-02: nor the name, when only the note is');
select pg_temp.as_user('sue');
select throws_ok(format($$ select api.update_profile(%L, null, 'Sang.', 'Taught us to whistle.') $$, pg_temp.id('gran')), '22023',
  'Someone else changed this note while you were writing. Copy your words, then tap Cancel to see theirs.', 'US-MANAGE-02: a note changed meanwhile is not written over');
select lives_ok(format($$ select api.update_profile(%L, 'June Tester', '') $$, pg_temp.id('gran')), 'US-MANAGE-02: an older app still sends both, and can empty the note');
select throws_ok(format($$ select api.update_profile(%L, ' ', null) $$, pg_temp.id('gran')), '22023', 'Add a name.', 'US-MANAGE-02: an empty name is still refused');
reset role;
select is(pg_temp.page('gran'), 'June Tester: ', 'US-MANAGE-02: emptied');
set local role anon;
select throws_ok($$ select api.update_profile(gen_random_uuid(), 'x', null) $$, '42501', null, 'US-PRIVACY-02: signed out, nothing');
reset role;

-- ---------------------------------------------------------------------------
-- US-CLAIM-07: the note on my own page comes with me when I say "that's me"
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select api.update_profile(pg_temp.id('sam'), null, 'I kept bees for thirty years.');
reset role;
select pg_temp.as_user('alex');
select pg_temp.keep('ray', api.create_profile('Ray Tester')::text);
select pg_temp.keep('ray_claim', api.offer_profile(pg_temp.id('ray'), 'sam@test.local', 'claim', true) ->> 'id');
reset role;
savepoint noted;
select pg_temp.as_user('sam');
select is(api.waiting() -> 'offers' -> 0 -> 'pageHasNote', 'false'::jsonb, 'US-CLAIM-07: he can be told that nothing is in its way');
select api.respond_offer(pg_temp.id('ray_claim'), true);
reset role;
select is(pg_temp.page('ray'), 'Ray Tester: I kept bees for thirty years.', 'US-CLAIM-07: his note is on his page now');
select ok(exists (select 1 from app.audit_events where action = 'profile.updated' and profile_id = pg_temp.id('ray') and actor_id = pg_temp.uid('sam')), 'US-CLAIM-07: and the trail says he changed it');
rollback to savepoint noted;
update app.profiles set bio = 'Fixes bikes.' where id = pg_temp.id('ray');
select pg_temp.as_user('sam');
select is(api.waiting() -> 'offers' -> 0 -> 'pageHasNote', 'true'::jsonb, 'US-CLAIM-07: he can be told first that the page has its own');
select api.respond_offer(pg_temp.id('ray_claim'), true);
reset role;
select is(pg_temp.page('ray'), 'Ray Tester: Fixes bikes.', 'US-CLAIM-07: which stays');

-- ---------------------------------------------------------------------------
-- US-MOD-05: someone who said "that's me" before pages remembered whose they were
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sue');
select pg_temp.keep('ferry', api.create_story(pg_temp.id('sue'), 'Ferry', pg_temp.tok('cy') || ' sailed.', null)::text);
select api.share_story(pg_temp.id('ferry'), 'kit@test.local');
reset role;
select pg_temp.as_user('kit');
select pg_temp.keep('old_mem', api.add_memory(pg_temp.id('ferry'), pg_temp.id('kit'), '', 'I was seasick.', null)::text);
reset role;
select pg_temp.as_user('alex');
select pg_temp.keep('kitty', api.create_profile('Kitty Tester')::text);
select pg_temp.keep('kit_claim', api.offer_profile(pg_temp.id('kitty'), 'kit@test.local', 'claim', true) ->> 'id');
reset role;
select pg_temp.as_user('kit');
select api.respond_offer(pg_temp.id('kit_claim'), true);
reset role;
-- As main left it.
update app.profiles set was_self_of = null, was_self_until = null where id = pg_temp.id('kit');
update app.story_people set account_id = null where story_id = pg_temp.id('old_mem');
select app.remember_earlier_pages();
select is((select was_self_of from app.profiles where id = pg_temp.id('kit')), pg_temp.uid('kit'), 'US-MOD-05: the earlier page remembers whose it was');
select is((select was_self_until from app.profiles where id = pg_temp.id('kit')), (select max(at) from app.audit_events
  where action = 'ownership.transferred' and profile_id = pg_temp.id('kitty')), 'US-MOD-05: and until when');
select pg_temp.as_user('kit');
select is(api.get_story(pg_temp.id('old_mem')) -> 'writerIsTeller', 'true'::jsonb, 'US-MOD-05: so the memory is in their own words');
reset role;
select pg_temp.helps('jon', 'kit');
select pg_temp.as_user('jon');
select throws_ok(format('select api.get_story(%L)', pg_temp.id('old_mem')), 'P0002', null, 'US-CLAIM-07: and a later helper of the earlier page can''t open it');
reset role;
-- Not a page that was handed over, or one somebody has as their own.
select is((select count(*)::int from app.profiles where was_self_of is not null), 1, 'US-MOD-05: and no other page does');
update app.profiles set was_self_of = null, was_self_until = null where id = pg_temp.id('kit');
select app.audit(pg_temp.uid('kit'), 'ownership.transferred', pg_temp.id('kit'), null, pg_temp.uid('jon'));
select app.remember_earlier_pages();
select is((select was_self_of from app.profiles where id = pg_temp.id('kit')), null, 'US-MOD-05: a page that was handed over since is left alone');

select * from finish();
rollback;

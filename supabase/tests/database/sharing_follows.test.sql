-- Sharing follows the person, not the page (round 5, batch 1B;
-- migration 20261225010300_sharing_follows_the_person.sql).
--   SEC-3: "That's me" never shows a page's helpers what was shared with the claimant.
--   SEC-4: after it, "stop sharing" and "leave" really end it, and memories keep their people.
--   SEC-2: only the teller's side, or the account that wrote a story, adds someone to it.
--   SEC-8: a deleted story's date isn't in the paging cursor.
--   NEW-3: a page named with somebody's word for its person takes the person's name.
--   REL-11: search pages. NEW-5: people already in stories I can read.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(107);

create function pg_temp.uid(who text) returns uuid language sql immutable as $$
  select ('5fa5fa5f-0000-4000-8000-0000000000' || lpad((array_position(
    array['alex', 'hana', 'sue', 'walter', 'mal', 'rosa', 'nia', 'cleo'], who))::text, 2, '0'))::uuid $$;
insert into auth.users (id, email, aud, role, email_confirmed_at)
select pg_temp.uid(who), who || '@test.local', 'authenticated', 'authenticated', now()
from unnest(array['alex', 'hana', 'sue', 'walter', 'mal', 'rosa', 'nia', 'cleo']) who;

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.uid(who), 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
create function pg_temp.keep(k text, v text) returns text language sql as $$ select set_config('t.' || k, v, true) $$;
create function pg_temp.tok(display text, k text) returns text language sql as $$
  select format('@[%s](p:%s)', display, pg_temp.id(k)) $$;
-- Whether the person signed in can find a story in the feed, in both searches and by opening it.
create function pg_temp.finds(story uuid, word text) returns text language plpgsql as $$
declare opened boolean := true;
begin
  begin perform api.get_story(story); exception when no_data_found then opened := false; end;
  return concat_ws(' ',
    case when opened then 'open' end,
    case when api.list_stories(null, null, 'created', 'desc', null, 50) @> jsonb_build_object('items', jsonb_build_array(jsonb_build_object('id', story))) then 'list' end,
    case when api.search_stories(word) @> jsonb_build_array(jsonb_build_object('id', story)) then 'search' end,
    case when api.search_stories_page(word) @> jsonb_build_object('items', jsonb_build_array(jsonb_build_object('id', story))) then 'page' end);
end $$;
-- Every page of a list or a search, one story at a time: the ids in order.
create function pg_temp.walk(word text, sort text default null, dir text default 'desc') returns uuid[] language plpgsql as $$
declare c jsonb; p jsonb; got uuid[] := '{}';
begin
  for i in 1..60 loop
    p := case when sort is null then api.search_stories_page(word, c, 1)
         else api.list_stories(null, null, sort, dir, c, 1) end;
    if jsonb_array_length(p -> 'items') > 0 then got := got || (p -> 'items' -> 0 ->> 'id')::uuid; end if;
    c := nullif(p -> 'nextCursor', 'null'::jsonb);
    exit when c is null;
  end loop;
  return got;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures. Alex keeps a page for his dad and calls it by his own word for
-- him; Hana helps look after it. Sue tells stories about Bea, whom neither of
-- them knows, and shares them with Walter, who already has an account.
-- ---------------------------------------------------------------------------
do $$
declare who text;
begin
  foreach who in array array['alex', 'hana', 'sue', 'walter', 'mal', 'rosa', 'nia', 'cleo'] loop
    perform pg_temp.as_user(who);
    perform pg_temp.keep(who, api.complete_onboarding(initcap(who), initcap(who) || ' Tester') ->> 'selfProfileId');
    reset role;
  end loop;
end $$;

select pg_temp.as_user('alex');
select pg_temp.keep('dad', api.create_profile('Dad', 'dad')::text);
select pg_temp.keep('gran', api.create_profile('June Rivera', 'Gran')::text);
select api.grant_manager(pg_temp.id('dad'), 'hana@test.local');
select api.grant_manager(pg_temp.id('gran'), 'hana@test.local');
reset role;
select pg_temp.as_user('hana');
select api.respond_offer((o ->> 'id')::uuid, true) from jsonb_array_elements(api.waiting() -> 'offers') o;
reset role;

select pg_temp.as_user('sue');
select pg_temp.keep('bea', api.create_profile('Bea Marsh', 'Auntie')::text);
select pg_temp.keep('secret', api.create_story(pg_temp.id('sue'), 'Secret', pg_temp.tok('Bea', 'bea') || ' hid the lantern.', '{"from":{"year":1980}}')::text);
select pg_temp.keep('second', api.create_story(pg_temp.id('sue'), 'Second', pg_temp.tok('Bea', 'bea') || ' lit the lantern.', null)::text);
select pg_temp.keep('third', api.create_story(pg_temp.id('sue'), 'Third', pg_temp.tok('Bea', 'bea') || ' sold the lantern.', null)::text);
select api.share_story(pg_temp.id(s), 'walter@test.local') from unnest(array['secret', 'second', 'third']) s;
select api.share_story(pg_temp.id('third'), 'hana@test.local');
reset role;
select pg_temp.as_user('walter');
select pg_temp.keep('mem', api.add_memory(pg_temp.id('secret'), pg_temp.id('walter'), '', 'I found it in the barn.', null)::text);
select pg_temp.keep('mem2', api.add_memory(pg_temp.id('second'), pg_temp.id('walter'), '', 'It smoked all night.', null)::text);
reset role;
select pg_temp.keep('mem_people', (select array_agg(profile_id order by profile_id)::text from app.story_people where story_id = pg_temp.id('mem')));

select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('secret'), 'lantern'), '', 'before: Alex can''t find Sue''s story');
select pg_temp.keep('claim', api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', true) ->> 'id');
reset role;

-- ---------------------------------------------------------------------------
-- SEC-3: accepting an offer
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter');
select lives_ok(format($$ select api.respond_offer(%L, true) $$, pg_temp.id('claim')), 'Walter says "That''s me"');
select is(pg_temp.finds(pg_temp.id('secret'), 'lantern'), 'open list search page', 'he still finds what was shared with him');
select is(api.get_story(pg_temp.id('secret')) ->> 'access', 'reader', 'still as a reader');
select is(api.get_story(pg_temp.id('secret')) ->> 'sharedByName', 'Sue', 'and sees who shared it');
reset role;
select is((select role from app.profile_access where profile_id = pg_temp.id('dad') and account_id = pg_temp.uid('alex')), 'manager',
  'Alex stays on to help');
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('secret'), 'lantern'), '', 'the helper who was kept can''t find it');
select throws_ok(format($$ select api.get_story(%L) $$, pg_temp.id('secret')), 'P0002', null, 'and opening it answers like a missing story');
select throws_ok(format($$ select api.get_story(%L) $$, pg_temp.id('mem')), 'P0002', null, 'nor the memory added to it');
select throws_ok(format($$ select api.unshare_story(%L, %L) $$, pg_temp.id('secret'), pg_temp.id('dad')), 'P0002', null, 'nor end the share');
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.finds(pg_temp.id('secret'), 'lantern'), '', 'nor can the helper who was there already');
-- "Third" was shared with Hana herself as well.
select is(pg_temp.finds(pg_temp.id('third'), 'lantern'), 'open list search page', 'her own share is untouched');
select throws_ok(format($$ select api.unshare_story(%L, %L) $$, pg_temp.id('third'), pg_temp.id('dad')), '22023',
  'It isn''t shared with them.', 'she can''t end Walter''s share, or learn that he has one');
reset role;
select is((select count(*) from app.story_audience where story_id = pg_temp.id('third') and profile_id = pg_temp.id('dad')), 1::bigint,
  'and Walter''s share is still there');

-- ---------------------------------------------------------------------------
-- SEC-4: shares moved, not doubled; memories keep their people
-- ---------------------------------------------------------------------------
select is((select array_agg(profile_id order by profile_id)::text from app.story_people where story_id = pg_temp.id('mem')),
  current_setting('t.mem_people'), 'his memory has the same people before and after');
select ok(exists (select 1 from app.profiles where id = pg_temp.id('walter')), 'the page that tells it is kept');
select is((select count(*) from app.story_audience where profile_id = pg_temp.id('walter')), 0::bigint, 'and holds no shares any more');
select pg_temp.as_user('sue');
select lives_ok(format($$ select api.get_story(%L) $$, pg_temp.id('mem')), 'Sue can still read his memory');
select is((select jsonb_agg(a ->> 'profileId') from jsonb_array_elements(api.story_audience(pg_temp.id('secret'))) a),
  jsonb_build_array(pg_temp.id('dad')), 'she sees one share, not two');
select lives_ok(format($$ select api.unshare_story(%L, %L) $$, pg_temp.id('secret'), pg_temp.id('dad')), 'she stops sharing');
reset role;
select pg_temp.as_user('walter');
select is(pg_temp.finds(pg_temp.id('secret'), 'lantern'), '', 'and Walter can''t read it any more');
select lives_ok(format($$ select api.unshare_story(%L, %L) $$, pg_temp.id('third'), pg_temp.id('dad')), 'he leaves another story himself');
select is(pg_temp.finds(pg_temp.id('third'), 'lantern'), '', 'and is really out of it');
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.finds(pg_temp.id('third'), 'lantern'), 'open list search page', 'Hana still reads it');
reset role;

-- ---------------------------------------------------------------------------
-- NEW-3: the page takes his name, because "Dad" was only Alex's word for him
-- ---------------------------------------------------------------------------
select is((select name from app.profiles where id = pg_temp.id('dad')), 'Walter Tester',
  'the page takes the full name he gave when he signed up');
select ok(exists (select 1 from app.audit_events where action = 'profile.updated' and profile_id = pg_temp.id('dad')
  and actor_id = pg_temp.uid('walter')), 'and that is in the audit log');
select pg_temp.as_user('alex');
select is(app_name ->> 'label', 'dad', 'Alex still sees his own word for him')
from (select api.get_profile(pg_temp.id('dad')) as app_name) x;
reset role;

-- ---------------------------------------------------------------------------
-- SEC-3 and NEW-3 again, through a request the owner approves. Cleo has no
-- memories, so her old page goes. Gran's name isn't Alex's word for her.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sue');
select pg_temp.keep('fourth', api.create_story(pg_temp.id('sue'), 'Fourth', pg_temp.tok('Bea', 'bea') || ' broke the lantern.', null)::text);
select api.share_story(pg_temp.id('fourth'), 'cleo@test.local');
reset role;
select pg_temp.as_user('alex');
select pg_temp.keep('about_gran', api.create_story(pg_temp.id('alex'), 'Jam', pg_temp.tok('Gran', 'gran') || ' made jam.', null)::text);
select api.share_story(pg_temp.id('about_gran'), 'cleo@test.local');
reset role;
select pg_temp.as_user('cleo');
select pg_temp.keep('ask', api.request_profile(pg_temp.id('gran'), 'claim', null)::text);
reset role;
select pg_temp.as_user('alex');
select lives_ok(format($$ select api.respond_request(%L, true, true) $$, pg_temp.id('ask')), 'Alex approves Cleo''s "that''s me"');
select is(pg_temp.finds(pg_temp.id('fourth'), 'lantern'), '', 'and gains nothing that was shared with her');
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.finds(pg_temp.id('fourth'), 'lantern'), '', 'nor does the page''s other helper');
reset role;
select pg_temp.as_user('cleo');
select is(pg_temp.finds(pg_temp.id('fourth'), 'lantern'), 'open list search page', 'Cleo keeps it');
reset role;
select ok(not exists (select 1 from app.profiles where id = pg_temp.id('cleo')), 'her empty old page is gone');
select is((select name from app.profiles where id = pg_temp.id('gran')), 'June Rivera', 'a page with a real name keeps it');
select pg_temp.as_user('sue');
select api.unshare_story(pg_temp.id('fourth'), pg_temp.id('gran'));
reset role;
select pg_temp.as_user('cleo');
select is(pg_temp.finds(pg_temp.id('fourth'), 'lantern'), '', 'and stopping the share ends it');
reset role;

-- A nickname page claimed by request, with the owner stepping away (which deletes the label).
select pg_temp.as_user('alex');
select pg_temp.keep('nan', api.create_profile('Nan', 'Nan')::text);
select pg_temp.keep('about_nan', api.create_story(pg_temp.id('alex'), 'Bus', pg_temp.tok('Nan', 'nan') || ' drove a bus.', null)::text);
select api.share_story(pg_temp.id('about_nan'), 'nia@test.local');
reset role;
select pg_temp.as_user('nia');
select pg_temp.keep('ask2', api.request_profile(pg_temp.id('nan'), 'claim', null)::text);
reset role;
select pg_temp.as_user('alex');
select api.respond_request(pg_temp.id('ask2'), true, false);
reset role;
select is((select name from app.profiles where id = pg_temp.id('nan')), 'Nia Tester',
  'a request names the page after its person too, though her old page is gone');

-- ---------------------------------------------------------------------------
-- A bound share ends with the account, and memories keep their people (MD-1).
-- Walter still has "Second", and now tells a memory of it from his new page too.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter');
select pg_temp.keep('mem3', api.add_memory(pg_temp.id('second'), pg_temp.id('dad'), '', 'And the cat sneezed.', null)::text);
reset role;
select pg_temp.keep('mem2_people', (select array_agg(profile_id order by profile_id)::text from app.story_people where story_id = pg_temp.id('mem2')));
select pg_temp.keep('mem3_people', (select array_agg(profile_id order by profile_id)::text from app.story_people where story_id = pg_temp.id('mem3')));
select is((select account_id from app.story_audience where story_id = pg_temp.id('second') and profile_id = pg_temp.id('dad')),
  pg_temp.uid('walter'), 'fixture: his share of "Second" is bound to him');

-- What he tells from the page is his: its helpers can't open the story it
-- answers, so they can't read the memory, which names the people in it.
create function pg_temp.agrees(p uuid) returns boolean language sql as $$
  select (api.get_profile(p) ->> 'storyCount')::int = jsonb_array_length(api.list_stories(p, null, 'created', 'desc', null, 50) -> 'items') $$;
grant execute on function pg_temp.agrees(uuid) to authenticated;
select pg_temp.as_user('walter');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), 'open list search page', 'Walter finds the memory he told from his page');
select is(api.get_story(pg_temp.id('mem3')) -> 'lookedAfterBy', '[]'::jsonb, 'and isn''t told that his helpers can see it');
select ok(pg_temp.agrees(pg_temp.id('dad')), 'his page counts it');
select lives_ok(format($$ select api.edit_story(%L, %L, '', 'And the cat sneezed twice.', null) $$, pg_temp.id('mem3'), pg_temp.id('dad')), 'he can change it');
select api.grant_manager(pg_temp.id('walter'), 'mal@test.local');
reset role;
select pg_temp.as_user('mal');
select api.respond_offer((o ->> 'id')::uuid, true) from jsonb_array_elements(api.waiting() -> 'offers') o;
select isnt((select api.get_profile(pg_temp.id('walter')) ->> 'role'), null, 'fixture: Mal now helps with his old page');
select is(pg_temp.finds(pg_temp.id('mem2'), 'smoked'), '', 'which doesn''t show Mal the memory he told from it');
reset role;
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), '', 'the helper who was kept can''t find his new memory');
select throws_ok(format($$ select api.delete_story(%L) $$, pg_temp.id('mem3')), 'P0002', null, 'or delete it');
select ok(pg_temp.agrees(pg_temp.id('dad')), 'and the page''s story count doesn''t give it away');
reset role;
select pg_temp.as_user('hana');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), '', 'nor can the helper who was there already');
reset role;
select pg_temp.as_user('sue');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), 'open list search page', 'Sue, whose story it answers, can');
select api.grant_manager(pg_temp.id('bea'), 'alex@test.local');
reset role;
select pg_temp.as_user('alex');
select api.respond_offer((o ->> 'id')::uuid, true) from jsonb_array_elements(api.waiting() -> 'offers') o;
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), 'open list search page', 'someone who helps with a person in the story can read it');
select throws_ok(format($$ select api.edit_story(%L, %L, '', 'No cat.', null) $$, pg_temp.id('mem3'), pg_temp.id('dad')), '42501',
  'Only whoever told this memory can change it.', 'but helping with Walter''s page doesn''t let them change it');
reset role;
select pg_temp.as_user('sue');
select api.revoke_manager(pg_temp.id('bea'), pg_temp.uid('alex'));
reset role;
-- Stopping the share leaves the memory with Walter alone, not with his helpers.
savepoint stopped;
select pg_temp.as_user('sue');
select api.unshare_story(pg_temp.id('second'), pg_temp.id('dad'));
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), '', 'once she stops sharing, the memory leaves her too');
reset role;
select pg_temp.as_user('walter');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), 'open list search page', 'and stays with Walter');
reset role;
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), '', 'still not with his helpers');
reset role;
-- Shared again, now with the page and everyone who looks after it, as always.
select pg_temp.as_user('sue');
select api.share_story(pg_temp.id('second'), 'walter@test.local');
reset role;
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), 'open list search page', 'helpers who can open the story can read the memory');
reset role;
rollback to savepoint stopped;

-- Hana helps with both pages; Rosa's later share with Gran's page is the one that counts for her.
insert into app.story_audience (story_id, profile_id, added_by, added_at)
values (pg_temp.id('second'), pg_temp.id('gran'), pg_temp.uid('rosa'), now() + interval '1 minute');
select is(app.story_shared_by(pg_temp.uid('hana'), pg_temp.id('second')), 'Rosa', '"shared by" never names somebody else''s share');
delete from app.story_audience where story_id = pg_temp.id('second') and profile_id = pg_temp.id('gran');
select lives_ok(format($$ select app.finish_account_closure(%L) $$, pg_temp.uid('walter')), 'Walter''s account closes');
select is((select account_id from app.profile_access where profile_id = pg_temp.id('dad') and role = 'owner'), pg_temp.uid('alex'),
  'Alex looks after the page again');
select ok(not exists (select 1 from app.story_audience where story_id = pg_temp.id('second')), 'his share is gone');
select is((select array_agg(profile_id order by profile_id)::text from app.story_people where story_id = pg_temp.id('mem2')),
  current_setting('t.mem2_people'), 'the memory from his old page keeps its people');
select is((select array_agg(profile_id order by profile_id)::text from app.story_people where story_id = pg_temp.id('mem3')),
  current_setting('t.mem3_people'), 'and so does the one from his new page');
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('second'), 'lantern'), '', 'the new owner doesn''t inherit the share');
reset role;
select pg_temp.as_user('sue');
select lives_ok(format($$ select api.get_story(%L) $$, pg_temp.id('mem3')), 'Sue can still read what he added');
select api.edit_story(pg_temp.id('second'), pg_temp.id('sue'), 'Second', pg_temp.tok('Bea', 'bea') || ' lit the lantern again.', null);
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), 'open list search page', 'also after she changes her story');
reset role;
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), '', 'whoever looks after his page now still can''t');
reset role;
select pg_temp.as_user('mal');
select is(pg_temp.finds(pg_temp.id('mem2'), 'smoked'), '', 'nor whoever looks after his old one');
reset role;
savepoint erased;
delete from app.stories where id = pg_temp.id('second');
select pg_temp.as_user('alex');
select is(pg_temp.finds(pg_temp.id('mem3'), 'sneezed'), '', 'not even once the story it answered is erased');
reset role;
rollback to savepoint erased;

-- Erasing a page: a share only its claimant can use doesn't count as another
-- helper being able to read the story.
select pg_temp.as_user('rosa');
select pg_temp.keep('kit', api.create_profile('Kit Moss', 'Kit')::text);
select pg_temp.keep('kit_story', api.create_story(pg_temp.id('rosa'), 'Kit', pg_temp.tok('Kit', 'kit') || ' ran.', null)::text);
reset role;
insert into app.story_audience (story_id, profile_id, added_by, account_id)
values (pg_temp.id('kit_story'), pg_temp.id('gran'), pg_temp.uid('rosa'), pg_temp.uid('rosa'));
select app.erase_page_now(pg_temp.uid('rosa'), pg_temp.id('kit'));
select ok(not exists (select 1 from app.stories where id = pg_temp.id('kit_story')),
  'a share bound to nobody else doesn''t keep an erased page''s story');

-- ---------------------------------------------------------------------------
-- SEC-2: who may add someone to a story. Alex, Sue and Mal are all
-- connected, and so are Alex and Hana. "Lake" is told by Alex, about Sue.
-- ---------------------------------------------------------------------------
insert into app.connections (account_a, account_b)
select least(a, b), greatest(a, b) from (values
  (pg_temp.uid('alex'), pg_temp.uid('sue')), (pg_temp.uid('sue'), pg_temp.uid('mal')), (pg_temp.uid('alex'), pg_temp.uid('mal')),
  (pg_temp.uid('alex'), pg_temp.uid('hana'))) c(a, b);
select pg_temp.as_user('alex');
select pg_temp.keep('lake', api.create_story(pg_temp.id('alex'), 'Lake', pg_temp.tok('Sue', 'sue') || ' and ' || pg_temp.tok('Mal', 'mal') || ' swam.', null)::text);
select api.edit_story(pg_temp.id('lake'), pg_temp.id('alex'), 'Lake', pg_temp.tok('Sue', 'sue') || ' swam.', null);
reset role;
select pg_temp.keep('lake_v1', (select id::text from app.story_versions where story_id = pg_temp.id('lake') and number = 1));

select pg_temp.as_user('sue');
select throws_ok(format($$ select api.edit_story(%L, %L, 'Lake', %L, null) $$, pg_temp.id('lake'), pg_temp.id('alex'),
  pg_temp.tok('Sue', 'sue') || ' and ' || pg_temp.tok('Mal', 'mal') || ' swam.'), '42501',
  'Only whoever tells this story can add someone new to it.', 'someone mentioned can''t add her own connection');
select throws_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('lake'), pg_temp.id('lake_v1')), '42501',
  'Only whoever tells this story can add someone new to it.', 'nor bring him back from an older version');
select throws_ok(format($$ select api.edit_story(%L, %L, 'Lake', %L, null) $$, pg_temp.id('lake'), pg_temp.id('alex'),
  pg_temp.tok('Sue', 'sue') || ' and ' || pg_temp.tok('Bea', 'bea') || ' swam.'), '42501',
  'Only whoever tells this story can add someone new to it.', 'nor a page she looks after');
select throws_ok(format($$ select api.edit_story(%L, %L, 'Lake', %L, null) $$, pg_temp.id('lake'), pg_temp.id('alex'),
  pg_temp.tok('Sue', 'sue') || ' and ' || pg_temp.tok('Nia', 'nan') || ' swam.'), '42501',
  'You''ve mentioned someone you don''t have access to.', 'a stranger gets the same answer as before');
select lives_ok(format($$ select api.edit_story(%L, %L, 'The lake', %L, null) $$, pg_temp.id('lake'), pg_temp.id('alex'),
  pg_temp.tok('Sue', 'sue') || ' swam twice.'), 'she can still change its words');
reset role;
select pg_temp.as_user('mal');
select is(pg_temp.finds(pg_temp.id('lake'), 'swam'), '', 'Mal never got in');
reset role;
select pg_temp.as_user('alex');
select lives_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('lake'), pg_temp.id('lake_v1')), 'its teller can bring Mal back');
reset role;
select pg_temp.as_user('mal');
select lives_ok(format($$ select api.edit_story(%L, %L, 'Lake', %L, null) $$, pg_temp.id('lake'), pg_temp.id('alex'),
  pg_temp.tok('Sue', 'sue') || ' swam.'), 'and someone in it can still take a mention out');
reset role;

-- Hana helps with the teller of one story, and is only the writer of another.
select pg_temp.as_user('alex');
select pg_temp.keep('ray', api.create_profile('Ray Rivera', 'Ray')::text);
select api.grant_manager(pg_temp.id('ray'), 'hana@test.local');
select pg_temp.keep('by_ray', api.create_story(pg_temp.id('ray'), 'Pier', pg_temp.tok('Alex', 'alex') || ' fished.', null)::text);
reset role;
select pg_temp.as_user('hana');
select pg_temp.keep('ivy', api.create_profile('Ivy Tester', 'Ivy')::text);
select api.respond_offer((o ->> 'id')::uuid, true) from jsonb_array_elements(api.waiting() -> 'offers') o;
select lives_ok(format($$ select api.edit_story(%L, %L, 'Pier', %L, null) $$, pg_temp.id('by_ray'), pg_temp.id('ray'),
  pg_temp.tok('Alex', 'alex') || ' and ' || pg_temp.tok('Hana', 'hana') || ' fished.'),
  'whoever looks after the teller can add herself');
select pg_temp.keep('by_hana', api.create_story(pg_temp.id('ray'), 'Dock', pg_temp.tok('me', 'hana') || ' and ' || pg_temp.tok('Alex', 'alex') || ' rowed.', null)::text);
select pg_temp.keep('mem_ray', api.add_memory(pg_temp.id('by_hana'), pg_temp.id('hana'), '', 'It rained.', null)::text);
reset role;
select pg_temp.as_user('alex');
select api.revoke_manager(pg_temp.id('ray'), pg_temp.uid('hana'));
reset role;
select pg_temp.as_user('hana');
select is(api.get_story(pg_temp.id('by_hana')) -> 'canShare', 'false'::jsonb, 'fixture: Hana is off the teller''s side');
select lives_ok(format($$ select api.edit_story(%L, %L, 'Dock', %L, null) $$, pg_temp.id('by_hana'), pg_temp.id('ray'),
  pg_temp.tok('me', 'hana') || ' and ' || pg_temp.tok('Alex', 'alex') || ' and ' || pg_temp.tok('Ivy', 'ivy') || ' rowed.'),
  'the account that wrote a story can still add someone she looks after');
select throws_ok(format($$ select api.edit_story(%L, %L, 'Dock', %L, null) $$, pg_temp.id('by_hana'), pg_temp.id('ray'),
  pg_temp.tok('me', 'hana') || ' and ' || pg_temp.tok('Bea', 'bea') || ' rowed.'), '42501',
  'You''ve mentioned someone you don''t have access to.', 'but not someone she couldn''t choose anyway');
select throws_ok(format($$ select api.edit_story(%L, %L, 'Pier', %L, null) $$, pg_temp.id('by_ray'), pg_temp.id('ray'),
  pg_temp.tok('Alex', 'alex') || ' and ' || pg_temp.tok('Hana', 'hana') || ' and ' || pg_temp.tok('Ivy', 'ivy') || ' fished.'), '42501',
  'Only whoever tells this story can add someone new to it.', 'having once been on the teller''s side isn''t enough');
select lives_ok(format($$ select api.edit_story(%L, %L, '', %L, null) $$, pg_temp.id('mem_ray'), pg_temp.id('hana'),
  pg_temp.tok('Ivy', 'ivy') || ' got wet.'), 'a memory''s own rules are unchanged');
reset role;

-- ---------------------------------------------------------------------------
-- REL-11: search a page at a time. SEC-8: a deleted story's date stays out of
-- the cursor. Everything here was made at the same moment, so the order falls
-- back to the id; two stories are then moved so both parts of the key count.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('mal');
select pg_temp.keep('pip', api.create_profile('Pip Moss', 'Pip')::text);
select pg_temp.keep('w' || n, api.create_story(pg_temp.id('mal'), 'Walk ' || n, pg_temp.tok('Pip', 'pip') || ' saw a heron.',
  jsonb_build_object('from', jsonb_build_object('year', 1950 + n)))::text) from generate_series(1, 6) n;
select pg_temp.keep('w_other', api.create_story(pg_temp.id('mal'), 'Other', pg_temp.tok('Pip', 'pip') || ' slept.', null)::text);
select api.delete_story(pg_temp.id('w6'));
reset role;
update app.stories set created_at = created_at - interval '3 days' where id in (pg_temp.id('w1'), pg_temp.id('w2'));
update app.stories set created_at = created_at + interval '1 microsecond' where id = pg_temp.id('w3');
select pg_temp.keep('herons', (select array_agg(id order by created_at desc, id desc)::text from app.stories
  where id in (select pg_temp.id('w' || n) from generate_series(1, 5) n)));
select pg_temp.as_user('mal');
select is(pg_temp.walk('heron')::text, current_setting('t.herons'), 'paging one at a time finds every match once, newest first');
select is(jsonb_array_length(api.search_stories_page('heron', null, 5) -> 'items'), 5, 'a page can hold them all');
select is(api.search_stories_page('heron', null, 5) -> 'nextCursor', 'null'::jsonb, 'an exactly full last page has no next cursor');
select is(api.search_stories_page('h'), '{"items": [], "nextCursor": null}'::jsonb, 'one letter finds nothing');
select is(api.search_stories_page('no such word'), '{"items": [], "nextCursor": null}'::jsonb, 'no match is an empty page');
select is(api.search_stories('heron', 2), api.search_stories_page('heron', null, 2) -> 'items', 'older apps get the first page as a list');
reset role;
select pg_temp.as_user('nia');
select is(api.search_stories_page('heron') -> 'items', '[]'::jsonb, 'someone else finds none of it');
reset role;
set local role anon;
select throws_ok($$ select api.search_stories_page('heron') $$, '42501', null, 'signed out can''t search');
select throws_ok($$ select api.people_in_my_stories() $$, '42501', null, 'or ask who is in stories');
reset role;

select pg_temp.as_user('mal');
select is(cardinality(pg_temp.walk(null, 'occurred', 'desc')), (select jsonb_array_length(api.list_stories(null, null, 'occurred', 'desc', null, 50) -> 'items')),
  'by when it happened, newest first: nothing repeats or is skipped');
select is((select count(distinct x) from unnest(pg_temp.walk(null, 'occurred', 'asc')) x), (select jsonb_array_length(api.list_stories(null, null, 'occurred', 'asc', null, 50) -> 'items'))::bigint,
  'and oldest first');
select is(pg_temp.walk(null, 'occurred', 'desc')::text, (select array_agg((i ->> 'id')::uuid order by n)::text
  from jsonb_array_elements(api.list_stories(null, null, 'occurred', 'desc', null, 50) -> 'items') with ordinality as x(i, n)), 'in the same order as one long page');
create temp table cursors as
select d.dir, (api.list_stories(null, null, 'occurred', d.dir, null, n) -> 'nextCursor' ->> 'k')::int as k
from (values ('asc'), ('desc')) d(dir), generate_series(1, 7) n;
select ok(not exists (select 1 from cursors where k = 19560101), 'the deleted story''s date is never in a cursor');
select ok(exists (select 1 from cursors where k = 19550101), 'while other dates are');
reset role;
select is((select occurred_sort from app.stories where id = pg_temp.id('w6')), 19560101, 'fixture: the table still has it');

-- ---------------------------------------------------------------------------
-- NEW-5: people already in stories I can read
-- ---------------------------------------------------------------------------
create function pg_temp.known() returns text language sql as $$
  select string_agg(array_to_string(array(select jsonb_array_elements_text(p -> 'names')), '/') || ' by ' || (p ->> 'toldBy'), ', '
    order by p -> 'names' ->> 0)
  from jsonb_array_elements(api.people_in_my_stories()) p $$;
grant execute on function pg_temp.known() to authenticated;
select pg_temp.as_user('alex');
select pg_temp.keep('gus', api.create_profile('Gus Rivera', 'Grandpa')::text);
select pg_temp.keep('wes', api.create_profile('Wes Rivera', 'Uncle')::text);
select pg_temp.keep('k_old', api.create_story(pg_temp.id('alex'), 'Old', pg_temp.tok('Pops', 'gus') || ' whistled.', null)::text);
select pg_temp.keep('k_new', api.create_story(pg_temp.id('gus'), 'New', pg_temp.tok('my boy', 'alex') || ' whistled back.', null)::text);
select pg_temp.keep('k_gone', api.create_story(pg_temp.id('alex'), 'Gone', pg_temp.tok('Wes', 'wes') || ' left.', null)::text);
select pg_temp.keep('k_private', api.create_story(pg_temp.id('alex'), 'Private', pg_temp.tok('Wes', 'wes') || ' stayed.', null)::text);
select api.share_story(pg_temp.id(s), 'rosa@test.local') from unnest(array['k_old', 'k_new', 'k_gone']) s;
select api.delete_story(pg_temp.id('k_gone'));
reset role;
update app.stories set created_at = created_at - interval '1 day' where id = pg_temp.id('k_old');
select pg_temp.as_user('rosa');
select is(pg_temp.known(), 'Alex Tester/my boy by Gus Rivera, Gus Rivera/Pops by Gus Rivera',
  'real names and the words in the text; nobody from a deleted or unreadable story');
select is((select jsonb_agg(distinct p ->> 'storyId') from jsonb_array_elements(api.people_in_my_stories()) p),
  jsonb_build_array(pg_temp.id('k_new')), 'each with the newest story they are in');
select ok(api.people_in_my_stories()::text not like '%' || pg_temp.id('gus') || '%', 'no page ids');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(api.people_in_my_stories()) p, jsonb_object_keys(p) k),
  array['names', 'storyId', 'toldBy'], 'and nothing else');
select ok(api.people_in_my_stories()::text not like '%Grandpa%', 'nor the word the writer calls him, which only she sees');
select api.add_memory(pg_temp.id('k_new'), pg_temp.id('rosa'), '', 'I heard it.', null);
reset role;
select pg_temp.as_user('sue');
select ok(coalesce(pg_temp.known(), '') not like '%Alex%', 'a connection is left out: they can be mentioned already');
select ok(coalesce(pg_temp.known(), '') not like '%Bea%', 'and so is anyone I look after');
reset role;
select pg_temp.as_user('alex');
select ok(coalesce(pg_temp.known(), '') not like '%Rosa%', 'someone who only added a memory isn''t in a story yet');
reset role;
select pg_temp.as_user('nia');
select ok(coalesce(pg_temp.known(), '') not like '%Gus%', 'someone who can''t read those stories is told nothing');
reset role;

-- ---------------------------------------------------------------------------
-- The clean-up of what "That's me" left behind before this migration (SEC-4).
-- Rosa's old page "Attic" still has shares; her own page is the one she claimed.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('rosa');
select pg_temp.keep('attic', api.create_profile('Attic page', null)::text);
reset role;
select pg_temp.as_user('sue');
select pg_temp.keep(k, api.create_story(pg_temp.id('sue'), k, pg_temp.tok('Bea', 'bea') || ' swept.', null)::text)
from unnest(array['doubled', 'stopped', 'unexplained', 'reshared']) k;
reset role;
insert into app.story_audience (story_id, profile_id, added_by, added_at)
select pg_temp.id(k), pg_temp.id('attic'), pg_temp.uid('sue'), now() - interval '2 days'
from unnest(array['doubled', 'stopped', 'unexplained', 'reshared']) k;
insert into app.story_audience (story_id, profile_id, added_by) select pg_temp.id('doubled'), pg_temp.id('rosa'), pg_temp.uid('sue');
insert into app.audit_events (at, actor_id, action, profile_id, story_id) values
  (now() - interval '1 day', pg_temp.uid('sue'), 'story.unshared', pg_temp.id('rosa'), pg_temp.id('stopped')),
  (now() - interval '3 days', pg_temp.uid('sue'), 'story.unshared', pg_temp.id('rosa'), pg_temp.id('reshared'));
select app.end_leftover_shares();
select is((select array_agg(profile_id) from app.story_audience where story_id = pg_temp.id('doubled')), array[pg_temp.id('rosa')],
  'a doubled share becomes one, with the page she calls her own');
select is((select count(*) from app.story_audience where story_id = pg_temp.id('stopped')), 0::bigint,
  'a share its teller had already stopped is ended on the old page too');
select is((select count(*) from app.story_audience where story_id = any (array[pg_temp.id('unexplained'), pg_temp.id('reshared')])), 2::bigint,
  'one nobody stopped since is left alone');

select * from finish();
rollback;

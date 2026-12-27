-- Who can see a story now (NEW-10; migration 20261225010400_story_life.sql,
-- docs/design/round-5/spec-reading.md section 8.2). Everyone here is fictional.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('5b000000-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('5b000000-0000-4000-8000-000000000002', 'sam@test.local', 'authenticated', 'authenticated', now()),
  ('5b000000-0000-4000-8000-000000000003', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('5b000000-0000-4000-8000-000000000004', 'dev@test.local', 'authenticated', 'authenticated', now()),
  ('5b000000-0000-4000-8000-000000000005', 'rhea@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.acc(who text) returns uuid language sql immutable as $$
  select ('5b000000-0000-4000-8000-00000000000' || array_position(array['alex', 'sam', 'priya', 'dev', 'rhea'], who))::uuid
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
-- What get_story tells `who` about the audience. Leaves the session as postgres.
create function pg_temp.seen(who text, k text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.as_user(who);
  r := api.get_story(pg_temp.id(k)) -> 'seenBy';
  execute 'reset role';
  return r;
end $$;
create function pg_temp.other(who text, k text, shown text) returns text language sql as $$
  select o ->> 'kind' from jsonb_array_elements(pg_temp.seen(who, k) -> 'others') o where o ->> 'name' = shown
$$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures: Alex keeps Dad and Gran; Sam helps with Dad. Alex and Priya are
-- connected. Dev and Rhea are people a story is shared with.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('sam');
select set_config('t.sam', api.complete_onboarding('Sam', 'Sam Rivera') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('priya');
select set_config('t.priya', api.complete_onboarding('Priya', 'Priya Shah') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('dev');
select set_config('t.dev', api.complete_onboarding('Dev', 'Dev Shah') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('rhea');
select set_config('t.rhea', api.complete_onboarding('Rhea', 'Rhea Shah') ->> 'selfProfileId', true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId', true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.gran', api.create_profile('June Rivera', 'Gran')::text, true);
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('dad'), pg_temp.acc('sam'), 'manager');
insert into app.connections (account_a, account_b) values (pg_temp.acc('alex'), pg_temp.acc('priya'));
select pg_temp.as_user('alex');
select set_config('t.alone', api.create_story(pg_temp.id('alex'), 'Jam', pg_temp.tok('Gran', 'gran') || ' made jam.', null)::text, true);
select set_config('t.lake', api.create_story(pg_temp.id('alex'), 'Lake', pg_temp.tok('Dad', 'dad') || ' rowed.', null)::text, true);
select set_config('t.pie', api.create_story(pg_temp.id('alex'), 'Pie', pg_temp.tok('Priya', 'priya') || ' burnt it.', null)::text, true);
select set_config('t.party', api.create_story(pg_temp.id('alex'), 'Party',
  pg_temp.tok('Dad', 'dad') || ', ' || pg_temp.tok('Gran', 'gran') || ' and ' || pg_temp.tok('Priya', 'priya') || ' danced.', null)::text, true);
reset role;

-- ---------------------------------------------------------------------------
-- Named accounts
-- ---------------------------------------------------------------------------
select is(pg_temp.seen('alex', 'alone'), '{"people": [], "others": []}'::jsonb, 'US-AUD-07: alone with a page nobody else looks after, nobody is listed');
select is(pg_temp.seen('alex', 'lake'),
  '{"people": [{"name": "Sam", "pages": ["Dad"], "helpsYou": false, "readOnly": false}], "others": []}'::jsonb,
  'US-AUD-07: Alex sees that Sam reads it because he looks after Dad''s page');
select is(pg_temp.seen('sam', 'lake'),
  '{"people": [{"name": "Alex", "pages": ["Walter Rivera"], "helpsYou": false, "readOnly": false}], "others": [{"name": "Alex Rivera", "kind": "listed"}]}'::jsonb,
  'US-AUD-07: Sam sees Alex once: named, with Alex''s own page marked as listed');

-- ---------------------------------------------------------------------------
-- Pages the viewer can't open say nothing about accounts
-- ---------------------------------------------------------------------------
select is(pg_temp.other('sam', 'party', 'June Rivera'), 'page', 'US-PRIVACY-03: a page nobody has as their own is a page');
select is(pg_temp.other('sam', 'party', 'Priya Shah'), 'page', 'US-PRIVACY-03: a page a stranger has as their own looks the same');
select is((select count(distinct (select array_agg(k order by k) from jsonb_object_keys(o) k))::int
  from jsonb_array_elements(pg_temp.seen('sam', 'party') -> 'others') o), 1, 'US-PRIVACY-03: with the same keys');
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('dad'), pg_temp.acc('priya'), 'manager');
select ok(pg_temp.seen('sam', 'party') -> 'people' @> '[{"name": "Priya"}]', 'fixture: Priya now helps with Dad, so Sam is told of her');
select is(pg_temp.other('sam', 'party', 'Priya Shah'), 'page',
  'US-PRIVACY-03: nothing ties the account Priya to the page Priya Shah for someone she isn''t connected with');
select is(pg_temp.other('alex', 'party', 'Priya Shah'), 'listed', 'US-CONNECT-02: a connection who is already named is listed');
delete from app.profile_access where profile_id = pg_temp.id('dad') and account_id = pg_temp.acc('priya');

select is(pg_temp.other('alex', 'pie', 'Priya Shah'), 'person', 'US-CONNECT-02: a connection''s page is a person');
update app.accounts set closing_at = now(), closes_after = now() + interval '14 days' where id = pg_temp.acc('priya');
select is((select array_agg(o ->> 'kind') from jsonb_array_elements(pg_temp.seen('alex', 'pie') -> 'others') o), array['page'],
  'US-CONNECT-02: once that account is closing it is only a page');
update app.accounts set closing_at = null, closes_after = null where id = pg_temp.acc('priya');

update app.accounts set closing_at = now(), closes_after = now() + interval '14 days' where id = pg_temp.acc('alex');
select is((select array_agg(p ->> 'name') from jsonb_array_elements(pg_temp.seen('sam', 'lake') -> 'people') p), array['Someone'],
  'US-SELF-07: a closing account shows as Someone');
select is((select array_agg(o ->> 'kind') from jsonb_array_elements(pg_temp.seen('sam', 'lake') -> 'others') o), array['page'],
  'US-SELF-07: and nothing ties its page to that Someone');
update app.accounts set closing_at = null, closes_after = null where id = pg_temp.acc('alex');

-- ---------------------------------------------------------------------------
-- A helper of the viewer's own page
-- ---------------------------------------------------------------------------
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('alex'), pg_temp.acc('sam'), 'manager');
select is(pg_temp.seen('alex', 'alone') -> 'people', '[{"name": "Sam", "pages": [], "helpsYou": true, "readOnly": false}]'::jsonb,
  'US-AUD-07: someone who helps with your own page helps you, and your page is not in the list');
select is(pg_temp.seen('alex', 'lake') -> 'people', '[{"name": "Sam", "pages": ["Dad"], "helpsYou": true, "readOnly": false}]'::jsonb,
  'US-AUD-07: together with the other page they look after');
delete from app.profile_access where profile_id = pg_temp.id('alex') and account_id = pg_temp.acc('sam');

-- ---------------------------------------------------------------------------
-- Shares
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select api.share_story(pg_temp.id('lake'), 'dev@test.local');
select api.share_story(pg_temp.id('lake'), 'rhea@test.local');
reset role;
select is(pg_temp.other('alex', 'lake', 'Rhea Shah'), 'shared', 'US-AUD-03: someone it is shared with is named as shared');
select is(pg_temp.seen('rhea', 'lake'), 'null'::jsonb, 'US-AUD-04: a reader is not told who else can see it');
select pg_temp.as_user('alex');
select ok((select bool_and(i ? 'seenBy') from jsonb_array_elements(api.list_stories(null, null, 'created', 'desc', null, 50) -> 'items') i),
  'US-HOME-04: list_stories carries the audience on every story');
reset role;

-- A memory by a reader: its own people, never the original's readers by share.
select pg_temp.as_user('dev');
select set_config('t.mem', api.add_memory(pg_temp.id('lake'), pg_temp.id('dev'), '', 'I held the towels.', null)::text, true);
reset role;
select is(pg_temp.other('alex', 'mem', 'Dev Shah'), 'person', 'US-MEMORY-01: a memory names whoever told it');
select ok(pg_temp.seen('alex', 'mem') -> 'people' @> '[{"name": "Sam", "readOnly": false}]', 'US-MEMORY-01: and whoever looks after the original''s people');
select ok(pg_temp.seen('alex', 'mem')::text not like '%Rhea%', 'US-MEMORY-01: the original''s readers are not in it, because they can''t read it');
select pg_temp.as_user('alex');
select ok(api.list_memories(pg_temp.id('lake')) -> 0 ? 'seenBy', 'US-HOME-04: list_memories carries the audience');
select ok((select bool_and(r ? 'seenBy') and count(*) > 0 from jsonb_path_query(api.search_stories('rowed', 20), '$.** ? (exists(@.versionCount))') r),
  'US-HOME-04: search_stories carries the audience');
select api.unshare_story(pg_temp.id('lake'), pg_temp.id('rhea'));
reset role;
select is(pg_temp.other('alex', 'lake', 'Rhea Shah'), null, 'US-AUD-03: after unsharing they are gone');

-- A share that belongs to one account (SEC-3) doesn't name the page's helpers.
insert into app.profile_access (profile_id, account_id, role) values
  (pg_temp.id('dev'), pg_temp.acc('alex'), 'manager'), (pg_temp.id('dev'), pg_temp.acc('priya'), 'manager');
select is((select array_agg(p ->> 'name' order by p ->> 'name') from jsonb_array_elements(pg_temp.seen('alex', 'lake') -> 'people') p
  where (p ->> 'readOnly')::boolean), array['Dev', 'Priya'], 'US-AUD-07: a share with a page reaches everyone who looks after it, as readers');
update app.story_audience set account_id = pg_temp.acc('dev') where story_id = pg_temp.id('lake') and profile_id = pg_temp.id('dev');
select is((select array_agg(p ->> 'name') from jsonb_array_elements(pg_temp.seen('alex', 'lake') -> 'people') p
  where (p ->> 'readOnly')::boolean), array['Dev'], 'US-AUD-07: a share bound to one account names only that account, not the page''s other helpers');
delete from app.profile_access where profile_id = pg_temp.id('dev') and account_id in (pg_temp.acc('alex'), pg_temp.acc('priya'));
select is(pg_temp.other('alex', 'lake', 'Dev Shah'), 'shared', 'US-AUD-07: from outside that page it is still only "shared"');

-- ---------------------------------------------------------------------------
-- Deleted stories, strangers, and the helper itself
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select api.delete_story(pg_temp.id('pie'));
select ok(api.get_story(pg_temp.id('pie')) ? 'seenBy', 'US-DELETE-14: a deleted story still has the key');
select is(api.get_story(pg_temp.id('pie')) -> 'seenBy', 'null'::jsonb, 'US-DELETE-14: with nothing in it');
select throws_ok($$ select app.story_seen_by(pg_temp.acc('alex'), pg_temp.id('lake')) $$, '42501', null,
  'US-PRIVACY-04: nobody can ask for another account''s view');
reset role;
select is(app.story_seen_by(pg_temp.acc('priya'), pg_temp.id('lake')), null, 'US-PRIVACY-04: someone outside the story has no view of it');
select is(app.story_seen_by(pg_temp.acc('dev'), pg_temp.id('lake')), null, 'US-AUD-04: nor does a reader');

select * from finish();
rollback;

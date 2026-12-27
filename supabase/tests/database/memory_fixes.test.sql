-- Memory fixes from the 2026-12-12 decision review (access/F1-F4, merge/C2, ux/F1).
--   F1: a reader who loses the original stops learning who it is about through their memory.
--   F2: keeping a story off your page also keeps its memories off it.
--   F3: a memory says it is one, is never shareable, and an invite link to one is refused / neutral.
--   F4: only the current teller's side can change who tells a memory (edit and restore).
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- ---------------------------------------------------------------------------
-- Fixtures: Alex writes about Dad and shares it with Sam; Walter claims Dad as
-- his own profile (Alex stays on as a helper); Dev has an account only.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('cccccccc-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('cccccccc-0000-4000-8000-000000000002', 'walter@test.local', 'authenticated', 'authenticated', now()),
  ('cccccccc-0000-4000-8000-000000000003', 'sam@test.local', 'authenticated', 'authenticated', now()),
  ('cccccccc-0000-4000-8000-000000000004', 'dev@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'cccccccc-0000-4000-8000-000000000001'
    when 'walter' then 'cccccccc-0000-4000-8000-000000000002'
    when 'sam' then 'cccccccc-0000-4000-8000-000000000003'
    when 'dev' then 'cccccccc-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

-- Whether a person (by key) is among a story's people as the caller sees it.
create function pg_temp.has_person(story_k text, person_k text) returns boolean language sql as $$
  select exists (
    select 1 from jsonb_array_elements(api.get_story(current_setting('t.' || story_k)::uuid) -> 'people') p
    where p ->> 'id' = current_setting('t.' || person_k))
$$;
grant execute on function pg_temp.has_person(text, text) to authenticated, anon;

-- Whether a story is on a list: a person's page (page_k = profile key) or Home (page_k = null).
create function pg_temp.listed(page_k text, story_k text) returns boolean language sql as $$
  select exists (
    select 1 from jsonb_array_elements(api.list_stories(
      case when page_k is null then null else current_setting('t.' || page_k)::uuid end) -> 'items') r
    where r ->> 'id' = current_setting('t.' || story_k))
$$;
grant execute on function pg_temp.listed(text, text) to authenticated, anon;

select pg_temp.as_user('sam');
select set_config('t.sam', (api.complete_onboarding('Sam', 'Sam Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('dev');
select api.complete_onboarding('Dev', 'Dev Rivera');
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.story', api.create_story(pg_temp.id('alex'), 'The boat in the flood',
  format('@[Dad](p:%s) rowed us to the church.', pg_temp.id('dad')), '{"from":{"year":1979}}')::text, true);
select api.share_story(pg_temp.id('story'), 'sam@test.local');
select set_config('t.offer', (api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', true) ->> 'id'), true);
reset role;
select pg_temp.as_user('walter');
select set_config('t.walter', (api.complete_onboarding('Walter', null, pg_temp.id('offer')) ->> 'selfProfileId'), true);
reset role;
select is(pg_temp.id('walter'), pg_temp.id('dad'), 'fixture: Walter has Dad as his own profile');

select pg_temp.as_user('sam');
select set_config('t.mem', api.add_memory(pg_temp.id('story'), pg_temp.id('sam'), '',
  'I remember the water on the stairs.', '{"from":{"year":1979}}')::text, true);
select ok(pg_temp.has_person('mem', 'dad'), 'fixture: a reader''s memory is with the original''s people');

-- ---------------------------------------------------------------------------
-- F3: what a memory says about itself, and no sharing
-- ---------------------------------------------------------------------------
select is(api.get_story(pg_temp.id('mem')) -> 'isMemory', 'true'::jsonb, 'a memory says it is one');
select is(api.get_story(pg_temp.id('mem')) ->> 'replyTo', current_setting('t.story'), 'and which story it was added to');
select is(api.get_story(pg_temp.id('mem')) -> 'canShare', 'false'::jsonb, 'its teller is not offered sharing');
select throws_ok($$ select api.create_story_invite(pg_temp.id('mem')) $$, '22023', 'A memory can''t be shared further.',
  'no invite link can be made for a memory');
reset role;
select pg_temp.as_user('alex');
select is(api.get_story(pg_temp.id('story')) -> 'isMemory', 'false'::jsonb, 'an ordinary story is not a memory');
select is(api.get_story(pg_temp.id('story')) -> 'replyTo', 'null'::jsonb, 'and answers no story');
reset role;
-- A link to a memory made before this rule (or by any other path) still gets the neutral sentence.
insert into app.story_invites (story_id, token_hash, created_by)
values (pg_temp.id('mem'), app.invite_hash('memory-link'), 'cccccccc-0000-4000-8000-000000000003');
select pg_temp.as_user('dev');
select throws_ok($$ select api.accept_story_invite('memory-link') $$, '22023', 'This invite link has expired or was already used.',
  'accepting a link to a memory gives the neutral sentence');
select throws_ok($$ select api.get_story(pg_temp.id('mem')) $$, 'P0002', null, 'and opens nothing');
reset role;

-- ---------------------------------------------------------------------------
-- F2: keeping a story off your page keeps its memories off it too
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter');
select ok(pg_temp.listed('walter', 'mem'), 'before: the memory is on Walter''s page');
select api.keep_off_my_page(pg_temp.id('story'), true);
select ok(not pg_temp.listed('walter', 'mem'), 'kept off: the memory leaves Walter''s page');
select ok(not pg_temp.listed('walter', 'story'), 'and so does the story');
select ok(pg_temp.listed(null, 'mem'), 'the memory is still on Walter''s Home');
reset role;
select pg_temp.as_user('alex');
select ok(not pg_temp.listed('dad', 'mem'), 'it is off Walter''s page for his helper too');
select ok(pg_temp.listed('alex', 'story'), 'the story is still on Alex''s page');
reset role;
select pg_temp.as_user('walter');
select api.keep_off_my_page(pg_temp.id('story'), false);
select ok(pg_temp.listed('walter', 'mem'), 'put back: the memory is on Walter''s page again');
reset role;

-- ---------------------------------------------------------------------------
-- F4: only the teller's side changes who tells a memory
-- ---------------------------------------------------------------------------
select pg_temp.as_user('walter');
-- Since 20261213030102_authorship.sql (FN-R4-03) someone outside the teller's
-- side can't change a memory at all, so the refusal comes first from lock_story.
select throws_ok($$ select api.edit_story(pg_temp.id('mem'), pg_temp.id('walter'), '', 'I remember the water.', '{"from":{"year":1979}}') $$,
  '42501', 'Only whoever told this memory can change it.',
  'someone in the original cannot take a reader''s memory as their own');
reset role;
select pg_temp.as_user('sam');
select lives_ok($$ select api.edit_story(pg_temp.id('mem'), pg_temp.id('sam'), '', 'I remember the water on the stairs, and the cold.', '{"from":{"year":1979}}') $$,
  'the memory''s teller can still edit it');
reset role;
-- Alex adds a memory in Dad's words (he helps look after Dad), then tells it himself.
select pg_temp.as_user('alex');
select set_config('t.mem2', api.add_memory(pg_temp.id('story'), pg_temp.id('dad'), '',
  'The water came up to the second step.', '{"from":{"year":1979}}')::text, true);
select lives_ok($$ select api.edit_story(pg_temp.id('mem2'), pg_temp.id('alex'), '', 'The water came up to the second step.', '{"from":{"year":1979}}') $$,
  'the teller''s side can change who tells it');
reset role;
select set_config('t.mem2v1', (select id::text from app.story_versions where story_id = pg_temp.id('mem2') and number = 1), true);
select pg_temp.as_user('walter');
select throws_ok($$ select api.restore_version(pg_temp.id('mem2'), pg_temp.id('mem2v1')) $$,
  '42501', 'Only whoever told this memory can change it.',
  'restoring an older version cannot change the teller from outside the teller''s side either');
reset role;
select pg_temp.as_user('alex');
select lives_ok($$ select api.restore_version(pg_temp.id('mem2'), pg_temp.id('mem2v1')) $$,
  'the teller''s side can restore it');
reset role;

-- ---------------------------------------------------------------------------
-- F1: a reader who is removed from the original stops following its people
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select api.unshare_story(pg_temp.id('story'), pg_temp.id('sam'));
select set_config('t.june', api.create_profile('June Rivera', 'Aunt June')::text, true);
select api.edit_story(pg_temp.id('story'), pg_temp.id('alex'), 'The boat in the flood',
  format('@[Dad](p:%s) and @[Aunt June](p:%s) rowed us to the church.', pg_temp.id('dad'), pg_temp.id('june')),
  '{"from":{"year":1979}}');
reset role;
select pg_temp.as_user('sam');
select ok(not pg_temp.has_person('mem', 'june'), 'someone added to the original later is not shown on the removed reader''s memory');
select ok(not pg_temp.has_person('mem', 'dad'), 'nor is anyone else in the original');
select is(api.get_story(pg_temp.id('mem')) ->> 'body', 'I remember the water on the stairs, and the cold.',
  'the reader can still read their own words');
select is(api.get_story(pg_temp.id('mem')) -> 'replyTo', 'null'::jsonb, 'and is not told which story it was');
reset role;
select is((select array_agg(profile_id) from app.story_people where story_id = pg_temp.id('mem')), array[pg_temp.id('sam')],
  'the memory is with its teller only');

-- Shared again: the memory follows the original again.
select pg_temp.as_user('alex');
select api.share_story(pg_temp.id('story'), 'sam@test.local');
reset role;
select pg_temp.as_user('sam');
select ok(pg_temp.has_person('mem', 'june'), 'shared again, the memory is with the original''s people again');
reset role;

-- Leaving works the same way as being removed.
select pg_temp.as_user('sam');
select api.unshare_story(pg_temp.id('story'), pg_temp.id('sam'));
select ok(not pg_temp.has_person('mem', 'dad'), 'a reader who leaves keeps only their own memory');
reset role;

select * from finish();
rollback;

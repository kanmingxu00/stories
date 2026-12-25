-- Who may change a story or a memory (owner decisions 2026-12-13;
-- migration 20261213030102_authorship.sql).
--   MC-1: a mentioned connection can't make themselves the teller (edit or restore).
--   FN-R4-03: only a memory's writer (its teller's side) edits, deletes, restores or erases it.
--   FN-R4-04: a memory's removal count is its teller side plus the pages it mentions.
--   ACT-R4-02: memories don't count as "having stories" for "That's me".
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('0a0a0a0a-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('0a0a0a0a-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('0a0a0a0a-0000-4000-8000-000000000003', 'dev@test.local', 'authenticated', 'authenticated', now()),
  ('0a0a0a0a-0000-4000-8000-000000000004', 'walter@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then '0a0a0a0a-0000-4000-8000-000000000001'
    when 'priya' then '0a0a0a0a-0000-4000-8000-000000000002'
    when 'dev' then '0a0a0a0a-0000-4000-8000-000000000003'
    when 'walter' then '0a0a0a0a-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Fixtures: Alex and Priya are connected (she accepted his invite link). Alex
-- writes "Lake", told as himself, about Priya and Dad, and shares it with Dev.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('priya');
select set_config('t.priya', (api.complete_onboarding('Priya', 'Priya Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('dev');
select set_config('t.dev', (api.complete_onboarding('Dev', 'Dev Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.kite', api.create_story(pg_temp.id('alex'), 'Kite',
  format('@[Dad](p:%s) flew a kite.', pg_temp.id('dad')), null)::text, true);
select set_config('t.invite', api.create_story_invite(pg_temp.id('kite')), true);
reset role;
select pg_temp.as_user('priya');
select api.accept_story_invite(current_setting('t.invite'));
reset role;
select pg_temp.as_user('alex');
select set_config('t.lake', api.create_story(pg_temp.id('alex'), 'Lake',
  format('@[Priya](p:%s) and @[Dad](p:%s) swam across.', pg_temp.id('priya'), pg_temp.id('dad')), null)::text, true);
select api.share_story(pg_temp.id('lake'), 'dev@test.local');
reset role;
select set_config('t.lake_v1', (select id::text from app.story_versions where story_id = pg_temp.id('lake') and number = 1), true);

-- ---------------------------------------------------------------------------
-- MC-1: only the teller's side changes who tells a story
-- ---------------------------------------------------------------------------
select pg_temp.as_user('priya');
select throws_ok(format($$ select api.edit_story(%L, %L, 'Lake', '@[Alex](p:%s) and @[Dad](p:%s) swam across.', null) $$,
  pg_temp.id('lake'), pg_temp.id('priya'), pg_temp.id('alex'), pg_temp.id('dad')), '42501',
  'Only whoever tells this story, or someone who looks after them, can change who tells it.',
  'a mentioned connection can''t make herself the teller by editing');
select lives_ok(format($$ select api.edit_story(%L, %L, 'Lake', '@[Priya](p:%s) and @[Dad](p:%s) swam across, twice.', null) $$,
  pg_temp.id('lake'), pg_temp.id('alex'), pg_temp.id('priya'), pg_temp.id('dad')),
  'she can still change its words, keeping its teller');
reset role;
-- Alex retells it in Dad's words (version 3).
select pg_temp.as_user('alex');
select lives_ok(format($$ select api.edit_story(%L, %L, 'Lake', '@[Priya](p:%s) and @[my boy](p:%s) swam across.', null) $$,
  pg_temp.id('lake'), pg_temp.id('dad'), pg_temp.id('priya'), pg_temp.id('alex')),
  'the teller''s side can change who tells it');
reset role;
select pg_temp.as_user('priya');
select throws_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('lake'), pg_temp.id('lake_v1')), '42501',
  'Only whoever tells this story, or someone who looks after them, can change who tells it.',
  'restoring an older version can''t change the teller from outside the teller''s side');
select is(api.get_story(pg_temp.id('lake')) -> 'canShare', 'false'::jsonb, 'she still can''t share it');
reset role;
select pg_temp.as_user('alex');
select is(api.get_story(pg_temp.id('lake')) ->> 'tellerProfileId', current_setting('t.dad'), 'the teller is still Dad');
select is(api.get_story(pg_temp.id('lake')) -> 'canShare', 'true'::jsonb, 'and Alex can still share it');
select lives_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('lake'), pg_temp.id('lake_v1')),
  'the teller''s side can restore it');
reset role;

-- ---------------------------------------------------------------------------
-- FN-R4-03: only a memory's writer changes it
-- ---------------------------------------------------------------------------
select pg_temp.as_user('dev');
select set_config('t.mem', api.add_memory(pg_temp.id('lake'), pg_temp.id('dev'), '', 'I held the towels.', null)::text, true);
reset role;
select set_config('t.mem_v1', (select id::text from app.story_versions where story_id = pg_temp.id('mem') and number = 1), true);
select pg_temp.as_user('priya');
select is(api.get_story(pg_temp.id('mem')) ->> 'access', 'coowner', 'fixture: Priya, in the original, is counted in Dev''s memory');
select throws_ok(format($$ select api.edit_story(%L, %L, '', 'Dev never held anything.', null) $$, pg_temp.id('mem'), pg_temp.id('dev')),
  '42501', 'Only whoever told this memory can change it.', 'someone else in the original can''t rewrite it');
select throws_ok(format($$ select api.delete_story(%L) $$, pg_temp.id('mem')),
  '42501', 'Only whoever told this memory can change it.', 'nor delete it');
reset role;
select pg_temp.as_user('alex');
select throws_ok(format($$ select api.edit_story(%L, %L, '', 'Dev never held anything.', null) $$, pg_temp.id('mem'), pg_temp.id('dev')),
  '42501', 'Only whoever told this memory can change it.', 'nor can the original''s writer');
reset role;
select pg_temp.as_user('dev');
select lives_ok(format($$ select api.edit_story(%L, %L, '', 'I held the towels and the thermos.', null) $$, pg_temp.id('mem'), pg_temp.id('dev')),
  'its writer can edit it');
reset role;
select pg_temp.as_user('priya');
select throws_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('mem'), pg_temp.id('mem_v1')),
  '42501', 'Only whoever told this memory can change it.', 'someone else can''t restore an older version');
reset role;
select pg_temp.as_user('dev');
select lives_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('mem'), pg_temp.id('mem_v1')),
  'its writer can restore one');
select lives_ok(format($$ select api.delete_story(%L) $$, pg_temp.id('mem')), 'and delete it');
reset role;
select pg_temp.as_user('priya');
select throws_ok(format($$ select api.restore_version(%L, %L) $$, pg_temp.id('mem'), pg_temp.id('mem_v1')),
  '42501', 'Only whoever told this memory can change it.', 'someone else can''t bring it back');
select is(api.get_story(pg_temp.id('mem')) -> 'canPurge', 'false'::jsonb, 'nor is offered to erase it');
select throws_ok(format($$ select api.purge_story(%L) $$, pg_temp.id('mem')),
  '42501', 'Only whoever told this memory can change it.', 'nor can erase it');
reset role;

-- ---------------------------------------------------------------------------
-- FN-R4-04: a memory's removal count is its teller side plus the pages it mentions
-- ---------------------------------------------------------------------------
select pg_temp.as_user('dev');
select is(api.get_story(pg_temp.id('mem')) -> 'canPurge', 'true'::jsonb,
  'the original has three people, but its writer may erase his own memory');
select lives_ok(format($$ select api.purge_story(%L) $$, pg_temp.id('mem')), 'and does');
select set_config('t.mem2', api.add_memory(pg_temp.id('lake'), pg_temp.id('dev'), '',
  format('@[Priya](p:%s) lent @[Dad](p:%s) my towel.', pg_temp.id('priya'), pg_temp.id('dad')), null)::text, true);
select api.delete_story(pg_temp.id('mem2'));
select is(api.get_story(pg_temp.id('mem2')) -> 'canPurge', 'false'::jsonb,
  'a memory that mentions two others counts three people');
select throws_ok(format($$ select api.purge_story(%L) $$, pg_temp.id('mem2')), '22023',
  'Stories with three or more people need a removal request. Coming soon.', 'and needs a removal request');
reset role;

-- ---------------------------------------------------------------------------
-- ACT-R4-02: memories don't block "That's me"
-- ---------------------------------------------------------------------------
-- Walter reads a story about the page Alex keeps for him and adds a memory.
select pg_temp.as_user('walter');
select set_config('t.walter_old', (api.complete_onboarding('Walter', 'Walter Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('alex');
select set_config('t.boat', api.create_story(pg_temp.id('alex'), 'Boat',
  format('@[Dad](p:%s) fixed the boat.', pg_temp.id('dad')), null)::text, true);
select api.share_story(pg_temp.id('boat'), 'walter@test.local');
select set_config('t.offer', (api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', true) ->> 'id'), true);
reset role;
select pg_temp.as_user('walter');
select set_config('t.wmem', api.add_memory(pg_temp.id('boat'), pg_temp.id('walter_old'), '', 'I held the rope.', null)::text, true);
select is((select (o ->> 'selfHasStories')::boolean from jsonb_array_elements(api.waiting() -> 'offers') o
  where o ->> 'id' = current_setting('t.offer')), false, 'someone whose only stories are memories can still say "That''s me"');
select lives_ok(format($$ select api.respond_offer(%L, true) $$, pg_temp.id('offer')), 'and saying yes works');
reset role;
select is((select self_profile_id from app.accounts where id = '0a0a0a0a-0000-4000-8000-000000000004'), pg_temp.id('dad'),
  'Dad''s page is now Walter''s own');
select pg_temp.as_user('walter');
select lives_ok(format($$ select api.edit_story(%L, %L, '', 'I held the rope, and the bucket.', null) $$,
  pg_temp.id('wmem'), pg_temp.id('walter_old')), 'his memory keeps its teller, and he can still change it');
reset role;

select * from finish();
rollback;

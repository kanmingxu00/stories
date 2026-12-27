-- US-INVITE-06: see and cancel the invite links made for a story.
--   Only links that still work are listed, never with a token; used ones show who joined.
--   The teller's side can cancel; a reader is told no; anyone else gets not_found.
--   A cancelled link then gets the one neutral sentence on accept.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- ---------------------------------------------------------------------------
-- Fixtures: Alex writes about Dad; Sam helps look after Dad; Priya joins with
-- a link and is a reader; Walter is in the story (Dad) but not on the teller's
-- side; Dev has an account only.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000003', 'dev@test.local', 'authenticated', 'authenticated', now()),
  ('dddddddd-0000-4000-8000-000000000004', 'walter@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'dddddddd-0000-4000-8000-000000000001'
    when 'priya' then 'dddddddd-0000-4000-8000-000000000002'
    when 'dev' then 'dddddddd-0000-4000-8000-000000000003'
    when 'walter' then 'dddddddd-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

select pg_temp.as_user('priya');
select api.complete_onboarding('Priya', 'Priya Rivera');
reset role;
select pg_temp.as_user('dev');
select api.complete_onboarding('Dev', 'Dev Rivera');
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.story', api.create_story(pg_temp.id('alex'), 'The kite',
  format('@[Dad](p:%s) built a kite from newspaper.', pg_temp.id('dad')), '{"from":{"year":1981}}')::text, true);
select set_config('t.offer', (api.offer_profile(pg_temp.id('dad'), 'walter@test.local', 'claim', true) ->> 'id'), true);
select set_config('t.used', api.create_story_invite(pg_temp.id('story')), true);
select set_config('t.keep', api.create_story_invite(pg_temp.id('story')), true);
select set_config('t.cancel', api.create_story_invite(pg_temp.id('story')), true);
reset role;
select pg_temp.as_user('walter');
select api.complete_onboarding('Walter', null, pg_temp.id('offer'));
reset role;
select pg_temp.as_user('priya');
select is(api.accept_story_invite(current_setting('t.used')), pg_temp.id('story'), 'fixture: Priya joins with a link');
reset role;

-- One link that ran out, made directly (nothing in the API backdates a link).
insert into app.story_invites (story_id, token_hash, created_by, created_at, expires_at)
values (pg_temp.id('story'), app.invite_hash('old-link'), 'dddddddd-0000-4000-8000-000000000001',
  now() - interval '40 days', now() - interval '10 days');

create function pg_temp.old_link_id() returns uuid language sql security definer as $$
  select id from app.story_invites where token_hash = app.invite_hash('old-link')
$$;
grant execute on function pg_temp.old_link_id() to authenticated, anon;
create function pg_temp.invite_id(token_k text) returns uuid language sql security definer as $$
  select id from app.story_invites where token_hash = app.invite_hash(current_setting('t.' || token_k))
$$;
grant execute on function pg_temp.invite_id(text) to authenticated, anon;

-- ---------------------------------------------------------------------------
-- The list: links that still work, never a token; who joined
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select set_config('t.list', api.story_invites(pg_temp.id('story'))::text, true);
select is(jsonb_array_length(current_setting('t.list')::jsonb -> 'open'), 2,
  'the two unused links are open; the used and the expired ones are not');
select is(
  (select array_agg(x ->> 'id' order by x ->> 'id') from jsonb_array_elements(current_setting('t.list')::jsonb -> 'open') x),
  (select array_agg(i::text order by i::text) from unnest(array[pg_temp.invite_id('keep'), pg_temp.invite_id('cancel')]) i),
  'they are the two links Alex hasn''t sent yet');
select is(
  (select array_agg(distinct k order by k) from jsonb_array_elements(current_setting('t.list')::jsonb -> 'open') x, jsonb_object_keys(x) k),
  array['createdAt', 'createdByName', 'expiresAt', 'id'],
  'each open link says when it was made, until when it works, and who made it');
select is(current_setting('t.list')::jsonb -> 'open' -> 0 ->> 'createdByName', 'Alex', 'made by Alex');
select ok(position(current_setting('t.keep') in current_setting('t.list')) = 0
  and position(current_setting('t.cancel') in current_setting('t.list')) = 0
  and position(encode(sha256(convert_to(current_setting('t.keep'), 'UTF8')), 'hex') in current_setting('t.list')) = 0,
  'neither a token nor its hash is ever returned');
select is(current_setting('t.list')::jsonb -> 'joined' -> 0 ->> 'acceptedByName', 'Priya', 'whoever joined with a link is named');
select is(jsonb_array_length(current_setting('t.list')::jsonb -> 'joined'), 1, 'once');
select ok((current_setting('t.list')::jsonb -> 'joined' -> 0) ? 'acceptedAt', 'with when they joined');
reset role;

-- Someone who joined more than 30 days ago is no longer listed.
update app.story_invites set accepted_at = now() - interval '31 days' where id = pg_temp.invite_id('used');
select pg_temp.as_user('alex');
select is(jsonb_array_length(api.story_invites(pg_temp.id('story')) -> 'joined'), 0, 'a join older than 30 days drops off');
reset role;
update app.story_invites set accepted_at = now() where id = pg_temp.invite_id('used');

-- ---------------------------------------------------------------------------
-- Who may list and cancel
-- ---------------------------------------------------------------------------
select pg_temp.as_user('priya');
select throws_ok($$ select api.story_invites(pg_temp.id('story')) $$, '42501', 'Only the people in a story can change it.',
  'a reader can''t list the links');
select throws_ok($$ select api.revoke_story_invite(pg_temp.invite_id('keep')) $$, '42501', 'Only the people in a story can change it.',
  'a reader can''t cancel a link');
reset role;
select pg_temp.as_user('walter');
select throws_ok($$ select api.story_invites(pg_temp.id('story')) $$, '42501', 'Only the teller''s side can share this story.',
  'someone the story is about, but not its teller''s side, can''t list the links');
select throws_ok($$ select api.revoke_story_invite(pg_temp.invite_id('keep')) $$, '42501', 'Only the teller''s side can share this story.',
  'or cancel one');
reset role;
select pg_temp.as_user('dev');
select throws_ok($$ select api.story_invites(pg_temp.id('story')) $$, 'P0002', 'This story isn''t available.',
  'a stranger gets not_found for the list');
select throws_ok($$ select api.revoke_story_invite(pg_temp.invite_id('keep')) $$, 'P0002', 'This link isn''t available.',
  'and for a real link');
select throws_ok($$ select api.revoke_story_invite(gen_random_uuid()) $$, 'P0002', 'This link isn''t available.',
  'exactly as for a link that never existed');
reset role;

-- ---------------------------------------------------------------------------
-- Cancelling
-- ---------------------------------------------------------------------------
select pg_temp.as_user('alex');
select is(api.revoke_story_invite(pg_temp.invite_id('cancel')), null, 'the teller''s side cancels a link');
select is(api.revoke_story_invite(pg_temp.invite_id('cancel')), 'This link was already cancelled.', 'cancelling twice changes nothing');
select is(api.revoke_story_invite(pg_temp.invite_id('used')), 'Someone already used this link, so there was nothing to cancel.',
  'a used link is left as it is, with a plain sentence');
select is(api.revoke_story_invite(pg_temp.old_link_id()),
  'This link had already stopped working.', 'an expired link is left as it is, with a plain sentence');
select is(
  (select array_agg(x ->> 'id') from jsonb_array_elements(api.story_invites(pg_temp.id('story')) -> 'open') x),
  array[pg_temp.invite_id('keep')::text], 'the cancelled link leaves the list');
reset role;
select ok((select revoked from app.story_invites where id = pg_temp.invite_id('cancel')), 'it is marked cancelled');
select ok(not (select revoked from app.story_invites where id = pg_temp.invite_id('used')), 'the used one is untouched');
select is((select count(*)::int from app.audit_events where action = 'story.invite_revoked' and story_id = pg_temp.id('story')), 1,
  'one cancellation is recorded');

select pg_temp.as_user('dev');
select throws_ok($$ select api.accept_story_invite(current_setting('t.cancel')) $$, '22023', 'This invite link has expired or was already used.',
  'a cancelled link gets the one neutral sentence');
select is(api.accept_story_invite(current_setting('t.keep')), pg_temp.id('story'), 'the other link still works');
reset role;

select * from finish();
rollback;

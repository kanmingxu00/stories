-- Permission matrix tests (docs/permissions.md). Run: npm run test:db
-- Each test acts as a real client role (anon / authenticated) with JWT claims.
begin;
create extension if not exists pgtap with schema extensions;
select plan(126);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'owner@test.local', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'manager@test.local', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'stranger@test.local', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'newbie@test.local', 'authenticated', 'authenticated');

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'owner' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'manager' then 'aaaaaaaa-0000-4000-8000-000000000002'
    when 'stranger' then 'aaaaaaaa-0000-4000-8000-000000000003'
    when 'newbie' then 'aaaaaaaa-0000-4000-8000-000000000004' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

-- t.* settings carry ids between statements (readable by any role).
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;
create function pg_temp.tok(display text, k text) returns text language sql as $$
  select format('@[%s](p:%s)', display, current_setting('t.' || k))
$$;
grant execute on function pg_temp.tok(text, text) to authenticated, anon;

select pg_temp.as_user('manager');
select api.complete_onboarding('Manager', 'Manager Self');
reset role;
select pg_temp.as_user('stranger');
select set_config('t.stranger_self', (api.complete_onboarding('Stranger', 'Stranger Self') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_user('owner');
select set_config('t.me', (api.complete_onboarding('Owner', 'Owner Self') ->> 'selfProfileId'), true);
select set_config('t.dad', api.create_profile('Walter', 'Dad')::text, true);
select set_config('t.grandma', api.create_profile('June', 'Grandma')::text, true);
select api.grant_manager(pg_temp.id('dad'), 'manager@test.local');
select set_config('t.story', api.create_story(pg_temp.id('me'), 'Fishing',
  pg_temp.tok('Dad', 'dad') || ' took me fishing.', '{"from":{"year":2003}}')::text, true);
reset role;

-- ---------------------------------------------------------------------------
-- Surface: only the API is reachable, and only when signed in
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select api.list_profiles() $$, '42501', null, 'anon cannot call the API');
reset role;
select pg_temp.as_user('owner');
select throws_ok($$ select * from app.stories $$, '42501', null, 'clients cannot read tables directly');
select throws_ok($$ insert into app.story_versions (story_id, number, kind) values (pg_temp.id('story'), 9, 'deleted') $$,
  '42501', null, 'clients cannot write versions directly');
select throws_ok($$ select app.role_for(auth.uid(), pg_temp.id('dad')) $$, '42501', null, 'internal helpers are not callable');
reset role;
select pg_temp.as_user('newbie');
select throws_ok($$ select api.list_profiles() $$, '42501', 'Finish setting up your account first.', 'must onboard first');
select ok(api.me() is null, 'me() is null before onboarding');
reset role;

-- ---------------------------------------------------------------------------
-- Profiles and access
-- ---------------------------------------------------------------------------
select is((select count(*)::int from app.profile_access where profile_id = pg_temp.id('dad') and role = 'owner'), 1, 'exactly one owner');
select pg_temp.as_user('owner');
select is(api.get_profile(pg_temp.id('dad')) ->> 'role', 'owner', 'creator owns ghost profile');
select is((api.get_profile(pg_temp.id('dad')) ->> 'isGhost')::boolean, true, 'profile without an account is a ghost');
reset role;
select pg_temp.as_user('manager');
select is(api.get_profile(pg_temp.id('dad')) ->> 'role', 'manager', 'manager sees role');
select throws_ok($$ select api.grant_manager(pg_temp.id('dad'), 'stranger@test.local') $$, '42501', null, 'manager cannot add managers');
select throws_ok($$ select api.transfer_ownership(pg_temp.id('dad'), null, 'manager@test.local') $$, '42501', null, 'manager cannot transfer');
select throws_ok($$ select api.revoke_manager(pg_temp.id('dad'), 'aaaaaaaa-0000-4000-8000-000000000001') $$, '42501', null, 'owner cannot be removed');
select is(api.get_profile(pg_temp.id('dad')) -> 'label', 'null'::jsonb, 'labels are private to their account');
reset role;
select pg_temp.as_user('stranger');
select throws_ok($$ select api.get_profile(pg_temp.id('dad')) $$, 'P0002', null, 'stranger cannot see profile');
select throws_ok($$ select api.update_profile(pg_temp.id('dad'), 'X', '') $$, '42501', null, 'stranger cannot edit profile');
select throws_ok($$ select api.set_label(pg_temp.id('dad'), 'Pop') $$, '42501', null, 'stranger cannot label profile');
reset role;

-- ---------------------------------------------------------------------------
-- Story rules
-- ---------------------------------------------------------------------------
select pg_temp.as_user('owner');
select throws_ok($$ select api.create_story(pg_temp.id('me'), '', 'About ' || pg_temp.tok('me', 'me'), '{"from":{"year":2000}}') $$,
  '22023', null, 'must mention someone other than the teller');
select throws_ok($$ select api.create_story(pg_temp.id('me'), '', 'No mentions', '{"from":{"year":2000}}') $$,
  '22023', null, 'must mention someone at all');
select throws_ok($$ select api.create_story(pg_temp.id('me'), '', pg_temp.tok('X', 'stranger_self'), '{"from":{"year":2000}}') $$,
  '42501', null, 'cannot mention a profile you cannot see');
select throws_ok($$ select api.create_story(pg_temp.id('stranger_self'), '', pg_temp.tok('Dad', 'dad'), '{"from":{"year":2000}}') $$,
  '42501', null, 'cannot tell as someone you do not manage');
select throws_ok($$ select api.create_story(pg_temp.id('me'), '', pg_temp.tok('Dad', 'dad'), '{"from":{"year":2999}}') $$,
  '22023', null, 'occurred date cannot be in the future');
select throws_ok($$ select api.create_story(pg_temp.id('me'), '', pg_temp.tok('Dad', 'dad'), '{"from":{"year":2001,"month":2,"day":29}}') $$,
  '22023', null, 'occurred date must be a real day');
reset role;

select pg_temp.as_user('manager');
select throws_ok($$ select api.create_story(pg_temp.id('dad'), 'Grandma', pg_temp.tok('Mom', 'grandma') || ' baked.', '{"from":{"year":1962}}') $$,
  '42501', null, 'manager can tell as Dad but cannot mention a profile they do not manage');
reset role;
select pg_temp.as_user('manager');
select lives_ok($$ select api.edit_story(pg_temp.id('story'), pg_temp.id('me'), 'Fishing trip', pg_temp.tok('Dad', 'dad') || ' took me fishing.', '{"from":{"year":2003}}') $$,
  'co-owner can edit, keeping a teller they could not choose');
select throws_ok($$ select api.edit_story(pg_temp.id('story'), pg_temp.id('grandma'), 'x', pg_temp.tok('Dad', 'dad'), '{"from":{"year":2003}}') $$,
  '42501', null, 'co-owner cannot switch teller to someone they do not manage');
select is(jsonb_array_length(api.story_history(pg_temp.id('story'))), 2, 'edit appended a version');
reset role;
select is((select title from app.story_versions where story_id = pg_temp.id('story') and number = 1), 'Fishing', 'version 1 unchanged');

select pg_temp.as_user('stranger');
select throws_ok($$ select api.get_story(pg_temp.id('story')) $$, 'P0002', null, 'stranger cannot see story');
select throws_ok($$ select api.delete_story(pg_temp.id('story')) $$, 'P0002', null, 'stranger cannot delete story');
select is(jsonb_array_length(api.list_stories() -> 'items'), 0, 'stranger feed is empty');
reset role;

-- Delete / restore / purge
select pg_temp.as_user('owner');
select throws_ok($$ select api.purge_story(pg_temp.id('story')) $$, '22023', null, 'purge requires delete first');
select api.delete_story(pg_temp.id('story'));
select is((api.get_story(pg_temp.id('story')) ->> 'isDeleted')::boolean, true, 'deleted story still visible to owners/managers');
select throws_ok($$ select api.edit_story(pg_temp.id('story'), pg_temp.id('me'), 'x', pg_temp.tok('Dad', 'dad'), '{"from":{"year":2003}}') $$,
  '22023', null, 'cannot edit a deleted story');
select api.restore_version(pg_temp.id('story'), (api.story_history(pg_temp.id('story')) -> -1 ->> 'id')::uuid);
select is((api.get_story(pg_temp.id('story')) ->> 'title'), 'Fishing', 'restore brings back version 1 as a new version');
select api.delete_story(pg_temp.id('story'));
reset role;
select pg_temp.as_user('manager');
select lives_ok($$ select api.purge_story(pg_temp.id('story')) $$, 'co-owner can permanently delete after delete');
reset role;
select is((select count(*)::int from app.story_versions where story_id = pg_temp.id('story')), 0, 'purge erases every version');
select is((select count(*)::int from app.audit_events where story_id = pg_temp.id('story') and action = 'story.purged'), 1, 'purge is audited');

-- ---------------------------------------------------------------------------
-- Transfer and revocation
-- ---------------------------------------------------------------------------
select pg_temp.as_user('owner');
select api.transfer_ownership(pg_temp.id('dad'), null, 'manager@test.local');
select throws_ok($$ select api.get_profile(pg_temp.id('dad')) $$, 'P0002', null, 'former owner loses access');
select is(api.get_profile(pg_temp.id('grandma')) ->> 'role', 'owner', 'other ghosts are untouched by a transfer');
reset role;
select pg_temp.as_user('manager');
select is(api.get_profile(pg_temp.id('dad')) ->> 'role', 'owner', 'new owner owns');
select lives_ok($$ select api.transfer_ownership(pg_temp.id('dad'), 'aaaaaaaa-0000-4000-8000-000000000001') $$, 'new owner can hand it back');
reset role;

-- An offer ends when the owner changes, and an ended offer can never be accepted.
select pg_temp.as_user('owner');
select set_config('t.offer', (api.offer_profile(pg_temp.id('grandma'), 'stranger@test.local', 'owner', true) ->> 'id'), true);
select api.transfer_ownership(pg_temp.id('grandma'), 'aaaaaaaa-0000-4000-8000-000000000002');
reset role;
select is((select status from app.profile_offers where id = pg_temp.id('offer')), 'cancelled', 'a transfer ends the pending offer');
select is((select count(*)::int from app.audit_events where profile_id = pg_temp.id('grandma') and action = 'profile.offer_cancelled'), 1,
  'the ended offer is audited');
select pg_temp.as_user('manager');
select is(api.get_profile(pg_temp.id('grandma')) -> 'pendingOffer', 'null'::jsonb, 'the new owner does not see the old owner''s offer');
select api.transfer_ownership(pg_temp.id('grandma'), 'aaaaaaaa-0000-4000-8000-000000000001');
reset role;
select pg_temp.as_user('stranger');
select is(jsonb_array_length(api.waiting() -> 'offers'), 0, 'an ended offer is not waiting for anyone');
select throws_ok($$ select api.respond_offer(pg_temp.id('offer'), true) $$, '22023', 'This offer has ended.',
  'an ended offer cannot be accepted, even after the profile returns to its sender');
reset role;
select is((select account_id from app.profile_access where profile_id = pg_temp.id('grandma') and role = 'owner'),
  'aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'ownership is unchanged by the refused accept');

-- ---------------------------------------------------------------------------
-- US-MEMORIAL-01: only the owner sets or clears the passed-away marker, and a
-- remembered profile can't be claimed
-- ---------------------------------------------------------------------------
select pg_temp.as_user('owner');
select set_config('t.ray', api.create_profile('Ray Rivera', 'Grandpa')::text, true);
select api.grant_manager(pg_temp.id('ray'), 'manager@test.local');
select set_config('t.rayoffer', (api.offer_profile(pg_temp.id('ray'), 'stranger@test.local', 'claim', true) ->> 'id'), true);
reset role;
select pg_temp.as_user('manager');
select throws_ok($$ select api.set_remembered(pg_temp.id('ray'), true, null) $$, '42501', null, 'a manager cannot set the marker');
reset role;
select pg_temp.as_user('stranger');
select throws_ok($$ select api.set_remembered(pg_temp.id('ray'), true, null) $$, 'P0002', null, 'someone who cannot see them cannot set the marker');
select throws_ok($$ select api.is_remembered(pg_temp.id('ray')) $$, 'P0002', null, 'someone who cannot see them is not told');
reset role;
select pg_temp.as_user('owner');
select throws_ok($$ select api.set_remembered(pg_temp.id('ray'), true, 9999) $$, '22023', null, 'the year cannot be in the future');
select throws_ok($$ select api.set_remembered(pg_temp.id('me'), true, null) $$, '22023', null, 'a profile someone has as their own is not marked here');
select lives_ok($$ select api.set_remembered(pg_temp.id('ray'), true, 1999) $$, 'the owner can mark someone as passed away');
select is(api.get_profile(pg_temp.id('ray')) -> 'isRemembered', 'true'::jsonb, 'the profile shows as remembered');
select is((api.get_profile(pg_temp.id('ray')) ->> 'passedYear')::int, 1999, 'with the year, when given');
select throws_ok($$ select api.offer_profile(pg_temp.id('ray'), 'stranger@test.local', 'claim', true) $$, '22023', null,
  'a remembered profile cannot be offered as someone''s own');
reset role;
select is((select status from app.profile_offers where id = pg_temp.id('rayoffer')), 'cancelled', 'marking ends a pending "this is you" offer');
select throws_ok($$ update app.accounts set self_profile_id = pg_temp.id('ray') where id = 'aaaaaaaa-0000-4000-8000-000000000003' $$,
  '22023', null, 'no account can take a remembered profile as its own');
select pg_temp.as_user('manager');
select is(api.get_profile(pg_temp.id('ray')) -> 'isRemembered', 'true'::jsonb, 'a manager sees the marker');
select throws_ok($$ select api.set_remembered(pg_temp.id('ray'), false, null) $$, '42501', null, 'a manager cannot clear the marker');
reset role;
select pg_temp.as_user('owner');
select lives_ok($$ select api.set_remembered(pg_temp.id('ray'), false, null) $$, 'the owner can take the marker off');
select is(api.get_profile(pg_temp.id('ray')) -> 'passedYear', 'null'::jsonb, 'taking it off clears the year');
reset role;
select is((select count(*)::int from app.audit_events where profile_id = pg_temp.id('ray')
  and action in ('profile.remembered', 'profile.remembered_cleared')), 2, 'setting and clearing are audited');

-- ---------------------------------------------------------------------------
-- FN-R2-01 / US-NOTIF-02: an answer names the person, with only the name the
-- asker saw when asking. ACT-R2-01 / US-CLAIM-06: a refused offer is told
-- only to the owner who sent it. FN-R2-06: marking someone remembered audits
-- each request it closes.
-- ---------------------------------------------------------------------------
select pg_temp.as_user('owner');
select set_config('t.rosa', api.create_profile('Priya Rivera', 'Aunt Priya')::text, true);
select set_config('t.lou', api.create_profile('Dev Rivera', 'Uncle Dev')::text, true);
select api.grant_manager(pg_temp.id('rosa'), 'manager@test.local');
select set_config('t.picnic', api.create_story(pg_temp.id('me'), 'Picnic',
  pg_temp.tok('Aunt Priya', 'rosa') || ' and ' || pg_temp.tok('Uncle Dev', 'lou') || ' brought pie.', '{"from":{"year":1999}}')::text, true);
select api.share_story(pg_temp.id('picnic'), 'stranger@test.local');
reset role;

select pg_temp.as_user('stranger');
select set_config('t.rosareq', api.request_profile(pg_temp.id('rosa'), 'manage')::text, true);
select is((select r ->> 'profileName' from jsonb_array_elements(api.waiting() -> 'myRequests') r
  where r ->> 'id' = current_setting('t.rosareq')), 'Priya Rivera', 'the asker''s request carries the name they saw, not the owner''s own name for her');
reset role;
select pg_temp.as_user('manager');
select is((select count(*)::int from jsonb_array_elements(api.waiting() -> 'myRequests') r
  where r ->> 'id' = current_setting('t.rosareq')), 0, 'someone else''s request is not in my requests');
reset role;
select pg_temp.as_user('owner');
select api.update_profile(pg_temp.id('rosa'), 'Priya Maria Rivera', '');
select api.respond_request(pg_temp.id('rosareq'), false);
reset role;
select pg_temp.as_user('stranger');
select is((select r ->> 'profileName' from jsonb_array_elements(api.waiting() -> 'myRequests') r
  where r ->> 'id' = current_setting('t.rosareq')), 'Priya Rivera', 'a declined answer names her, and a later rename does not reach the asker');
select is((select r ->> 'status' from jsonb_array_elements(api.waiting() -> 'myRequests') r
  where r ->> 'id' = current_setting('t.rosareq')), 'declined', 'the asker sees the answer');
reset role;

-- A refused offer, told to its sender only.
select pg_temp.as_user('owner');
select set_config('t.rosaoffer', (api.offer_profile(pg_temp.id('rosa'), 'stranger@test.local', 'owner', true) ->> 'id'), true);
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer', 'null'::jsonb, 'nothing to tell while the offer is waiting');
reset role;
select pg_temp.as_user('stranger');
select api.respond_offer(pg_temp.id('rosaoffer'), false);
reset role;
select pg_temp.as_user('owner');
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer' ->> 'who', 'stranger@test.local', 'the sender is told who said no thanks, by the email they used');
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer' ->> 'kind', 'owner', 'and to what');
reset role;
select pg_temp.as_user('manager');
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer', 'null'::jsonb, 'a manager is not told about the owner''s offer');
reset role;
select pg_temp.as_user('owner');
select set_config('t.rosaoffer2', (api.offer_profile(pg_temp.id('rosa'), 'newbie@test.local', 'owner', true) ->> 'id'), true);
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer', 'null'::jsonb, 'a new offer clears the old answer');
select api.cancel_offer(pg_temp.id('rosaoffer2'));
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer', 'null'::jsonb, 'a cancelled offer is not a refusal');
reset role;
update app.profile_offers set decided_at = now() - interval '31 days' where id = pg_temp.id('rosaoffer');
update app.profile_offers set created_at = now() - interval '40 days' where id = pg_temp.id('rosaoffer2');
update app.profile_offers set created_at = now() - interval '39 days' where id = pg_temp.id('rosaoffer');
select pg_temp.as_user('owner');
select is(api.get_profile(pg_temp.id('rosa')) -> 'lastOfferAnswer', 'null'::jsonb, 'a refusal is told for 30 days, then let go');
reset role;

-- Marking someone remembered closes "this is me" requests, each audited.
select pg_temp.as_user('stranger');
select set_config('t.loureq', api.request_profile(pg_temp.id('lou'), 'claim')::text, true);
reset role;
select pg_temp.as_user('owner');
select api.set_remembered(pg_temp.id('lou'), true, null);
reset role;
select is((select status from app.profile_requests where id = pg_temp.id('loureq')), 'declined', 'marking closes the pending "this is me" request');
select is((select count(*)::int from app.audit_events where profile_id = pg_temp.id('lou') and action = 'profile.request_declined'
  and target_account_id = 'aaaaaaaa-0000-4000-8000-000000000003'), 1, 'each closed request is audited, naming the asker');
select is((select actor_id from app.audit_events where profile_id = pg_temp.id('lou') and action = 'profile.request_declined'),
  'aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'by the owner who marked them');
select is((select count(*)::int from app.audit_events where profile_id = pg_temp.id('lou') and action = 'profile.offer_cancelled'), 0,
  'no offer audit when there was no offer to end');
select pg_temp.as_user('stranger');
select is((select r ->> 'profileName' from jsonb_array_elements(api.waiting() -> 'myRequests') r
  where r ->> 'id' = current_setting('t.loureq')), 'Dev Rivera', 'the closed request still names him for the asker');
reset role;

-- ---------------------------------------------------------------------------
-- RD-04: story search finds only stories the caller can read, never deleted
-- ones, matches the query literally, and needs at least 2 characters.
-- ---------------------------------------------------------------------------
create function pg_temp.found(q text, k text) returns boolean language sql as $$
  select exists (select 1 from jsonb_array_elements(api.search_stories(q)) r where r ->> 'id' = current_setting('t.' || k))
$$;
grant execute on function pg_temp.found(text, text) to authenticated, anon;

select pg_temp.as_user('owner');
select set_config('t.lakeday', api.create_story(pg_temp.id('me'), 'Lake day',
  pg_temp.tok('Aunt Priya', 'rosa') || ' caught 100% of the fish_in the cooler.', '{"from":{"year":1994}}')::text, true);
select set_config('t.lakegone', api.create_story(pg_temp.id('me'), 'Lake again',
  pg_temp.tok('Aunt Priya', 'rosa') || ' rowed to the far shore.', '{"from":{"year":1995}}')::text, true);
select api.delete_story(pg_temp.id('lakegone'));
select set_config('t.pie', api.create_story(pg_temp.id('me'), 'Pie contest',
  pg_temp.tok('Aunt Priya', 'rosa') || ' won with a rhubarb pie.', '{"from":{"year":2001}}')::text, true);
select api.share_story(pg_temp.id('pie'), 'stranger@test.local');
select ok(pg_temp.found('LAKE DAY', 'lakeday'), 'search matches a title, ignoring case');
select ok(pg_temp.found('cooler', 'lakeday'), 'search matches a word in the text');
select ok(not pg_temp.found('lake', 'lakegone'), 'a deleted story is never found');
select ok(not pg_temp.found('far shore', 'lakegone'), 'not even by its old text');
select ok(pg_temp.found('100%', 'lakeday'), 'a literal % still matches itself');
select ok(not pg_temp.found('1%f', 'lakeday'), '% is not a wildcard');
select ok(pg_temp.found('fish_in', 'lakeday'), 'a literal _ still matches itself');
select ok(not pg_temp.found('f_sh', 'lakeday'), '_ is not a wildcard');
select is(api.search_stories('l'), '[]'::jsonb, 'one character returns nothing');
select is(api.search_stories('   '), '[]'::jsonb, 'blank returns nothing');
select is(api.search_stories(null), '[]'::jsonb, 'null returns nothing');
reset role;
select pg_temp.as_user('manager');
select ok(pg_temp.found('cooler', 'lakeday'), 'a manager of someone in the story finds it');
reset role;
select pg_temp.as_user('stranger');
select ok(not pg_temp.found('cooler', 'lakeday'), 'a stranger does not find a story they cannot read');
select ok(pg_temp.found('rhubarb', 'pie'), 'a reader finds a story shared with them');
select is((select count(*)::int from jsonb_array_elements(api.search_stories('lake'))), 0, 'a stranger finds nothing about the lake');
reset role;
select pg_temp.as_user('newbie');
select throws_ok($$ select api.search_stories('lake') $$, '42501', 'Finish setting up your account first.', 'search needs an account');
reset role;
set local role anon;
select throws_ok($$ select api.search_stories('lake') $$, '42501', null, 'anon cannot search');
reset role;

-- ---------------------------------------------------------------------------
-- Single-story invite links (ACT-01, ACT-02, ACT-10; decision B1/B2/B3)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000011', 'priya@test.local', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-4000-8000-000000000012', 'dev@test.local', 'authenticated', 'authenticated');
create function pg_temp.as_sub(sub text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', sub, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_sub(text) to authenticated, anon;
create function pg_temp.s(k text) returns text language sql as $$ select current_setting('t.' || k) $$;
grant execute on function pg_temp.s(text) to authenticated, anon;
select pg_temp.as_sub('aaaaaaaa-0000-4000-8000-000000000011');
select set_config('t.priya_self', (api.complete_onboarding('Priya', 'Priya Rivera') ->> 'selfProfileId'), true);
reset role;
select pg_temp.as_sub('aaaaaaaa-0000-4000-8000-000000000012');
select api.complete_onboarding('Dev', 'Dev Rivera');
reset role;

select pg_temp.as_user('owner');
select set_config('t.kite', api.create_story(pg_temp.id('me'), 'The kite',
  pg_temp.tok('Dad', 'dad') || ' built a kite from newspaper.', '{"from":{"year":1999}}')::text, true);
select set_config('t.inv1', api.create_story_invite(pg_temp.id('kite')), true);
select is(char_length(pg_temp.s('inv1')), 64, 'the teller''s side can make an invite link');
select set_config('t.inv2', api.create_story_invite(pg_temp.id('kite')), true);
select set_config('t.inv3', api.create_story_invite(pg_temp.id('kite')), true);
select set_config('t.inv_own', api.create_story_invite(pg_temp.id('kite')), true);
select set_config('t.gone', api.create_story(pg_temp.id('me'), 'Gone',
  pg_temp.tok('Dad', 'dad') || ' sold the boat.', '{"from":{"year":2000}}')::text, true);
select set_config('t.inv_gone', api.create_story_invite(pg_temp.id('gone')), true);
select api.delete_story(pg_temp.id('gone'));
select throws_ok($$ select api.create_story_invite(pg_temp.id('gone')) $$, '22023', 'Restore this story before sharing it.',
  'no invite link for a deleted story');
select is(api.accept_story_invite(pg_temp.s('inv_own')), pg_temp.id('kite'), 'opening your own link just opens the story');
reset role;
select ok((select accepted_at is null from app.story_invites where token_hash = app.invite_hash(pg_temp.s('inv_own'))),
  'opening your own link does not spend it');
select is((select count(*)::int from app.story_invites where token_hash = encode(sha256(convert_to(pg_temp.s('inv1'), 'UTF8')), 'hex')), 1,
  'the token is stored as its sha256 hash');
select is((select count(*)::int from app.story_invites where token_hash = pg_temp.s('inv1')), 0, 'the token itself is never stored');

select pg_temp.as_user('manager');
select throws_ok($$ select api.create_story_invite(pg_temp.id('kite')) $$, '42501', 'Only the teller''s side can share this story.',
  'someone in the story but not on the teller''s side cannot make a link');
reset role;
select pg_temp.as_user('stranger');
select throws_ok($$ select api.create_story_invite(pg_temp.id('kite')) $$, 'P0002', 'This story isn''t available.',
  'a stranger cannot make a link, and learns nothing');
reset role;
set local role anon;
select throws_ok($$ select api.create_story_invite(pg_temp.id('kite')) $$, '42501', null, 'anon cannot make a link');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('inv1')) $$, '42501', null, 'anon cannot accept a link');
reset role;
select pg_temp.as_user('newbie');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('inv1')) $$, '42501', 'Finish setting up your account first.',
  'accepting needs a finished account');
reset role;

select pg_temp.as_sub('aaaaaaaa-0000-4000-8000-000000000011');
select throws_ok($$ select api.get_story(pg_temp.id('kite')) $$, 'P0002', null, 'before accepting, the story is not readable');
select is(api.accept_story_invite(pg_temp.s('inv1')), pg_temp.id('kite'), 'accepting returns the story');
select is(api.get_story(pg_temp.id('kite')) ->> 'access', 'reader', 'accepting makes them a reader');
select is(api.get_story(pg_temp.id('kite')) ->> 'sharedByName', 'Owner', 'shared by the person who made the link');
select throws_ok($$ select api.get_story(pg_temp.id('story')) $$, 'P0002', null, 'accepting opens no other story');
select is((select count(*)::int from jsonb_array_elements(api.list_profiles())), 1, 'accepting opens no one''s page');
select is(api.list_connections() -> 0 ->> 'displayName', 'Owner', 'accepting connects them with the person who sent it');
reset role;
select is((select added_by from app.story_audience where story_id = pg_temp.id('kite') and profile_id = pg_temp.id('priya_self')),
  'aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'the reader was added by the person who made the link');
select ok((select accepted_by = 'aaaaaaaa-0000-4000-8000-000000000011' and accepted_at is not null
  from app.story_invites where token_hash = app.invite_hash(pg_temp.s('inv1'))), 'the link is marked used');
select pg_temp.as_user('owner');
select is(api.list_connections() -> 0 ->> 'displayName', 'Priya', 'the sender sees the connection too');
reset role;

update app.story_invites set expires_at = now() - interval '1 minute' where token_hash = app.invite_hash(pg_temp.s('inv2'));
update app.story_invites set revoked = true where token_hash = app.invite_hash(pg_temp.s('inv3'));
select pg_temp.as_sub('aaaaaaaa-0000-4000-8000-000000000012');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('inv1')) $$, '22023', 'This invite link has expired or was already used.',
  'a used link is refused');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('inv2')) $$, '22023', 'This invite link has expired or was already used.',
  'an expired link is refused the same way');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('inv3')) $$, '22023', 'This invite link has expired or was already used.',
  'a revoked link is refused the same way');
select throws_ok($$ select api.accept_story_invite('not-a-real-link') $$, '22023', 'This invite link has expired or was already used.',
  'a made-up link is refused the same way');
select throws_ok($$ select api.accept_story_invite(pg_temp.s('inv_gone')) $$, '22023', 'This invite link has expired or was already used.',
  'a deleted story cannot be joined');
select throws_ok($$ select api.get_story(pg_temp.id('gone')) $$, 'P0002', null, 'and stays unreadable');
select throws_ok($$ select api.get_story(pg_temp.id('kite')) $$, 'P0002', null, 'refused links open nothing');
select is(api.list_connections(), '[]'::jsonb, 'refused links connect no one');
reset role;

select * from finish();
rollback;

-- FN-R2-06: marking someone remembered closes "this is me" requests as
-- closed, not refused, and keeps the audit rows. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'bbbbbbbb-0000-4000-8000-000000000001'
    when 'priya' then 'bbbbbbbb-0000-4000-8000-000000000002' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;
create function pg_temp.mine(k text) returns jsonb language sql as $$
  select r from jsonb_array_elements(api.waiting() -> 'myRequests') r where r ->> 'id' = current_setting('t.' || k)
$$;
grant execute on function pg_temp.mine(text) to authenticated;

select pg_temp.as_user('priya');
select api.complete_onboarding('Priya', 'Priya Self');
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex_self', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.june', api.create_profile('June Rivera', 'Grandma')::text, true);
select set_config('t.ray', api.create_profile('Ray Rivera', 'Uncle Ray')::text, true);
select set_config('t.story', api.create_story(pg_temp.id('alex_self'), 'Pie',
  format('@[Grandma](p:%s) and @[Uncle Ray](p:%s) made pie.', pg_temp.id('june'), pg_temp.id('ray')),
  '{"from":{"year":1999}}')::text, true);
select api.share_story(pg_temp.id('story'), 'priya@test.local');
reset role;

-- Priya says she's June, and asks again about Ray.
select pg_temp.as_user('priya');
select set_config('t.junereq', api.request_profile(pg_temp.id('june'), 'claim')::text, true);
select set_config('t.rayreq', api.request_profile(pg_temp.id('ray'), 'claim')::text, true);
select is(pg_temp.mine('junereq') -> 'closedReason', 'null'::jsonb, 'a waiting request has no closed reason');
reset role;

-- Alex marks June remembered, and says no thanks to the request about Ray.
select pg_temp.as_user('alex');
select api.set_remembered(pg_temp.id('june'), true, null);
select api.respond_request(pg_temp.id('rayreq'), false);
reset role;

select is((select closed_reason from app.profile_requests where id = pg_temp.id('junereq')), 'remembered',
  'marking someone remembered records why the request closed');
select is((select status from app.profile_requests where id = pg_temp.id('junereq')), 'declined', 'and still closes it');
select is((select closed_reason from app.profile_requests where id = pg_temp.id('rayreq')), null,
  'a plain no thanks has no closed reason');
select is((select count(*)::int from app.audit_events where profile_id = pg_temp.id('june') and action = 'profile.request_declined'
  and target_account_id = 'bbbbbbbb-0000-4000-8000-000000000002'
  and actor_id = 'bbbbbbbb-0000-4000-8000-000000000001'), 1, 'the closed request is still audited, naming the asker');
select is((select count(*)::int from app.audit_events where profile_id = pg_temp.id('june') and action = 'profile.remembered'), 1,
  'the marking is still audited');

select pg_temp.as_user('priya');
select is(pg_temp.mine('junereq') ->> 'closedReason', 'closed', 'the asker''s list says only that it closed, not why');
select is(pg_temp.mine('rayreq') -> 'closedReason', 'null'::jsonb, 'and a refusal stays a refusal');
reset role;

-- The reason is only in the asker's own list, never in an owner's view of requests.
select pg_temp.as_user('alex');
select ok(not exists (select 1 from jsonb_array_elements(api.waiting() -> 'requests') r where r ? 'closedReason'),
  'requests waiting on an owner carry no closed reason');
reset role;

select * from finish();
rollback;

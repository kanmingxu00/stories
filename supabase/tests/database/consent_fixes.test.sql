-- consent/CR-1, CR-2, CR-3: refusals of a hand-over and of a helper ask are
-- told apart; letting someone help ends the owner's own ask to them; asking
-- the same email again audits the ask it replaces. Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('cccccccc-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now()),
  ('cccccccc-0000-4000-8000-000000000002', 'priya@test.local', 'authenticated', 'authenticated', now()),
  ('cccccccc-0000-4000-8000-000000000003', 'sam@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', case who
    when 'alex' then 'cccccccc-0000-4000-8000-000000000001'
    when 'priya' then 'cccccccc-0000-4000-8000-000000000002'
    when 'sam' then 'cccccccc-0000-4000-8000-000000000003' end, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;
-- The live offer to an email on a profile (read as the test runner).
create function pg_temp.offer_to(p uuid, email text) returns uuid language sql as $$
  select id from app.profile_offers where profile_id = p and to_email = email and status = 'pending'
$$;
create function pg_temp.cancels(p uuid) returns int language sql security definer as $$
  select count(*)::int from app.audit_events where profile_id = p and action = 'profile.offer_cancelled'
$$;

select pg_temp.as_user('priya');
select api.complete_onboarding('Priya', 'Priya Rivera');
reset role;
select pg_temp.as_user('sam');
select api.complete_onboarding('Sam', 'Sam Rivera');
reset role;
select pg_temp.as_user('alex');
select set_config('t.alex_self', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.walter', api.create_profile('Walter Rivera', 'Dad')::text, true);
select set_config('t.june', api.create_profile('June Rivera', 'Grandma')::text, true);
select set_config('t.story', api.create_story(pg_temp.id('alex_self'), 'Pie',
  format('@[Grandma](p:%s) made pie.', pg_temp.id('june')), '{"from":{"year":1999}}')::text, true);
select api.share_story(pg_temp.id('story'), 'sam@test.local');

-- CR-1: Priya says no to taking Walter's page, then Sam says no to helping.
select api.offer_profile(pg_temp.id('walter'), 'priya@test.local', 'owner', true);
reset role;
select set_config('t.handover', pg_temp.offer_to(pg_temp.id('walter'), 'priya@test.local')::text, true);
select pg_temp.as_user('priya');
select api.respond_offer(pg_temp.id('handover'), false);
reset role;
select pg_temp.as_user('alex');
select api.grant_manager(pg_temp.id('walter'), 'sam@test.local');
reset role;
select set_config('t.helpask', pg_temp.offer_to(pg_temp.id('walter'), 'sam@test.local')::text, true);
select pg_temp.as_user('sam');
select api.respond_offer(pg_temp.id('helpask'), false);
reset role;

select pg_temp.as_user('alex');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastOfferAnswer' ->> 'kind', 'owner',
  'a refused hand-over is still told after a later refused helper ask');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastOfferAnswer' ->> 'who', 'priya@test.local', 'naming who it was for');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastHelperAnswer' ->> 'kind', 'manager', 'and the helper refusal is told on its own');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastHelperAnswer' ->> 'who', 'sam@test.local', 'naming who was asked');

-- Asking someone else to help doesn't hide Sam's no; asking Sam again does.
select api.grant_manager(pg_temp.id('walter'), 'priya@test.local');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastHelperAnswer' ->> 'who', 'sam@test.local',
  'asking someone else to help leaves Sam''s answer');
select api.grant_manager(pg_temp.id('walter'), 'sam@test.local');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastHelperAnswer', 'null'::jsonb, 'asking Sam again clears his old no');
select is(api.get_profile(pg_temp.id('walter')) -> 'lastOfferAnswer' ->> 'who', 'priya@test.local',
  'and still leaves the hand-over answer');

-- CR-3: asking the same email again audits the ask it replaces.
select set_config('t.before', pg_temp.cancels(pg_temp.id('walter'))::text, true);
select api.grant_manager(pg_temp.id('walter'), 'sam@test.local');
select is(pg_temp.cancels(pg_temp.id('walter')), current_setting('t.before')::int + 1,
  're-asking the same email audits the replaced ask as cancelled');
reset role;
select is((select count(*)::int from app.profile_offers
  where profile_id = pg_temp.id('walter') and to_email = 'sam@test.local' and status = 'pending'), 1,
  'and only the new ask is waiting');

-- Alex asks Sam to help look after June.
select pg_temp.as_user('alex');
select api.grant_manager(pg_temp.id('june'), 'sam@test.local');
reset role;

-- CR-2: Sam also asks to help with June, and Alex lets him.
select pg_temp.as_user('sam');
select set_config('t.req', api.request_profile(pg_temp.id('june'), 'manage')::text, true);
reset role;
select set_config('t.before', pg_temp.cancels(pg_temp.id('june'))::text, true);
select pg_temp.as_user('alex');
select api.respond_request(pg_temp.id('req'), true);
reset role;
select is((select count(*)::int from app.profile_offers
  where profile_id = pg_temp.id('june') and to_email = 'sam@test.local' and status = 'pending'), 0,
  'letting Sam help ends Alex''s own ask to him');
select is(pg_temp.cancels(pg_temp.id('june')), current_setting('t.before')::int + 1, 'and audits it as cancelled');
select pg_temp.as_user('alex');
select is(api.get_profile(pg_temp.id('june')) -> 'pendingHelpers', '[]'::jsonb, 'Sam is not shown as still being asked');
reset role;
select pg_temp.as_user('sam');
select is(api.get_profile(pg_temp.id('june')) -> 'lastHelperAnswer', 'null'::jsonb, 'a helper is not told about refusals');
reset role;

-- An ask left over for someone who already helps is not shown as waiting.
insert into app.profile_offers (profile_id, from_account, to_email, kind, keep_sender)
values (pg_temp.id('june'), 'cccccccc-0000-4000-8000-000000000001', 'sam@test.local', 'manager', true);
select pg_temp.as_user('alex');
select is(api.get_profile(pg_temp.id('june')) -> 'pendingHelpers', '[]'::jsonb,
  'pendingHelpers leaves out anyone who already helps');
reset role;

select * from finish();
rollback;

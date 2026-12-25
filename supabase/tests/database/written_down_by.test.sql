-- US-HOME-07 / US-MEMORIAL-03 (JOY-R4-02): a story says whether its writer told it,
-- so a card can say "written down by Alex" and never name Grandma as the writer.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'alex@test.local', 'authenticated', 'authenticated', now());

create function pg_temp.as_alex() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', 'dddddddd-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on function pg_temp.as_alex() to authenticated, anon;

create function pg_temp.id(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

select pg_temp.as_alex();
select set_config('t.alex', (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId'), true);
select set_config('t.june', api.create_profile('June Rivera', 'Grandma')::text, true);
select api.set_remembered(pg_temp.id('june'), true, 1999);
-- Alex tells one herself, and writes one down that Grandma June told.
select set_config('t.own', api.create_story(pg_temp.id('alex'), 'My first bike',
  'It was red and too big for me. @[Grandma](p:' || pg_temp.id('june') || ') held the seat.', '{"from":{"year":1990}}')::text, true);
select set_config('t.junes', api.create_story(pg_temp.id('june'), 'The summer of the flood',
  'The water came up to the second step. @[Alex](p:' || pg_temp.id('alex') || ') was a baby.', null)::text, true);

select is(api.get_story(pg_temp.id('own')) -> 'writerIsTeller', 'true'::jsonb,
  'a story its writer told themself says so');
select is(api.get_story(pg_temp.id('junes')) -> 'writerIsTeller', 'false'::jsonb,
  'a story written down for someone else (here, someone remembered) does not');
select is(api.get_story(pg_temp.id('junes')) ->> 'createdByName', 'Alex',
  'and names who wrote it down');
select ok(exists (
    select 1 from jsonb_array_elements(api.list_stories(null) -> 'items') r
    where r ->> 'id' = current_setting('t.junes') and r -> 'writerIsTeller' = 'false'::jsonb),
  'lists carry it too');
select ok(exists (
    select 1 from jsonb_array_elements(api.list_stories(null) -> 'items') r
    where r ->> 'id' = current_setting('t.own') and r -> 'writerIsTeller' = 'true'::jsonb),
  'for both kinds of story');
reset role;

select * from finish();
rollback;

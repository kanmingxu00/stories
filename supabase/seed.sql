-- Local development seed: a fictional family. No real people.
-- Two sign-in accounts (codes arrive in Mailpit at http://127.0.0.1:54324):
--   alex@example.com  owns Dad, Grandma, Uncle Ray
--   sam@example.com   manages Dad
-- Data is created through the public API functions, impersonating each user,
-- so the seed obeys the same rules as the app.

create function pg_temp.make_user(p_id uuid, p_email text) returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, '',
    now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
  values (gen_random_uuid(), p_id, p_id::text, jsonb_build_object('sub', p_id::text, 'email', p_email),
    'email', now(), now(), now());
$$;

create function pg_temp.act_as(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, false);
$$;

do $$
declare
  alex uuid := '11111111-1111-4111-8111-111111111111';
  sam uuid := '22222222-2222-4222-8222-222222222222';
  alex_p uuid; dad uuid; june uuid; ray uuid; fishing uuid;
  m text := '@[%s](p:%s)';
begin
  perform pg_temp.make_user(alex, 'alex@example.com');
  perform pg_temp.make_user(sam, 'sam@example.com');

  perform pg_temp.act_as(sam);
  perform api.complete_onboarding('Sam', 'Sam Rivera');

  perform pg_temp.act_as(alex);
  alex_p := (api.complete_onboarding('Alex', 'Alex Rivera') ->> 'selfProfileId')::uuid;
  dad := api.create_profile('Walter Rivera', 'Dad', 'Grew up by the river. Tells the best stories at dinner.');
  june := api.create_profile('June Rivera', 'Grandma', 'Dad''s mother.');
  ray := api.create_profile('Ray Rivera', 'Uncle Ray', 'Dad''s younger brother.');
  -- Asking Sam to help is an offer; Sam says yes below.
  perform api.grant_manager(dad, 'sam@example.com');

  perform api.create_story(dad, 'Saturday mornings in the kitchen',
    format('Every Saturday %s made biscuits before anyone was awake. I would sneak in and she''d pretend not to see me take the first one.', format(m, 'Mom', june)),
    '{"from":{"year":1962},"circa":true}');
  perform api.create_story(dad, 'The spring the river came up',
    format('The water reached the second porch step. %s and I floated a washtub down the street while %s shouted at us from the window.', format(m, 'Ray', ray), format(m, 'Mom', june)),
    '{"from":{"year":1964,"month":4}}');
  perform api.create_story(alex_p, 'No more training wheels',
    format('%s ran behind my bike for what felt like a mile, then let go without telling me. I didn''t notice until I turned around.', format(m, 'Dad', dad)),
    '{"from":{"year":1998,"month":6}}');
  fishing := api.create_story(alex_p, 'Fishing at the lake',
    format('%s woke me at five to go fishing. We caught nothing.', format(m, 'Dad', dad)),
    '{"from":{"year":2003,"month":7,"day":12}}');
  perform api.edit_story(fishing, alex_p, 'Fishing at the lake',
    format('%s woke me at five to go fishing. We caught nothing, and he said it was the best morning of his summer.', format(m, 'Dad', dad)),
    '{"from":{"year":2003,"month":7,"day":12}}');

  perform pg_temp.act_as(sam);
  perform api.respond_offer((select o.id from app.profile_offers o
    where o.profile_id = dad and o.kind = 'manager' and o.status = 'pending'), true);
  perform api.set_label(dad, 'Dad');
  perform api.create_story((api.me() ->> 'selfProfileId')::uuid, 'Dad''s experimental pancakes',
    format('%s insisted pancakes improve with cinnamon, pepper and leftover coffee. I ate four to be polite.', format(m, 'Dad', dad)),
    '{"from":{"year":1990},"decade":true}');

  perform set_config('request.jwt.claims', '', false);
end $$;

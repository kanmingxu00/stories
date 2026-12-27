-- US-MEDIA-01/02/03, US-DELETE-13, US-SELF-04 (photo part), US-SELF-07: who can
-- reach a photo at every moment. Storage files are stood in for by rows in
-- storage.objects, read and written as the real client role through the policies.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.make_user(p_id uuid, p_email text) returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email) values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email);
$$;
create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where k = p $$;
-- Start a photo and "upload" its files as the signed-in user, through the insert policy.
create function pg_temp.photo(p text, p_sizes text[] default '{card,full}') returns uuid language plpgsql as $$
declare pid uuid := api.start_photo(1200, 900); z text;
begin
  insert into ids values (p, pid);
  foreach z in array p_sizes loop
    insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('photos', pid || '/' || z || '.jpg', auth.uid(), auth.uid()::text, '{"mimetype":"image/jpeg","size":200000}');
  end loop;
  return pid;
end $$;
-- How many of a photo's files this user can reach through the read policy.
create function pg_temp.reach(p text) returns bigint language sql as $$
  select count(*) from storage.objects where bucket_id = 'photos' and name like pg_temp.id(p) || '/%'
$$;
create function pg_temp.pics(variadic p text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('id', pg_temp.id(k), 'caption', k)) from unnest(p) k
$$;
create function pg_temp.about(p uuid, t text default 'We went to the lake.') returns text language sql as $$ select '@[Dad](p:' || p || ') ' || t $$;

-- Alex looks after Dad with Sam; Robin is a reader; Pat is a stranger.
\set alex '''a0000000-0000-4000-8000-000000000001'''
\set sam '''a0000000-0000-4000-8000-000000000002'''
\set robin '''a0000000-0000-4000-8000-000000000003'''
\set pat '''a0000000-0000-4000-8000-000000000004'''
select pg_temp.make_user(:alex, 'alex@photo.local'), pg_temp.make_user(:sam, 'sam@photo.local'),
  pg_temp.make_user(:robin, 'robin@photo.local'), pg_temp.make_user(:pat, 'pat@photo.local');
select pg_temp.as_user(:pat);   select api.complete_onboarding('Pat');
select pg_temp.as_user(:robin); select api.complete_onboarding('Robin');
select pg_temp.as_user(:sam);   select api.complete_onboarding('Sam');
insert into ids values ('sam_self', (api.me() ->> 'selfProfileId')::uuid);
select pg_temp.as_user(:alex);  select api.complete_onboarding('Alex');
insert into ids values ('alex_self', (api.me() ->> 'selfProfileId')::uuid), ('dad', api.create_profile('Walter', 'Dad'));
select api.grant_manager(pg_temp.id('dad'), 'sam@photo.local');
select pg_temp.as_user(:sam);
select api.respond_offer((api.waiting() -> 'offers' -> 0 ->> 'id')::uuid, true);

-- Saving ---------------------------------------------------------------------
select pg_temp.as_user(:alex);
select pg_temp.photo('one'), pg_temp.photo('two'), pg_temp.photo('half', '{card}');
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-02: a photo not saved yet can be read by nobody');
select throws_ok(format('select api.create_story(%L, null, %L, null, p_photos => %L)', pg_temp.id('alex_self'), pg_temp.about(pg_temp.id('dad')), pg_temp.pics('half')),
  '22023', 'A photo didn''t finish uploading. Try again.', 'US-MEDIA-01: a half-uploaded photo is refused');
select throws_ok(format('select api.create_story(%L, null, %L, null, p_photos => %L)', pg_temp.id('alex_self'), pg_temp.about(pg_temp.id('dad')), pg_temp.pics('one','two','one','two','one')),
  '22023', 'A story can hold up to 4 photos.', 'US-MEDIA-01: the fifth photo is refused');
insert into ids values ('story', api.create_story(pg_temp.id('alex_self'), 'Lake', pg_temp.about(pg_temp.id('dad')), null, p_photos => pg_temp.pics('one')));
select is(api.get_story(pg_temp.id('story')) -> 'photos' -> 0 ->> 'caption', 'one', 'US-MEDIA-04: the words come back with the photo');
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-01: the writer can read both sizes');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', pg_temp.id('one') || '/full2.jpg'), '42501', null, 'US-MEDIA-02: no other file name');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', gen_random_uuid() || '/full.jpg'), '42501', null, 'US-MEDIA-02: no file without a started photo');
select policies_are('storage', 'objects', array['photos_read', 'photos_add'], 'US-MEDIA-02: only reading and adding are ever allowed');

-- Who can see it -------------------------------------------------------------
select pg_temp.as_user(:sam);
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-02: whoever looks after someone in it can');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-02: Robin can''t before it is shared');
select ok(not api.can_read_photo(pg_temp.id('one') || '/full.jpg') and not api.can_read_photo(gen_random_uuid() || '/full.jpg'),
  'US-MEDIA-02: hidden and missing get the same answer');
select throws_ok(format('select api.create_story(%L, null, %L, null, p_photos => %L)', (api.me() ->> 'selfProfileId'), pg_temp.about(pg_temp.id('dad')), pg_temp.pics('one')), null, null, 'US-MEDIA-02: Robin can''t use it');
select pg_temp.as_user(:sam);
select throws_ok(format('select api.create_story(%L, null, %L, null, p_photos => %L)', pg_temp.id('sam_self'), pg_temp.about(pg_temp.id('dad')), pg_temp.pics('one')),
  '22023', 'One of these photos isn''t available any more. Remove it and add it again.', 'US-MEDIA-02: seeing a photo does not let you put it in another story');
select throws_ok(format('select api.set_face(%L, %L)', pg_temp.id('sam_self'), pg_temp.id('one')), '22023', null, 'US-MEDIA-02: nor make it a face');
select pg_temp.as_user(:alex);
select api.share_story(pg_temp.id('story'), 'robin@photo.local');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-02: Robin can once it is shared');

-- Edits and history ----------------------------------------------------------
select pg_temp.as_user(:alex);
select throws_ok(format('select api.edit_story(%L, %L, ''Lake'', %L, null)', pg_temp.id('story'), pg_temp.id('alex_self'), pg_temp.about(pg_temp.id('dad'))),
  '22023', 'Nothing has changed.', 'US-MEDIA-03: leaving photos out keeps them');
select api.edit_story(pg_temp.id('story'), pg_temp.id('alex_self'), 'Lake', pg_temp.about(pg_temp.id('dad')), null, p_photos => pg_temp.pics('two'));
select is(api.story_history(pg_temp.id('story')) -> 1 -> 'photos' -> 0 ->> 'id', pg_temp.id('one')::text, 'US-MEDIA-03: the earlier version keeps the earlier photo');
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-03: and the people in it can still open it');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-03: a reader loses a photo that was taken off');
select is(pg_temp.reach('two'), 2::bigint, 'US-MEDIA-03: and gets the new one');
select pg_temp.as_user(:alex);
select api.restore_version(pg_temp.id('story'), (api.story_history(pg_temp.id('story')) -> 1 ->> 'id')::uuid);
select is(api.get_story(pg_temp.id('story')) -> 'photos' -> 0 ->> 'id', pg_temp.id('one')::text, 'US-MEDIA-03: restoring brings the photo back');

-- Keep off, memories ---------------------------------------------------------
select pg_temp.as_user(:sam);
select pg_temp.photo('mem');
insert into ids values ('memory', api.add_memory(pg_temp.id('story'), pg_temp.id('sam_self'), null, 'He sang.', null, p_photos => pg_temp.pics('mem')));
select pg_temp.as_user(:alex);
select is(pg_temp.reach('mem'), 2::bigint, 'US-MEMORY-01: a memory''s photo reaches the story''s people');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('mem'), 0::bigint, 'US-MEMORY-01: and not a reader it was shared with');

-- Unshare, delete, purge -----------------------------------------------------
select pg_temp.as_user(:alex);
select api.delete_story(pg_temp.id('story'));
select is(api.get_story(pg_temp.id('story')) -> 'photos', '[]'::jsonb, 'US-MEDIA-03: a deleted story shows no photos');
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-03: History still opens them for the people in it');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-03: a reader can''t once it is deleted');
select pg_temp.as_user(:alex);
select api.restore_version(pg_temp.id('story'), (api.story_history(pg_temp.id('story')) -> 1 ->> 'id')::uuid);
select api.unshare_story(pg_temp.id('story'), (api.story_audience(pg_temp.id('story')) -> 0 ->> 'profileId')::uuid);
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-02: nor once sharing stops');
select pg_temp.as_user(:alex);
select api.delete_story(pg_temp.id('story'));
select api.purge_story(pg_temp.id('story'));
select is(pg_temp.reach('one') + pg_temp.reach('two'), 0::bigint, 'US-DELETE-13: after permanent delete no version''s photo opens');
reset role;
select is((select count(*) from storage.objects where not exists (select 1 from app.photos p where p.id::text = split_part(name, '/', 1))), 4::bigint,
  'US-DELETE-13: all four files are due to be erased');
select is(app.sweep_photos(), -1, 'US-DELETE-13: without its keys the sweep says so instead of passing');

-- Faces ----------------------------------------------------------------------
select pg_temp.as_user(:sam);
select pg_temp.photo('face', '{card}'), pg_temp.photo('face2', '{card}');
select api.set_face(pg_temp.id('dad'), pg_temp.id('face'));
select pg_temp.as_user(:alex);
select is(api.get_profile(pg_temp.id('dad')) ->> 'face', pg_temp.id('face')::text, 'US-SELF-04: a helper''s photo shows on the page');
select is(pg_temp.reach('face'), 1::bigint, 'US-SELF-04: everyone who can open the page can see it');
insert into ids values ('s2', api.create_story(pg_temp.id('alex_self'), 'Two', pg_temp.about(pg_temp.id('dad')), null));
select api.share_story(pg_temp.id('s2'), 'robin@photo.local');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('face'), 0::bigint, 'US-SELF-04: a reader of a story about them can''t');
select ok(not api.get_story(pg_temp.id('s2'))::text like '%' || pg_temp.id('face') || '%', 'US-SELF-04: and is not told there is one');
select throws_ok(format('select api.set_face(%L, null)', pg_temp.id('dad')), 'P0002', null, 'US-SELF-04: nor change it');
select pg_temp.as_user(:sam);
select api.set_face(pg_temp.id('dad'), pg_temp.id('face2'));
reset role;
select is((select count(*) from app.photos where id = pg_temp.id('face')), 0::bigint, 'US-SELF-04: the replaced face is let go');
select pg_temp.as_user(:alex);
select api.revoke_manager(pg_temp.id('dad'), :sam);
select pg_temp.as_user(:sam);
select is(pg_temp.reach('face2'), 0::bigint, 'US-SELF-04: a removed helper can''t see it, though they added it');

-- Account closure ------------------------------------------------------------
select pg_temp.photo('unsaved');
select api.request_account_closure(true);
select is(pg_temp.reach('mem'), 0::bigint, 'US-SELF-07: a closing account opens no photos');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', pg_temp.id('unsaved') || '/other.jpg'), '42501', null, 'US-SELF-07: and adds none');
reset role;
update app.accounts set closes_after = now() - interval '1 minute' where id = :sam;
select is(app.finish_account_closures(), 1, 'US-SELF-07: the account is erased');
select is((select count(*) from app.photos where id = pg_temp.id('unsaved')), 0::bigint, 'US-SELF-07: with its unsaved photos');
select is((select count(*) from storage.objects where owner_id = :sam), 0::bigint, 'US-SELF-07: and its id is on no file');
select pg_temp.as_user(:alex);
select is(pg_temp.reach('mem'), 2::bigint, 'US-SELF-07: photos on what it told stay for the people in it');

-- Erasing a page that stays only as a name -----------------------------------
insert into ids values ('ray', api.create_profile('Ray'));
select pg_temp.photo('ray_face', '{card}');
select api.set_face(pg_temp.id('ray'), pg_temp.id('ray_face'));
select api.create_story(pg_temp.id('alex_self'), null, pg_temp.about(pg_temp.id('dad'), 'and @[Ray](p:' || pg_temp.id('ray') || ') raced.'), null);
select api.erase_page(pg_temp.id('ray'));
reset role;
select is((select count(*) from app.profiles where id = pg_temp.id('ray')), 1::bigint, 'US-SELF-07: the erased page stays as a name');
select is((select count(*) from app.photos where id = pg_temp.id('ray_face')), 0::bigint, 'US-SELF-07: without its face');

-- Leaving photos out of an edit ----------------------------------------------
select pg_temp.as_user(:alex);
select pg_temp.photo('kept');
insert into ids values ('left_out', api.create_story(pg_temp.id('alex_self'), 'A', pg_temp.about(pg_temp.id('dad')), null, p_photos => pg_temp.pics('kept')));
select api.edit_story(pg_temp.id('left_out'), pg_temp.id('alex_self'), 'B', pg_temp.about(pg_temp.id('dad')), null);
select api.edit_story(pg_temp.id('left_out'), pg_temp.id('alex_self'), 'C', pg_temp.about(pg_temp.id('dad')), null, p_photos => 'null'::jsonb);
select is(jsonb_array_length(api.get_story(pg_temp.id('left_out')) -> 'photos'), 1, 'US-MEDIA-03: an edit that leaves photos out, or sends null, keeps them');
reset role;

-- The sweep ------------------------------------------------------------------
select vault.create_secret('http://photos.test', 'photos_api_url'), vault.create_secret('not-a-key', 'photos_service_key');
select pg_temp.as_user(:alex); select pg_temp.photo('old'); reset role;
update app.photos set created_at = now() - interval '25 hours' where id = pg_temp.id('old');
create temp table swept as select app.sweep_photos()::bigint as n;
select is((select n from swept), (select count(*) from storage.objects where not exists (
  select 1 from app.photos p where p.id::text = split_part(name, '/', 1))), 'US-DELETE-13: the sweep asks for every leftover file, old unsaved ones too');
select ok(not has_function_privilege('authenticated', 'app.sweep_photos()', 'execute')
  and has_function_privilege('authenticated', 'api.can_read_photo(text)', 'execute')
  and not has_function_privilege('anon', 'api.can_read_photo(text)', 'execute'), 'US-MEDIA-02: only the rules can be called');
select is((select public from storage.buckets where id = 'photos'), false, 'US-MEDIA-02: the bucket is private');
select * from finish();
rollback;

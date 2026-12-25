-- US-MEDIA-01/02/03, US-DELETE-13, US-SELF-04 (photo part), US-SELF-07: who can
-- reach a photo at every moment. Storage files are stood in for by rows in
-- storage.objects, read and written as the real client role through the policies.
-- tests/e2e/photos.e2e.ts does the same with real files.
-- Run: npm run test:db, or ./supabase/scripts/pgtest.sh
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();
-- A local stack has these two (photo-keys.sh); most of this file is about one without.
delete from vault.secrets where name in ('photos_api_url', 'photos_service_key');

create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.make_user(p_id uuid, p_email text) returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, now());
$$;
create function pg_temp.as_user(p_id uuid, p_method text default 'otp') returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated',
    'amr', json_build_array(json_build_object('method', p_method)))::text, true);
  -- What Storage says it is doing when the app opens a picture.
  perform set_config('storage.operation', 'storage.object.get_authenticated', true);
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
-- The same for another kind of request: Storage names each one for the policies.
create function pg_temp.reach_by(p_operation text, p text) returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('storage.operation', p_operation, true);
  n := pg_temp.reach(p);
  perform set_config('storage.operation', 'storage.object.get_authenticated', true);
  return n;
end $$;
create function pg_temp.pics(variadic p text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('id', pg_temp.id(k), 'caption', k)) from unnest(p) k
$$;
-- What the caller sees of a story's photos.
create function pg_temp.shown(p_story text) returns jsonb language sql as $$
  select coalesce(jsonb_agg(e.value ->> 'id' order by e.ordinality), '[]') from jsonb_array_elements(api.get_story(pg_temp.id(p_story)) -> 'photos') with ordinality e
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
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', pg_temp.id('half') || '/full2.jpg'), '42501', null, 'US-MEDIA-02: no other file name');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''other'', %L)', pg_temp.id('half') || '/full.jpg'), '42501', null, 'US-MEDIA-02: and no other bucket');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', gen_random_uuid() || '/full.jpg'), '42501', null, 'US-MEDIA-02: no file without a started photo');
select policies_are('storage', 'objects', array['photos_read', 'photos_add'], 'US-MEDIA-02: only reading and adding are ever allowed');

-- Who can see it -------------------------------------------------------------
select pg_temp.as_user(:sam);
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-02: whoever looks after someone in it can');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-02: Robin can''t before it is shared');
select ok(not api.can_read_photo(pg_temp.id('one') || '/full.jpg') and not api.can_read_photo(gen_random_uuid() || '/full.jpg'),
  'US-MEDIA-02: hidden and missing get the same answer');
insert into ids values ('aunt', api.create_profile('Rose', 'Aunt'));
select throws_ok(format('select api.create_story(%L, null, %L, null, p_photos => %L)', (api.me() ->> 'selfProfileId'), pg_temp.about(pg_temp.id('aunt')), pg_temp.pics('one')),
  '22023', 'One of these photos isn''t available any more. Remove it and add it again.', 'US-MEDIA-02: Robin can''t use it');
select pg_temp.as_user(:sam);
select throws_ok(format('select api.create_story(%L, null, %L, null, p_photos => %L)', pg_temp.id('sam_self'), pg_temp.about(pg_temp.id('dad')), pg_temp.pics('one')),
  '22023', 'One of these photos isn''t available any more. Remove it and add it again.', 'US-MEDIA-02: seeing a photo does not let you put it in another story');
select throws_ok(format('select api.set_face(%L, %L)', pg_temp.id('sam_self'), pg_temp.id('one')), '22023', null, 'US-MEDIA-02: nor make it a face');
select pg_temp.as_user(:alex);
select api.share_story(pg_temp.id('story'), 'robin@photo.local');
select pg_temp.as_user(:robin);
select is(pg_temp.reach('one'), 2::bigint, 'US-MEDIA-02: Robin can once it is shared');
-- A signed link would go on working after sharing stops, for as long as the caller asked.
select is(pg_temp.reach_by(op, 'one'), 0::bigint, 'US-MEDIA-02: but Storage may not ' || op || ' it for them')
from unnest(array['storage.object.sign', 'storage.object.sign_many', 'object.sign', 'storage.object.list', 'storage.object.copy', 'storage.s3.object.get', '']) op;

-- A session opened with a password proves nothing about the address (SEC-1).
select pg_temp.as_user(:alex, 'password');
select is(pg_temp.reach('one'), 0::bigint, 'US-MEDIA-02: a session not opened with a code opens no photos');
select ok(not api.can_add_photo(pg_temp.id('half') || '/full.jpg'), 'US-MEDIA-02: and adds none');
select pg_temp.as_user(:sam);
select ok(not api.can_add_photo(pg_temp.id('half') || '/full.jpg'), 'US-MEDIA-02: nor can anyone add to a photo someone else started');
select pg_temp.as_user(:alex);
select ok(api.can_add_photo(pg_temp.id('half') || '/full.jpg'), 'US-MEDIA-02: whoever started it can');
select ok(not api.can_add_photo(pg_temp.id('one') || '/full.jpg'), 'US-MEDIA-02: but not once it is saved');

-- US-CONSENT-03: keeping a story off a page changes nobody's access to its photo.
select pg_temp.as_user(:sam);
insert into ids values ('own', api.create_story(pg_temp.id('dad'), 'Sam', format('@[Sam](p:%s) sang.', pg_temp.id('sam_self')), null, p_photos => jsonb_build_array(jsonb_build_object('id', pg_temp.photo('own_photo'), 'caption', '  On the porch  '))));
select is(api.get_story(pg_temp.id('own')) -> 'photos' -> 0 ->> 'caption', 'On the porch', 'US-MEDIA-04: the words are tidied');
select api.keep_off_my_page(pg_temp.id('own'), true);
select is(pg_temp.reach('own_photo'), 2::bigint, 'US-CONSENT-03: kept off my page, I can still open its photo');
select pg_temp.as_user(:alex);
select is(pg_temp.reach('own_photo'), 2::bigint, 'US-CONSENT-03: and so can the others in it');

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

-- A memory told from a page for one account only (20261225010300) isn't the page's other helpers'.
reset role;
insert into app.profile_access (profile_id, account_id, role) values (pg_temp.id('sam_self'), :pat, 'manager');
update app.story_people set account_id = :sam where story_id = pg_temp.id('memory') and is_teller;
select pg_temp.as_user(:pat);
select is(pg_temp.reach('mem'), 0::bigint, 'US-MEMORY-01: nor someone who helps with the teller''s page but can''t open the memory');
select pg_temp.as_user(:sam);
select is(pg_temp.reach('mem'), 2::bigint, 'US-MEMORY-01: whoever told it can');
reset role;
delete from app.profile_access where profile_id = pg_temp.id('sam_self') and account_id = :pat;
update app.story_people set account_id = null where story_id = pg_temp.id('memory');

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
select isnt(api.purge_story(pg_temp.id('story')) ->> 'erasesAt', null, 'US-DELETE-13: Sam looks after Dad too, so erasing waits 30 days');
select is(pg_temp.reach('one') + pg_temp.reach('two'), 4::bigint, 'US-DELETE-13: while it waits, History still opens its photos');
reset role;
update app.stories set purge_after = now() - interval '1 minute' where id = pg_temp.id('story');
select is(app.finish_story_purges(), 1, 'US-DELETE-13: the 30 days are over');
select pg_temp.as_user(:alex);
select is(pg_temp.reach('one') + pg_temp.reach('two'), 0::bigint, 'US-DELETE-13: after permanent delete no version''s photo opens');
reset role;
select is((select count(*) from storage.objects o join ids on ids.id::text = split_part(o.name, '/', 1)
  where not exists (select 1 from app.photos p where p.id = ids.id)), 4::bigint,
  'US-DELETE-13: all four files are due to be erased');
select is(app.sweep_photos(), -1, 'US-DELETE-13: without its keys the sweep says so instead of passing');

-- Nobody else looks after anyone in it: gone at once, photos too.
select pg_temp.as_user(:alex);
select pg_temp.photo('solo');
insert into ids values ('gran', api.create_profile('June', 'Gran'));
insert into ids values ('solo_story', api.create_story(pg_temp.id('alex_self'), 'Solo', pg_temp.about(pg_temp.id('gran')), null, p_photos => pg_temp.pics('solo')));
select api.delete_story(pg_temp.id('solo_story'));
select is(api.purge_story(pg_temp.id('solo_story')) ->> 'erasesAt', null, 'US-DELETE-13: a story nobody else looks after goes now');
select is(pg_temp.reach('solo'), 0::bigint, 'US-DELETE-13: and its photo with it');

-- A version's photos are for those who may see that version (SEC-5) ----------
select pg_temp.photo('early'), pg_temp.photo('later');
insert into ids values ('later_story', api.create_story(pg_temp.id('alex_self'), 'Boat', pg_temp.about(pg_temp.id('gran')), null, p_photos => pg_temp.pics('early')));
select api.edit_story(pg_temp.id('later_story'), pg_temp.id('alex_self'), 'Boat', pg_temp.about(pg_temp.id('gran')), null, p_photos => pg_temp.pics('later'));
select api.edit_story(pg_temp.id('later_story'), pg_temp.id('alex_self'), 'Boat', pg_temp.about(pg_temp.id('gran'), 'with @[Dad](p:' || pg_temp.id('dad') || ').'), null);
select is(pg_temp.reach('early'), 2::bigint, 'US-MEDIA-03: the teller''s side opens every version''s photos');
select pg_temp.as_user(:sam);
select is(pg_temp.reach('later'), 2::bigint, 'US-MEDIA-03: someone in the story now opens what it shows now');
select is(pg_temp.reach('early'), 0::bigint, 'US-VERSION-11: but not a photo taken off before they were in it');
select ok(not api.story_history(pg_temp.id('later_story'))::text like '%' || pg_temp.id('early') || '%', 'US-VERSION-11: and History doesn''t name it');
select throws_ok(format('select api.edit_story(%L, %L, ''Boat'', %L, null, p_photos => %L)', pg_temp.id('later_story'), pg_temp.id('alex_self'),
  pg_temp.about(pg_temp.id('gran'), 'with @[Dad](p:' || pg_temp.id('dad') || ').'), pg_temp.pics('later', 'early')),
  '22023', 'One of these photos isn''t available any more. Remove it and add it again.', 'US-VERSION-11: nor can they put it back, even knowing its id');
reset role;
insert into ids select 'v_early', id from app.story_versions where story_id = pg_temp.id('later_story') and number = 1;
select pg_temp.as_user(:sam);
select throws_ok(format('select api.restore_version(%L, %L)', pg_temp.id('later_story'), pg_temp.id('v_early')),
  '22023', 'That version has no content to restore.', 'US-VERSION-11: nor restore the version that had it');
-- On the way out of the story again, what they saw while in it stays theirs in History only.
select pg_temp.as_user(:alex);
select api.edit_story(pg_temp.id('later_story'), pg_temp.id('alex_self'), 'Boat', pg_temp.about(pg_temp.id('gran')), null);
select pg_temp.as_user(:sam);
select is(pg_temp.reach('later'), 0::bigint, 'US-MEDIA-02: edited out of the story, they can''t open its photos');

-- Trying Save again (US-OFFLINE-06) ------------------------------------------
select pg_temp.as_user(:alex);
select pg_temp.photo('try1'), pg_temp.photo('try2');
create function pg_temp.try(p_photos jsonb, p_words text default 'We went to the lake.') returns uuid language sql as $$
  select api.create_story(pg_temp.id('alex_self'), 'Try', pg_temp.about(pg_temp.id('gran'), p_words), null, '00000000-0000-4000-8000-0000000000f1', p_photos)
$$;
insert into ids values ('tried', pg_temp.try(pg_temp.pics('try1')));
select is(pg_temp.try(pg_temp.pics('try1')), pg_temp.id('tried'), 'US-OFFLINE-06: the same save again gives the same story, though its photo is used by now');
select is((api.get_story(pg_temp.id('tried')) ->> 'versionCount')::int, 1, 'US-OFFLINE-06: with nothing changed');
select is(pg_temp.try(null), pg_temp.id('tried'), 'US-OFFLINE-06: a draft that lost its photos says nothing about them');
select is(pg_temp.shown('tried'), jsonb_build_array(pg_temp.id('try1')), 'US-OFFLINE-06: so the saved one stays');
select pg_temp.try(null, 'We went to the lake at dawn.');
select is(pg_temp.shown('tried'), jsonb_build_array(pg_temp.id('try1')), 'US-OFFLINE-06: also when the words changed');
select pg_temp.try(pg_temp.pics('try1', 'try2'), 'We went to the lake at dawn.');
select is(pg_temp.shown('tried'), jsonb_build_array(pg_temp.id('try1'), pg_temp.id('try2')), 'US-OFFLINE-06: a photo added between tries is saved');
select pg_temp.try('[]', 'We went to the lake at dawn.');
select is(pg_temp.shown('tried'), '[]'::jsonb, 'US-OFFLINE-06: and photos taken off between tries come off');
select throws_ok($$select pg_temp.try(jsonb_build_array(jsonb_build_object('id', 'nonsense')))$$, '22023', 'Those photos couldn''t be read.', 'US-MEDIA-01: a photo id that isn''t one is refused');
select throws_ok(format('select pg_temp.try(%L)', pg_temp.pics('try1', 'try1')), '22023', 'The same photo is there twice.', 'US-MEDIA-01: the same photo twice is refused');
select throws_ok(format('select pg_temp.try(%L)', jsonb_build_array(jsonb_build_object('id', pg_temp.id('try1'), 'caption', repeat('a', 201)))),
  '22023', 'Those words about a photo are too long.', 'US-MEDIA-04: words over 200 characters are refused');

select throws_ok(format('select api.set_face(%L, %L)', pg_temp.id('gran'), pg_temp.id('try1')), '22023', null, 'US-MEDIA-02: a story''s photo can''t become a face, even one''s own');
reset role;
select is((select count(*) from storage.objects o join app.photos p on p.id::text = split_part(o.name, '/', 1)
  where p.story_id is not null and (o.owner is not null or o.owner_id is not null)), 0::bigint, 'US-SELF-07: a saved photo''s files don''t say who uploaded them');

-- Faces ----------------------------------------------------------------------
select pg_temp.as_user(:sam);
select pg_temp.photo('face', '{card}'), pg_temp.photo('face2', '{card}');
select api.set_face(pg_temp.id('dad'), pg_temp.id('face'));
select lives_ok(format('select api.set_face(%L, %L)', pg_temp.id('dad'), pg_temp.id('face')), 'US-SELF-04: setting it again after a lost answer is fine');
select pg_temp.as_user(:alex);
select is(api.get_profile(pg_temp.id('dad')) ->> 'face', pg_temp.id('face')::text, 'US-SELF-04: a helper''s photo shows on the page');
select is(pg_temp.reach('face'), 1::bigint, 'US-SELF-04: everyone who can open the page can see it');
select ok(not jsonb_path_exists(api.get_story(pg_temp.id('later_story')), '$.people[*].face'), 'US-SELF-04: a page without one names none');
insert into ids values ('s2', api.create_story(pg_temp.id('alex_self'), 'Two', pg_temp.about(pg_temp.id('dad')), null));
select ok(jsonb_path_exists(api.get_story(pg_temp.id('s2')), '$.people[*] ? (@.face == $f)', jsonb_build_object('f', pg_temp.id('face'))), 'US-SELF-04: and in stories, for someone who can open the page');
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
select pg_temp.photo('unsaved', '{card}'), pg_temp.photo('sam_face', '{card}');
select api.set_face(pg_temp.id('sam_self'), pg_temp.id('sam_face'));
select api.request_account_closure(true);
select is(pg_temp.reach('mem'), 0::bigint, 'US-SELF-07: a closing account opens no photos');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', pg_temp.id('unsaved') || '/full.jpg'), '42501', null, 'US-SELF-07: and adds none');
reset role;
update app.accounts set closes_after = now() - interval '1 minute' where id = :sam;
select is(app.finish_account_closures(), 1, 'US-SELF-07: the account is erased');
select is((select count(*) from app.photos where id = pg_temp.id('unsaved')), 0::bigint, 'US-SELF-07: with its unsaved photos');
select is((select count(*) from storage.objects where owner_id = :sam::text or owner = :sam), 0::bigint, 'US-SELF-07: and its id is on no file');
select is((select count(*) from app.photos where id = pg_temp.id('sam_face')), 0::bigint, 'US-SELF-07: nor is its face kept');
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

-- A page nobody looks after any more -----------------------------------------
select pg_temp.as_user(:alex);
select pg_temp.photo('gran_face', '{card}');
select api.set_face(pg_temp.id('gran'), pg_temp.id('gran_face'));
reset role;
select app.sweep_photos();
select is((select count(*) from app.photos where id = pg_temp.id('gran_face')), 1::bigint, 'US-SELF-04: the sweep leaves a face in use alone');
delete from app.profile_access where profile_id = pg_temp.id('gran');
select app.sweep_photos();
select is((select count(*) from app.photos where id = pg_temp.id('gran_face')), 0::bigint, 'US-SELF-07: a page nobody looks after any more keeps no face');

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
-- 1,000 at most each time.
create temp table swept as select app.sweep_photos()::bigint as n;
select is((select n from swept), (select least(count(*), 1000) from storage.objects where not exists (
  select 1 from app.photos p where p.id::text = split_part(name, '/', 1))), 'US-DELETE-13: the sweep asks for every leftover file, old unsaved ones too');
-- A key that stopped working: Storage answers, and the files stay.
select is(app.photo_files_kept(), null, 'US-DELETE-13: files only just asked for are no trouble yet');
insert into net._http_response (id, status_code) select request_id, 403 from app.photo_files_asked order by name limit 1;
select is(app.photo_files_kept(), '1 (403)', 'US-DELETE-13: a file Storage refused to erase is noticed, with its answer');
update app.photo_files_asked set asked_at = now() - interval '5 minutes';
select is(app.photo_files_kept(), (select n || ' (403, no answer)' from swept), 'US-DELETE-13: and so are those it never answered about');
select app.sweep_photos();
select is(app.photo_files_kept(), null, 'US-DELETE-13: each run asks again and waits for new answers');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects o where not exists (select 1 from app.photos p where p.id::text = split_part(o.name, '/', 1));
select set_config('storage.allow_delete_query', '', true);
update app.photo_files_asked set asked_at = now() - interval '5 minutes';
select is(app.photo_files_kept(), null, 'US-DELETE-13: files that went are no trouble');
select is(app.sweep_photos(), 0, 'US-DELETE-13: and are not asked for again');
select is((select count(*) from app.photo_files_asked), 0::bigint, 'US-DELETE-13: nor remembered');
select ok(not has_function_privilege('authenticated', 'app.sweep_photos()', 'execute')
  and has_function_privilege('authenticated', 'api.can_read_photo(text)', 'execute')
  and not has_function_privilege('anon', 'api.can_read_photo(text)', 'execute'), 'US-MEDIA-02: only the rules can be called');
select is((select (public, file_size_limit, allowed_mime_types)::text from storage.buckets where id = 'photos'), '(f,3145728,{image/jpeg})', 'US-MEDIA-02: the bucket is private, and takes JPEGs of at most 3 MB');

-- Limits ---------------------------------------------------------------------
select pg_temp.as_user(:robin);
-- Replaced faces are erased, and count all the same.
create function pg_temp.new_faces(n int) returns void language plpgsql as $$
declare aunt uuid := pg_temp.id('aunt'); pid uuid;
begin
  for i in 1..n loop
    pid := api.start_photo(10, 10);
    insert into storage.objects (bucket_id, name, metadata) values ('photos', pid || '/card.jpg', '{"mimetype":"image/jpeg","size":2000}');
    perform api.set_face(aunt, pid);
  end loop;
end $$;
select pg_temp.new_faces(59);
select lives_ok('select api.start_photo(10, 10)', 'US-MEDIA-01: the 60th photo in an hour is fine');
select throws_ok('select api.start_photo(10, 10)', '22023', 'That''s a lot of photos at once. Wait an hour, then add more.', 'US-MEDIA-01: 60 photos an hour');
select throws_ok('select api.start_photo(0, 10)', '22023', 'That photo couldn''t be read. Try another one.', 'US-MEDIA-01: a photo has a size');
reset role;
insert into ids select 'late', id from app.photos where made_by = :robin and profile_id is null limit 1;
select pg_temp.as_user(:robin);
select ok(api.can_add_photo(pg_temp.id('late') || '/card.jpg'), 'US-MEDIA-02: a photo just started takes its files');
reset role;
update app.photos set created_at = now() - interval '61 minutes' where made_by = :robin;
update app.photo_starts set started_at = now() - interval '61 minutes' where account_id = :robin;
select pg_temp.as_user(:robin);
select lives_ok('select api.start_photo(10, 10)', 'US-MEDIA-01: an hour later there is room again');
select ok(not api.can_add_photo(pg_temp.id('late') || '/card.jpg'), 'US-MEDIA-02: but not an hour later');
reset role;
select * from finish();
rollback;

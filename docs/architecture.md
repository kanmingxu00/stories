# Architecture

The first sections are the proposal of 2026-10-30, kept as the direction. What is actually built, and where it differs, is under "As built" at the end.

## Stack
Expo / React Native / TypeScript; Supabase Auth + PostgreSQL + RLS + Storage; privileged work in database functions (Edge Functions were proposed and not needed so far). Start as a managed monolith. Avoid custom infrastructure before observing demand.

## Identity model
Separate authenticated login identity from the represented person. A person may exist without credentials; multiple users can have explicitly scoped access to a person. Never model managed profiles as shared passwords.

Proposed entities (not final schema): auth.users, people, person_access(person_id,user_id,role), stories(author_user_id,title,body,visibility), story_people(story_id,person_id), story_media, person_claims, invitations, audit_events.

Key invariants:
- Every published story references >=1 other person; enforce server-side with transaction/privileged operation, not just UI.
- Only authenticated author or authorized editor can modify a story; a person-profile manager is NOT automatically the author.
- Claimed profile ownership cannot be revoked unilaterally by its prior manager.
- Claim and transfer flows require verifiable consent, audit history and conflict resolution.
- RLS denies access by default; test cross-user data isolation, indirect media access and revocations.
- Unclaimed people should not be publicly discoverable by default; avoid revealing sensitive personal information.
- Distinguish author deletion, removal from profile, tag objection, and archive retention.

## Media and costs
Use object storage, thumbnails, compressed images, an access check on every read of private media; avoid unlimited video. Database stores metadata, not media blobs. Start on low-cost/free plans but don't promise fixed costs. Monitor egress, operations, storage and active users.

## Durability
No backups exist yet: nothing is hosted. Before real stories are kept anywhere: document backups, restore drills, offsite copies, retention policies, deletion compliance and user exports. No infrastructure can guarantee perpetual storage.

## Scaling
Use indexes on story_people(person_id,story_id), stories(author_user_id,created_at), permission paths; cursor pagination; measure query plans. Add caches, jobs, replicas or separate stateless APIs only after bottlenecks are measured. Database sharding is not an MVP concern.

## As built (first 2026-10-31, checked 2026-12-26)

```
iPhone app ──> StoriesApi (src/api/contract.ts) ──> Supabase implementation ──> PostgREST ──> api.* functions ──> app.* tables
                                                                    ├──> Supabase Auth (email codes)
                                                                    └──> Supabase Storage (photo files), which asks api.can_read_photo / api.can_add_photo
```

- **One contract, swappable host.** Screens use `StoriesApi` and React Query hooks only. Moving off Supabase (or to a dedicated API service) means a new implementation of the interface; screens don't change.
- **Database is the API boundary.** Tables live in `app` (not exposed, no grants, RLS on with no policies). Clients can only call `api.*` SECURITY DEFINER functions, which authenticate via `auth.uid()`, check permissions, validate, write audit events. Everything except `auth.uid()` is plain Postgres, so it ports to any Postgres host.
- **Photos: a second door, with the same rules (2026-12-25).** Files can't pass through Postgres, so the app talks to Storage for them. The bucket is private and has two policies only, which call `api.can_read_photo` and `api.can_add_photo`; who may see a story, version or page is still decided by the same functions as everywhere else. They stay in `api`, not `app`, because every migration ends by revoking execute on schema `app`, which would silently make every photo unreadable. Nobody can change or delete a file.
  - A photo has two files, made on the phone and stripped of place, time and everything but the picture (`src/photos/`): `card.jpg` (1080 px) and `full.jpg` (2048 px). The server checks type (JPEG as declared), size (3 MB) and count, not what is inside: only the app strips metadata.
  - `api.start_photo` gives an id, the app uploads within the hour, and saving a story or a face with that id makes it visible. Until then nobody can open it. A photo belongs to one story, or one page, for good: seeing it never lets anyone use it elsewhere.
  - The people in a story can open the photos of the versions they may see in History; a reader only those the story shows now.
  - The app asks for the file itself (`/object/authenticated/…`) with the account's own sign-in, and Storage asks `api.can_read_photo` **every time**, so access ends at once for everyone. **No account can make a signed link**: whoever makes one names its lifetime, and it then works for anyone who has it. The read policy allows only that one kind of request (`storage.allow_only_operation`), so signing, listing and copying are refused. A picture already downloaded can't be taken back; the app caches pictures in memory only, and can draw one again from there without asking until the story or page is loaded again, the account signs out or the app closes.
  - An account can start 60 photos an hour. Replaced and erased ones count too (`app.photo_starts`).
  - `app.sweep_photos()` (pg_cron, every 5 minutes) deletes files whose photo is gone, whatever removed it, and photos never saved within a day. It calls the Storage API through pg_net with a key kept in Vault (`supabase/scripts/photo-keys.sh` for local stacks). It asks for up to 1,000 files a run. Without the key, or when files it asked for are still there on the next run (a key that was changed, say), access has still ended at once, but the files stay and the database log has a warning that says so.
- **Signed in by an emailed code only.** `app.my_email()` and `app.current_account()` refuse a session that was not opened with an emailed code, so a password somebody set for an address proves nothing (2026-12-25).
- **Saving twice is safe.** The app sends a key with each new story or memory. A repeat after a lost answer finds what was already saved (`app.saved_before`).
- **Who can see it is said by the server.** Each story comes with `seenBy`, worked out from the same rule that decides access, so a screen can't promise less than is true.
- **What lives only on the phone.** Unfinished stories (`src/drafts/`, AsyncStorage, per account, not encrypted by the app, left out of iPhone backups by that library, deleted on sign-out), which question of the week is showing, what was put away on Home's "About you", offers set aside with "Not now", a full name put off for later, and an invite link or code that is waiting to be used (forgotten on sign-out). The choice not to bring someone up is on the server, private to the account, so a new phone respects it.
- **Books and copies are made on the phone** from the calls the app already makes, so there is no export door to guard. The book's photos are downloaded by a foreground download task into a temporary file, not with `fetch`: on iPhone `fetch` would leave the picture, and the sign-in sent with it, in the disk cache.
- **Requests are not kept on the phone (2026-12-26).** iOS stores every `fetch`, with its sign-in and its answer, in the app's cache folder, whatever `Cache-Control` says. An installed app switches that off before its first request (`modules/no-url-cache`, linked by Expo because it is in `modules/`). In Expo Go, `src/lib/diskTraces.ts` deletes the files instead: at the start, soon after each answer, on leaving the app and on sign-out. Anything new that makes requests natively has to be checked with `e2e/scripts/cache-check.sh`.
- **Jobs in the database (pg_cron).** Finish account closures daily at 03:30 UTC, finish waiting permanent deletes daily at 03:45 UTC, sweep photo files every 5 minutes. Where pg_cron is missing they don't run: closures and waiting deletes would then never finish, which a host has to be checked for.
- **Stateless and horizontally scalable.** No server sessions; PostgREST instances scale out; the database is the only state. Reads use keyset (cursor) pagination over indexed keys (`stories(created_at,id)`, `stories(occurred_sort,id)`, `story_people(profile_id,story_id)`, `profile_access(account_id,profile_id)`), capped at 50 per page.
- **Denormalised for reads.** `stories` carries current state (`occurred_sort`, `is_deleted`, `current_version`); `story_people` holds the current involved set so visibility and timelines are index lookups. Versions stay append-only.
- **Concurrency.** Story mutations lock the story row; ownership transfer locks the profile's grants. A partial unique index enforces one owner per profile.
- **Known scale limits** (measure before changing): visibility is an EXISTS join per story; a single account with thousands of profiles would want a materialised `visible_stories` table. `list_profiles` and `story_history` are unpaginated. A book asks for all of a person's stories and holds their photos in memory; how that does with about 100 photos on a real phone is not measured.

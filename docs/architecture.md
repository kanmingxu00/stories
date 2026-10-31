# Architecture — proposed

## Stack
Expo / React Native / TypeScript; Supabase Auth + PostgreSQL + RLS + Storage; privileged Edge Functions. Start as a managed monolith. Avoid custom infrastructure before observing demand.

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
Use object storage, thumbnails, compressed images, signed URLs for private media; avoid unlimited video. Database stores metadata, not media blobs. Start on low-cost/free plans but don't promise fixed costs. Monitor egress, operations, storage and active users.

## Durability
Document backups, restore drills, offsite copies, retention policies, deletion compliance and user exports. No infrastructure can guarantee perpetual storage.

## Scaling
Use indexes on story_people(person_id,story_id), stories(author_user_id,created_at), permission paths; cursor pagination; measure query plans. Add caches, jobs, replicas or separate stateless APIs only after bottlenecks are measured. Database sharding is not an MVP concern.

## As built (2026-10-31)

```
iPhone app ──> StoriesApi (src/api/contract.ts) ──> Supabase implementation ──> PostgREST ──> api.* functions ──> app.* tables
                                                                    └──> Supabase Auth (email codes)
```

- **One contract, swappable host.** Screens use `StoriesApi` and React Query hooks only. Moving off Supabase (or to a dedicated API service) means a new implementation of the interface; screens don't change.
- **Database is the API boundary.** Tables live in `app` (not exposed, no grants, RLS on with no policies). Clients can only call `api.*` SECURITY DEFINER functions, which authenticate via `auth.uid()`, check permissions, validate, write audit events. Everything except `auth.uid()` is plain Postgres, so it ports to any Postgres host.
- **Stateless and horizontally scalable.** No server sessions; PostgREST instances scale out; the database is the only state. Reads use keyset (cursor) pagination over indexed keys (`stories(created_at,id)`, `stories(occurred_sort,id)`, `story_people(profile_id,story_id)`, `profile_access(account_id,profile_id)`), capped at 50 per page.
- **Denormalised for reads.** `stories` carries current state (`occurred_sort`, `is_deleted`, `current_version`); `story_people` holds the current involved set so visibility and timelines are index lookups. Versions stay append-only.
- **Concurrency.** Story mutations lock the story row; ownership transfer locks the profile's grants. A partial unique index enforces one owner per profile.
- **Known scale limits** (measure before changing): visibility is an EXISTS join per story; a single account with thousands of profiles would want a materialised `visible_stories` table. `list_profiles` is unpaginated.

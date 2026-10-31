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

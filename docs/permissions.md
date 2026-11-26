# Permission matrix

Enforced in the database by the `api.*` functions in `supabase/migrations/`. Tested by `supabase/tests/database/permissions.test.sql` (pgTAP, as real client roles) `tests/integration/api.itest.ts` and the user-story suite in `tests/e2e/` (both through the app's client).

Roles are per profile. "Involved" = the teller or anyone mentioned in the story's latest content version.

| Action | Owner | Manager | Removed manager | Former owner | Stranger |
|---|---|---|---|---|---|
| View profile | ✅ | ✅ | ❌ | ❌ | ❌ |
| Edit profile name/note | ✅ | ✅ | ❌ | ❌ | ❌ |
| Set own relationship label | ✅ | ✅ | ❌ | ❌ | ❌ |
| Tell a story as the profile | ✅ | ✅ | ❌ | ❌ | ❌ |
| Mention the profile | ✅ | ✅ | ❌ | ❌ | ❌ |
| Add a manager | ✅ | ❌ | ❌ | ❌ | ❌ |
| Remove a manager | ✅ | only themselves | ❌ | ❌ | ❌ |
| Transfer ownership | ✅ | ❌ | ❌ | ❌ | ❌ |

**Readers.** A story can be shared with profiles; whoever owns or manages one of those profiles is a *reader* of that story. Readers can read the current version and leave. Every other story action below is refused to them (`forbidden`).

Story actions apply when the actor holds the role on **any** involved profile:

| Action | Owner/manager of an involved profile | Anyone else |
|---|---|---|
| View story (incl. deleted placeholder) | ✅ | ❌ |
| Edit (appends a version) | ✅ (not while deleted) | ❌ |
| Change teller / add mentions while editing | only to profiles they own/manage | ❌ |
| Delete (tombstone version) | ✅ | ❌ |
| View history, restore a version | ✅ | ❌ |
| Permanent delete | ✅ after delete, 2 involved profiles only | ❌ |
| Share with a reader | ✅ teller's side only | ❌ |
| Stop sharing with a reader | ✅ | ❌ (a reader may remove only themselves) |

Invariants:
- A profile someone has as their own ("this is me") can't be handed over.
- Permanent delete counts everyone who has ever been in the story, across all versions.
- Restoring a version is checked like an edit: its teller and mentions must be ones you could choose, or already in the current version.
- Deleted stories come back without content; only history has it.
- Labels end with the access they were set under. Viewers never see the full name of a profile they can't open.
- Exactly one owner per profile.
- A story mentions at least one profile other than its teller.
- Versions are append-only; only permanent delete removes them.
- Transfer: the new owner gets ownership; the previous owner keeps no access unless re-granted.
- Every access change and story lifecycle event is written to the audit log.

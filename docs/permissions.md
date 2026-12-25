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

**Readers.** A story can be shared with profiles; whoever owns or manages one of those profiles is a *reader* of that story. Readers can read the current version and leave. Every other story action below is refused to them (`forbidden`). A share can also belong to one account (`app.story_audience.account_id`): then only that person reads through it, not the others who help with their page. That happens when someone claims a page: what was shared with them follows them, not the page's helpers.

**Teller's side** = whoever owns or manages the page that tells the story now. **Writer** = the account that wrote the story down.

Story actions apply when the actor holds the role on **any** involved profile:

| Action | Owner/manager of an involved profile | Anyone else |
|---|---|---|
| View story (incl. deleted placeholder) | ✅ | ❌ |
| Edit (appends a version) | ✅ (not while deleted) | ❌ |
| Change who tells it | teller's side only, to profiles they own/manage | ❌ |
| Add a person while editing or restoring | teller's side or the writer only: profiles they own/manage, and the own page of someone they're connected with | ❌ |
| Remove a mention while editing | ✅ | ❌ |
| Delete (tombstone version) | ✅ | ❌ |
| View history, restore a version | ✅ the versions they may see (below) | ❌ |
| Permanent delete | ✅ after delete, 2 involved profiles only; at once or after 30 days (below) | ❌ |
| Stop a permanent delete that is waiting | only whoever started it | ❌ |
| Share with a reader | ✅ teller's side only | ❌ |
| Stop sharing with a reader | ✅ | ❌ (a reader may remove only themselves) |

Invariants:
- A profile someone has as their own ("this is me") can't be handed over.
- Only the teller's side, or the account that wrote the story, may add a person to it, by editing or restoring. This includes pages the editor looks after and the editor's own page. Everyone else in the story can still change its words and remove mentions.
- History shows a version to whoever has a role on that version's teller, on someone mentioned in it, or on the story's current teller. What a live story says now is shown to all its people. Someone added later isn't sent the versions from before, and restoring one of those answers like a version that doesn't exist. A deletion entry carries no words and is shown to all the story's people. For a memory, "mentioned" means in the memory itself.
- Only a memory's teller's side may edit, delete, restore or erase it.
- Permanent delete counts everyone who has ever been in the story, across all versions. For a memory: its teller and the people mentioned in the memory itself.
- Permanent delete happens at once only when no other account looks after a counted page. Otherwise the story stays deleted for 30 days, and then a daily job erases it. Told in "Waiting for you", until they put it away: every other account that looks after a counted page at the time, also one that starts during the 30 days, if it can still see the story. Someone whose page was edited out of the story can't, so their side makes it wait but they aren't told. Only whoever started it can stop it, by keeping or restoring the story; nobody else can stop or extend it themselves.
- A permanent delete stops by itself, and the story stays deleted for its people to restore or erase, when whoever started it no longer has a place in the story: a helper who was removed or stepped down, or an account that has closed. So an owner can stop their own helper's by removing them, but never that of someone whose own page is in the story.
- A story about someone marked as remembered can't be erased by one person, unless they look after every counted page that anyone looks after. A mark counts for 30 days after it is cleared, so the page's owner can't clear it and erase the story straight away; after that the story is like any other, and the other side is still told 30 days ahead. If someone is marked while a permanent delete is waiting, the job stops it and the story stays deleted: a page's owner can stop one that way. Erasing a whole page (`erase_page`) and closing an account keep their own rules.
- Restoring a version is checked like an edit: its teller and mentions must be ones you could choose, or already in the current version.
- Deleted stories come back without content; only history has it. They say who was in them to their people, not who told them, and give readers none of their people. Only a deleted memory still tells its own teller's side that it is theirs, so they can restore or erase it.
- `seenBy` tells a story's people who can read it now. It names accounts only through pages the viewer can open; a page they can't open never says whether anyone has an account.
- Labels end with the access they were set under. Viewers never see the full name of a profile they can't open.
- Exactly one owner per profile.
- A story mentions at least one profile other than its teller.
- Versions are append-only; only permanent delete removes them.
- Transfer: the new owner gets ownership; the previous owner keeps no access unless re-granted.
- Every access change and story lifecycle event is written to the audit log.

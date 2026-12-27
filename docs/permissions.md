# Permission matrix

Enforced in the database by the `api.*` functions in `supabase/migrations/`. Tested by the pgTAP files in `supabase/tests/database/` (as real client roles; `permissions.test.sql` covers the matrix itself), and by `tests/integration/api.itest.ts` and the user-story suite in `tests/e2e/` (both through the app's client). Photo files are the one thing the app reads another way: Storage asks two functions here before it opens or accepts a file.

Roles are per profile. "Involved" = the teller or anyone mentioned in the story's latest content version.

| Action | Owner | Manager | Removed manager | Former owner | Stranger |
|---|---|---|---|---|---|
| View profile | ✅ | ✅ | ❌ | ❌ | ❌ |
| Edit profile name/note | ✅ | ✅ | ❌ | ❌ | ❌ |
| See the page's photo; add, change or remove it | ✅ | ✅ | ❌ | ❌ | ❌ |
| Make a book of the page | ✅ | ✅ | ❌ | ❌ | ❌ |
| Tell Home not to bring them up (only for yourself) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Set own relationship label | ✅ | ✅ | ❌ | ❌ | ❌ |
| Tell a story as the profile | ✅ | ✅ | ❌ | ❌ | ❌ |
| Mention the profile | ✅ | ✅ | ❌ | ❌ | ❌ (✅ the own page of someone they're connected with) |
| Mark as remembered, or undo it | ✅ | ❌ | ❌ | ❌ | ❌ |
| Add a manager (an offer they must accept) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Remove a manager | ✅ | only themselves | ❌ | ❌ | ❌ |
| Transfer ownership (an offer they must accept) | ✅ | ❌ | ❌ | ❌ | ❌ |

**Readers.** A story can be shared with profiles; whoever owns or manages one of those profiles is a *reader* of that story. Someone who only looks after the page it was shared with is told whose page that is (`sharedWithName`), and the app doesn't offer them to leave. Readers can read the current version, open the photos it shows now, add a memory of their own, and leave. Every other story action below is refused to them (`forbidden`). A share can also belong to one account (`app.story_audience.account_id`): then only that person reads through it, not the others who help with their page. That happens when someone claims a page: what was shared with them follows them, not the page's helpers.

**Teller's side** = whoever owns or manages the page that tells the story now. **Writer** = the account that wrote the story down.

Story actions apply when the actor holds the role on **any** involved profile:

| Action | Owner/manager of an involved profile | Anyone else |
|---|---|---|
| View story (incl. deleted placeholder) | ✅ | ❌ |
| Edit (appends a version) | ✅ (not while deleted) | ❌ |
| Change who tells it | teller's side only, to profiles they own/manage | ❌ |
| Add a person while editing or restoring | teller's side or the writer only: profiles they own/manage, and the own page of someone they're connected with | ❌ |
| Remove a mention while editing | ✅ | ❌ |
| Add or take off photos while editing | ✅ | ❌ |
| Open its photos | ✅ those of the versions they may see (below) | ❌ (a reader: only those it shows now) |
| Delete (tombstone version) | ✅ | ❌ |
| View history, restore a version | ✅ the versions they may see (below) | ❌ |
| Permanent delete | ✅ after delete, 2 involved profiles only; at once or after 30 days (below) | ❌ |
| Stop a permanent delete that is waiting | only whoever started it | ❌ |
| Share with a reader | ✅ teller's side only | ❌ |
| Stop sharing with a reader | ✅ | ❌ (a reader: only a share with a page they own or help look after, which ends it for everyone who reads through that page) |

Invariants:
- A profile someone has as their own ("this is me") can't be handed over.
- Only the teller's side, or the account that wrote the story, may add a person to it, by editing or restoring. This includes pages the editor looks after and the editor's own page. Everyone else in the story can still change its words and remove mentions.
- History shows a version to whoever has a role on that version's teller, on someone mentioned in it, or on the story's current teller. What a live story says now is shown to all its people. Someone added later isn't sent the versions from before, and restoring one of those answers like a version that doesn't exist. A deletion entry carries no words and is shown to all the story's people. For a memory, "mentioned" means in the memory itself. A memory that belongs to one account has only that account on its teller's side here: others who look after the teller's page aren't sent its versions.
- Only a memory's teller's side may edit, delete, restore or erase it.
- Permanent delete counts everyone who has ever been in the story, across all versions. For a memory: its teller and the people mentioned in the memory itself.
- Permanent delete happens at once only when no other account looks after a counted page. Otherwise the story stays deleted for 30 days, and then a daily job erases it. Told in "Waiting for you", until they put it away: every other account that looks after a counted page at the time, also one that starts during the 30 days, if it can still see the story. Someone whose page was edited out of the story can't, so their side makes it wait but they aren't told. Only whoever started it can stop it, by keeping or restoring the story; nobody else can stop or extend it themselves.
- A permanent delete stops by itself, and the story stays deleted for its people to restore or erase, when whoever started it no longer has a place in the story: a helper who was removed or stepped down, or an account that has closed. So an owner can stop their own helper's by removing them, but never that of someone whose own page is in the story.
- A story about someone marked as remembered can't be erased by one person, unless they look after every counted page that anyone looks after. A mark counts for 30 days after it is cleared, so the page's owner can't clear it and erase the story straight away; after that the story is like any other, and the other side is still told 30 days ahead. If someone is marked while a permanent delete is waiting, the same rule stops it at once and the story stays deleted, for its people to restore: a page's owner can stop one that way. Marking someone while an erase is being started waits for it, and then stops it too. It also stops when whoever started it no longer looks after everyone in such a story. Clearing the mark starts nothing again. Erasing a whole page (`erase_page`) and closing an account keep their own rules.
- Restoring a version is checked like an edit: its teller and mentions must be ones you could choose, or already in the current version.
- For a memory, the counted pages are its own, and one of them makes it wait even when it isn't in the original.
- Deleted stories come back without content; only history has it. They say who was in them to their people, not who told them, and give readers none of their people. Nor can a reader find out by asking: a filter on someone, "is this person remembered" and a request about them answer for a deleted story as if it weren't there. Who wrote it down, who deleted it and when are still sent to both, and a reader is also sent who shared it. Only a deleted memory still tells its own teller's side that it is theirs, so they can restore or erase it.
- `seenBy` tells a story's people who can read it now. It names accounts only through pages the viewer can open; a page they can't open never says whether anyone has an account.
- Labels end with the access they were set under.
- Names work like nicknames: everyone in or reading a story sees each person by their own name for them, or else by the page's name, also when they can't open that page. The story's words stay as written. An account that is closing shows as "Someone", or by the name its story saved. (Until 2026-12-26 this line said that nobody sees the full name of a profile they can't open. That has been untrue since 2026-11-26.)
- A photo is checked every time it is downloaded, by the same rules as the story, version or page it is on, so after losing access nothing more can be downloaded. One that phone had already opened can show again from its memory until the story or page is loaded again, the account signs out or the app closes. Nobody can make a link to a photo, list the files, or change or delete one. A photo belongs to one story or one page for good. Until it is saved with one, nobody can open it, not even whoever uploaded it.
- A page's photo is shown only to people who can open that page. The old one is erased when it changes.
- What someone asked Home not to bring up is theirs alone. Nobody else can see it, and it changes nobody's access.
- A saved copy or a book is made on the phone from what the account can read at that moment, and holds nothing else. It can't be taken back. An account that is closing can't make one.
- Changing your name (`set_my_name`) changes your own page's name only if the two were the same.
- Exactly one owner per profile.
- A story mentions at least one profile other than its teller.
- Versions are append-only; only permanent delete removes them.
- Transfer: the new owner gets ownership once they accept. The previous owner keeps no access, unless the offer said they stay on to help; the app's switch for that starts on, and whoever accepts is told first. The new owner can remove them. Either way they keep every story their own page is in.
- An unfinished story is only on the phone it was written on. The server never has it.
- Every access change and story lifecycle event is written to the audit log. Setting a label or a Home choice is not: they are private.

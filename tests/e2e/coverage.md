# E2E coverage map

Every test in this folder is named after the story it checks in the catalogue, `docs/user-stories.md` section 6 (`US-AUTH-01: …`). The catalogue is the source of truth for stories.

- One catalogue story is often checked by several tests, so an ID can appear on several rows. A test that covers two stories names both (`US-CLAIM-06 / US-MANAGE-08`); its row is under the first and says "also".
- **Was** is the provisional ID the test had before it was renamed to the catalogue (2026-12-12). It stays in the test name for one release so older notes can be traced, and is written without the `US-` prefix so tools do not mistake it for a story ID.
- **real** = runs against the API as built today (`src/api/contract.ts`). **todo** = an `it.todo` marking a gap found in the built API's own behaviour, not a planned feature.
- This file is generated from the test names; regenerate it rather than editing by hand if they drift. Check it with `.claude/skills/audit-functionality/trace.sh` (expect no ORPHAN) and compare the totals with the `npm run test:e2e` summary (passed = real, todo = todo).

| File | Catalogue areas | Real | Todo |
|---|---|---|---|
| `auth.e2e.ts` | AUTH, PRIVACY, SELF, SUCCESSION | 12 | 3 |
| `profiles.e2e.ts` | GHOST, MANAGE, MEMORIAL, PEOPLE, PRIVACY, SELF | 16 | 4 |
| `composing.e2e.ts` | A11Y, COMPOSE, CONNECT, DATE, MENTION, VERSION | 20 | 1 |
| `timelines.e2e.ts` | BIO, DATE, DELETE, HOME, MENTION | 11 | 2 |
| `history.e2e.ts` | COMPOSE, MENTION, OFFLINE, VERSION | 10 | 3 |
| `deletion.e2e.ts` | DELETE | 8 | 2 |
| `access.e2e.ts` | CLAIM, MANAGE, NOTIF, PRIVACY, SELF | 17 | 3 |
| `handover.e2e.ts` | CLAIM, INVITE, MANAGE, PRIVACY | 14 | 0 |
| `isolation.e2e.ts` | AUD, DELETE, GHOST, MENTION, OPS, PRIVACY | 10 | 2 |
| `sharing.e2e.ts` | AUD, DELETE, GHOST, HOME, MENTION | 12 | 0 |
| **Total** | | **130** | **20** |

| ID | Behaviour | File | Status | Was |
|---|---|---|---|---|
| US-AUTH-01 | a wrong code is refused and signs nobody in | `auth.e2e.ts` | real | AUTH-02 |
| US-AUTH-01 | a new person signs in with the 6-digit code emailed to them | `auth.e2e.ts` | real | AUTH-01 |
| US-AUTH-01 | a code works once | `auth.e2e.ts` | real | AUTH-03 |
| US-AUTH-02 | until onboarding is finished there is no account and the API stays closed | `auth.e2e.ts` | real | AUTH-04 |
| US-AUTH-02 | onboarding needs a name; a separate full name is optional (owner input 2026-11-26) | `auth.e2e.ts` | real | AUTH-05 |
| US-AUTH-02 | onboarding creates the account and the profile that represents them, together | `auth.e2e.ts` | real | AUTH-06 |
| US-AUTH-02 | onboarding twice changes nothing | `auth.e2e.ts` | real | AUTH-07 |
| US-AUTH-03 | signing out closes the API on that device | `auth.e2e.ts` | real | AUTH-08 |
| US-AUTH-01 | signing in again returns the same account without onboarding | `auth.e2e.ts` | real | AUTH-09 |
| US-AUTH-04 | a signed-out visitor can call nothing | `auth.e2e.ts` | real | AUTH-10 |
| US-PRIVACY-04 | the tables behind the API are unreachable, signed in or not | `auth.e2e.ts` | real | AUTH-11 |
| US-AUTH-02 | onboarding refuses names that are too long or only blank lines, as "invalid" | `auth.e2e.ts` | real | AUTH-12 |
| US-AUTH-01 | requesting codes too fast shows the "Too many attempts" message — not exercised here because it would burn the shared sign-in budget | `auth.e2e.ts` | todo — gap | AUTH-13 |
| US-SELF-03 | there is no way to change the account display name or email after onboarding | `auth.e2e.ts` | todo — gap | AUTH-14 |
| US-SUCCESSION-06 | deleting a login cascades its access grants away and can leave profiles with no owner; no API or rule for account deletion yet | `auth.e2e.ts` | todo — gap | AUTH-15 |
| US-SELF-01 | my own profile is marked as me and is not a ghost | `profiles.e2e.ts` | real | SELF-01 |
| US-SELF-02 | I can edit my own profile; my account name is separate | `profiles.e2e.ts` | real | SELF-02 |
| US-SELF-01 | nobody else can see or edit my profile | `profiles.e2e.ts` | real | SELF-03 |
| US-GHOST-01 | I create a profile for someone with no login and become its owner | `profiles.e2e.ts` | real | GHOST-01 |
| US-GHOST-01 | a ghost profile needs a name, and name, relationship and note have limits | `profiles.e2e.ts` | real | GHOST-02 |
| US-GHOST-03 | the owner edits a ghost profile; an unrelated account cannot | `profiles.e2e.ts` | real | GHOST-03 |
| US-GHOST-04 | I choose what I call someone, and can change or clear it | `profiles.e2e.ts` | real | GHOST-04 |
| US-MANAGE-06 | a profile shows who owns it and who helps manage it | `profiles.e2e.ts` | real | GHOST-05 |
| US-MANAGE-02 | a manager can edit the profile too | `profiles.e2e.ts` | real | GHOST-06 |
| US-PRIVACY-07 | what I call someone is private to my account | `profiles.e2e.ts` | real | GHOST-07 |
| US-GHOST-05 | a person added while writing can be mentioned straight away | `profiles.e2e.ts` | real | GHOST-08 |
| US-PEOPLE-01 | my people list starts with me, then everyone else by what I call them | `profiles.e2e.ts` | real | PEOPLE-01 |
| US-SELF-05 | the list tells profiles I own from ones I help manage, and holds nothing else | `profiles.e2e.ts` | real | PEOPLE-02 |
| US-PEOPLE-03 | each person shows how many stories involve them | `profiles.e2e.ts` | real | PEOPLE-03 |
| US-PEOPLE-02 | searching people by name or relationship is filtered on the device (story search is server-side: US-SEARCH-01) | `profiles.e2e.ts` | todo — gap, UI only | PEOPLE-04 |
| US-PEOPLE-08 | the people list is not paginated (docs/architecture.md, known scale limits) | `profiles.e2e.ts` | todo — gap | PEOPLE-05 |
| US-GHOST-06 | there is no way to delete, archive or merge a ghost profile | `profiles.e2e.ts` | todo — gap | GHOST-09 |
| US-PEOPLE-03 | storyCount includes deleted stories — confirm that is intended | `profiles.e2e.ts` | todo — gap | PEOPLE-06 |
| US-MEMORIAL-01 | only the owner can set or clear the marker; managers and others cannot | `profiles.e2e.ts` | real | — |
| US-MEMORIAL-01 | a remembered profile cannot be claimed, and someone reading about her can tell | `profiles.e2e.ts` | real | — |
| US-COMPOSE-01 | I write a story as myself about someone | `composing.e2e.ts` | real | STORY-01 |
| US-COMPOSE-03 | I write down a story in someone else's voice | `composing.e2e.ts` | real | STORY-02 |
| US-COMPOSE-04 | a title is optional but the story needs words, within limits | `composing.e2e.ts` | real | STORY-03 |
| US-COMPOSE-03 | I can only tell a story as someone I own or manage | `composing.e2e.ts` | real | STORY-04 |
| US-COMPOSE-02 | a story must mention at least one person other than its teller | `composing.e2e.ts` | real | MENTION-01 |
| US-MENTION-02 | I can only mention people I own or manage, and a refusal reveals nothing | `composing.e2e.ts` | real | MENTION-02 |
| US-MENTION-01 | a story can mention several people; repeats count once | `composing.e2e.ts` | real | MENTION-03 |
| US-MENTION-01 | text that only looks like a mention is just text | `composing.e2e.ts` | real | MENTION-04 |
| US-A11Y-09 | refusals arrive as plain sentences a person can act on | `composing.e2e.ts` | real | A11Y-01 |
| US-DATE-01 | a date can be exact to the day, the month or just the year | `composing.e2e.ts` | real | DATE-01 |
| US-DATE-01 | a date can be a decade, and can be marked "around" | `composing.e2e.ts` | real | DATE-02 |
| US-DATE-02 | a date can be a range, which cannot end before it starts | `composing.e2e.ts` | real | DATE-03 |
| US-DATE-03 | dates that cannot exist are refused | `composing.e2e.ts` | real | DATE-04 |
| US-DATE-03 | a story can't happen in the future | `composing.e2e.ts` | real | DATE-05 |
| US-COMPOSE-04 | a name or story made only of line breaks and tabs counts as empty | `composing.e2e.ts` | real | STORY-07 |
| US-DATE-02 | a range cannot end in the future | `composing.e2e.ts` | real | DATE-06 |
| US-DATE-03 | fractional years, months and days are refused as "invalid" | `composing.e2e.ts` | real | DATE-07 |
| US-DATE-05 | the date defaults to today in the composer; nothing server-side to test | `composing.e2e.ts` | todo — gap, UI only | DATE-08 |
| US-MENTION-03 | the words stay as written, while each reader sees people by the name they use | `composing.e2e.ts` | real | MENTION-05 |
| US-VERSION-06 | a story shows who wrote it down and who last changed it, relative to the reader | `composing.e2e.ts` | real | STORY-05 |
| US-CONNECT-06 | a reader sees everyone in the story, but can only open the people they own or manage | `composing.e2e.ts` | real | STORY-06 |
| US-HOME-01 | home shows every story I can see, newest first | `timelines.e2e.ts` | real | FEED-01 |
| US-MENTION-04 | a person's timeline shows the stories they tell or are mentioned in | `timelines.e2e.ts` | real | FEED-02 |
| US-BIO-02 | a timeline can be narrowed to stories two people share | `timelines.e2e.ts` | real | FEED-03 |
| US-DATE-04 | stories sort by when they were added or when they happened, either way round | `timelines.e2e.ts` | real | FEED-04 |
| US-HOME-01 | long lists load a page at a time with no repeats and no gaps | `timelines.e2e.ts` | real | FEED-05 |
| US-HOME-01 | an exactly full last page has no next cursor, so "Load more" shows only when there is more | `timelines.e2e.ts` | real | FEED-06 |
| US-BIO-01 | unknown sort options are refused, and a timeline I cannot see looks like one that does not exist | `timelines.e2e.ts` | real | FEED-07 |
| US-HOME-01 | an empty timeline is an empty page, not an error | `timelines.e2e.ts` | real | FEED-08 |
| US-DATE-04 | stories dated the same still page in a stable order | `timelines.e2e.ts` | real | FEED-09 |
| US-DELETE-01 | a deleted story stays in the list, marked deleted, for the people who can restore it | `timelines.e2e.ts` | real | FEED-10 |
| US-HOME-01 | a page never holds more than 50 stories, and always at least one | `timelines.e2e.ts` | real | FEED-11 |
| US-HOME-09 | deleted stories cannot be filtered out of (or into) a list server-side | `timelines.e2e.ts` | todo — gap | FEED-12 |
| US-BIO-02 | withProfileId is not checked for access (it only ever narrows what the caller can already see) — confirm that is intended | `timelines.e2e.ts` | todo — gap | FEED-13 |
| US-CONSENT-03 | the person a story is about keeps it off their own page and puts it back; it stays readable and on every other list, the teller is not told, nobody else can | `timelines.e2e.ts` | real | ACT-03 |
| US-VERSION-01 | editing adds a new version and leaves the old one untouched | `history.e2e.ts` | real | VER-01 |
| US-VERSION-03 | history shows who changed what and when, from the reader’s point of view | `history.e2e.ts` | real | VER-02 |
| US-VERSION-02 | saving without changing anything adds no version | `history.e2e.ts` | real | VER-03 |
| US-COMPOSE-02 | an edit obeys the same rules as a new story | `history.e2e.ts` | real | VER-04 |
| US-VERSION-05 | a co-owner keeps what was already there, but can only add people they own or manage | `history.e2e.ts` | real | VER-05 |
| US-MENTION-06 | who can see a story follows who is in its latest version | `history.e2e.ts` | real | VER-06 |
| US-VERSION-04 | restoring an earlier version copies it forward as a new version | `history.e2e.ts` | real | VER-07 |
| US-VERSION-04 | only a real, different version of this story can be restored | `history.e2e.ts` | real | VER-08 |
| US-VERSION-07 | two people saving at the same moment both get a version; nothing is lost | `history.e2e.ts` | real | VER-09 |
| US-OFFLINE-05 | there is no edit-conflict warning — the later of two simultaneous saves silently becomes current | `history.e2e.ts` | todo — gap | VER-10 |
| US-VERSION-11 | any co-owner can edit another party out of a story, which removes that party’s access to it and its history (decisions.md open question c) | `history.e2e.ts` | todo — gap | VER-11 |
| US-VERSION-12 | restoring is checked like an edit: no bringing back someone you could not add (decision 5) | `history.e2e.ts` | real | VER-12 |
| US-VERSION-03 | history is returned whole, not paginated | `history.e2e.ts` | todo — gap | VER-13 |
| US-DELETE-01 | deleting hides a story behind a tombstone that its co-owners can still see | `deletion.e2e.ts` | real | DEL-01 |
| US-DELETE-02 | a deleted story cannot be edited or deleted again | `deletion.e2e.ts` | real | DEL-02 |
| US-DELETE-02 | a deleted story can be brought back from its history | `deletion.e2e.ts` | real | DEL-03 |
| US-DELETE-03 | permanent delete is a second step after delete, and erases every version | `deletion.e2e.ts` | real | DEL-04 |
| US-DELETE-03 | with two people in a story, either side can delete it and erase it | `deletion.e2e.ts` | real | DEL-05 |
| US-DELETE-04 | a story with three or more people can be deleted and restored, but not erased by one side | `deletion.e2e.ts` | real | REM-01 |
| US-DELETE-15 | editing someone out does not unlock permanent delete; everyone ever in the story counts (decision 4) | `deletion.e2e.ts` | real | REM-02 |
| US-DELETE-05 | a deleted three-person story stays as a tombstone indefinitely; the removal-request flow that would resolve it is not built | `deletion.e2e.ts` | todo — gap | REM-03 |
| US-DELETE-09 | permanent delete needs no agreement from the other side, who is not told (decisions.md open question a) | `deletion.e2e.ts` | todo — gap | DEL-06 |
| US-DELETE-14 | the server withholds a deleted story’s content; only history has it (decision 8) | `deletion.e2e.ts` | real | DEL-07 |
| US-MANAGE-01 | the owner adds a manager by their Stories email, and the profile and its stories appear for them | `access.e2e.ts` | real | MGR-01 |
| US-MANAGE-01 | a profile can have several managers; emails match whatever their case or spacing | `access.e2e.ts` | real | MGR-02 |
| US-MANAGE-01 | adding a manager fails clearly for an unknown email or someone who already has access | `access.e2e.ts` | real | MGR-03 |
| US-MANAGE-02 | a manager can tell stories as the profile and work on its stories, within the people they manage | `access.e2e.ts` | real | MGR-04 |
| US-MANAGE-03 | a manager cannot change who has access | `access.e2e.ts` | real | MGR-05 |
| US-MANAGE-04 | the owner cannot be removed, by anyone | `access.e2e.ts` | real | MGR-06 |
| US-MANAGE-04 | a manager can step down | `access.e2e.ts` | real | MGR-07 |
| US-MANAGE-04 | the owner removes a manager and their access ends at once | `access.e2e.ts` | real | MGR-08 |
| US-MANAGE-05 | a removed manager keeps the stories that involve their own profile, and nothing else | `access.e2e.ts` | real | MGR-09 |
| US-CLAIM-01 | only the owner can hand a profile over, and only to a real, different account | `access.e2e.ts` | real | OWN-01 |
| US-CLAIM-02 | handing over by email makes them the owner; the previous owner keeps no access | `access.e2e.ts` | real | OWN-02 |
| US-CLAIM-04 | handing over one profile leaves my other profiles alone | `access.e2e.ts` | real | OWN-03 |
| US-CLAIM-02 | the previous owner still sees stories that involve their own profile, but can no longer add the person to new ones | `access.e2e.ts` | real | OWN-04 |
| US-CLAIM-03 | the new owner runs the profile: shares it, including with the previous owner | `access.e2e.ts` | real | OWN-05 |
| US-CLAIM-05 | handing over to an existing manager promotes them and keeps the other managers | `access.e2e.ts` | real | OWN-06 |
| US-SELF-08 | nobody can hand over the profile that is their own (decision 3) | `access.e2e.ts` | real | OWN-08 |
| US-CLAIM-06 | a direct handover or manager grant still lands on an account at once, without its consent or any notice; offers ask first (also US-MANAGE-08) | `access.e2e.ts` | todo — gap, awaits owner decision FN-12 | OWN-09 |
| US-CLAIM-01 | handing over to an account id that does not exist is refused as "invalid" | `access.e2e.ts` | real | OWN-10 |
| US-PRIVACY-03 | adding by email tells an owner whether that email has a Stories account (decisions.md, revisit with invitations) | `access.e2e.ts` | todo — gap | MGR-10 |
| US-NOTIF-02 | nobody is told when access changes — not the owner when a manager steps down, nor a manager who is added or removed | `access.e2e.ts` | todo — gap | MGR-11 |
| US-INVITE-05 | offering looks the same whether or not the email has an account yet | `handover.e2e.ts` | real | OFFER-01 |
| US-CLAIM-07 | Dad signs up with the offered email, says "that’s me", and the profile becomes his own | `handover.e2e.ts` | real | OFFER-02 |
| US-CLAIM-06 | nothing changes until the recipient accepts; they can decline, and the owner can cancel | `handover.e2e.ts` | real | OFFER-03 |
| US-CLAIM-06 | a transfer ends the pending offer; the new owner never sees it and it cannot come back | `handover.e2e.ts` | real | OFFER-03 |
| US-CLAIM-06 | accepting "look after them" makes the recipient the owner; the giver can choose to step away | `handover.e2e.ts` | real | OFFER-04 |
| US-CLAIM-06 | "Not me" before setting up is remembered; the offer stays out of waiting and cannot come back | `handover.e2e.ts` | real | OFFER-04 |
| US-CLAIM-01 | only the owner offers, never their own profile, never to their own email, and only to an email | `handover.e2e.ts` | real | OFFER-05 |
| US-CLAIM-06 | an offer can only be answered by the person it was sent to | `handover.e2e.ts` | real | OFFER-06 |
| US-CLAIM-06 | a refused offer is told to the owner who sent it, and a new offer clears it | `handover.e2e.ts` | real | ACT-R2-01 |
| US-MANAGE-01 | someone a story was shared with asks to help look after a person in it; the owner approves | `handover.e2e.ts` | real | REQ-01 |
| US-CLAIM-07 | "this is me": the owner approves and the profile becomes the asker’s own | `handover.e2e.ts` | real | REQ-02 |
| US-PRIVACY-01 | asking needs a story you can see; strangers learn nothing, and asks can be declined or withdrawn | `handover.e2e.ts` | real | REQ-03 |
| US-NOTIF-02 | a declined request names the person, by the name the asker saw | `handover.e2e.ts` | real | FN-R2-01 |
| US-CLAIM-08 | "this is me" is refused for someone whose own profile already has stories (merging is not built) | `handover.e2e.ts` | real | REQ-04 |
| US-AUD-01 | a story is seen only by accounts that own or manage someone in it | `isolation.e2e.ts` | real | ISO-01 |
| US-GHOST-02 | an unrelated account finds nothing of another family anywhere | `isolation.e2e.ts` | real | ISO-02 |
| US-PRIVACY-01 | looking at something hidden is indistinguishable from looking at something that does not exist | `isolation.e2e.ts` | real | ISO-03 |
| US-PRIVACY-02 | trying to change something hidden is refused exactly like something that does not exist, and changes nothing | `isolation.e2e.ts` | real | ISO-04 |
| US-AUD-01 | a manager is let into one profile, not the rest of the family | `isolation.e2e.ts` | real | ISO-05 |
| US-PRIVACY-01 | a deleted story is as invisible to outsiders as a live one | `isolation.e2e.ts` | real | ISO-06 |
| US-DELETE-12 | every step in a story’s life is recorded with who did it, and the record outlives the story | `isolation.e2e.ts` | real | AUDIT-01 |
| US-OPS-01 | every change to who can reach a profile is recorded with who did it and to whom | `isolation.e2e.ts` | real | AUDIT-02 |
| US-OPS-02 | nobody can read the audit trail through the app — there is no API for it | `isolation.e2e.ts` | todo — gap | AUDIT-03 |
| US-OPS-02 | story events are not linked to the profiles involved, so "what happened to Dad’s stories" cannot be answered from the trail | `isolation.e2e.ts` | todo — gap | AUDIT-04 |
| US-PRIVACY-10 | a relationship label ends with the access it was set under (decision 9) | `isolation.e2e.ts` | real | ISO-07 |
| US-MENTION-03 | names are nicknames: the writer’s names stay in the text, everyone else sees real names (owner input 2026-11-26) | `isolation.e2e.ts` | real | ISO-08 |
| US-AUD-03 | the teller’s side shares a story by email; the reader finds it in their feed, marked as shared | `sharing.e2e.ts` | real | SHARE-01 |
| US-MENTION-03 | a reader sees everyone by their real name; the writer’s words stay in the text | `sharing.e2e.ts` | real | TELLER-01 |
| US-GHOST-04 | a nickname only changes what its owner sees, like a nickname on Discord | `sharing.e2e.ts` | real | TELLER-02 |
| US-AUD-04 | a reader can read but never change: no edit, delete, restore, history, purge or re-sharing | `sharing.e2e.ts` | real | SHARE-02 |
| US-AUD-09 | only the teller’s side can widen the audience; anyone in the story can narrow it | `sharing.e2e.ts` | real | SHARE-03 |
| US-AUD-03 | sharing refuses unknown emails and people who can already see it | `sharing.e2e.ts` | real | SHARE-04 |
| US-AUD-08 | a reader can leave a story shared with them | `sharing.e2e.ts` | real | SHARE-05 |
| US-DELETE-07 | a deleted shared story shows the reader a tombstone with no content | `sharing.e2e.ts` | real | SHARE-06 |
| US-AUD-04 | sharing one story opens nothing else: not the people in it, not their other stories | `sharing.e2e.ts` | real | SHARE-07 |
| US-AUD-07 | a manager of Dad is named in the audience of a story about Dad, and can read it | `sharing.e2e.ts` | real | — |
| US-HOME-04 | the reader note names who actually shared it, not who wrote it | `sharing.e2e.ts` | real | AUD-04 |
| US-DELETE-01 | the delete warning is true: everyone who could see it sees it was deleted; anyone looking after someone in it can bring it back | `sharing.e2e.ts` | real | — |

# E2E coverage map

Provisional story IDs for the user-story suite in this folder. The catalogue (`docs/user-stories.md`, written separately) is the source of truth for stories; these IDs exist only so tests can be traced, and will be reconciled with it.

- An ID appears in exactly two places: the test name in its `*.e2e.ts` file and its row here. To rename, find-and-replace the ID across `tests/e2e/`.
- **real** = runs against the API as built today (`src/api/contract.ts`). **todo** = an `it.todo` marking a gap found in the built API's own behaviour, not a planned feature. Planned features get slotted in from the catalogue.
- This table is generated from the test names; regenerate it rather than editing by hand if they drift.

| File | Areas | Real | Todo |
|---|---|---|---|
| `auth.e2e.ts` | AUTH | 12 | 3 |
| `profiles.e2e.ts` | SELF, GHOST, PEOPLE | 14 | 4 |
| `composing.e2e.ts` | STORY, MENTION, DATE (+ A11Y-01) | 20 | 1 |
| `timelines.e2e.ts` | FEED | 11 | 2 |
| `history.e2e.ts` | VER | 10 | 3 |
| `deletion.e2e.ts` | DEL, REM | 8 | 2 |
| `access.e2e.ts` | MGR, OWN | 17 | 4 |
| `isolation.e2e.ts` | ISO, AUDIT | 10 | 2 |
| `sharing.e2e.ts` | SHARE, TELLER | 9 | 0 |
| **Total** | | **111** | **21** |

| ID | Behaviour | File | Status |
|---|---|---|---|
| US-AUTH-02 | a wrong code is refused and signs nobody in | `auth.e2e.ts` | real |
| US-AUTH-01 | a new person signs in with the 6-digit code emailed to them | `auth.e2e.ts` | real |
| US-AUTH-03 | a code works once | `auth.e2e.ts` | real |
| US-AUTH-04 | until onboarding is finished there is no account and the API stays closed | `auth.e2e.ts` | real |
| US-AUTH-05 | onboarding needs a display name and a full name | `auth.e2e.ts` | real |
| US-AUTH-06 | onboarding creates the account and the profile that represents them, together | `auth.e2e.ts` | real |
| US-AUTH-07 | onboarding twice changes nothing | `auth.e2e.ts` | real |
| US-AUTH-08 | signing out closes the API on that device | `auth.e2e.ts` | real |
| US-AUTH-09 | signing in again returns the same account without onboarding | `auth.e2e.ts` | real |
| US-AUTH-10 | a signed-out visitor can call nothing | `auth.e2e.ts` | real |
| US-AUTH-11 | the tables behind the API are unreachable, signed in or not | `auth.e2e.ts` | real |
| US-AUTH-12 | onboarding refuses names that are too long or only blank lines, as "invalid" | `auth.e2e.ts` | real |
| US-AUTH-13 | requesting codes too fast shows the "Too many attempts" message — not exercised here because it would burn the shared sign-in budget | `auth.e2e.ts` | todo — gap |
| US-AUTH-14 | there is no way to change the account display name or email after onboarding | `auth.e2e.ts` | todo — gap |
| US-AUTH-15 | deleting a login cascades its access grants away and can leave profiles with no owner; no API or rule for account deletion yet | `auth.e2e.ts` | todo — gap |
| US-SELF-01 | my own profile is marked as me and is not a ghost | `profiles.e2e.ts` | real |
| US-SELF-02 | I can edit my own profile; my account name is separate | `profiles.e2e.ts` | real |
| US-SELF-03 | nobody else can see or edit my profile | `profiles.e2e.ts` | real |
| US-GHOST-01 | I create a profile for someone with no login and become its owner | `profiles.e2e.ts` | real |
| US-GHOST-02 | a ghost profile needs a name, and name, relationship and note have limits | `profiles.e2e.ts` | real |
| US-GHOST-03 | the owner edits a ghost profile; an unrelated account cannot | `profiles.e2e.ts` | real |
| US-GHOST-04 | I choose what I call someone, and can change or clear it | `profiles.e2e.ts` | real |
| US-GHOST-05 | a profile shows who owns it and who helps manage it | `profiles.e2e.ts` | real |
| US-GHOST-06 | a manager can edit the profile too | `profiles.e2e.ts` | real |
| US-GHOST-07 | what I call someone is private to my account | `profiles.e2e.ts` | real |
| US-GHOST-08 | a person added while writing can be mentioned straight away | `profiles.e2e.ts` | real |
| US-PEOPLE-01 | my people list starts with me, then everyone else by what I call them | `profiles.e2e.ts` | real |
| US-PEOPLE-02 | the list tells profiles I own from ones I help manage, and holds nothing else | `profiles.e2e.ts` | real |
| US-PEOPLE-03 | each person shows how many stories involve them | `profiles.e2e.ts` | real |
| US-PEOPLE-04 | searching people by name or relationship is filtered on the device; there is no server search to test here | `profiles.e2e.ts` | todo — gap |
| US-PEOPLE-05 | the people list is not paginated (docs/architecture.md, known scale limits) | `profiles.e2e.ts` | todo — gap |
| US-GHOST-09 | there is no way to delete, archive or merge a ghost profile | `profiles.e2e.ts` | todo — gap |
| US-PEOPLE-06 | storyCount includes deleted stories — confirm that is intended | `profiles.e2e.ts` | todo — gap |
| US-STORY-01 | I write a story as myself about someone | `composing.e2e.ts` | real |
| US-STORY-02 | I write down a story in someone else's voice | `composing.e2e.ts` | real |
| US-STORY-03 | a title is optional but the story needs words, within limits | `composing.e2e.ts` | real |
| US-STORY-04 | I can only tell a story as someone I own or manage | `composing.e2e.ts` | real |
| US-MENTION-01 | a story must mention at least one person other than its teller | `composing.e2e.ts` | real |
| US-MENTION-02 | I can only mention people I own or manage, and a refusal reveals nothing | `composing.e2e.ts` | real |
| US-MENTION-03 | a story can mention several people; repeats count once | `composing.e2e.ts` | real |
| US-MENTION-04 | text that only looks like a mention is just text | `composing.e2e.ts` | real |
| US-A11Y-01 | refusals arrive as plain sentences a person can act on | `composing.e2e.ts` | real |
| US-DATE-01 | a date can be exact to the day, the month or just the year | `composing.e2e.ts` | real |
| US-DATE-02 | a date can be a decade, and can be marked "around" | `composing.e2e.ts` | real |
| US-DATE-03 | a date can be a range, which cannot end before it starts | `composing.e2e.ts` | real |
| US-DATE-04 | dates that cannot exist are refused | `composing.e2e.ts` | real |
| US-DATE-05 | a story can't happen in the future | `composing.e2e.ts` | real |
| US-STORY-07 | a name or story made only of line breaks and tabs counts as empty | `composing.e2e.ts` | real |
| US-DATE-06 | a range cannot end in the future | `composing.e2e.ts` | real |
| US-DATE-07 | fractional years, months and days are refused as "invalid" | `composing.e2e.ts` | real |
| US-DATE-08 | the date defaults to today in the composer; nothing server-side to test | `composing.e2e.ts` | todo — gap |
| US-MENTION-05 | the words stay as written, while each reader sees people by the name they use | `composing.e2e.ts` | real |
| US-STORY-05 | a story shows who wrote it down and who last changed it, relative to the reader | `composing.e2e.ts` | real |
| US-STORY-06 | a reader sees everyone in the story, but can only open the people they own or manage | `composing.e2e.ts` | real |
| US-FEED-01 | home shows every story I can see, newest first | `timelines.e2e.ts` | real |
| US-FEED-02 | a person's timeline shows the stories they tell or are mentioned in | `timelines.e2e.ts` | real |
| US-FEED-03 | a timeline can be narrowed to stories two people share | `timelines.e2e.ts` | real |
| US-FEED-04 | stories sort by when they were added or when they happened, either way round | `timelines.e2e.ts` | real |
| US-FEED-05 | long lists load a page at a time with no repeats and no gaps | `timelines.e2e.ts` | real |
| US-FEED-06 | a page that happens to be exactly full is followed by an empty last page | `timelines.e2e.ts` | real |
| US-FEED-07 | unknown sort options are refused, and a timeline I cannot see looks like one that does not exist | `timelines.e2e.ts` | real |
| US-FEED-08 | an empty timeline is an empty page, not an error | `timelines.e2e.ts` | real |
| US-FEED-09 | stories dated the same still page in a stable order | `timelines.e2e.ts` | real |
| US-FEED-10 | a deleted story stays in the list, marked deleted, for the people who can restore it | `timelines.e2e.ts` | real |
| US-FEED-11 | a page never holds more than 50 stories, and always at least one | `timelines.e2e.ts` | real |
| US-FEED-12 | deleted stories cannot be filtered out of (or into) a list server-side | `timelines.e2e.ts` | todo — gap |
| US-FEED-13 | withProfileId is not checked for access (it only ever narrows what the caller can already see) — confirm that is intended | `timelines.e2e.ts` | todo — gap |
| US-VER-01 | editing adds a new version and leaves the old one untouched | `history.e2e.ts` | real |
| US-VER-02 | history shows who changed what and when, from the reader’s point of view | `history.e2e.ts` | real |
| US-VER-03 | saving without changing anything adds no version | `history.e2e.ts` | real |
| US-VER-04 | an edit obeys the same rules as a new story | `history.e2e.ts` | real |
| US-VER-05 | a co-owner keeps what was already there, but can only add people they own or manage | `history.e2e.ts` | real |
| US-VER-06 | who can see a story follows who is in its latest version | `history.e2e.ts` | real |
| US-VER-07 | restoring an earlier version copies it forward as a new version | `history.e2e.ts` | real |
| US-VER-08 | only a real, different version of this story can be restored | `history.e2e.ts` | real |
| US-VER-09 | two people saving at the same moment both get a version; nothing is lost | `history.e2e.ts` | real |
| US-VER-10 | there is no edit-conflict warning — the later of two simultaneous saves silently becomes current | `history.e2e.ts` | todo — gap |
| US-VER-11 | any co-owner can edit another party out of a story, which removes that party’s access to it and its history (decisions.md open question c) | `history.e2e.ts` | todo — gap |
| US-VER-12 | restoring is checked like an edit: no bringing back someone you could not add (decision 5) | `history.e2e.ts` | real |
| US-VER-13 | history is returned whole, not paginated | `history.e2e.ts` | todo — gap |
| US-DEL-01 | deleting hides a story behind a tombstone that its co-owners can still see | `deletion.e2e.ts` | real |
| US-DEL-02 | a deleted story cannot be edited or deleted again | `deletion.e2e.ts` | real |
| US-DEL-03 | a deleted story can be brought back from its history | `deletion.e2e.ts` | real |
| US-DEL-04 | permanent delete is a second step after delete, and erases every version | `deletion.e2e.ts` | real |
| US-DEL-05 | with two people in a story, either side can delete it and erase it | `deletion.e2e.ts` | real |
| US-REM-01 | a story with three or more people can be deleted and restored, but not erased by one side | `deletion.e2e.ts` | real |
| US-REM-02 | editing someone out does not unlock permanent delete; everyone ever in the story counts (decision 4) | `deletion.e2e.ts` | real |
| US-REM-03 | a deleted three-person story stays as a tombstone indefinitely; the removal-request flow that would resolve it is not built | `deletion.e2e.ts` | todo — gap |
| US-DEL-06 | permanent delete needs no agreement from the other side, who is not told (decisions.md open question a) | `deletion.e2e.ts` | todo — gap |
| US-DEL-07 | the server withholds a deleted story’s content; only history has it (decision 8) | `deletion.e2e.ts` | real |
| US-MGR-01 | the owner adds a manager by their Stories email, and the profile and its stories appear for them | `access.e2e.ts` | real |
| US-MGR-02 | a profile can have several managers; emails match whatever their case or spacing | `access.e2e.ts` | real |
| US-MGR-03 | adding a manager fails clearly for an unknown email or someone who already has access | `access.e2e.ts` | real |
| US-MGR-04 | a manager can tell stories as the profile and work on its stories, within the people they manage | `access.e2e.ts` | real |
| US-MGR-05 | a manager cannot change who has access | `access.e2e.ts` | real |
| US-MGR-06 | the owner cannot be removed, by anyone | `access.e2e.ts` | real |
| US-MGR-07 | a manager can step down | `access.e2e.ts` | real |
| US-MGR-08 | the owner removes a manager and their access ends at once | `access.e2e.ts` | real |
| US-MGR-09 | a removed manager keeps the stories that involve their own profile, and nothing else | `access.e2e.ts` | real |
| US-OWN-01 | only the owner can hand a profile over, and only to a real, different account | `access.e2e.ts` | real |
| US-OWN-02 | handing over by email makes them the owner; the previous owner keeps no access | `access.e2e.ts` | real |
| US-OWN-03 | handing over one profile leaves my other profiles alone | `access.e2e.ts` | real |
| US-OWN-04 | the previous owner still sees stories that involve their own profile, but can no longer add the person to new ones | `access.e2e.ts` | real |
| US-OWN-05 | the new owner runs the profile: shares it, including with the previous owner | `access.e2e.ts` | real |
| US-OWN-06 | handing over to an existing manager promotes them and keeps the other managers | `access.e2e.ts` | real |
| US-OWN-07 | handing a profile to the person it represents does not mark it claimed — it stays a ghost and their account still points at their old self profile | `access.e2e.ts` | todo — gap |
| US-OWN-08 | nobody can hand over the profile that is their own (decision 3) | `access.e2e.ts` | real |
| US-OWN-09 | the recipient is not asked — ownership (and manager access) lands on an account without its consent or any notice | `access.e2e.ts` | todo — gap |
| US-OWN-10 | handing over to an account id that does not exist is refused as "invalid" | `access.e2e.ts` | real |
| US-MGR-10 | adding by email tells an owner whether that email has a Stories account (decisions.md, revisit with invitations) | `access.e2e.ts` | todo — gap |
| US-MGR-11 | nobody is told when access changes — not the owner when a manager steps down, nor a manager who is added or removed | `access.e2e.ts` | todo — gap |
| US-ISO-01 | a story is seen only by accounts that own or manage someone in it | `isolation.e2e.ts` | real |
| US-ISO-02 | an unrelated account finds nothing of another family anywhere | `isolation.e2e.ts` | real |
| US-ISO-03 | looking at something hidden is indistinguishable from looking at something that does not exist | `isolation.e2e.ts` | real |
| US-ISO-04 | trying to change something hidden is refused exactly like something that does not exist, and changes nothing | `isolation.e2e.ts` | real |
| US-ISO-05 | a manager is let into one profile, not the rest of the family | `isolation.e2e.ts` | real |
| US-ISO-06 | a deleted story is as invisible to outsiders as a live one | `isolation.e2e.ts` | real |
| US-AUDIT-01 | every step in a story’s life is recorded with who did it, and the record outlives the story | `isolation.e2e.ts` | real |
| US-AUDIT-02 | every change to who can reach a profile is recorded with who did it and to whom | `isolation.e2e.ts` | real |
| US-AUDIT-03 | nobody can read the audit trail through the app — there is no API for it | `isolation.e2e.ts` | todo — gap |
| US-AUDIT-04 | story events are not linked to the profiles involved, so "what happened to Dad’s stories" cannot be answered from the trail | `isolation.e2e.ts` | todo — gap |
| US-ISO-07 | a relationship label ends with the access it was set under (decision 9) | `isolation.e2e.ts` | real |
| US-ISO-08 | readers see the writer’s words for people they cannot open, never their full name (decision 9) | `isolation.e2e.ts` | real |
| US-SHARE-01 | the teller’s side shares a story by email; the reader finds it in their feed, marked as shared | `sharing.e2e.ts` | real |
| US-TELLER-01 | a reader sees the teller by the name saved when it was written, and the writer’s words for everyone else | `sharing.e2e.ts` | real |
| US-TELLER-02 | the saved teller name survives the writer relabelling, and follows the teller when it changes | `sharing.e2e.ts` | real |
| US-SHARE-02 | a reader can read but never change: no edit, delete, restore, history, purge or re-sharing | `sharing.e2e.ts` | real |
| US-SHARE-03 | only the teller’s side can widen the audience; anyone in the story can narrow it | `sharing.e2e.ts` | real |
| US-SHARE-04 | sharing refuses unknown emails and people who can already see it | `sharing.e2e.ts` | real |
| US-SHARE-05 | a reader can leave a story shared with them | `sharing.e2e.ts` | real |
| US-SHARE-06 | a deleted shared story shows the reader a tombstone with no content | `sharing.e2e.ts` | real |
| US-SHARE-07 | sharing one story opens nothing else: not the people in it, not their other stories | `sharing.e2e.ts` | real |

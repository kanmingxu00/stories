# E2E coverage map

Every test in this folder is named after the story it checks in the catalogue, `docs/user-stories.md` section 6 (`US-AUTH-01: …`). The catalogue is the source of truth for stories.

- One catalogue story is often checked by several tests, so an ID can appear on several rows. A test that covers two stories names both (`US-CLAIM-06 / US-MANAGE-08`) and has a row under each, saying "with" the other.
- **Was** is the provisional ID the test had before it was renamed to the catalogue (2026-12-12), or the audit finding that added it (`US-SEARCH-01 (RD-04): …`). It stays in the test name so older notes can be traced, and is written without the `US-` prefix so tools do not mistake it for a story ID.
- **real** = runs against the API as built today (`src/api/contract.ts`). **todo** = an `it.todo` marking a gap found in the built API's own behaviour, not a planned feature.
- This file is generated from the test names by `./e2e/scripts/trace.sh --write`; never edit the tables by hand. `./e2e/scripts/trace.sh` (no flag) checks it and fails on any test title without a US-ID, any ID with no catalogue heading (ORPHAN), any tested ID with no row here (NOT-IN-COVERAGE) and any count that differs from the files (TOTALS). The totals are what the `npm run test:e2e` summary reports (passed = real, todo = todo). Renamed 2026-12-13: the memory-audience tests are US-MEMORY-04 (was US-MEMORY-02, which is the planned side-by-side view), and the link-refusal tests are US-INVITE-02 (was US-INVITE-07, still an open question).

| File | Catalogue areas | Real | Todo |
|---|---|---|---|
| `auth.e2e.ts` | AUTH, PRIVACY, SELF, SUCCESSION | 16 | 3 |
| `profiles.e2e.ts` | GHOST, MANAGE, MEMORIAL, PEOPLE, PRIVACY, SELF | 16 | 4 |
| `composing.e2e.ts` | A11Y, COMPOSE, CONNECT, DATE, MEMORY, MENTION, VERSION | 33 | 0 |
| `timelines.e2e.ts` | BIO, CONSENT, DATE, DELETE, HOME, MENTION, SEARCH | 15 | 2 |
| `history.e2e.ts` | COMPOSE, MENTION, OFFLINE, VERSION | 11 | 3 |
| `deletion.e2e.ts` | DELETE, MEMORIAL | 9 | 1 |
| `access.e2e.ts` | CLAIM, MANAGE, NOTIF, PRIVACY, SELF | 20 | 2 |
| `handover.e2e.ts` | CLAIM, INVITE, MANAGE, NOTIF, PRIVACY | 17 | 0 |
| `memories.e2e.ts` | MEMORY, OFFLINE | 4 | 0 |
| `isolation.e2e.ts` | AUD, DELETE, EXPORT, GHOST, MENTION, OPS, PRIVACY | 11 | 2 |
| `sharing.e2e.ts` | AUD, CLAIM, DELETE, GHOST, HOME, INVITE, MENTION, VERSION | 23 | 0 |
| `photos.e2e.ts` | AUTH, DELETE, MEDIA, OFFLINE, PRIVACY, SELF, VERSION | 20 | 0 |
| `returning.e2e.ts` | AUTH, RESURF | 5 | 0 |
| `saving.e2e.ts` | DELETE, OFFLINE, PEOPLE, SEARCH | 6 | 0 |
| **Total** | | **206** | **17** |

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
| US-AUTH-01 | signing up with a password proves nothing about the address and gives no usable session | `auth.e2e.ts` | real | — |
| US-AUTH-01 | a password set before the address was confirmed opens nothing once its owner signs in with a code | `auth.e2e.ts` | real | — |
| US-AUTH-02 | onboarding refuses names that are too long or only blank lines, as "invalid" | `auth.e2e.ts` | real | AUTH-12 |
| US-AUTH-01 | requesting codes too fast shows the "Too many attempts" message — not exercised here because it would burn the shared sign-in budget | `auth.e2e.ts` | todo — gap | AUTH-13 |
| US-AUTH-06 | there is no way to change the account email after onboarding | `auth.e2e.ts` | todo — gap | AUTH-14 |
| US-SUCCESSION-06 | deleting a login cascades its access grants away and can leave profiles with no owner; no API or rule for account deletion yet | `auth.e2e.ts` | todo — gap | AUTH-15 |
| US-SELF-03 | my new name shows to me and to others; my page follows only while the two are the same | `auth.e2e.ts` | real | — |
| US-SELF-07 | closing waits for every page to have a home, then signing in again shows it is closing, and Keep my account undoes it | `auth.e2e.ts` | real | — |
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
| US-PEOPLE-02 | searching people by name or relationship is filtered on the device; there is no server search to test here | `profiles.e2e.ts` | todo — gap, UI only | PEOPLE-04 |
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
| US-A11Y-05 | a story with no name in it, saved with someone chosen, reads 'About Dad.' and is on Dad's page | `composing.e2e.ts` | real | — |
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
| US-DATE-05 | a story can be saved with no date, and reads back with none | `composing.e2e.ts` | real | DATE-08 |
| US-MENTION-03 | the words stay as written, while each reader sees people by the name they use | `composing.e2e.ts` | real | MENTION-05 |
| US-VERSION-06 | a story shows who wrote it down and who last changed it, relative to the reader | `composing.e2e.ts` | real | STORY-05 |
| US-CONNECT-06 | a reader sees everyone in the story, but can only open the people they own or manage | `composing.e2e.ts` | real | STORY-06 |
| US-MEMORY-01 | a reader adds a memory, and the original's people see it under the story | `composing.e2e.ts` | real | — |
| US-MEMORY-04 | a memory's people are the original's people plus its teller, whatever it mentions | `composing.e2e.ts` | real | — |
| US-MEMORY-04 | someone the original was only shared with as a reader, and who is not in its people, does not see the memory | `composing.e2e.ts` | real | — |
| US-MEMORY-04 | a memory is never shared further | `composing.e2e.ts` | real | — |
| US-MEMORY-04 | a memory is not offered for sharing and no invite link is made for it | `composing.e2e.ts` | real | — |
| US-MEMORY-01 | a memory added to a memory is attached to the original | `composing.e2e.ts` | real | — |
| US-MEMORY-01 | someone who can't read a story can't add to it, and learns nothing about it | `composing.e2e.ts` | real | — |
| US-MEMORY-01 | someone in the original can't rewrite, delete or restore another person's memory; its writer can | `composing.e2e.ts` | real | — |
| US-CONNECT-01 | Alex invites Priya, she accepts, Alex mentions her and she reads it as one of its people | `composing.e2e.ts` | real | — |
| US-CONNECT-01 | a connection is never the teller, and a stranger still gets the same neutral refusal | `composing.e2e.ts` | real | — |
| US-CONNECT-01 | a mentioned connection can't make themselves the teller, by editing or restoring | `composing.e2e.ts` | real | — |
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
| US-DELETE-14 | a deleted story is paged as undated, so the cursor never gives away when it happened | `timelines.e2e.ts` | real | SEC-8 |
| US-HOME-01 | a page never holds more than 50 stories, and always at least one | `timelines.e2e.ts` | real | FEED-11 |
| US-SEARCH-01 | search finds a story by a word in its text for a reader, and not for a stranger | `timelines.e2e.ts` | real | RD-04 |
| US-DATE-05 | a story with no date saves, and comes last by when it happened, either way round | `timelines.e2e.ts` | real | TAP-02 |
| US-HOME-09 | deleted stories cannot be filtered out of (or into) a list server-side | `timelines.e2e.ts` | todo — gap | FEED-12 |
| US-BIO-02 | withProfileId is not checked for access (it only ever narrows what the caller can already see) — confirm that is intended | `timelines.e2e.ts` | todo — gap | FEED-13 |
| US-CONSENT-03 | Walter keeps a story off his page and puts it back; nobody else can | `timelines.e2e.ts` | real | ACT-03 |
| US-VERSION-01 | editing adds a new version and leaves the old one untouched | `history.e2e.ts` | real | VER-01 |
| US-VERSION-03 | history shows who changed what and when, from the reader’s point of view | `history.e2e.ts` | real | VER-02 |
| US-VERSION-02 | saving without changing anything adds no version | `history.e2e.ts` | real | VER-03 |
| US-COMPOSE-02 | an edit obeys the same rules as a new story | `history.e2e.ts` | real | VER-04 |
| US-VERSION-05 | a co-owner keeps what was already there; only the teller’s side can add people | `history.e2e.ts` | real | VER-05 |
| US-VERSION-03 | versions from before someone was in the story are not shown to them, nor restorable (SEC-5) | `history.e2e.ts` | real | — |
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
| US-DELETE-03 | permanent delete is a second step after delete; with nobody else looking after anyone in it, it erases every version at once | `deletion.e2e.ts` | real | DEL-04 |
| US-DELETE-09 | either side can erase a two-person story, but it waits 30 days, the other side is told, and only whoever started it can stop it | `deletion.e2e.ts` | real | DEL-05, DEL-06 |
| US-MEMORIAL-06 | a helper alone cannot erase a story about someone who has died; someone who looks after everyone in it can | `deletion.e2e.ts` | real | — |
| US-DELETE-04 | a story with three or more people can be deleted and restored, but not erased by one side | `deletion.e2e.ts` | real | REM-01 |
| US-DELETE-15 | editing someone out does not unlock permanent delete; everyone ever in the story counts (decision 4) | `deletion.e2e.ts` | real | REM-02 |
| US-DELETE-05 | a deleted three-person story stays as a tombstone indefinitely; the removal-request flow that would resolve it is not built | `deletion.e2e.ts` | todo — gap | REM-03 |
| US-DELETE-14 | the server withholds a deleted story’s content; only history has it (decision 8) | `deletion.e2e.ts` | real | DEL-07 |
| US-MANAGE-01 | the owner asks a helper by email; once they accept, the profile and its stories appear for them (with US-MANAGE-08) | `access.e2e.ts` | real | MGR-01 |
| US-MANAGE-08 | the owner asks a helper by email; once they accept, the profile and its stories appear for them (with US-MANAGE-01) | `access.e2e.ts` | real | MGR-01 |
| US-MANAGE-01 | a profile can have several managers; emails match whatever their case or spacing | `access.e2e.ts` | real | MGR-02 |
| US-MANAGE-01 | asking an unknown email looks the same as asking anyone; asking someone who already helps is refused in words (with US-PRIVACY-03) | `access.e2e.ts` | real | MGR-03 |
| US-PRIVACY-03 | asking an unknown email looks the same as asking anyone; asking someone who already helps is refused in words (with US-MANAGE-01) | `access.e2e.ts` | real | MGR-03 |
| US-MANAGE-08 | saying no thanks to helping changes nothing, and the owner can cancel an ask (FN-12) | `access.e2e.ts` | real | — |
| US-MANAGE-08 | letting someone help who was also asked ends the ask, so they are not shown as still waiting (consent/CR-2) | `access.e2e.ts` | real | — |
| US-MANAGE-02 | a manager can tell stories as the profile and work on its stories, within the people they manage | `access.e2e.ts` | real | MGR-04 |
| US-MANAGE-03 | a manager cannot change who has access | `access.e2e.ts` | real | MGR-05 |
| US-MANAGE-04 | the owner cannot be removed, by anyone | `access.e2e.ts` | real | MGR-06 |
| US-MANAGE-04 | a manager can step down | `access.e2e.ts` | real | MGR-07 |
| US-MANAGE-04 | the owner removes a manager and their access ends at once | `access.e2e.ts` | real | MGR-08 |
| US-MANAGE-05 | a removed manager keeps the stories that involve their own profile, and nothing else | `access.e2e.ts` | real | MGR-09 |
| US-CLAIM-01 | only the owner can hand a profile over, and only to someone else; an unknown email gets an offer like any other | `access.e2e.ts` | real | OWN-01 |
| US-CLAIM-02 | handing over by email makes them the owner once they accept; the previous owner keeps no access | `access.e2e.ts` | real | OWN-02 |
| US-CLAIM-04 | handing over one profile leaves my other profiles alone | `access.e2e.ts` | real | OWN-03 |
| US-CLAIM-02 | the previous owner still sees stories that involve their own profile, but can no longer add the person to new ones | `access.e2e.ts` | real | OWN-04 |
| US-CLAIM-03 | the new owner runs the profile: shares it, including with the previous owner | `access.e2e.ts` | real | OWN-05 |
| US-CLAIM-05 | handing over to an existing manager promotes them and keeps the other managers | `access.e2e.ts` | real | OWN-06 |
| US-SELF-08 | nobody can hand over the profile that is their own (decision 3) | `access.e2e.ts` | real | OWN-08 |
| US-CLAIM-06 | handing over to a helper waits for their yes; no thanks changes nothing (FN-12) (with US-MANAGE-08) | `access.e2e.ts` | real | OWN-09 |
| US-MANAGE-08 | handing over to a helper waits for their yes; no thanks changes nothing (FN-12) (with US-CLAIM-06) | `access.e2e.ts` | real | OWN-09 |
| US-CLAIM-01 | handing over to an account id that does not exist is refused as "invalid" | `access.e2e.ts` | real | OWN-10 |
| US-PRIVACY-03 | sharing a story by email still tells an owner whether that email has a Stories account; asking to help or handing over no longer does (FN-12) | `access.e2e.ts` | todo — gap | MGR-10 |
| US-NOTIF-02 | nobody is told when access changes — not the owner when a manager steps down, nor a manager who is added or removed | `access.e2e.ts` | todo — gap | MGR-11 |
| US-INVITE-05 | offering looks the same whether or not the email has an account yet | `handover.e2e.ts` | real | OFFER-01 |
| US-CLAIM-07 | Dad signs up with the offered email, says "that’s me", and the profile becomes his own | `handover.e2e.ts` | real | OFFER-02 |
| US-CLAIM-07 | a page named only by what the sender calls them takes their own name; a full name they give always wins (NEW-3) | `handover.e2e.ts` | real | — |
| US-CLAIM-06 | nothing changes until the recipient accepts; they can decline, and the owner can cancel | `handover.e2e.ts` | real | OFFER-03 |
| US-CLAIM-06 | a handover ends the pending offer; the new owner never sees it and it cannot come back | `handover.e2e.ts` | real | OFFER-03 |
| US-CLAIM-06 | accepting "look after them" makes the recipient the owner; the giver can choose to step away | `handover.e2e.ts` | real | OFFER-04 |
| US-CLAIM-06 | "Not me" before setting up is remembered; the offer stays out of waiting and cannot come back | `handover.e2e.ts` | real | OFFER-04 |
| US-CLAIM-01 | only the owner offers, never their own profile, never to their own email, and only to an email | `handover.e2e.ts` | real | OFFER-05 |
| US-CLAIM-06 | an offer can only be answered by the person it was sent to | `handover.e2e.ts` | real | OFFER-06 |
| US-CLAIM-06 | a refused offer is told to the owner who sent it, and a new offer clears it (ACT-R2-01) | `handover.e2e.ts` | real | — |
| US-CLAIM-06 | a refused hand-over and a refused helper ask are each told, neither hiding the other (consent/CR-1) | `handover.e2e.ts` | real | — |
| US-MANAGE-01 | someone a story was shared with asks to help look after a person in it; the owner approves | `handover.e2e.ts` | real | REQ-01 |
| US-MANAGE-01 | once the asker helps (they accepted an offer to help), their ask is closed and can no longer be approved (FN-16) | `handover.e2e.ts` | real | — |
| US-CLAIM-07 | "this is me": the owner approves and the profile becomes the asker’s own | `handover.e2e.ts` | real | REQ-02 |
| US-PRIVACY-01 | asking needs a story you can see; strangers learn nothing, and asks can be declined or withdrawn | `handover.e2e.ts` | real | REQ-03 |
| US-NOTIF-02 | a declined request names the person, by the name the asker saw (FN-R2-01) | `handover.e2e.ts` | real | — |
| US-CLAIM-08 | "this is me" is refused for someone whose own profile already has stories (merging is not built) | `handover.e2e.ts` | real | REQ-04 |
| US-MEMORY-04 | a removed helper keeps their memory, and the original's people lose it | `memories.e2e.ts` | real | R4-02 |
| US-MEMORY-04 | a helper who steps down keeps only their own memory | `memories.e2e.ts` | real | — |
| US-MEMORY-04 | after handing a page over, the sender keeps only their own memory | `memories.e2e.ts` | real | — |
| US-OFFLINE-06 | adding the same memory twice adds one | `memories.e2e.ts` | real | — |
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
| US-EXPORT-01 | a saved copy holds what its maker can read, all of it and nothing else, and no email, id or nickname | `isolation.e2e.ts` | real | — |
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
| US-AUD-07 | everyone named in seenBy can read the story, and everyone who can read it is named or covered | `sharing.e2e.ts` | real | — |
| US-HOME-04 | the feed card carries the same audience as the story | `sharing.e2e.ts` | real | — |
| US-DELETE-01 | the delete warning is true: everyone who could see it sees it was deleted; anyone looking after someone in it can bring it back | `sharing.e2e.ts` | real | — |
| US-CLAIM-07 | saying "That’s me" shows none of the page’s helpers what was shared with me before | `sharing.e2e.ts` | real | SEC-3 |
| US-CLAIM-07 | a page called only what its keeper calls them takes the person’s own name | `sharing.e2e.ts` | real | NEW-3 |
| US-AUD-08 | after that, one "stop sharing" really ends it | `sharing.e2e.ts` | real | SEC-4 |
| US-VERSION-05 | someone in a story keeps its people but can’t add any, by edit or restore; the teller’s side can (with US-VERSION-12) | `sharing.e2e.ts` | real | SEC-2 |
| US-VERSION-12 | someone in a story keeps its people but can’t add any, by edit or restore; the teller’s side can (with US-VERSION-05) | `sharing.e2e.ts` | real | SEC-2 |
| US-INVITE-01 | Alex makes a link; Priya signs up, accepts, reads that story and nothing else (with US-INVITE-02, US-INVITE-03) | `sharing.e2e.ts` | real | — |
| US-INVITE-02 | Alex makes a link; Priya signs up, accepts, reads that story and nothing else (with US-INVITE-01, US-INVITE-03) | `sharing.e2e.ts` | real | — |
| US-INVITE-03 | Alex makes a link; Priya signs up, accepts, reads that story and nothing else (with US-INVITE-01, US-INVITE-02) | `sharing.e2e.ts` | real | — |
| US-INVITE-02 | a used or made-up link gets one neutral answer that says nothing about the story | `sharing.e2e.ts` | real | — |
| US-INVITE-02 | only the teller’s side can make a link, and a deleted story cannot be joined | `sharing.e2e.ts` | real | — |
| US-INVITE-06 | Alex sees the links that still work, cancels one; it no longer works, the other does | `sharing.e2e.ts` | real | — |
| US-INVITE-01 | without the app, Priya types the short code after signing up; it works once, and spends the link too | `sharing.e2e.ts` | real | ACT-R4-01 |
| US-MEDIA-01 | come back in order with their words, and open as pictures (with US-MEDIA-04) | `photos.e2e.ts` | real | — |
| US-MEDIA-04 | come back in order with their words, and open as pictures (with US-MEDIA-01) | `photos.e2e.ts` | real | — |
| US-MEDIA-01 | a fifth photo is refused, and so is one that never finished | `photos.e2e.ts` | real | — |
| US-MEDIA-01 | Storage itself refuses a PNG and a file over 3 MB | `photos.e2e.ts` | real | — |
| US-MEDIA-01 | trying Save again keeps one story with its photos (with US-OFFLINE-06) | `photos.e2e.ts` | real | — |
| US-OFFLINE-06 | trying Save again keeps one story with its photos (with US-MEDIA-01) | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | a hidden photo answers exactly like one that never existed (with US-PRIVACY-01) | `photos.e2e.ts` | real | — |
| US-PRIVACY-01 | a hidden photo answers exactly like one that never existed (with US-MEDIA-02) | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | there is no public address, and nothing for someone signed out | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | a reader can open it while it is shared, and no longer after | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | nobody who can open it can make a link that would outlast that | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | nobody can change or remove a file, whoever uploaded it included | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | an upload prepared before saving can’t swap the picture after | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | Sam can open it, but not put it in his own story or use a photo Alex hasn’t saved | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | Storage too accepts only a session opened with an emailed code (with US-AUTH-01) | `photos.e2e.ts` | real | — |
| US-AUTH-01 | Storage too accepts only a session opened with an emailed code (with US-MEDIA-02) | `photos.e2e.ts` | real | — |
| US-MEDIA-02 | a memory’s photo follows the memory’s people, not the story’s readers | `photos.e2e.ts` | real | — |
| US-MEDIA-03 | a replaced photo is in History only, and restoring brings it back (with US-VERSION-05) | `photos.e2e.ts` | real | — |
| US-VERSION-05 | a replaced photo is in History only, and restoring brings it back (with US-MEDIA-03) | `photos.e2e.ts` | real | — |
| US-VERSION-11 | someone added later can’t open a photo taken off before they were in the story | `photos.e2e.ts` | real | — |
| US-DELETE-13 | at once when nobody else looks after anyone in it, files included | `photos.e2e.ts` | real | — |
| US-DELETE-13 | a key that stopped working is noticed in the database log, and the files go once it is right | `photos.e2e.ts` | real | — |
| US-DELETE-13 | after the 30 days when someone else does | `photos.e2e.ts` | real | — |
| US-SELF-04 | a helper sets it, whoever can open the page sees it, a reader is told nothing | `photos.e2e.ts` | real | — |
| US-SELF-07 | photos it added stay for the others, and it can open none itself | `photos.e2e.ts` | real | — |
| US-RESURF-04 | who my Home is quiet about is mine alone, and is still so on a new phone | `returning.e2e.ts` | real | — |
| US-RESURF-04 | someone marked as remembered just now is quiet until I say otherwise | `returning.e2e.ts` | real | — |
| US-RESURF-04 | a stranger can choose nothing about a person or story they can’t see, and learns nothing | `returning.e2e.ts` | real | — |
| US-RESURF-01 | a story added today isn’t an older story, and a story put away stays readable | `returning.e2e.ts` | real | — |
| US-AUTH-04 | a signed-out visitor can call none of it | `returning.e2e.ts` | real | — |
| US-OFFLINE-06 | saving the same draft twice, one after the other and at the same time, makes one story | `saving.e2e.ts` | real | — |
| US-OFFLINE-06 | words changed before trying again end up in the one story | `saving.e2e.ts` | real | — |
| US-SEARCH-01 | more results come a page at a time, with none missed or repeated | `saving.e2e.ts` | real | — |
| US-PEOPLE-02 | people in stories I can read are named with the story they are in, and without a page id | `saving.e2e.ts` | real | — |
| US-DELETE-09 | erasing waits 30 days when someone else looks after a person in it, and whoever started it can stop it | `saving.e2e.ts` | real | — |
| US-DELETE-09 | with nobody else to tell, it is erased at once | `saving.e2e.ts` | real | — |

Stories checked only by the database tests (`supabase/tests/database`, `npm run test:db`), not by a test in this folder:

| ID | Behaviour | File | Status | Was |
|---|---|---|---|---|
| US-CONNECT-02 | the rule as the database enforces it | `story_seen_by.test.sql` | pgTAP | — |
| US-HOME-07 | the rule as the database enforces it | `remembered_and_claims.test.sql`, `story_life.test.sql`, `written_down_by.test.sql` | pgTAP | — |
| US-MEMORIAL-03 | the rule as the database enforces it | `written_down_by.test.sql` | pgTAP | — |
| US-MOD-05 | the rule as the database enforces it | `remembered_and_claims.test.sql` | pgTAP | — |
| US-RESURF-02 | the rule as the database enforces it | `returning.test.sql` | pgTAP | — |

# Stories — user-story catalogue

Status: proposal for the owner, written 2026-11-25 against `main` at `abed469` and the designs on `origin/design/revamp-canvas`. Everything marked **New** or **Open question** is a proposal, not a decision. This catalogue records no decisions of its own; it applies the ten the owner delegated on 2026-11-25 (see section 5).

On 2026-12-26 the stories that round 5 changed were checked against its merged code (`docs/audits/2026-12-26-round-5.md`). The other Built stories were read again, and those about consent, invites, closing an account and email addresses were compared with the code. The rest were not checked line by line: for them, the tests that carry their ID are the evidence (`tests/e2e/coverage.md`). Sections 1 to 4, 9.1, 10 and 12 are left as they were written on 2026-11-25; where they say "today", they mean that day.

Every story is written so it can become an integration test. Everyone named is fictional.

## Contents

1. [Thesis](#1-thesis)
2. [Tensions in the thesis](#2-tensions-in-the-thesis)
3. [Actors](#3-actors)
4. [Lifecycle loops](#4-lifecycle-loops)
5. [How to read a story](#5-how-to-read-a-story)
6. [Stories by area](#6-stories-by-area)
7. [Where the code differs from the docs](#7-where-the-code-differs-from-the-docs)
8. [Feature ↔ story traceability](#8-feature--story-traceability)
9. [Gaps in each direction](#9-gaps-in-each-direction)
10. [What changed between passes](#10-what-changed-between-passes)
11. [Top decisions the owner must make](#11-top-decisions-the-owner-must-make)
12. [Research notes](#12-research-notes)
13. [For the test agent](#13-for-the-test-agent)

## 1. Thesis

The owner's position, paraphrased: the point of Stories is that people remember their ancestors. For that the app has to keep running for generations. To keep running it has to be used every week, and the only thing people use every week is a social app. So the product is two things at once:

- an **archive of people**, including people who have no account ("ghost" profiles) and people who died before the app existed;
- a **living social app** about shared experiences among people who are alive now.

Each side must feed the other. A funny story Priya writes about Dev this week is, in sixty years, a page of Dev's biography. And the reason Priya opens the app this week is partly that her grandmother's stories are in it.

This catalogue takes that seriously. It also says where the thesis is weakest, because those are the places where stories are missing.

## 2. Tensions in the thesis

1. **Social use against calm.** `docs/product.md` asks for a calm design with no engagement dark patterns. A social app that must be opened weekly is under pressure to add streaks, counts and nagging. The stories below resolve this with a finite list that ends, names in place of counts, one question a week, and notifications that are off unless they concern your safety or your consent. The test for each social story is that it can be measured by "wrote a second story" or "came back this week", never by time spent.
2. **"Forever" cannot be promised.** `CLAUDE.md` forbids claiming it. What can be offered is export in an open format, backups with restore drills, succession of stewardship, and an honest shutdown commitment. In the research below, a small-circle social network closed with about a month's notice and an export tool. The export is the real durability guarantee; the social app is only what makes it likely someone is still around to care.
3. **Engagement does not pay the bills by itself.** With no adverts and no data sale, weekly use produces no revenue. What it produces is living stewards, new stories, invitations and people willing to pay. The comparable prompt-based service charges a yearly fee for the archive product itself. The economic link in the thesis therefore needs a paid tier that does not hold the archive hostage. That is an owner decision (US-SUSTAIN).
4. **An ancestor who died before the app existed** can never consent, never claim a profile, and never correct the record. Their profile is a ghost for good. Its survival depends entirely on owners and managers being replaced as they age. Succession is therefore part of the archive, not an edge case.
5. **What brings a 25-year-old back weekly** is not their great-grandmother. It is friends. Today a user can only mention profiles they own or manage, so friends who have their own accounts cannot be mentioned at all. Until that is fixed there is no social network, only a household of co-managers.
6. **Readers do not exist yet.** Today the only people who can see a story are owners and managers of the people in it, and every one of them can also edit and delete it. Sharing a story therefore means handing out the power to delete it. A read-only audience is the largest missing piece.
7. **When the author, the profile owner or the company is gone.** As built, an account's access rows are deleted with the account, which would leave its ghost profiles with no owner and its stories visible to nobody. Circles in the designs are private to their author, so a story shared with "College friends" has an audience that dies with those friends. A descendant in 2086 has no path to read it. Who may read a story after its audience is gone is undecided.
8. **Consent of people written about.** A ghost profile of a living person is a file about someone who does not know it exists. A claimed profile's owner can delete what others wrote. Joint ownership favours the subject's consent over the archive's permanence, which is defensible, but it means one sibling can permanently erase a two-person story about a dead parent. Both directions need explicit rules.
9. **Casual today, biography in sixty years.** A joke between friends loses its context, may embarrass its subject at sixty, and was shared with an audience that never included the subject's grandchildren. Turning it into biography needs context notes, a way for the subject or steward to decide what belongs on the timeline, and a rule for how audiences widen or pass on over time.

## 3. Actors

| Actor | Fictional example | What they want |
|---|---|---|
| Storyteller (adult child) | Alex Rivera, 34 | To get Dad's and Grandma's stories written down before it is too late, with little effort. |
| Elder who is told about | Walter Rivera, "Dad", 71 | To be asked good questions, to be quoted correctly, to not need to learn an app. |
| Ghost, deceased before the app | June Rivera, "Grandma", died 1999 | Nothing. Others act for her. The product must not pretend otherwise. |
| Ghost, living, no account | Ray Rivera, "Uncle Ray" | Not to be surprised or embarrassed by a file about him. |
| Friend who is tagged | Dev Okafor, 26 | To see what was written about him, to laugh, to add his version, to object if needed. |
| Social user | Priya Nair, 25 | A weekly reason to open the app that is about her friends. |
| Sibling co-manager | Sam Rivera | To help look after Dad's profile and add their own memories. |
| Claimed-profile owner | Walter after he joins | To own his profile, see everything about him, and keep or remove it. |
| Invitee | Elena Rivera, "Mom" | To understand what she is joining and what she will see before she signs up. |
| Reader in a circle | Lea Rivera, cousin | To read family stories without being responsible for anyone's profile. |
| Successor | Tomas Rivera, Alex's child | To take over stewardship when Alex cannot continue. |
| Descendant decades later | Nora Rivera, in 2086 | To find and read about people she never met, and understand the context. |
| Reader with no relationship | Robin Vale | Should see nothing and learn nothing, including whether something exists. |
| Bad actor | "Mallory" | To harass, impersonate, enumerate emails, or mass-report. |
| Person who wants out | Any of the above | To export and delete, and to know what really happens to the data. |
| Operator | "Ops" | To keep the service running, restore from backup, handle reports, with the least access to private content. |

## 4. Lifecycle loops

- **L1 First week alone.** Alex signs up, makes ghost profiles for Dad and Grandma, writes two stories. Nobody else is there. Home is a notebook plus one suggestion: invite one person who was there.
- **L2 First other person joins.** Sam accepts the invitation, becomes a manager of Dad, reads the fishing story and adds a differing memory. The app has become shared.
- **L3 Steady weekly use.** Monday: one question to ask Dad. A short list of what is new since last visit, which ends. A resurfaced story from "this month in 1964". Priya's story about Dev. One tap to say "I remember this".
- **L4 A person claims their profile.** Walter joins. Dad's profile becomes his. Alex no longer owns it. Walter reviews what was written.
- **L5 A person dies.** A claimed owner dies, or a living ghost dies. The profile becomes a memorial. Stewardship passes. Stories keep arriving.
- **L6 An account goes dormant.** Alex stops opening the app. Warnings escalate. A successor or a manager takes over the profiles Alex owned.
- **L7 Decades later.** Nora arrives with no account history. Someone has to be able to let her in, and what she reads has to make sense without the people who wrote it.
- **L8 Someone wants out.** Export, delete, permanent delete, account closure. What disappears, what remains for others, and how long backups keep it.

## 5. How to read a story

Each story has a stable ID, a one-line header, the story sentence and acceptance criteria.

- **Side**: Archive, Social, or Both.
- **Priority**: MVP, Next, or Later. These are proposals.
- **Status**:
  - **Built**: it works in the app today. The contract function in `src/api/contract.ts`, or the screen, is named. A date says when it was built, if later than the first version.
  - **Partly built**: some of it works; the story says which part does not.
  - **Planned**: described in the docs, the decisions log or the designs, not built.
  - **New**: proposed here.
  - **Open question**: needs an owner decision. The question and options are stated. Criteria listed under an open question are the ones that hold whichever option is chosen.
- "Decided 2026-11-25, item N" refers to the decisions-log entry of that date, "Access, claiming, deletion and stewardship rules", which the owner delegated while this catalogue was being written. It is on `main` now. A story that is decided and not yet built is Planned.
- A Built story describes what the code does today. Where a decision will change that behaviour, the story says so and names the Planned story that replaces it.
- Criteria are written as given / when / then. Lines starting **Not:** are negative or permission cases: who must not be able to do or see it.
- Error kinds are those of `ApiError` in the contract: `forbidden`, `invalid`, `not_found`, `unauthenticated`, `network`, `unknown`.

Standing cast for criteria: Alex owns ghost profiles Dad (Walter), Grandma (June) and Uncle Ray. Sam has an account and manages Dad. Robin has an account and no relationship to any of them. This matches `supabase/seed.sql`.

## 6. Stories by area

262 stories in 34 areas.

| | Built | Partly built | Planned | New | Open question | Total |
|---|---|---|---|---|---|---|
| MVP | 94 | 10 | 2 | 0 | 3 | 109 |
| Next | 40 | 11 | 28 | 24 | 18 | 121 |
| Later | 1 | 0 | 6 | 13 | 12 | 32 |
| Total | 135 | 21 | 36 | 37 | 33 | 262 |

By side: Both 148, Archive 89, Social 25. The Social count is low because most social stories also serve the archive and are marked Both; the 25 are the ones with no archive purpose of their own (feed controls, reactions, notifications, connections).

### 6.1 Onboarding and auth (AUTH)

#### US-AUTH-01 Sign up or sign in with an emailed code
*Side: Both · Priority: MVP · Status: Built — `AuthApi.sendCode`, `AuthApi.verifyCode`*

As a new or returning person I want to sign in with a code sent to my email so that I never have a password to forget.
- Given an email never used before, when I call `sendCode`, then a 6-digit code is delivered to that address (Mailpit locally) and a login is created.
- Given the delivered code, when I call `verifyCode`, then `currentUserId()` returns a non-null id.
- Given the same email on a later day, when I complete the same two steps, then `currentUserId()` is the same id as before and `me()` returns the same account.
- Given a wrong code, when I call `verifyCode`, then it fails with kind `invalid` and the message "That code is wrong or has expired.", and `currentUserId()` stays null.
- Not: a code issued for one email does not verify for another email.

#### US-AUTH-02 Onboarding creates my account and my own profile together
*Side: Both · Priority: MVP · Status: Built — `me`, `completeOnboarding`*

As a newly signed-in person I want to give my name once so that I have an account and a profile that represents me.
- Given I have verified a code but not onboarded, when I call `me()`, then it returns null.
- Given the same state, when I call any other function (for example `listProfiles`), then it fails with kind `forbidden` and the message "Finish setting up your account first."
- When I call `completeOnboarding('Alex', 'Alex Rivera')`, then `me()` returns `displayName` "Alex", my email and a non-null `selfProfileId`.
- Then `listProfiles()` has exactly one item, with `name` "Alex Rivera", `isSelf` true, `role` "owner", `isGhost` false.
- Given I have already onboarded, when I call `completeOnboarding` again with different names, then it returns the existing account unchanged and `listProfiles()` still has one self profile.
- Not: a blank display name or blank full name fails with kind `invalid` and creates nothing.

#### US-AUTH-03 Sign out
*Side: Both · Priority: MVP · Status: Built — `AuthApi.signOut`, `AuthApi.currentUserId`, `AuthApi.onChange`*

As a signed-in person I want to sign out so that the next person holding my phone cannot read my family's stories.
- Given I am signed in and a listener is registered with `onChange`, when I call `signOut`, then the listener is called with null and `currentUserId()` returns null.
- Given I have signed out, when the same client calls `listProfiles`, then it fails.
- When the unsubscribe function returned by `onChange` is called, then later sign-ins do not call that listener.

#### US-AUTH-04 Nothing is reachable without signing in
*Side: Both · Priority: MVP · Status: Built — every `StoriesApi` function (grants in `20261031000100_api.sql`)*

As anyone whose stories are stored I want signed-out clients to get nothing so that the archive is closed by default.
- Given a client with no session, when it calls each `StoriesApi` function, then every call fails and none returns data.
- Given a client with no session, when it tries to read a table in the `app` schema directly, then it fails.
- Not: the failure does not differ between ids that exist and ids that do not.
- To record: the error kind a signed-out call maps to. Reading the code suggests `forbidden` rather than `unauthenticated`; see section 7.

#### US-AUTH-05 Sign in with Apple or a passkey
*Side: Both · Priority: Next · Status: Planned*

As an iPhone user I want to sign in with Apple or a passkey so that I do not depend on reading an email.
- Given an account created by email code, when I add Sign in with Apple, then both methods reach the same account and the same profiles.
- Not: signing in with Apple using a different, hidden relay email does not silently create a second account without telling me.

#### US-AUTH-06 Keep my account when my email address dies
*Side: Archive · Priority: Next · Status: New*

As someone who will use this for decades I want to change my email and have a recovery path so that losing an address does not lock me out of my family's profiles.
- Given I am signed in, when I change my email and confirm a code sent to the new address, then the next sign-in uses the new address and my access grants are unchanged.
- Given the change, then a notice goes to the old address.
- Not: nobody can change my email without a code from both my current session and the new address.
- Not: a recovery path never lets a manager or successor sign in as me. Accounts are never shared or inherited (decisions, 2026-10-30).

#### US-AUTH-07 Session tokens are stored securely on the phone
*Side: Both · Priority: Next · Status: Planned*

As a user I want my session kept in the device keychain so that another app or a backup cannot lift it.
- Given I am signed in on a production build, then the refresh token is in secure storage and not in plain AsyncStorage.
- Given I sign out, then the token is removed from the device.

#### US-AUTH-08 See my signed-in devices and sign out everywhere
*Side: Both · Priority: Later · Status: New*

As someone who lost a phone I want to end all sessions so that the lost phone cannot read stories.
- Given two signed-in devices, when I choose "sign out everywhere" on one, then the other fails its next call and returns to the sign-in screen.

### 6.2 Self profile and account (SELF)

#### US-SELF-01 See who I am signed in as
*Side: Both · Priority: MVP · Status: Built — `me`, `getProfile`*

As a signed-in person I want the You tab to show my account and my own profile so that I know which identity I am using.
- Given I have onboarded, when I call `me()`, then I get `id`, `displayName`, `email` and `selfProfileId`.
- When I call `getProfile(selfProfileId)`, then `isSelf` is true, `isGhost` is false, `role` is "owner", `owner.id` is my account id and `managers` is empty.
- Not: `getProfile` of my self profile by Robin fails with kind `not_found`.

#### US-SELF-02 Edit my own profile's name and note
*Side: Both · Priority: MVP · Status: Built — `updateProfile`*

As a person I want to correct my full name and write a short note about myself so that my profile reads the way I want.
- Given my self profile, when I call `updateProfile(id, { name, bio })`, then `getProfile` returns the new values. What is left out stays as it is.
- Not: a note somebody else changed while I was writing mine is not written over; mine is refused and stays in the field (2026-12-27).
- Not: a blank name, a name over 80 characters or a note over 500 characters fails with kind `invalid` and changes nothing.

#### US-SELF-03 Change what the app calls me
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `setMyName`; You > "Change your name" (`src/ui/ChangeName.tsx`)*

As a person I want to change my account display name so that bylines and manager lists show the name I go by now.
- Given my display name is "Alex", when I change it to "Alexandra", then `me().displayName`, `createdByName` on my stories and my entry in `getProfile().managers` show the new name.
- Then my page's name changes with it only if the two were the same before; the screen says which will happen.
- Not: a blank name, or one over 80 characters, is refused as `invalid` and nothing changes.

#### US-SELF-04 Photo and life dates on a profile
*Side: Archive · Priority: Next · Status: Partly built — the photo on a page is built (2026-12-25: `uploadPhoto`, `setFace`); of the dates only the year someone died, on a remembered page (US-MEMORIAL-01). Birth dates are planned*

As an owner or manager I want a profile to carry a photo and fuzzy birth and death dates so that a face and a lifespan anchor the timeline.
- Given a page I own or help with, when I add a photo, then it replaces the initials for everyone who can open that page. It is one square picture. "Add" is on the page itself while there is none; "Change photo" and "Remove photo" are in Settings.
- Given I change or remove it, then the old one is erased. There is no history of faces.
- Not: someone who cannot open the page keeps seeing initials, also on a story they can read, and cannot fetch the file.
- Not: when someone takes over a page made for them, the photo on their own earlier page is not moved to it, and the app says so first.
- Planned: a birth date of "about 1928"; a birth date after a death date is refused.

#### US-SELF-05 Tell apart the profiles I own and the ones I help manage
*Side: Archive · Priority: MVP · Status: Built — `listProfiles` (`role`, `isSelf`, `isGhost`)*

As someone responsible for several profiles I want each one marked owner or manager so that I know where I can change who has access.
- Given Alex owns Grandma and Sam manages Dad, when Sam calls `listProfiles()`, then Dad has `role` "manager" and Sam's self profile has `role` "owner".
- When Alex calls `listProfiles()`, then Dad, Grandma and Uncle Ray have `role` "owner" and `isGhost` true.
- Not: Grandma and Uncle Ray do not appear in Sam's list.

#### US-SELF-06 Preview what my successor would inherit
*Side: Archive · Priority: Next · Status: Planned*

As an owner of many profiles I want to see the list my successor would receive so that I can fix it while I can.
- Given I own three profiles and manage one, when I open the inheritance preview, then it lists the three I own and states that the managed one is not inherited.
- Then my private labels, circles and settings are shown as not inherited.

#### US-SELF-07 Close my account
*Side: Both · Priority: Next · Status: Built 2026-12-13 — `accountClosure`, `erasePage`, `requestAccountClosure`, `cancelAccountClosure`; `app.finish_account_closures` (decisions 2026-12-13)*

As someone who wants out I want to close my account so that my login and personal settings are gone, without abandoning the people I looked after. Decided 2026-11-25, item 6; refined by the owner 2026-12-13.
- Given I own pages, when I open "Close my account" from You, then I see what stays (stories I told stay with the people in them, shown as told by me; pages with a helper pass to the longest-serving helper), what goes (my sign-in, name, email, connections, and my helper roles elsewhere), and that I have 14 days to change my mind.
- Given a page I own has no helper (my own page included), then it is listed as needing a home, with "Hand over" (or, for my own page, "Ask someone to help") and "Erase this page" behind a confirmation; "Close my account" stays disabled, and the server refuses `requestAccountClosure` with kind `invalid`.
- Given I erase a page, then the stories on it that no one else can see are erased; a story that has other people's pages in it stays with them.
- When I confirm, then `me().closesAfter` is 14 days away, every other call is refused, others see "Someone" for my name and no new offers reach me, and my pending offers and requests end without a refusal.
- Given I sign in during the 14 days, then I see "Your account is set to close on <date>" with "Keep my account" and "Sign out"; keeping it brings back my stories, my pages, my helper roles and an unfinished story on this phone.
- Not: keeping it does not bring back what ended when I confirmed: offers and requests that were waiting, to or from me, and invite links nobody had used. They have to be made again. The screen says beforehand that they end right away.
- Then after the 14 days each page with a helper has passed to the earliest helper, my access, connections, account and login are gone, and my stories are still readable by the people in them with my saved teller name.
- Not: nothing claims backups are erased, and nothing says "forever".
- Not: a stranger or the closing account can't finish a closure; only the scheduled job can.

#### US-SELF-08 The profile that is me cannot be handed over
*Side: Both · Priority: MVP · Status: Built 2026-11-26 — `transferOwnership`, `offerProfile` (`20261126000000_rules_hardening.sql`)*

As a person I want the profile that represents me to be impossible to hand to someone else so that my account is never left pointing at a profile I cannot open. Decided 2026-11-25, item 3.
- Given a profile linked as "this is me" for my account, when I call `transferOwnership` on it, then it fails with kind `invalid` and nothing changes.
- Then its ownership changes only through succession (US-SUCCESSION-03, -04) or account closure (US-SELF-07).
- Then the page's settings do not offer "Hand over" for a helper of my own page, because it would always be refused.

### 6.3 Ghost profiles (GHOST)

#### US-GHOST-01 Create a profile for someone who has no account
*Side: Archive · Priority: MVP · Status: Built — `createProfile`*

As a storyteller I want to add Dad as a person without him signing up so that I can start writing today.
- When Alex calls `createProfile({ name: 'Walter Rivera', label: 'Dad', bio })`, then it returns an id, and `getProfile(id)` shows `isGhost` true, `isSelf` false, `role` "owner", `owner.id` Alex's account, no managers, `storyCount` 0.
- Not: a blank name, a name over 80 characters, a label over 40 or a note over 500 fails with kind `invalid` and creates nothing.
- Not: surrounding whitespace is not stored; a name of only spaces is blank.

#### US-GHOST-02 A ghost is invisible to everyone I have not let in
*Side: Archive · Priority: MVP · Status: Built — `getProfile`, `listProfiles`*

As the creator of a ghost profile I want nobody else to find it so that a living person is not exposed and a dead one is not made public.
- Given Alex created Grandma, when Robin calls `getProfile(grandmaId)`, then it fails with kind `not_found` and the message "This person isn't available."
- When Robin calls `getProfile` with a random id that does not exist, then the kind and message are identical.
- Then Grandma is absent from Robin's and Sam's `listProfiles()`.

#### US-GHOST-03 Correct a ghost's name or note
*Side: Archive · Priority: MVP · Status: Built — `updateProfile`*

As an owner or manager I want to fix a name or add to the note so that the profile is accurate.
- Given Sam manages Dad, when Sam calls `updateProfile(dadId, …)`, then Alex's `getProfile(dadId)` shows the change.
- Not: Robin's `updateProfile(dadId, …)` fails with kind `forbidden`, and gives the same failure for an id that does not exist.
- Not: Sam cannot update Grandma (`forbidden`).

#### US-GHOST-04 Call someone what I call them, privately
*Side: Both · Priority: MVP · Status: Built — `setLabel`*

As a viewer I want to label a person "Dad" for myself so that my screens read naturally without changing what others see.
- Given Alex labels Walter "Dad" and Sam sets the label "Pop", then Alex's `getProfile` returns `label` "Dad" and Sam's returns "Pop"; `name` is "Walter Rivera" for both.
- Given a story involving Walter, then the entry for Walter in `getStory().people` has `displayName` "Dad" for Alex and "Pop" for Sam.
- When Sam calls `setLabel(dadId, '')`, then Sam's label is null and Sam's `displayName` for Walter falls back to "Walter Rivera"; Alex's label is unchanged.
- Not: a label over 40 characters fails with kind `invalid`. Robin's `setLabel(dadId, 'x')` fails with kind `forbidden`.

#### US-GHOST-05 Add a new person without leaving the story I am writing
*Side: Both · Priority: MVP · Status: Built 2026-12-25 — "Who is it about?" (`src/ui/PersonPicker.tsx`) and the bar above the keyboard after "@"; `createProfile`*

As a writer in mid-sentence I want to create a person without leaving my story so that I do not lose my draft.
- Given a draft with text, when I add someone from the picker, or type "@Ray", find no match and choose "Add Ray", then a page is created, Ray is in the story and the text is intact.
- Given I go on typing while Ray is being added, then those words are kept and the cursor stays where it is.
- Given two people have the same name, then both can be in one story, and the picker tells them apart.
- Then adding is offered only for a name none of my people has.
- Not: cancelling the add leaves no page behind.

#### US-GHOST-06 Remove a ghost profile I created by mistake
*Side: Archive · Priority: Next · Status: New*

As an owner I want to remove a profile that has no stories so that typos do not clutter my people.
- Given a ghost I own with `storyCount` 0, when I delete it, then it leaves `listProfiles()` and `getProfile` reports not found.
- Not: a profile with stories cannot be removed this way; I am pointed to merge (US-PEOPLE-05) or handover.
- Not: a manager cannot remove a profile.

### 6.4 People list, search, duplicates and merge (PEOPLE)

#### US-PEOPLE-01 List my people
*Side: Both · Priority: MVP · Status: Built — `listProfiles`*

As a user I want one list of everyone I own or manage so that I can reach any of them quickly.
- When Alex calls `listProfiles()`, then the first item is Alex's self profile and the rest are ordered by what Alex calls them (label if set, otherwise name).
- Then each item carries `id`, `name`, `bio`, `label`, `role`, `isGhost`, `isSelf`, `storyCount`.
- Not: profiles Alex neither owns nor manages are never in the list.

#### US-PEOPLE-02 Find a person by name or by what I call them
*Side: Both · Priority: MVP · Status: Built — `listProfiles` (filtering is done in the app: the Search tab, `src/app/(tabs)/people.tsx`)*

As a user with many people I want to type "Dad" or "Walter" and find the same person.
- Given Walter labelled "Dad", when I search "dad" or "walt", then Walter is shown; when I search "zzz", then the list is empty with a way to add a person.
- Not: search never returns a profile outside `listProfiles()`. People are not searched on the server, and there is no directory of other people's profiles.

#### US-PEOPLE-03 See how many stories involve each person
*Side: Archive · Priority: MVP · Status: Built — `listProfiles`, `getProfile` (`storyCount`)*

As a storyteller I want a count beside each person so that I notice who has no stories yet.
- Given Grandma is mentioned in two stories and tells none, then her `storyCount` is 2. After a third story told as Grandma, it is 3.
- This count is private to people who manage the profile. It is not a public score.
- To record: the count includes deleted (tombstoned) stories today (section 7, item 12). It leaves out memories the viewer cannot open.

#### US-PEOPLE-04 Warn me before I create a duplicate
*Side: Archive · Priority: MVP · Status: Partly built 2026-12-25 — while writing (`src/ui/PersonPicker.tsx`); "Add a person" on its own screen does not warn*

As a user adding "June Rivera" I want to be told I already have a June Rivera so that one person does not become two timelines.
- Given I am writing and one of my people is called "Dad" or "June Rivera", when I type that name, then that person is offered and adding a second one is not.
- Given only a story someone shared with me has a Dad, then I am told so before a second one is made, and offered "Add your memory" to that story or "Make my own page for Dad".
- Not: the check only looks at people I can already see. It never reveals a page I cannot open beyond a name I can already read in a story.
- Planned: the same warning on the "Add a person" screen, which makes a second page without asking. After an answer lost on the way, trying again there does not make two.

#### US-PEOPLE-05 Merge two profiles I own
*Side: Archive · Priority: Next · Status: Planned*

As an owner of two profiles for the same person I want to merge them so that their stories form one timeline.
- Given I own profiles A and B, when I merge B into A, then every story involving B involves A, mentions of B resolve to A, B no longer appears in `listProfiles()`, and managers of either manage A.
- Given a story that involved both A and B, then after the merge it still satisfies "at least one other person" or the merge is refused with that story named.
- Then the merge is written to the audit log and can be undone for a stated period.
- Not: a manager cannot merge. A claimed profile cannot be merged into a ghost.

#### US-PEOPLE-06 Merge the same person across two owners
*Side: Archive · Priority: Next · Status: Open question*

As Alex and cousin Lea, who each made a "Grandma June", we want one shared profile so that the family writes one biography.
- Question: who must agree and who owns the result?
- Options: (a) both owners agree, the proposer's profile survives and the other owner becomes a manager; (b) both agree and choose the owner explicitly; (c) no cross-owner merge, only a "same person" link that shows both timelines together.
- Holds for any option: neither owner can see the other's profile or stories before both agree; a refusal reveals nothing beyond the name the proposer already typed.

#### US-PEOPLE-07 Say how two people are related
*Side: Archive · Priority: Later · Status: New*

As a steward I want to record that June is Walter's mother so that a reader in sixty years can tell who is who.
- Given two profiles I manage, when I record "mother of", then each profile shows the relation to people who can see both.
- Not: a relation never reveals a profile the viewer cannot open. Full family trees are out of scope (`docs/product.md`, Not MVP).

#### US-PEOPLE-08 A long people list still loads
*Side: Archive · Priority: Later · Status: Planned*

As a steward of a large family I want the list to page so that it stays fast.
- Given an account with 500 profiles, when the People tab opens, then the first page shows in a stated time and more load on scroll. (`listProfiles` is unpaginated today: `docs/architecture.md`, known limits.)

#### US-SEARCH-01 Find a story by a word in it
*Side: Both · Priority: Next · Status: Built 2026-12-12, in pages since 2026-12-25 — `api.search_stories_page` (`searchStoriesPage`); Search tab, under the people it finds (RD-04)*

As Alex I want to type "lighthouse" and find the story it is in, even when I can't remember who told it.
- Given a story I can see (as one of its people, someone who looks after one of them, or a reader it was shared with), when I search a word from its title or text, whatever its case, then it is in the results.
- Then a query shorter than two characters finds nothing, and `%` or `_` match only themselves, never "anything".
- Then a deleted story is not found.
- Not: a story I cannot see is never found, and searching says nothing about whether it exists.
- Then results come a page at a time, newest first, and the screen offers more while there are more and says when that is all of them.

### 6.5 A person's timeline as biography (BIO)

#### US-BIO-01 Read a person's life in the order it happened
*Side: Archive · Priority: MVP · Status: Built — `listStories` (`profileId`, `sort: 'occurred'`)*

As a reader with access I want Dad's stories ordered by when they happened so that the page reads as a biography.
- Given stories involving Dad dated about 1962, April 1964, June 1998 and 12 July 2003, when Alex calls `listStories({ profileId: dadId, sort: 'occurred', direction: 'asc' })`, then they come back in that order.
- Then stories Dad tells and stories that mention Dad are both included.
- Not: Robin's call with `profileId: dadId` fails with kind `not_found`, identical to a profile id that does not exist.

#### US-BIO-02 See only the stories two people share
*Side: Both · Priority: MVP · Status: Built — `listStories` (`profileId` + `withProfileId`)*

As Alex I want "me and Dad" so that I can read just our shared stories.
- Given four stories involving Dad of which two involve Alex's self profile, when Alex calls `listStories({ profileId: dadId, withProfileId: alexSelfId, … })`, then exactly those two are returned.
- Not: the filter never returns a story the caller could not otherwise see.

#### US-BIO-03 One timeline, many tellers
*Side: Both · Priority: MVP · Status: Built — `listStories`, `getStory` (`people[].isTeller`, `createdByName`)*

As a reader I want Dad's timeline to hold his own stories, Alex's and Sam's together so that it is a collaborative biography.
- Given a story told as Dad and written by Alex, a story told by Alex mentioning Dad, and a story told by Sam mentioning Dad, then all three are in `listStories({ profileId: dadId })` for both Alex and Sam.
- Then each has exactly one entry in `people` with `isTeller` true, and `createdByName` names the account that wrote it.

#### US-BIO-04 Leave a note for readers who were not there
*Side: Archive · Priority: Next · Status: New*

As an author or steward I want to add a short context note to a story ("Dev was my flatmate; the 'incident' was a burnt lasagne") so that it still makes sense in sixty years.
- Given a story I can edit, when I add a context note, then readers see it apart from the story body and it is versioned like the body.
- Not: adding a note does not change the story's audience or resurface it in feeds.

#### US-BIO-05 Browse a life by decade
*Side: Archive · Priority: Later · Status: New*

As a descendant I want Grandma's timeline grouped by decade so that I can find her childhood.
- Given stories from the 1930s to the 1990s, then each decade is a section; decade-precision stories sit at the start of their decade; circa stories are marked "about".

#### US-BIO-06 A descendant with no living connection can be let in
*Side: Archive · Priority: Later · Status: Open question*

As Nora in 2086 I want to read about my great-great-grandmother so that the archive has done its job.
- Question: when every owner, manager and audience member of a story is dead or gone, who can grant a newcomer access, and on what evidence?
- Options: (a) only a living owner or manager can, so unbroken succession is the only path; (b) a profile's steward can set "opens to family after N years" in advance; (c) a profile with no living steward can be requested from the operator with evidence of descent; (d) nothing opens automatically, and export copies held by the family are the fallback.
- Holds for any option: Nora sees nothing before access is granted, including whether the profile exists.
- Partly answered on 2026-11-25 (item 6): an unstewarded profile can be requested by an account whose own profile shares a story with it (US-SUCCESSION-05). Nora shares no story with someone who died before she was born, so that route does not reach her.

#### US-BIO-07 Decide what belongs in the biography
*Side: Both · Priority: Next · Status: Open question*

As the subject of many casual stories I want some to stay "a moment between friends" and others to be part of my life story.
- Question: do casual social stories land on a person's timeline automatically, and who can curate?
- Options: (a) everything involving a profile is on its timeline (today's behaviour); (b) the profile's owner or managers can mark a story "not on the timeline" while it stays visible to its audience; (c) authors choose "moment" or "memory" when writing, and only memories reach timelines by default.
- Holds for any option: curation never deletes the story or changes who wrote it.

#### US-BIO-08 A story outlives its author's account
*Side: Archive · Priority: Next · Status: New*

As a reader I want Alex's stories about Grandma to remain after Alex's account closes so that an author leaving does not empty the archive.
- Given Alex's account is closed after handing Grandma to Sam, then stories Alex wrote about Grandma remain on her timeline for Sam, with the byline preserved as text.
- Not: the closed account's email or id is not exposed to readers.
- Depends on US-SELF-07.

### 6.6 Composing (COMPOSE)

#### US-COMPOSE-01 Write a story about someone
*Side: Both · Priority: MVP · Status: Built — `createStory`, `getStory`*

As a storyteller I want to write a text story with a title, a body, a date and a person so that the memory is saved.
- Given Alex owns Dad, when Alex calls `createStory({ tellerProfileId: alexSelfId, title: 'Fishing', body: '@[Dad](p:<dadId>) woke me at five.', occurred })`, then an id is returned.
- Then `getStory(id)` has that title, `versionCount` 1, `isDeleted` false, `createdByMe` true, `tellerProfileId` Alex's self profile, and `people` holds exactly Alex's profile (`isTeller` true, `isSelf` true) and Dad (`isTeller` false).
- Then Sam, who manages Dad, can `getStory(id)`; Robin gets `not_found`.

#### US-COMPOSE-02 Every story is about at least one other person, enforced by the server
*Side: Both · Priority: MVP · Status: Built — `createStory`, `editStory`*

As the product I want a story with no other person refused by the server so that every story lands on someone's timeline.
- Given a body with no mention, when `createStory` is called, then it fails with kind `invalid` and the message begins "Stories here are always about someone."
- In the app this is asked, not refused: writing first is fine, Save asks who the story is about, and choosing somebody never saves by itself (2026-12-25).
- Given a body whose only mention is the teller's own profile, then it fails the same way.
- Given an existing story, when `editStory` removes the last other person, then it fails with kind `invalid` and no version is added.

#### US-COMPOSE-03 Write down a story in someone else's voice
*Side: Archive · Priority: MVP · Status: Built — `createStory` (`tellerProfileId` of a managed profile)*

As Alex I want to record Dad's story as Dad told it so that it reads as his and is still marked as written down by me.
- Given Alex owns Dad and Grandma, when Alex calls `createStory({ tellerProfileId: dadId, body: '… @[Mom](p:<grandmaId>) …' })`, then the story's teller is Dad, `createdByName` is "Alex" and `createdByMe` is true for Alex.
- Given Sam manages Dad, then Sam can also create a story with Dad as teller.
- Not: Robin, or Sam using Grandma as teller, fails with kind `forbidden` and the message "You can only tell stories as people you own or manage."
- Then "written down by Alex" is shown wherever the story is: its card and page, a memory's card, Home, a saved copy and a person's book (US-HOME-07, US-MOD-05).

#### US-COMPOSE-04 Limits on title and body
*Side: Both · Priority: MVP · Status: Built — `createStory`, `editStory`*

As a writer I want clear limits so that I am told before I lose work.
- A title over 120 characters fails with kind `invalid` ("That title is too long.").
- A body that is empty, or empty once mention tokens are reduced to their display text and trimmed, fails with `invalid` ("Write the story.").
- A body whose plain text is over 20,000 characters fails with `invalid` ("That story is too long."). Mention tokens count only by their display text.
- An empty title is accepted.

#### US-COMPOSE-05 A quick story takes under a minute
*Side: Social · Priority: MVP · Status: Built — `createStory` (title and date optional)*

As Priya I want to jot one funny line about Dev so that posting is as light as a text message.
- Given only words and one person, when I save, then the story is created with an empty title and no date.
- Then in the app, Write needs no more than: type, pick one person, save. Nobody has to know about "@".

#### US-COMPOSE-06 Start a story from a person's page
*Side: Both · Priority: MVP · Status: Built — `createStory`; the page opens Write with the person chosen (`src/app/person/[id]/index.tsx`, `src/ui/openWrite.ts`)*

As a reader of Dad's page I want "Write a story about Dad" and "Write down a story Dad told" so that the person is already chosen.
- Given I open Write with "about", then Dad is chosen and I am the teller.
- Given I open it with "told", then Dad is the teller.
- Given I was already writing something else, then it is kept under "Not finished yet" (US-OFFLINE-02).
- Not: a profile id I do not manage passed in the link is ignored.

#### US-COMPOSE-07 See and choose who will see it before I save
*Side: Both · Priority: Next · Status: Partly built 2026-12-25 — the composer says who will see the story (US-AUD-07); choosing a wider audience there is planned (US-AUD-03)*

As a writer I want the audience stated in plain words on the compose screen so that I never publish wider than I meant. See US-AUD-03 and US-AUD-07.

### 6.7 Mentions (MENTION)

#### US-MENTION-01 Mention a person with @ and my own words for them
*Side: Both · Priority: MVP · Status: Built — `createStory` (token `@[display](p:<profileId>)`)*

As a writer I want to type "@Dad" and have it link to Walter so that the text keeps my voice and the link stays exact.
- Given a body with `@[Dad](p:<dadId>)`, then `getStory().body` returns the token unchanged and `people` includes Walter.
- Then in the app the name goes into the text without the "@", and typing on after it never brings the list back. Choosing from "Who is it about?" does the same without typing "@" at all.
- Given the same profile mentioned twice with different display text, then `people` lists it once.
- Given text that looks like a mention but has a malformed id, then it is treated as plain text and does not count as a mention.

#### US-MENTION-02 I can only mention people I am allowed to
*Side: Both · Priority: MVP · Status: Built — `createStory`, `editStory`*

As a profile owner I want strangers unable to attach stories to my people.
- Given Robin has no access to Dad, when Robin creates a story mentioning Dad's id, then it fails with kind `forbidden` and the message "You've mentioned someone you don't have access to."
- Then the same failure is returned for a mention of an id that does not exist.
- Not: Sam (manager of Dad only) cannot mention Grandma.
- Since 2026-12-25 adding someone while editing or restoring is for the teller's side and the writer only (US-VERSION-05). For someone else in the story the app offers nobody new. A connection's own page may be mentioned (US-CONNECT-02).

#### US-MENTION-03 People on a story are named in the reader's own terms
*Side: Both · Priority: MVP · Status: Built — `getStory` (`people[].displayName`, `canOpen`, `isSelf`)*

As a reader I want the people list to use my labels and to tell me which profiles I can open.
- Given a story told as Dad mentioning Grandma and Uncle Ray, when Sam (manager of Dad only) reads it, then Dad has `canOpen` true, and Grandma and Uncle Ray have `canOpen` false and are shown by their page's name, never by Alex's private labels.
- Then the teller is first in `people`.
- Not: `getProfile` on a `canOpen: false` person fails with `not_found`.
- Showing the page's name to a reader who cannot open it is the rule since 2026-11-26 (names work like nicknames); see US-PRIVACY-09.

#### US-MENTION-04 A story appears on the timeline of everyone in it
*Side: Both · Priority: MVP · Status: Built — `listStories` (`profileId`)*

As a steward I want a story that mentions Grandma and Uncle Ray to be on both timelines.
- Given the 1964 flood story told as Dad mentioning Ray and June, then `listStories({ profileId })` includes it for each of the three profile ids.
- Then each profile's `storyCount` rises by one.

#### US-MENTION-05 When I write as someone else, mentioning myself counts
*Side: Archive · Priority: MVP · Status: Built — `createStory`*

As Alex writing in Dad's voice I want "@Alex" to satisfy the rule so that Dad's stories about me are valid.
- Given teller Dad and a body mentioning only Alex's self profile, then the story is created, and Alex's entry in `people` has `isSelf` true and `isTeller` false.

#### US-MENTION-06 Removing someone from a story removes it from their timeline
*Side: Both · Priority: MVP · Status: Built — `editStory`*

As an editor I want a corrected story to stop appearing for a person who was not there.
- Given a story mentioning Dad and Grandma, when Alex edits it to mention only Grandma, then `people` no longer includes Dad and the story is absent from `listStories({ profileId: dadId })`.
- Then Sam, whose only link was Dad, gets `not_found` from `getStory` and `storyHistory`, including for the earlier versions that mentioned Dad.
- This last point is how the code behaves today. It was decided on 2026-11-25 (item 5) that it must change, and that is still to build: see US-VERSION-11.

#### US-MENTION-07 Mention someone by plain name and be offered a profile
*Side: Both · Priority: Next · Status: New*

As a writer who typed "Aunt Bea" without @ I want the app to offer to link or create her so that people do not stay as loose text.
- Given a saved draft with a capitalised name matching no mention, then the app may suggest linking once; dismissing it is remembered for that draft.
- Not: no profile is created without my confirmation.

### 6.8 Fuzzy dates (DATE)

#### US-DATE-01 Say when it happened as precisely as I know
*Side: Archive · Priority: MVP · Status: Built — `createStory`, `editStory` (`occurred`)*

As a storyteller I want to give a day, a month, a year or a decade, and mark it "about", so that I am not forced to invent a date.
- Each of these is accepted and returned unchanged by `getStory`: `{from:{year:2003,month:7,day:12}}`, `{from:{year:1964,month:4}}`, `{from:{year:1962},circa:true}`, `{from:{year:1960},decade:true}`.
- A story with no date at all is accepted (US-DATE-05).
- Not: a date without a year, or with unknown fields, fails with kind `invalid`.
- Then what the date fields show is what is saved, and a half-typed year holds Save instead of being dropped (2026-12-25).

#### US-DATE-02 Give a range
*Side: Archive · Priority: MVP · Status: Built — `createStory` (`occurred.to`)*

As a storyteller I want "1958 to 1961" for the years Dad lived by the river.
- `{from:{year:1958},to:{year:1961}}` is accepted.
- Not: an end before the start fails with `invalid` ("The end date is before the start.").

#### US-DATE-03 Impossible dates are refused
*Side: Archive · Priority: MVP · Status: Built — `createStory`, `editStory`*

As the archive I want bad dates refused by the server so that timelines stay trustworthy.
- A date in the future fails with `invalid` ("A story can't happen in the future."). The server counts a day as the future only once it has not started anywhere on earth; the phone checks its own date exactly.
- A year below 1000, month 13, a day with no month, and 30 February each fail with `invalid`.
- Today's date is accepted, in any time zone.

#### US-DATE-04 Sort by when it happened or by when it was written
*Side: Both · Priority: MVP · Status: Built — `listStories` (`sort`, `direction`)*

As a reader I want both orders so that I can read a life or see what is new.
- Given stories dated the 1960s (decade), about 1962, April 1964 and 12 July 2003, when sorted by `occurred` ascending, then the order is 1960s, 1962, April 1964, July 2003. A decade sorts at its first year; a missing month or day sorts as the first.
- When sorted by `created` descending, then the most recently written is first regardless of when it happened.
- Not: an unknown sort or direction fails with `invalid`.

#### US-DATE-05 A new story has no date until I add one
*Side: Social · Priority: MVP · Status: Built 2026-12-12 — composer "Add when it happened (optional)"; `occurred` may be null (owner decision TAP-02, replaces "defaults to today")*

As Priya I want to save a story without guessing a date so that a memory from long ago isn't stamped with today.
- Given a new draft, then no date is set; "Add when it happened (optional)" opens the picker and "Remove date" clears it.
- Given an undated story, then it comes last under "When it happened" in both directions and last in the book.

#### US-DATE-06 Correcting a date keeps the old one in history
*Side: Archive · Priority: MVP · Status: Built — `editStory`, `storyHistory`*

As a steward I want to change "1964" to "April 1964" when Dad remembers the month.
- Given only the date changes, when I call `editStory`, then a new version is added, `storyHistory` shows both dates, and the story's place in an `occurred` sort moves.

#### US-DATE-07 Enter a date by someone's age
*Side: Archive · Priority: Later · Status: Planned*

As a storyteller I want "when Dad was about twelve" turned into a year so that I can date stories the way people tell them.
- Given Dad's birth year is 1953, when I enter "about 12", then the date becomes about 1965 and the story records that it was entered by age.
- Not: offered only when the profile has a birth year (US-SELF-04).

#### US-DATE-08 Seasons
*Side: Archive · Priority: Later · Status: New*

As a storyteller I want "spring 1964" so that the date matches what Dad actually said. The designs already display "SPRING 1964".
- Given season precision, then it sorts within its year by the season's first month for the hemisphere set on the story, and displays as the season.

### 6.9 Photos and audio (MEDIA)

#### US-MEDIA-01 Add a photo to a story
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `uploadPhoto`; `src/photos/`, `src/ui/ComposerPhotos.tsx`, `src/ui/Photo.tsx`*

As a writer I want to attach a photo so that a quick story about a friend or an old picture of Grandma carries the image.
- Given a draft, when I add up to 4 photos and save, then everyone who can see the story sees them: the first between title and story, also on its card, the rest under the story.
- Then the picture is made smaller on the phone, and where and when it was taken is removed there, before anything is sent. The app says so.
- Then nothing leaves the phone until I tap Save.
- Given 4 photos, then "Add photos" gives way to "That's 4 photos, the most a story can hold."
- Given the photos were sent and the story was not, then trying again makes one story with the same photos.
- Then the photos are chosen in the iPhone's own picker, so the app never asks for the library.
- Not: video is not accepted, and there is no camera button in the app.
- Not: photos chosen for an unfinished story are not kept with the draft. The composer says so, and a story opened again says that its photos have to be added again (US-OFFLINE-02).

#### US-MEDIA-02 A photo is exactly as private as its story
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `photoRequest`; private bucket, `api.can_read_photo` (`20261225020000_photos.sql`)*

As a subject of a photo I want it unreachable by anyone who cannot see the story.
- Given a story Robin cannot see, when Robin asks for the photo's file directly, then it is refused, with the same answer as for a file that does not exist.
- Then the server is asked **every time** a picture is downloaded. Given Sam could see the story and is then removed as a manager, or a reader is taken off, then the next download is refused at once. There is no time during which an old link goes on working.
- Then a picture that phone had already opened can show again from its memory without asking, until the story or page is loaded again, the account signs out or the app closes. *From reading the code; not tried on a phone.*
- Not: nobody can make a link to a photo that works for someone else, list the files, or overwrite or delete one.
- Not: seeing a photo does not let anyone use it in another story.
- Then the app keeps opened pictures in memory only, not on the phone's disk. A picture already on someone's screen, or a screenshot, cannot be taken back.

#### US-MEDIA-03 Photos follow the story through edits, delete and permanent delete
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — `editStory`, `restoreVersion`, `purgeStory`; `app.sweep_photos` (every 5 minutes)*

As a steward I want media versioned and erased with the story.
- Given a photo is taken off in an edit, then the earlier version in History still shows it to the people in the story who may see that version; readers can no longer open it. The composer says that it stays in History.
- Given an earlier version is restored, then its photos come back.
- Given the story is permanently deleted, then its photos can be opened by nobody from that moment, and the files are erased by a job that runs every 5 minutes and tries again until they are gone.
- To state before launch: how long backups keep them (US-DELETE-08). Erasing one photo from History is not possible (US-DELETE-11).

#### US-MEDIA-04 Describe a photo in words
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — one field, "Who's in it, and where? (optional)", up to 200 characters*

As a writer I want to say who is in the picture and where so that screen-reader users and future readers know what they are looking at.
- Given a photo with words, then they are shown under it on the story's page, VoiceOver reads them there, and the book has them.
- Then on a card VoiceOver reads the first photo's words only: "With a photo: …", or "With 3 photos. First: …". With no words it says "With a photo." or "With 3 photos."
- Given a photo without words on the story's page, then VoiceOver says "Photo, no description yet", or "Photo 1 of 3, no description yet" when there are several.
- Not: search does not look in these words, and a saved copy has no photos or their words.

#### US-MEDIA-05 Record someone telling the story
*Side: Archive · Priority: Later · Status: Planned*

As Alex I want to record Dad's voice at the kitchen table so that his telling is kept, not just my summary.
- Given a recording attached to a story told as Dad, then people who can see the story can play it, and it has a stated maximum length.
- Then the recording is covered by the same privacy, versioning and deletion rules as photos.
- Not: recording never starts without a visible indicator and an explicit tap.

#### US-MEDIA-06 Turn a recording into text I can correct
*Side: Archive · Priority: Later · Status: Planned*

As Alex I want a draft transcript so that the story is searchable and readable.
- Given a recording, when transcription finishes, then the text is offered as an editable draft and marked as machine-made until someone confirms it.
- Not: audio is not sent to a third-party service without the owner having approved that service and the user being told.

#### US-MEDIA-07 People who appear in a photo but not in the text
*Side: Both · Priority: Later · Status: Open question*

As someone in the background of a photo I want a say.
- Question: does appearing in a photo make someone "involved" in the story, with the rights that brings?
- Options: (a) no, only mentions count; (b) writers may tag people in photos and tagged people become involved; (c) photo tags are separate, giving visibility but not edit rights.

### 6.10 Prompts and the question of the week (PROMPT)

#### US-PROMPT-01 One question a week to ask a person
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `src/ui/ThisWeek.tsx`, `src/domain/questions.ts`, `src/domain/returning.ts`*

As Alex I want Home to give me one question about Dad this week so that I know what to ask at Sunday lunch.
- Given I look after at least one other person, when a new week starts, then Home shows one question under "A question for this week", naming that person.
- Given I do nothing, then the same question stays all week and no reminder is sent.
- Then it stays away while an older story is shown in its place (US-RESURF-01), once it is answered, and for anyone I asked Home not to bring up (US-RESURF-04).
- Not: there is no streak, no "you missed last week", and no count of unanswered questions.

#### US-PROMPT-02 Write the answer down
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — "Write it down" on the question; Write opens about that person*

As Alex I want one tap from the question to a draft so that writing down the answer is easy.
- Given a question about Dad, when I tap "Write it down", then Write opens with the question above it and Dad chosen as the person it is about. I am the teller; I can change that to Dad if I look after his page.
- Given I save, then the story is an ordinary story (US-COMPOSE-03), the question is put away for the week and not asked about Dad again.
- Not: the question is never put into the story's text, and is not saved with it (US-PROMPT-09).

#### US-PROMPT-03 Send the question to someone
*Side: Both · Priority: Next · Status: Built 2026-12-25 — "Ask this question" opens the iPhone share sheet*

As Alex I want to send the question to Dad by ordinary text message so that he can answer without an account.
- When I tap "Ask this question" and say whether I am asking Dad or someone else, then the share sheet opens with the question in plain words that fit who is asked, and no link.
- Then nothing is sent by the service itself, the app is never told who it went to, and no phone number is stored.
- Given Dad replies in Messages, then I can paste his words into the story.

#### US-PROMPT-04 Another question
*Side: Both · Priority: Next · Status: Built 2026-12-25 — up to four questions a week, in turn*

As Alex I want to swap a question that does not fit.
- When I tap "Another question", then the next of this week's few questions shows (at most four), and after the last the first again.
- Then a question that was shown is not dealt again for that person until the others have had their turn.
- Not: it is not an endless feed of prompts. With only one question there is no "Another question".

#### US-PROMPT-05 Questions fit the person
*Side: Archive · Priority: Next · Status: Partly built 2026-12-25 — `src/domain/questions.ts` (16 questions, the same for everyone)*

As a steward I want questions that make sense for who the person is.
- Given Grandma is marked as having died (US-MEMORIAL-01), then she is asked about, never asked: "Ask this question" goes to someone else.
- Given a question was answered for Dad, then it is not asked about Dad again while others are left.
- Not: no question is about health, money or death.
- Planned: questions that depend on who the person is to me, or on their age.

#### US-PROMPT-06 Let someone answer without an account
*Side: Both · Priority: Later · Status: Open question*

As Dad I want to answer a question from a link without installing anything.
- Question: may a person with no account submit an answer that becomes a story told as their ghost profile?
- Options: (a) no, a manager always writes it down; (b) yes, through a single-use link, and the answer waits for a manager to approve; (c) yes, and it publishes directly to the people in the story.
- Holds for any option: the link reveals nothing but the question; it expires; it cannot be used to read other stories.

#### US-PROMPT-07 Ask my own question
*Side: Both · Priority: Next · Status: New*

As Alex I want to write my own question for Dad and keep it for the week.
- Given I write a question, then it replaces this week's question for Dad and behaves the same way.

#### US-PROMPT-08 Questions for friends, not only elders
*Side: Social · Priority: Next · Status: New*

As Priya I want a question about a friend ("What is the story you and Dev always retell?") so that there is a reason to write when nobody in my family is on the app.
- Given I have a connection who has a claimed profile, then the weekly question may be about them and opens a story with me as teller and them mentioned.
- Given I have both elders and friends, then I still get one question a week, not one per person.

#### US-PROMPT-09 The question stays with the answer
*Side: Archive · Priority: Next · Status: New*

As a future reader I want to see the question that was asked so that the answer has context.
- Given a story written from a prompt, then the question is shown with the story and included in export.

### 6.11 Home and feed (HOME)

#### US-HOME-01 Latest stories I can see, newest first
*Side: Both · Priority: MVP · Status: Built — `listStories` (`sort: 'created'`, `direction: 'desc'`, `cursor`, `limit`)*

As a user I want Home to list recent stories so that I see what was added.
- Given 3 visible stories, when I call `listStories({ sort: 'created', direction: 'desc', limit: 2 })`, then I get the 2 newest and a non-null `nextCursor`; passing that cursor returns the third with `nextCursor` null.
- Then no story appears on two pages and none is skipped.
- Given `limit` 0 or 500, then the page size is clamped to between 1 and 50. With no limit it is 20.
- Not: Robin's list is empty. Stories Sam can see only through Dad are absent from Sam's list after Sam is removed as manager.
- To record: deleted stories are included in the list with `isDeleted` true.

#### US-HOME-02 Home starts with people, not posts
*Side: Both · Priority: Next · Status: Planned*

As a user I want a row of faces at the top of Home so that the app is about people.
- Given I have people with new activity, then their faces come first, ordered by most recent activity, and each opens that person's page.
- Not: the order is never tuned by predicted engagement. No ranking algorithm (`docs/product.md`, Not MVP).

#### US-HOME-03 A list of what is new that ends
*Side: Social · Priority: Next · Status: Planned — only the clear end of the list is built ("That's every story for now.", `src/ui/story.tsx`)*

As a weekly visitor I want "New since Tuesday" to be a finite list so that I can finish and close the app.
- Given 4 new stories since my last visit, then Home shows those 4 under "New since <day of last visit>" and then a clear end.
- Given nothing new, then it says so plainly and offers the question of the week.
- Not: older stories are not appended to fill the screen; there is no infinite scroll and no pull-for-more-suggestions.

#### US-HOME-04 Every card says who can see it
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `getStory`, `listStories`, `searchStories` (`seenBy`); `src/domain/audience.ts`*

As a reader I want each story card to name its audience so that I know how private a reply would be.
- Given a story only I can see, then its card says "Only you can see this."
- Given others can see it, then the card names them, or says who looks after which page where a name can't be given, in one line that VoiceOver reads too.
- Given a story shared with me to read, then its card says only "Shared with you.", and the story's page says who shared it. When it was shared with someone whose page I look after, both name that person instead of me.
- Not: the line never says less than the rule, and never says whether the page of someone I can't open has an account behind it.
- Circles are not built (US-AUD-05). When they are, a circle's name must not reach readers who are not its author.

#### US-HOME-05 First week, when nobody else is here
*Side: Both · Priority: MVP · Status: Partly built — a starting question, then the week's question and one next step (`src/app/(tabs)/index.tsx`, `src/ui/NextStory.tsx`); naming someone to invite, and putting that away, are planned*

As Alex on day two I want Home to feel like my own notebook, not an empty social feed.
- Given I have no stories, then Home asks one question to start from, and offers "Someone sent me a code".
- Given I have a story, then Home shows my stories and one next step about a person I look after.
- Given I only read stories others shared, then Home offers to add my memory to one, or to start with someone of my own.
- Planned: "Invite one person who was there", naming a person from my latest story, which stays away once dismissed.
- Not: no placeholder content from strangers, no "find friends" contact upload.

#### US-HOME-06 Filter Home by who it was shared with
*Side: Social · Priority: Later · Status: Planned*

As a user with several circles I want chips for "Everyone", one circle, or "Just me" (designs, feed A).
- Given I pick a circle, then only stories shared with that circle are listed. "Just me" lists stories where I am the only account that can see them.

#### US-HOME-07 Bylines say who wrote and whose story it is
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `src/domain/authorship.ts`, `src/ui/story.tsx` (`tellerProfileId`, `createdByName`, `writerIsTeller`)*

As a reader I want to know whose story it is and who wrote it down so that voice and authorship are never confused.
- Given the teller wrote it, then the card reads "<teller> · about <others>" and names nobody else.
- Given someone else wrote it down, then the story's card and page say "written down by <writer>" ("by you" for me), and VoiceOver reads the same.
- Given I can open the teller's page, then on the story's page the line opens that page; otherwise it is plain text.

#### US-HOME-08 What is new about each of my people
*Side: Both · Priority: Next · Status: Planned*

As a steward I want a line per person ("2 new stories · Sam added a memory") so that I can go straight to Dad's news.
- Given activity on Dad since my last visit, then Dad's row summarises it and opening the row clears it.
- The number of new items is private to me. It is a to-read count, not a popularity count.

#### US-HOME-09 Deleted stories leave the feed
*Side: Both · Priority: Next · Status: Partly built — readers get no words, people or date of when it happened for a deleted story (US-DELETE-14, which says what is still sent); the card itself stays in the list as "This story has been deleted."*

As a reader without manager rights I want a deleted story to vanish from my feed.
- Given a story is deleted, then readers who are not owners or managers of an involved profile no longer see it in Home; opening an old link shows "This story has been deleted." and no content.
- Depends on the reader role (US-AUD-04).

### 6.12 Resurfacing (RESURF)

#### US-RESURF-01 This month in an earlier year
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `storyFromThisMonth` (`20261225030000_returning.sql`); `src/ui/ThisWeek.tsx`*

As a user I want Home to bring back one story from "this month in 1964" so that old stories are read again.
- Given it is April and a story is dated April 1964, then it may be shown under "This month in 1964" with "Read it".
- Then at most one is shown a month, in the place of the week's question, until I read it, put it away, or it has been there for 7 days.
- Not: a story I cannot see, a deleted story, or one I put away is never brought back, nor one with somebody I asked Home not to bring up.

#### US-RESURF-02 Resurfacing respects how precisely the date is known
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — `olderHeading` in `src/domain/returning.ts`*

As a steward of fuzzy dates I want resurfacing to claim no more than the date does.
- Given the day is known and it is today, then the heading says "On this day in <year>".
- Given the month is known, then "This month in <year>".
- Given only a year, a decade or a range, then the story is not brought back at all.
- Given "about", then the heading says "This month, around <year>".

#### US-RESURF-03 Read it again, and add to it
*Side: Both · Priority: Next · Status: Built 2026-12-25 — "Read it" opens the story, where "Add your memory" is*

As a reader of a resurfaced story I want one tap to reread and one to add my memory (US-MEMORY-01).
- Given a resurfaced card, then "Read it" opens the story, and the story offers "Add your memory" if I may add one. The card itself does not.

#### US-RESURF-04 Do not bring this back
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `dontBringBack`, `setHomeQuiet`, `homeQuiet`; "Not this one" on the card, "Don't bring up Dad on Home" in a page's settings*

As someone grieving or estranged I want to stop resurfacing for a person or a story.
- Given I ask Home not to bring up Grandma, then no older story with her in it comes back to me and no question is about her. Her page and new stories are unchanged, and nobody else is affected or told.
- Given I put one story away, then only that story stays away.
- Given a person is marked as having died this year or last year, or was marked in the last 90 days with no year, then Home leaves them alone until I turn it on.
- Then a person can be brought back from the same place in their settings. A single story that was put away cannot; there is no list of them (US-FEEDCTL-04).

#### US-RESURF-05 Remembrance days
*Side: Archive · Priority: Later · Status: Open question*

As a family member I may want Grandma's birthday marked.
- Question: should birthdays and death anniversaries of people who have died be surfaced at all?
- Options: (a) never; (b) only if I opt in per person; (c) on by default for profiles I manage, with one-tap off.
- Holds for any option: no push notification is sent for these by default.

### 6.13 Add your memory, and differing accounts (MEMORY)

#### US-MEMORY-01 Add my memory to someone's story
*Side: Both · Priority: Next · Status: Built 2026-12-12 — `api.add_memory`, story screen "Add your memory", `Memories`*

As Sam, reading Alex's fishing story, I want to add my own memory of the same event so that the family's versions sit together.
- Given a story I can see, when I tap "Add your memory" and write, then my memory is saved as its own piece with me (or a profile I manage) as teller, linked to the original.
- Then it must still involve at least one other person, satisfied by default by the people of the original.
- Then the original's text, versions and author are unchanged.
- Not: someone who cannot see the original cannot add to it or learn that it exists.
- Then "Add your memory" opens its own sheet with Cancel at the top (`story/[id]/memory`); the Write tab always opens a new story and never shows "Adding to" (TAP-R4-02, 2026-12-13).
- Then, back on the story after saving, one quiet line names who will see the memory: the story's people and whoever looks after them. No count (JOY-R4-01).
- Then a memory's own page starts with "A memory of <title>", which opens the original (VC-R4-05).

#### US-MEMORY-02 A differing memory is shown beside the original
*Side: Both · Priority: Next · Status: Built — `Memories` (`src/ui/Memories.tsx`), under the story*

As a reader I want Sam's line "in his version it was a pike" shown under Alex's story.
- Given a story with memories, then each is shown under it, oldest first, with who told it, who can see it, its photo and its first lines; tapping one opens it in full.
- Not: neither is labelled correct. There is no vote and no "resolved" state.

#### US-MEMORY-03 Add a memory in the voice of someone I look after
*Side: Archive · Priority: Next · Status: Built 2026-12-26 — the memory sheet's "Who is telling this?" (`createStory` with `replyTo`); `MemoryCard` in `src/ui/Memories.tsx`*

As Sam I want to record "Dad says it was a pike" as Dad's memory, written down by Sam.
- Given I manage Dad, then I can choose Dad as the teller of the added memory, and it is shown as Dad's, written down by Sam.
- Then the memory's card under the story and its own page both say "written down by Sam", also to VoiceOver (US-MOD-05).
- Not: I cannot choose a teller I do not manage.

#### US-MEMORY-04 Who can see an added memory
*Side: Both · Priority: Next · Status: Built 2026-12-12 — the original story's people only, not readers-by-share (owner decision, 2026-12-12)*

- Question: does an added memory take the original's audience or have its own?
- Options: (a) always the same audience as the original; (b) its teller chooses, limited to people who can already see the original; (c) its teller chooses freely.
- Holds for any option: a reader never sees a memory attached to an original they cannot see, unless the memory reads as a complete story by itself and is shown as one.

#### US-MEMORY-05 What happens to memories when the original is deleted
*Side: Archive · Priority: Next · Status: Partly built — nothing of the memory is erased; its teller is not told (`20261212060100_memory_fixes.sql`)*

- Question: if Alex deletes the fishing story, what becomes of Sam's memory of it?
- Options: (a) it stays as a standalone story; (b) it is hidden with the original and returns if the original is restored; (c) the original cannot be permanently deleted while memories are attached without their tellers' agreement.
- Holds for any option: Sam is told, and Sam's text is never erased by someone else's action without notice.
- As built: (a). The memory is never deleted or erased with the original. It keeps the people it has, and once the original is erased it stands by itself. If its teller can no longer open the original (sharing stopped, or they left), the memory is with its teller only. Telling its teller is not built (US-NOTIF-02).

#### US-MEMORY-06 Disagreement without a fight
*Side: Social · Priority: Next · Status: New*

As a family I want two versions to coexist without a comment war.
- Given two memories of one event, then the only responses offered are "I remember this" and "Add your memory". There are no threaded replies on a memory.
- Not: a memory cannot quote and annotate another person's text line by line.

#### US-MEMORY-07 Tell the author someone added a memory
*Side: Social · Priority: Next · Status: Planned — a memory is only seen under the story; Home and notifications say nothing about it*

As Alex I want to know Sam added a memory to my story. See US-NOTIF-02 and US-HOME-08.
- Given Sam adds a memory, then Alex sees it in "new since" on the next visit; a push is sent only if Alex has turned that type on.

### 6.14 Reactions without counts (REACT)

#### US-REACT-01 I remember this
*Side: Social · Priority: Next · Status: Planned*

As a reader I want one tap to say "I remember this" so that the author knows it landed without my writing anything.
- Given a story I can see, when I tap "I remember this", then my name is added to the people who remember it; tapping again removes it.
- Not: there is one kind of reaction. No emoji picker, no dislike.
- Not: someone who cannot see the story cannot react to it.

#### US-REACT-02 Names, never numbers
*Side: Social · Priority: Next · Status: Planned*

As a reader I want "Sam and Mom remember this" so that responses are about people, not scores.
- Given two people reacted, then the card reads "Sam and Mom remember this".
- Given more than a stated few, then it reads "Sam, Mom and others remember this" and the full list of names opens on tap.
- Not: no numeral is shown for reactions anywhere, to the author or to readers. The first-round designs show "3 remember" and "Sam and 2 others"; the direction agreed for Home replaces both with names.
- Not: I only see names of people whose connection to the story I am allowed to know (a reader in one circle does not learn who is in another).

#### US-REACT-03 No ranking by reactions
*Side: Social · Priority: Next · Status: New*

As the product I want reactions to have no effect on order.
- Given two stories with different numbers of reactions, then their order in Home, on timelines and in resurfacing is the same as if neither had any.
- Not: no "most remembered" list, no per-person totals, no author statistics.

#### US-REACT-04 Marking that someone without an account remembers
*Side: Archive · Priority: Later · Status: Open question*

- Question: may a manager record that Dad remembers a story?
- Options: (a) no, reactions are only from accounts; (b) yes, shown as "Dad remembers this (noted by Sam)".

#### US-REACT-05 Comments
*Side: Social · Priority: Next · Status: Open question*

- Question: are there comments at all, or is "Add your memory" the only written response?
- Options: (a) no comments; (b) short notes visible only to the people in the story; (c) comments visible to the whole audience.
- This decides how much of a conventional social app Stories becomes. See section 11.

### 6.15 Circles, audience and visibility (AUD)

#### US-AUD-01 A story is visible only to those who look after the people in it
*Side: Both · Priority: MVP · Status: Built — `getStory`, `listStories`, `storyHistory`; and readers it is shared with (US-AUD-04)*

As anyone written about I want a story visible only to owners and managers of the people in it so that nothing is shared by accident.
- Given a story told by Alex mentioning Dad, then Alex (owner of both profiles) and Sam (manager of Dad) can `getStory`, see it in `listStories` and read `storyHistory`.
- Not: Robin gets `not_found` from `getStory` and `storyHistory`, and the story is absent from Robin's `listStories`.
- Not: a story told by Alex mentioning only Grandma is invisible to Sam.

#### US-AUD-02 Everyone in the story can always see it
*Side: Both · Priority: MVP · Status: Built — `app.story_access`*

As a person written about I want to be able to see every story I am in, whatever audience the author picked.
- Given any audience setting, then the owner and managers of every involved profile can see the story. Sharing only ever adds readers.
- Not: no audience choice can hide a story from someone it is about.

#### US-AUD-03 Choose who else can see a story
*Side: Both · Priority: Next · Status: Partly built — the teller's side shares one story with one person, by email or by a link (`shareStory`, `createStoryInvite`); circles, and choosing before saving, are planned*

As a writer I want to choose "only people in the story", one or more circles, or specific people.
- Given I pick the circle "Rivera family", then every account in it can read the story.
- Given I pick "only people in the story", then nobody else can.
- Given I pick circles and select none, then the result is the same as "only people in the story" and the screen says so.
- Not: an account outside the audience gets `not_found`, never `forbidden`.

#### US-AUD-04 A reader can read and nothing more
*Side: Both · Priority: Next · Status: Built 2026-11-26 — `app.story_access` = "reader" (`20261126010000_teller_names_and_readers.sql`)*

As an author I want to share a story with cousin Lea without giving her the power to edit or delete it.
- Given Lea is a reader and manages no involved profile, then Lea can `getStory`, see it in her Home and add a memory to it.
- Not: Lea's `editStory`, `deleteStory`, `restoreVersion`, `purgeStory` and `storyHistory` all fail, and she sees only the latest version (decisions, 2026-10-30).
- Not: when the story is deleted, Lea receives no title or body, only "This story has been deleted." (US-DELETE-14).
- Then Lea can leave the story herself. Somebody who only looks after Lea's page isn't offered that: it would end it for her. A story shared with her stays with her when someone hands her a page made for her, and is not opened to that page's helpers (2026-12-25).

#### US-AUD-05 Keep circles, privately
*Side: Social · Priority: Next · Status: Planned*

As a user I want to create, rename and delete circles that only I can see.
- Given I create "College friends" with four people, then it appears in my circles with its members.
- Not: members are not told the circle's name or that they are in it, and cannot list my circles.
- Not: two circles of mine cannot share a name; a blank name is invalid.

#### US-AUD-06 Circles hold people, not logins
*Side: Both · Priority: Next · Status: Planned*

As Alex I want to put Dad in "Rivera family" although he has no account.
- Given a circle containing ghost Dad and account-holder Mom, then a story shared with it reaches Mom and whoever looks after Dad's profile, and the circle screen says so in words ("Dad doesn't have an account yet, so stories reach you and Sam").
- Given Dad later claims his profile, then he receives stories shared with the circle from then on. Whether he sees earlier ones is US-AUD-12.

#### US-AUD-07 Tell me exactly who will see it before I save
*Side: Both · Priority: Next · Status: Built 2026-12-25 — the composer's sentence (`audienceSentence`); on a saved story, "who can see this" and the share screen (`seenBy`)*

As a writer I want a plain sentence naming the reach.
- Given I am writing a story about Dad, then the composer says who can see it: "The people in this story and whoever looks after them can see it", with the names it knows.
- Given a saved story, then the line under it names who can see it now, and tapping it shows each person and why ("Looks after Dad's page").
- Given the story names somebody whose page I can't open, then it says "<name>, if they use Stories, and whoever looks after their page". It never says whether they do.
- Then the share screen says what people in the story can do and what a reader can do.
- Not: the summary never names an account the writer is not otherwise allowed to know about.

#### US-AUD-08 Change the audience later
*Side: Both · Priority: Next · Status: Built, except circles — `shareStory`, `unshareStory`; both are in the audit log. The share screen does not say that what was read or copied can't be recalled*

As a writer I want to narrow or widen who can see a story.
- Given I stop sharing with a reader, then they lose access on their next request, also when they have since taken over a page made for them (2026-12-25).
- Then every audience change is in the audit log with who made it.
- Not: narrowing cannot recall what someone already read or saved. "Save a copy" says so; the share screen does not yet.

#### US-AUD-09 Who may change a story's audience
*Side: Both · Priority: Next · Status: Built 2026-11-26 — answered: only the teller's side widens, anyone in the story narrows*

- Question: the designs list "Who can see this" under "For everyone · you're in this story". May any involved party change the audience, or only the writer?
- Options: (a) only the writer; (b) anyone involved may narrow, only the writer may widen; (c) anyone involved may do either.
- Holds for any option: an involved party can always reduce a story's reach as far as it concerns them, through objection (US-CONSENT-03) if not directly.
- Answer as built: (b), with "the writer" read as whoever owns or helps look after the page that tells the story. A reader may remove only a share with a page they own or help look after. That ends it for everyone who reads through that page, so a helper can end it for the page's owner.

#### US-AUD-10 Private by default
*Side: Both · Priority: MVP · Status: Built — a new story is seen only by the people in it and whoever looks after them*

As a new user I want the default audience to be the narrowest one.
- Given I have never chosen an audience, then a new story is visible only to the people in it.
- When circles are built: given I chose a circle last time, then whether that choice is remembered is stated on screen and can be reset. The first story about a new person always starts from the narrowest audience.

#### US-AUD-11 Keep a story out of feeds
*Side: Archive · Priority: Next · Status: Planned*

As Alex writing something tender about Grandma I want it on her timeline but not in anyone's feed.
- Given "Show in feeds" is off, then the story is on the involved people's timelines for everyone who can see it and appears in nobody's Home, "new since" or resurfacing.
- Not: turning it off does not change who can see the story.

#### US-AUD-12 What joining, leaving or deleting a circle does to past stories
*Side: Both · Priority: Next · Status: Open question*

- Question: is a circle a live list or a snapshot at the time of sharing?
- Options: (a) live: new members see all stories ever shared with the circle, removed members lose them, deleting the circle narrows those stories to the people in them; (b) snapshot: the audience is fixed when the story is saved; (c) live for removals, snapshot for additions.
- Holds for any option: before adding or removing someone, the screen states how many past stories are affected.

#### US-AUD-13 No public stories
*Side: Both · Priority: MVP · Status: Built — by absence. A photo has no link either (US-MEDIA-02)*

As everyone written about I want no public setting and no share-by-link.
- An invite link works once, for one signed-in person (US-INVITE-02); it opens nothing by itself.
- Given any story, then there is no option that makes it readable without signing in and being in its audience (`docs/product.md`: public discovery is not MVP).

#### US-AUD-14 Who can read a story when its audience is gone
*Side: Archive · Priority: Next · Status: Open question*

As the archive I need stories to stay readable after their author and first audience have died.
- Question: who inherits the right to read?
- Options: (a) nobody new; only whoever succeeds to the involved profiles (owners and managers); (b) a circle can be passed to a successor along with profiles; (c) the author can mark a story "for the family archive", which makes it readable by future stewards and those they admit; (d) stories open to the stewards' chosen readers after a stated number of years unless the author said otherwise.
- Holds for any option: under today's rule the successors of involved profiles can read, because visibility follows profile access. That is the minimum the archive relies on.
- The thesis depends on this answer. A story readable only by a private circle of people who have all died is not an archive.

### 6.16 Per-viewer feed controls (FEEDCTL)

#### US-FEEDCTL-01 Hide a story from my feed
*Side: Social · Priority: Next · Status: Planned*

As a reader I want to hide one story from my Home.
- Given I hide a story, then it leaves my Home and resurfacing and stays on the timelines of the people in it.
- Not: nobody else's view changes and nobody is told.

#### US-FEEDCTL-02 Fewer stories from one person
*Side: Social · Priority: Next · Status: Planned*

As a reader I want fewer of Sam's stories in my feed without unfollowing or offending Sam.
- Given I choose "Fewer stories from Sam", then Sam's stories stop appearing in my "new since" list, except stories I am in, which always appear.
- Not: Sam cannot tell.

#### US-FEEDCTL-03 Quiet a person I do not want to read about
*Side: Social · Priority: Next · Status: New*

As someone estranged from a relative I want stories about that person kept out of my feed.
- Given I quiet Uncle Ray, then stories involving him do not appear in my Home or resurfacing unless I am also in them.
- Not: his timeline, others' feeds and my access are unchanged.
- Not the same as "Don't bring up Ray on Home" (US-RESURF-04, built), which stops questions and older stories; new stories with him still show.

#### US-FEEDCTL-04 See and undo my feed choices
*Side: Social · Priority: Next · Status: New*

As a user I want one place in You listing what I hid and whom I quieted.
- Given three hidden stories and one quieted person, then the list shows all four and each can be undone, after which the item behaves as if never hidden.

### 6.17 Notifications that stay calm (NOTIF)

#### US-NOTIF-01 Quiet by default
*Side: Social · Priority: Next · Status: New*

As a user I want no push notifications unless I ask for them or they concern my safety or consent.
- Given a new account, then only the types in US-NOTIF-02 are on.
- Given I turn on a weekly summary, then at most one arrives per week, at a time I choose, and none arrives in a week with nothing new.

#### US-NOTIF-02 Always tell me about things that affect my rights
*Side: Both · Priority: Next · Status: Partly built — in the app only: offers, requests and their answers, and a permanent delete that is waiting, under "Waiting for you" (`src/ui/Waiting.tsx`). No email or push; being removed, a step-down and being edited out are not told*

As a person with a stake I want to hear promptly about: being mentioned for the first time by someone, being made a manager, a profile being handed to me, my access being removed, a removal request that starts a deadline, a successor being named or changed, and my email being changed.
- Given each of those events, then the affected account gets an in-app notice and an email.
- Not: these cannot be turned off individually below email; they are few by design.
- Not: the notice text contains no story body.

#### US-NOTIF-03 No engagement bait
*Side: Social · Priority: Next · Status: New*

As the product I want a fixed catalogue of notification types with nothing designed to pull people back.
- Given the catalogue, then it contains no type triggered by my inactivity, by someone "waiting", by streaks, or by other people's activity unrelated to me.
- Testable as: the set of notification types in code equals the documented list.

#### US-NOTIF-04 Reactions arrive together, with names
*Side: Social · Priority: Next · Status: New*

As an author I want "Sam and Mom remember your fishing story" once, not a ping per tap.
- Given three reactions in a day, then at most one notice is produced, naming people, with no number.

#### US-NOTIF-05 Reach elders by email
*Side: Archive · Priority: Next · Status: New*

As Walter, who rarely opens apps, I want the important notices and an optional monthly letter by email.
- Given I chose email, then notices arrive in plain large-type email with one clear action.
- Not: every email has a working unsubscribe for optional types.

#### US-NOTIF-06 Nothing private on the lock screen
*Side: Both · Priority: Next · Status: New*

As a subject of stories I want notification previews to hide content by default.
- Given a push about a new story, then the lock-screen text names the writer and not the title, body or the people in it, unless I opt in.

### 6.18 Invitations (INVITE)

#### US-INVITE-01 Invite one person who was there
*Side: Both · Priority: MVP · Status: Partly built 2026-12-12 — `api.create_story_invite` + iOS share sheet; `src/app/invite/[token].tsx`. Nothing tells me that Sam joined unless I look*

As Alex in my first week I want to invite Sam from the fishing story so that the app stops being only mine.
- Given a story mentioning Dad, when I choose "Invite someone who was there", then I can send an invitation through the share sheet to one person, saying in plain words what they are invited to.
- Given Sam accepts and signs up, then Sam can see that story through the role or audience I chose, and I am told Sam joined.
- As built: the link lets Sam read that one story, no other role can be chosen. "Joined with a link: Sam" stands beside the story's links for 30 days (US-INVITE-06). There is no notice on Home or anywhere else.
- Not: the invitation does not upload my contacts and cannot be sent in bulk.

#### US-INVITE-02 An invitation is single-use, expiring and specific
*Side: Both · Priority: MVP · Status: Built 2026-12-12 — single use, 30 days, hashed token and short code, one neutral refusal; only the teller's side makes one; cancel under US-INVITE-06 (2026-12-13)*

As an inviter I want a link that works once, for a limited time, for one stated purpose.
- Given an invitation to manage Dad, when it is accepted, then a second attempt with the same link fails.
- Given the expiry has passed, then it fails and the inviter can issue another.
- Given an invitation for one purpose (manage, claim, connect, read), then accepting it grants only that.
- Not: a forwarded link accepted by an unintended person is visible to the inviter, who can undo the grant.
- As built: a link has one purpose, reading one story. Helping and handing over are offers to an email (US-INVITE-04). Undoing the grant ends the reading; the connection that accepting made stays (US-CONNECT-04).

#### US-INVITE-03 Land on what I was invited to
*Side: Social · Priority: Next · Status: Built 2026-12-12 — a link or code from before sign-up is kept on the device and accepted once the account is ready, then the story opens (`src/auth/pendingInvite.ts`, `src/app/_layout.tsx`; Maestro `e2e/flows/invite.yaml`)*

As Sam I want to arrive, after sign-up, at the story or person I was invited to.
- Given I accept an invitation tied to the fishing story, then after onboarding the first screen is that story with "Add your memory".

#### US-INVITE-04 Invite someone who has no account to manage or claim
*Side: Archive · Priority: Next · Status: Built — by offers to an email: "Hand over", and asking someone to help (`offerProfile`, `grantManager`)*

As an owner I want to add Mom as a manager before she has signed up.
- Given an email with no account, when I offer it a manager role on Dad, then the offer is pending and takes effect when that person signs up and accepts.
- Then nothing is emailed by Stories: Alex tells Mom to sign up with that address.

#### US-INVITE-05 Offering access never reveals who has an account
*Side: Both · Priority: MVP · Status: Built for offers and helping (`20261126020000_offers_and_requests.sql`, `20261212050500_offers_for_roles.sql`). Sharing one story by email still tells: see US-PRIVACY-03*

As any email owner I want nobody to learn from the app whether I use Stories. Decided 2026-11-25, item 1.
- Given an email with an account and an email without one, when an owner offers each a manager role or ownership, then the two responses are identical in kind, message and timing class, and both show as "pending" to the owner.
- Then the owner learns the outcome only if and when the recipient accepts or declines.
- Not: no message of the form "No Stories account uses that email yet." or "They already have access." is returned for an address the caller does not already share a profile with.
- "They already help look after Dad." is said only about someone who does, to someone who can see that already.

#### US-INVITE-06 See and cancel my pending invitations
*Side: Both · Priority: Next · Status: Built 2026-12-13 — `api.story_invites`, `api.revoke_story_invite`; `src/ui/InviteLinks.tsx` under "Invite with a link"*

As an inviter I want a list of open invitations and a way to cancel each.
- Given I cancel, then the link fails from then on.

#### US-INVITE-07 What an invitee sees before joining
*Side: Both · Priority: Next · Status: Open question*

- Question: may an invitation show any story content before sign-up?
- Options: (a) nothing but the inviter's name and the purpose; (b) the title and people of one story; (c) the full story.
- Holds for any option: nothing about anyone else's stories or profiles is shown.

### 6.19 Connections between real users (CONNECT)

#### US-CONNECT-01 Connect with someone who has their own account
*Side: Social · Priority: MVP · Status: Built for invites — accepting a story's invite link or code connects the two accounts (decision B3, 2026-12-12; `acceptStoryInvite`, `listConnections`). Connected people are offered while writing; they are not listed under Search or You, and there is no invitation just to connect*

As Priya I want to connect with Dev so that we can write about each other.
- Given Priya sends Dev a connection invitation and Dev accepts, then each appears in the other's people as a person with an account, with no owner or manager role.
- Not: there is no search across accounts and no suggested people. Connections start from an invitation or a shared story.
- Not: before Dev accepts, Priya sees nothing of Dev's profile.
- The gap named on 2026-10-31 (only people you look after could be mentioned) is closed by US-CONNECT-02.

#### US-CONNECT-02 Mention a connection
*Side: Social · Priority: MVP · Status: Built — `app.validate_draft` in `20261213010200_mention_connections.sql`; the composer lists them under "People you're connected with", never as teller (ACT-10)*

As Priya I want to mention Dev's claimed profile in a story.
- Given Priya and Dev are connected, when Priya creates a story mentioning Dev, then it is created and Dev can see it because he is in it.
- Not: Priya cannot tell a story as Dev, edit Dev's profile or see Dev's other stories.
- Not: someone not connected to Dev cannot mention him (`forbidden`, with the same response as for an unknown id).
- What Dev can then do to that story is governed by joint ownership (decisions, 2026-10-30) and US-CONSENT-02.
- Only Dev's own page can be mentioned this way, not pages Dev looks after for others; mentions in a memory are unchanged.

#### US-CONNECT-03 A connection is not a manager
*Side: Both · Priority: MVP · Status: Built — every profile function checks the role on the page; a connection has none*

As Dev I want connections to have no power over my profile.
- Given Priya is connected to Dev, then Priya's `updateProfile`, `grantManager` and `transferOwnership` on Dev's profile fail, and so does `getProfile`: a connection sees Dev's name and the stories they share, not his page.

#### US-CONNECT-04 Ending a connection
*Side: Social · Priority: Next · Status: Open question*

- Question: when Dev disconnects from Priya, what happens to stories each wrote about the other?
- Options: (a) they stay as they are, and each keeps the rights of an involved person; (b) each is asked whether to keep or request removal of stories about them; (c) the stories are hidden from the other's audiences until re-approved.
- Holds for any option: Priya can no longer mention Dev in new stories, and is not notified in a way that invites retaliation.

#### US-CONNECT-05 See my profile as a connection sees it
*Side: Social · Priority: Next · Status: New*

As Dev I want to preview my timeline as Priya sees it.
- Given the preview, then it shows exactly the stories Priya can see and nothing else.

#### US-CONNECT-06 People in my stories whom my reader does not know
*Side: Both · Priority: MVP · Status: Built — `getStory` (`people[].canOpen`)*

As Sam reading a story that mentions Grandma, whom I do not manage, I want to see her name without gaining access to her.
- Given a story involving Dad and Grandma, when Sam reads it, then Grandma is listed with `canOpen` false, and `getProfile(grandmaId)` and `listStories({ profileId: grandmaId })` fail with `not_found`.
- This already works between co-managers and is the pattern connections will need.

### 6.20 Managers (MANAGE)

#### US-MANAGE-01 Let someone help look after a profile
*Side: Archive · Priority: MVP · Status: Built — `grantManager` (an offer since 2026-12-12, US-MANAGE-08)*

As Alex I want to make Sam a manager of Dad so that the profile does not depend on me alone.
- Given Alex owns Dad, when Alex asks Sam's email to help (`grantManager(dadId, samEmail)`) and Sam says yes, then `getProfile(dadId).managers` includes Sam, and Dad is in Sam's `listProfiles()` with `role` "manager".
- Then the email match ignores case and surrounding spaces, and an email with no account gets the same answer as any other (US-INVITE-05).
- Then someone who can open the page of a person may ask to help; the owner says yes or no, and is told what yes would open before answering (2026-12-25).
- Not: asking someone who already helps fails with `invalid` and says so.

#### US-MANAGE-02 A manager can do the work
*Side: Archive · Priority: MVP · Status: Built — `getProfile`, `updateProfile`, `setLabel`, `createStory`, `editStory`, `deleteStory`, `storyHistory`, `restoreVersion`*

As Sam I want to read, write and correct on Dad's behalf.
- Given Sam manages Dad, then Sam can view and edit Dad's profile, set a private label, tell a story as Dad, mention Dad, and edit, delete, view history of and restore any story involving Dad, including stories Alex wrote before Sam was added.

#### US-MANAGE-03 A manager cannot change who has access
*Side: Archive · Priority: MVP · Status: Built — `grantManager`, `revokeManager`, `transferOwnership`*

As Alex I want managers unable to add managers, remove others or take ownership.
- Given Sam manages Dad, then Sam's `grantManager(dadId, robinEmail)` fails with `forbidden`, Sam's `transferOwnership(dadId, …)` fails with `forbidden`, and Sam's `revokeManager(dadId, otherManagerId)` fails with `forbidden`.
- Not: these failures happen before the email is looked up, so a manager learns nothing about whether an email has an account.

#### US-MANAGE-04 Remove a manager, or step down
*Side: Archive · Priority: MVP · Status: Built — `revokeManager`*

As Alex I want to remove Sam; as Sam I want to be able to leave.
- When Alex calls `revokeManager(dadId, samAccountId)`, then Sam is no longer in `managers`.
- Given Sam is a manager, when Sam calls `revokeManager(dadId, samAccountId)`, then it succeeds.
- Not: `revokeManager` targeting the owner fails with `forbidden` ("The owner can't be removed; transfer ownership instead."). Targeting an account that is not a manager fails with `invalid`. Robin calling it fails with `forbidden`.

#### US-MANAGE-05 A removed manager keeps nothing
*Side: Both · Priority: MVP · Status: Built — `revokeManager`, then `getProfile`, `listStories`, `getStory`*

As Alex I want removal to take effect at once.
- Given Sam was removed from Dad, then `getProfile(dadId)` fails with `not_found` for Sam, Dad is absent from Sam's `listProfiles()`, and stories Sam could see only through Dad return `not_found` and leave Sam's lists.
- Then a story that also involves Sam's own profile stays visible to Sam.
- Not: Sam can no longer mention Dad or tell a story as Dad (`forbidden`).

#### US-MANAGE-06 See who owns and who manages
*Side: Archive · Priority: MVP · Status: Built — `getProfile` (`owner`, `managers`)*

As anyone with access I want to see who is responsible for a profile.
- Given Dad is owned by Alex and managed by Sam, then both see `owner` = Alex and `managers` = [Sam], in the order managers were added.
- Not: only `id` and `displayName` are returned for each account. No email address.

#### US-MANAGE-07 Encourage a second manager
*Side: Archive · Priority: Next · Status: New*

As the archive I want every ghost profile to have more than one person looking after it.
- Given I own a ghost with no managers and at least three stories, then its page suggests once adding someone, and explains why.
- Not: the suggestion does not repeat after it is dismissed.

#### US-MANAGE-08 Becoming a manager is something I agree to
*Side: Both · Priority: Next · Status: Built 2026-12-12 — `grantManager` leaves an offer the person accepts under Waiting (`20261212050500_offers_for_roles.sql`, FN-12); being told of a step-down is not built (US-NOTIF-02)*

As Sam I want to accept before I am made responsible for a profile. Decided 2026-11-25, item 1.
- Given Alex offers Sam a manager role on Dad, then until Sam accepts, Dad is absent from Sam's `listProfiles()`, `getProfile(dadId)` fails with `not_found` for Sam, and `managers` does not include Sam.
- Given Sam accepts, then Sam is a manager exactly as in US-MANAGE-01, and Alex is told.
- Given Sam declines, then nothing changes, Alex is told, and Alex can offer again.
- Given Sam is a manager, then Sam can leave at any time (US-MANAGE-04) and the owner is told.
- Not: Alex can withdraw a pending offer; a withdrawn or expired offer cannot be accepted.
- Not: nobody but the addressed account can accept.
- Then before saying yes Sam is told what it means, and before Alex says yes to someone who asked, Alex is told what they will be able to read and change (2026-12-25).

### 6.21 Ownership handoff and claim (CLAIM)

#### US-CLAIM-01 Hand a profile to another account
*Side: Archive · Priority: MVP · Status: Built — `offerProfile`, `transferOwnership` (both offers, US-CLAIM-06)*

As Alex I want to hand Dad's profile to Walter's account so that it is his.
- Given Alex owns Dad, when Alex hands Dad over by email or to a helper, and they say yes, then `getProfile(dadId)` for them shows `role` "owner".
- Then there is exactly one owner, and the new one is no longer also listed as a manager.
- Not: only the owner can hand over (`forbidden` for a manager or Robin). Handing over to oneself fails with `invalid`. An email with no account gets the same answer as any other.

#### US-CLAIM-02 The former owner keeps only what the new owner gives back
*Side: Both · Priority: MVP · Status: Built — accepting the offer, then `getProfile`, `getStory`*

As Walter I want the profile to be fully mine after the handover.
- Given Alex handed Dad over without staying on as a helper, then Alex's `getProfile(dadId)` fails with `not_found`, Dad is absent from Alex's `listProfiles()`, and Alex's `updateProfile`, `grantManager` and `transferOwnership` on Dad fail.
- Then stories told by Alex's own profile that mention Dad stay visible and editable to Alex, because Alex's profile is in them; Dad appears in their `people` with `canOpen` false.
- Then stories told as Dad that do not involve any profile Alex still holds return `not_found` to Alex.
- Given Alex left "Keep helping look after Dad" on, as it is at first, then Alex becomes a manager instead. Whoever accepts is told this first, and can remove Alex.
- Not: Alex cannot add new mentions of Dad or tell new stories as Dad.

#### US-CLAIM-03 The new owner can give access back, or hand it back
*Side: Archive · Priority: MVP · Status: Built — `grantManager`, `transferOwnership` (both offers)*

As Walter I want to keep Alex as a manager, or return the profile.
- Given Sam now owns Dad, when Sam calls `grantManager(dadId, alexEmail)`, and Alex says yes, then Alex manages Dad.
- When Sam calls `transferOwnership(dadId, { email: alexEmail })`, and Alex says yes, then Alex owns Dad and Sam has no access, unless Dad is Sam's own page (US-SELF-08).

#### US-CLAIM-04 Handing over one profile leaves the others alone
*Side: Archive · Priority: MVP · Status: Built — `transferOwnership`, `listProfiles`*

As Alex I want Grandma to stay mine when Dad's profile is handed over.
- Given Alex owns Dad, Grandma and Uncle Ray and transfers Dad, then Alex still owns Grandma and Uncle Ray, and the new owner of Dad has no access to them.

#### US-CLAIM-05 Other managers stay through a handover
*Side: Archive · Priority: MVP · Status: Built — `transferOwnership`, `getProfile`*

As a co-manager I want a change of owner not to remove me.
- Given Dad is owned by Alex and managed by Sam and Lea, when Alex transfers Dad to Sam, then Lea is still a manager, Sam is the owner and Alex has no access.

#### US-CLAIM-06 A handover needs the recipient's consent
*Side: Both · Priority: MVP · Status: Built — `offerProfile`, `transferOwnership`, `respondOffer`, `cancelOffer` (`20261126020000_offers_and_requests.sql`, `20261212050500_offers_for_roles.sql`)*

As a recipient I want to accept a profile before I own it. Decided 2026-11-25, item 1.
- Given Alex offers Dad's profile to Sam, then until Sam accepts, Alex is still the owner with full rights and Sam's access is unchanged.
- Given Sam accepts, then the outcome is exactly US-CLAIM-01 and US-CLAIM-02, and Alex is told.
- Given Sam declines, or Alex withdraws the offer, or it expires, then nothing changes and the offer cannot be accepted afterwards.
- Then the offer, the outcome and the transfer are each in the audit log.
- Then the response to making the offer is identical whether or not the email has an account (US-INVITE-05).
- Not: an account cannot be made owner of a profile without its own action.
- Not: at most one ownership offer is pending per profile; a second replaces or is refused, as stated on screen.

#### US-CLAIM-07 "This is me": a claimed profile stops being a ghost
*Side: Both · Priority: MVP · Status: Built — offers of the kind "It's them" and requests "This is me" (`20261126020000_offers_and_requests.sql`)*

As Walter I want the profile Alex built to be my profile, not a second one beside it. Decided 2026-11-25, item 2.
- Given Alex offers Walter the ghost "Walter Rivera" as the person it represents, when Walter accepts, then that profile has `isGhost` false, `isSelf` true for Walter, `role` "owner" for Walter, and `me().selfProfileId` for Walter is that profile's id.
- Then Alex stays as a helper only if the offer said so; existing managers stay.
- Then what was shared with Walter before stays his alone, and is not opened to the page's helpers (2026-12-25).
- Then, when the page's name was only what Alex calls him, it takes Walter's own full name (2026-12-25).
- Given Walter signs up through the offer, then he ends with exactly one profile marked as himself.
- Not: an ordinary handover to someone who is not the represented person (US-CLAIM-01) does not link "this is me". The offer states which kind it is.
- Not: a profile marked as passed away cannot be claimed (US-MEMORIAL-01).
- Not: it is refused when Walter's own page already has stories, or when someone else helps look after it, because joining two pages is not built (US-CLAIM-08). Memories don't count. Walter is told which of the two it is. When Alex answers a request from Walter, Alex is told only that Walter already has a page of his own that can't be joined with this one yet (2026-12-26).

#### US-CLAIM-08 Claiming merges the profile I already had
*Side: Both · Priority: MVP · Status: Planned — refused today, with "Joining two profiles into one isn't possible yet."*

As Walter, who signed up last month and already has a self profile with two stories, I want claiming the profile Alex built to leave one of me. Decided 2026-11-25, item 2.
- Given Walter's old self profile has stories told by it and stories mentioning it, when he accepts the claim, then every one of those stories now involves the claimed profile, their mention tokens resolve to it, and their authorship, versions and dates are unchanged.
- Then a request for the old profile id resolves to the claimed profile for anyone who could see the old one.
- Then access grants others held on the old self profile carry over.
- Then before accepting, Walter is shown what will be merged (both names and notes, the number of stories on each side) and must confirm; he chooses the surviving name and note.
- Then the merge is one audited event.
- Not: a story that involved both the old and the claimed profile and nobody else is not silently left with a single person. It is listed in the confirmation, and the merge is refused or the story handled by a stated rule. This rule is not in the decision and needs stating before build.
- Not: the merge is hard to undo, and the confirmation says so.

#### US-CLAIM-09 A wrong or contested claim
*Side: Both · Priority: Next · Status: Open question*

- Question: how is it established that the account claiming "Walter Rivera" is Walter, and what happens when it was the wrong person? The 2026-11-25 decisions make the owner's offer the only route to a claim and make the merge hard to undo; they do not say what happens after a mistake.
- Options: (a) the owner's offer to a specific address is the only proof and there is no reversal beyond the new owner handing back, which they cannot do for a linked self profile (US-SELF-08); (b) the previous owner can reverse a claim for a stated period, which also has to unpick the merge; (c) managers are notified and can object during a waiting period before the claim completes; (d) operator review for disputes.
- Holds for any option: a profile is never claimable by search or request from a stranger; a refused or expired claim leaves the profile as it was.

#### US-CLAIM-10 Authors keep authorship after a claim
*Side: Both · Priority: MVP · Status: Built — `getStory` (`createdByName`, `createdByMe`), `storyHistory`*

As Alex I want stories I wrote about Dad to remain mine in the record after he claims his profile.
- Given Alex wrote a story as their own profile mentioning Dad and then transferred Dad, then for the new owner `createdByName` is "Alex" and version 1's `editorName` is "Alex".
- Then the new owner can edit or delete it under joint ownership, and such an edit shows the new owner as `lastEditorName` without changing `createdByName`.

#### US-CLAIM-11 Review what was written about me when I arrive
*Side: Both · Priority: Next · Status: Partly built — taking over a page opens it, with one line that says it is yours; a walk through every story is planned*

As Walter on my first day I want to be walked through the stories about me.
- As built: the note on my own page moves to the page I take over, if that has none; before I say yes, I'm told what happens to my photo and my note (2026-12-27).
- Given I have just claimed my profile, then I see every story involving me, oldest first, with who wrote each and who can see it, and for each I can leave it, add my memory, or object.
- Not: nothing is hidden from me on the grounds that it was written before I joined.

### 6.22 Editing, version history and restore (VERSION)

#### US-VERSION-01 Every edit is kept
*Side: Archive · Priority: MVP · Status: Built — `editStory`, `getStory`*

As a steward I want an edit to add a version instead of overwriting so that nothing is lost by a correction.
- Given a story at version 1, when Alex calls `editStory` with a changed body, then `getStory` returns the new body, `versionCount` 2, a new `currentVersionId`, and `lastEditedByMe` true for Alex.
- Then `createdAt` and `createdByName` are unchanged.
- Not: Robin's `editStory` fails with `not_found`.

#### US-VERSION-02 An edit that changes nothing is refused
*Side: Archive · Priority: MVP · Status: Built — `editStory`*

As a reader of history I want no empty versions.
- Given identical teller, title, body and date, when `editStory` is called, then it fails with `invalid` ("Nothing has changed.") and `versionCount` is unchanged.
- Then differences only in surrounding whitespace of title or body count as no change.

#### US-VERSION-03 Read the history
*Side: Archive · Priority: MVP · Status: Built — `storyHistory`*

As an owner or manager of anyone in the story I want to see the versions they were in.
- Given a story created, edited, deleted and restored, then `storyHistory` returns four entries, newest first, numbered 4 to 1, with `kind` "content", "deleted", "content", "content".
- Then each content entry has title, body, date, teller, `editorName` and `editedByMe`; the deleted entry has null title, body, date and teller.
- Then, since 2026-12-25, someone added in version 3 is not sent versions 1 and 2, nor their words or photos. The current teller's side sees all of them.
- Not: Robin gets `not_found`. A reader is refused.

#### US-VERSION-04 Bring back an earlier version
*Side: Archive · Priority: MVP · Status: Built — `restoreVersion`*

As a steward I want to restore version 1 after a bad edit.
- Given versions 1 and 2, when Sam calls `restoreVersion(storyId, version1Id)`, then a version 3 is added with version 1's content and `restoredFromNumber` 1, and `getStory` shows that content.
- Then versions 1 and 2 are still in history.
- Not: restoring the version that equals the current content fails with `invalid` ("This is already the current version."). Restoring a "deleted" entry, or a version id from another story, fails with `invalid`. Robin gets `not_found`.
- Then its photos come back with it, and a version from before I was in the story answers like one that does not exist (2026-12-25).

#### US-VERSION-05 A co-owner can keep what they could not have chosen, but not add to it
*Side: Both · Priority: MVP · Status: Built — `editStory`*

As Sam, manager of Dad only, I want to fix a typo in a story told by Alex that mentions Dad and Grandma.
- Given that story, when Sam edits the body and keeps the teller and both mentions, then it succeeds.
- Not: Sam adding a mention of anyone new fails with `forbidden`, also of someone Sam looks after. Since 2026-12-25 only the teller's side and the account that wrote the story may add people, because whoever is added can read it. Sam changing the teller to Grandma fails with `forbidden`.
- Not: Sam cannot change who tells it. That needs a role on the current teller, because the teller's side may share it (2026-12-13, MC-1).

#### US-VERSION-06 See who last changed a story
*Side: Both · Priority: MVP · Status: Built — `getStory` (`lastEditorName`, `lastEditedAt`, `lastEditedByMe`, `createdByName`)*

As Alex I want to know Sam edited my story.
- Given Sam edited a story Alex wrote, then for Alex `createdByMe` is true, `lastEditedByMe` is false and `lastEditorName` is "Sam".

#### US-VERSION-07 Two people editing in turn lose nothing
*Side: Archive · Priority: MVP · Status: Built — `editStory`*

As co-editors we want both edits recorded.
- Given Alex and Sam each submit a different edit to the same story one after the other, then two versions are added, numbered consecutively, each with its editor; the later one is current and the earlier one can be restored.

#### US-VERSION-08 Readers see only the latest version
*Side: Both · Priority: Next · Status: Built 2026-11-26 — `getStory`, `storyHistory`*

As an author I want earlier drafts hidden from people who only read.
- Given Lea is a reader (US-AUD-04), then she gets the latest content and no history.
- Then photos follow the same rule: a reader can open only those of the current version.

#### US-VERSION-09 Tell me when someone else changes my story
*Side: Both · Priority: Next · Status: New*

As Alex I want a notice when Sam edits, deletes or restores a story I wrote.
- Given Sam edits Alex's story, then Alex sees it under "new since" with a link to history.

#### US-VERSION-10 See what changed between versions
*Side: Archive · Priority: Later · Status: New*

As a steward I want additions and removals highlighted between two versions, including changes of people and date.

#### US-VERSION-11 Being edited out of a story does not erase me from its past
*Side: Both · Priority: MVP · Status: Planned*

As Sam, looking after Dad, I want to keep the versions of a story that included Dad after someone edits him out, and to be told it happened. Decided 2026-11-25, item 5. The principle stated there: you control your presence, not other people's memory.
- Given versions 1 and 2 mention Dad and version 3 does not, then Sam (whose only link is Dad) can still read versions 1 and 2 through history, and cannot read version 3 or any later version that does not include Dad.
- Then the story no longer appears on Dad's timeline or in Dad's `storyCount`, and Sam cannot edit, delete or restore it.
- Then Dad's owner and managers are notified that Dad was removed from the story, by whom, with no content of the new version.
- Given a later version mentions Dad again, then Sam has full access again.
- Not: an account with no link to any profile in any version still gets `not_found`.
- The other direction is built: someone added later does not get the versions from before (US-VERSION-03).
- Replaces today's behaviour in US-MENTION-06 (section 7, item 7).

#### US-VERSION-12 Restore is checked like an edit
*Side: Both · Priority: MVP · Status: Built 2026-11-26 — `restoreVersion` (`20261126000000_rules_hardening.sql`)*

As a person edited out of a story I want nobody to put me back through restore who could not have added me through an edit. Decided 2026-11-25, item 5.
- Given version 1 mentions Dad and Grandma and the current version mentions only Dad, when Sam (manager of Dad only) calls `restoreVersion` with version 1, then it fails with kind `forbidden`, because Sam could not have added Grandma.
- When Alex (who tells the story and owns both) restores version 1, then it succeeds.
- Given a version whose teller and mentions are all present in the current version, then anyone who can edit the story can restore it.
- Given a deleted story, then "the current version" for this check is the latest content version.
- Since 2026-12-25 adding someone through restore is, like an edit, for the teller's side and the writer only.

### 6.23 Delete, tombstone, permanent delete and removal requests (DELETE)

#### US-DELETE-01 Delete a story, recoverably
*Side: Both · Priority: MVP · Status: Built — `deleteStory`*

As anyone looking after a person in the story I want to take it down in one step and be able to bring it back.
- Given a story at version 2, when Sam calls `deleteStory`, then `getStory` returns `isDeleted` true and `versionCount` 3, and the newest history entry has `kind` "deleted" and Sam as editor.
- Then the story is still returned to owners and managers by `getStory` and `listStories`, so that they can restore it.
- Not: Robin's `deleteStory` fails with `not_found`.

#### US-DELETE-02 A deleted story is frozen until restored
*Side: Archive · Priority: MVP · Status: Built — `deleteStory`, `editStory`, `restoreVersion`*

- Given a deleted story, then `editStory` fails with `invalid` ("Restore this story before editing it.") and a second `deleteStory` fails with `invalid` ("This story is already deleted.").
- When any owner or manager of an involved profile calls `restoreVersion` with a content version, then `isDeleted` is false and the story is current again.

#### US-DELETE-03 Permanently delete a story between two people
*Side: Both · Priority: MVP · Status: Built — `purgeStory` (`canPurge`, `purgeWaits`); it waits 30 days when someone else looks after a person in it (US-DELETE-09)*

As a person in a two-person story I want to erase it for good, as a separate deliberate step.
- Given a story with two involved profiles that is not deleted, then `canPurge` is false and `purgeStory` fails with `invalid` ("Delete the story first.").
- Given it has been deleted, then `canPurge` is true; when `purgeStory` is called and nobody else looks after anyone in it, then `getStory` and `storyHistory` fail with `not_found` for everyone, and it is gone from every list and from both profiles' `storyCount`.
- Then the screen says it erases the story, its photos and every version now, and can't be undone.
- Then either party's owner or manager can do this without the other's agreement (decisions, 2026-10-30), after 30 days' notice (US-DELETE-09). The exception is someone marked as remembered (US-MEMORIAL-06).
- Not: Robin's `purgeStory` fails with `not_found`.

#### US-DELETE-04 A story with three or more people cannot be erased by one of them
*Side: Both · Priority: MVP · Status: Built — `purgeStory` (`canPurge`)*

- Given a deleted story with three involved profiles, then `canPurge` is false and `purgeStory` fails with `invalid`, with a message that a removal request is needed.
- Then the story can still be restored.
- People are counted as profiles, not accounts: a story with Alex's profile and Dad is a two-profile story even though Alex and Sam both have access.
- The count covers everyone ever in the story (US-DELETE-15). The app says this needs a removal request, which is not built (US-DELETE-05).

#### US-DELETE-05 Ask to be removed from a story with three or more people
*Side: Both · Priority: Next · Status: Planned*

As a person in a group story I want out, without being able to erase everyone else's memory unilaterally.
- Given a story with profiles A, B and C, when someone acting for C requests removal, then the story is hidden at once from everyone except those acting for A, B and C, and those acting for A and B are notified with a three-day deadline.
- Given the story is rewritten within three days without C, then it is reinstated, C is scrubbed from every earlier version, and those acting only for C can no longer see it.
- Given no rewrite within three days, then it is permanently deleted.
- Not: C cannot simply be untagged by C's own side. A rewrite that still mentions C is refused.
- Not: the request cannot be made by someone with no role on C.

#### US-DELETE-06 One extension of the deadline
*Side: Both · Priority: Later · Status: Open question*

- Question: may the remaining parties extend the three days once?
- Options: (a) no; (b) once, by a fixed number of days, if any remaining party asks; (c) once, only if the requester agrees.

#### US-DELETE-07 What readers see when a story is deleted
*Side: Both · Priority: Next · Status: Built 2026-11-26 — `getStory`, `listStories`*

- Given a reader who is not an owner or manager of an involved profile, when the story is deleted, then they see "This story has been deleted." and no title, body, date or people.
- Given it is restored, then they see it again.
- The server-side half of this is US-DELETE-14.

#### US-DELETE-08 Be honest about backups
*Side: Both · Priority: Next · Status: Open question*

- Question: how long after a permanent delete can content survive in backups, and what is the user told?
- Options: (a) a fixed stated window (for example 30 days) after which backups holding it have expired; (b) backups are kept longer and deleted content is re-deleted after any restore, with the window stated; (c) content is encrypted per story and the key is destroyed on permanent delete.
- Holds for any option: the confirmation screen states the window in plain words, and a restore from backup never brings back a permanently deleted story.

#### US-DELETE-09 Permanent delete is one-sided, announced, and takes thirty days
*Side: Both · Priority: MVP · Status: Built 2026-12-25 — `purgeStory`, `cancelPurge`, `waiting`, `dismissStoryNotice`; `app.finish_story_purges`, daily (`20261225010400_story_life.sql`)*

As the other person in a two-person story I want to be told it is going to be erased and have time to keep my own copy. As the person erasing it I want nobody to be able to stop me. Decided 2026-11-25, item 8.
- Given a deleted two-profile story and an account other than mine that looks after someone in it, when I call `purgeStory`, then the story is erased 30 days later, and everyone else who looks after a person in it and can still see it is told under "Waiting for you", with that date. With nobody else, it is erased at once (US-DELETE-03).
- Given the 30 days have not passed, then the person who started it can undo, which returns the story to the deleted state, and the other side can read it in History. "Save a copy" does not have deleted stories.
- Given the 30 days pass with no undo, then every version is erased and `getStory` and `storyHistory` return `not_found` for everyone.
- Not: the other side cannot veto, extend or cancel.
- Not: the other side cannot restore the story during the 30 days; it is refused, or restoring would be a veto.
- Then it stops by itself when whoever started it no longer has a place in the story (a helper removed, an account closed). The story stays deleted.
- Given someone in it is marked as remembered meanwhile, and whoever started it doesn't look after everyone in it (US-MEMORIAL-06), then it stops at once: the notice goes, and the story is a plain deleted one that its people can restore. Clearing the mark doesn't start it again (2026-12-26, `20261226010000_remembered_and_claims.sql`).
- Not: stories with three or more profiles still cannot be purged this way (US-DELETE-04, -05, -15).
- An account whose page was edited out of the story makes it wait, but is not told, because it can't open the story (until US-VERSION-11).

#### US-DELETE-10 Remove me, without removing the story
*Side: Both · Priority: Next · Status: Open question*

- Question: can a person in a two-person story be scrubbed from it, leaving the author's text with a different person or none?
- Options: (a) no, since every story needs another person, the only route is delete; (b) yes, the author may rewrite around a different person and all earlier versions are scrubbed.

#### US-DELETE-11 Erase a single version
*Side: Both · Priority: Later · Status: Open question*

- Question: can one earlier version be permanently removed (for example one that contained an address) while the story stays?
- Options: (a) no; (b) yes, by any owner or manager of an involved profile, leaving a marker "version removed" with no content.
- The same question holds for one photo taken off a story: it stays in History, and only erasing the whole story erases it.

#### US-DELETE-12 The audit trail survives a permanent delete, without content
*Side: Archive · Priority: MVP · Status: Built — `purgeStory` (table `app.audit_events`; verifiable in the database only)*

As the operator I want a record that a story was erased and by whom, holding none of its text.
- Given a story is purged, then `app.audit_events` still holds its created, edited, deleted and purged events with actor ids and the story id, and no title or body exists anywhere for that story id.
- Not: no client function can read the audit table.

#### US-DELETE-13 Media is erased with the story
*Side: Both · Priority: Next · Status: Built 2026-12-25 — `app.sweep_photos` (`20261225020000_photos.sql`)*

See US-MEDIA-03.
- Given a permanently deleted story with photos, then requests for those files fail at once, and storage no longer lists them once the job that runs every 5 minutes has been. The job needs its key (`supabase/scripts/photo-keys.sh`); without it files stay, unreadable, and the database log says so.

#### US-DELETE-14 A deleted story's words are withheld by the server
*Side: Both · Priority: MVP · Status: Built 2026-11-26, completed 2026-12-25 — `getStory`, `listStories` (`20261126000000_rules_hardening.sql`, `20261225010400_story_life.sql`)*

As anyone in a deleted story I want its text to stop being sent to phones, not merely hidden by the app. Decided 2026-11-25, item 8.
- Given a deleted story, when anyone, including an owner or manager of an involved profile, calls `getStory` or `listStories`, then the item has `isDeleted` true and no title, body or date.
- Then owners and managers of involved profiles can still read earlier content through `storyHistory`, and restore from it, until permanent delete.
- Then its people are told who was in it, not who told it; readers are given none of its people. It is listed as undated, so its place says nothing about when it happened.
- Still sent to its people and its readers: who wrote it down, who deleted it, and when each was done. A reader is also sent who shared it. So a writer who told it as themselves can be recognised, though nothing says that they told it.
- Not: readers without a role get the tombstone only and no history (US-AUD-04).
- The one exception: a deleted memory still tells its own teller's side that it is theirs, so that they can restore or erase it.

#### US-DELETE-15 The three-person rule counts everyone who was ever in the story
*Side: Both · Priority: MVP · Status: Built 2026-11-26 — `purgeStory` (`20261126000000_rules_hardening.sql`)*

As a person edited out of a group story I want it to remain a group story for the purpose of erasing it. Decided 2026-11-25, item 4.
- Given a story whose version 1 involved profiles A, B and C and whose current version involves only A and B, when it is deleted, then `canPurge` is false and `purgeStory` fails with `invalid`, as for any story with three or more people.
- Given a story that has only ever involved two profiles across all versions, then US-DELETE-03 and -09 apply.
- Given a profile was scrubbed from all versions by a completed removal request (US-DELETE-05), then it no longer counts.
- For a memory, only its teller and the people mentioned in the memory itself count, not the original's people.

### 6.24 Tag objection and consent (CONSENT)

#### US-CONSENT-01 Tell me when I am written about
*Side: Both · Priority: MVP · Status: Partly built 2026-12-12 — "About you" on Home (`src/ui/AboutYou.tsx`), for my own page only; whoever looks after someone else's page is not told*

As Dev, with a claimed profile, I want to know whenever a story mentions me.
- Given Priya publishes a story mentioning Dev, then Dev is notified and the story is in Dev's "new since" list with its audience shown.
- Given Dev's profile is a ghost, then the notice goes to its owner and managers.
- As built: Home names the newest story from the last 14 days that someone else wrote about me, one at a time, until I say "Got it" on this phone. The story's page says who can see it; the notice doesn't. It says nothing about a memory that mentions me.
- Not built: the second line. A new story about a page I look after is on Home like any other story, with no notice. There is no "new since" list (US-HOME-03) and no push.

#### US-CONSENT-02 Approve first, or object afterwards
*Side: Both · Priority: MVP · Status: Open question*

- Question: when a claimed profile is mentioned by someone who does not manage it, does the story reach its audience and the profile's timeline at once?
- Options: (a) at once, and the mentioned person can hide or delete it afterwards; (b) visible to the people in the story at once, and wider only after the mentioned person approves; (c) the mentioned person sets their own rule per connection ("always fine from Priya").
- Holds for any option: the mentioned person sees the story immediately and can respond; the author is told the state in neutral words.
- Named as open in the decisions log (2026-10-30, item f).

#### US-CONSENT-03 Keep a story off my timeline without erasing it
*Side: Both · Priority: Next · Status: Built 2026-12-12 — "Keep off my page" (`api.keep_off_my_page`); removal request later*

As Dev I want Priya's story off my profile but not destroyed.
- Given Dev hides a story from his timeline, then it no longer appears on Dev's profile for anyone, and still exists for its author and its other people.
- Not: the author is not told. Decided 2026-12-12, replacing this story's first text, which had them told. Somebody who can open Dev's page can still notice that it is gone.
- Then memories of the story leave Dev's page with it, and neither is in a book of Dev's page, whose screen says so without telling others whether there are any (US-EXPORT-03).
- Not: this does not remove Dev's right to see it, or to request removal once that is built (US-DELETE-05).

#### US-CONSENT-04 "This is about me" from someone who was not tagged
*Side: Both · Priority: Later · Status: Planned*

As Ray's daughter, who recognises herself in an untagged story I was shown, I want a way to say so.
- Given a story I can see that describes me without mentioning my profile, when I report "this is about me", then the people in the story are told and can add me, rewrite, or decline with a reason.
- Deferred with moderation in the decisions log (2026-10-30).

#### US-CONSENT-05 A living person learns what exists about them when they are invited
*Side: Both · Priority: Next · Status: Partly built — an offer says a page about him exists and that it becomes his (`src/app/(auth)/welcome.tsx`); it does not say how many stories there are*

As Uncle Ray, a ghost who is alive, I want my first contact with the app to be honest about what is already there.
- Given Ray receives any invitation tied to his profile, then it states that a page about him exists, that claiming it makes it his, and whether the sender stays on as a helper. Whether it should also say that there are stories, and how many, is open.
- Given Ray claims it, then US-CLAIM-11 applies.

#### US-CONSENT-06 A way in for someone with no account who objects
*Side: Both · Priority: Next · Status: Open question*

- Question: Ray hears that stories about him exist and does not want an account. What can he do?
- Options: (a) nothing in the product; he asks the family; (b) a contact route to the operator, who passes the objection to the profile's owner without revealing content; (c) as (b), with the operator able to hide the profile pending the owner's response.
- Holds for any option: the route does not confirm to an unverified requester whether a profile exists.

#### US-CONSENT-07 A pause before sharing something sensitive more widely
*Side: Both · Priority: Later · Status: New*

As a writer about to share a story beyond the people in it I want one reminder that the people in it will see who it was shared with.
- Given I widen an audience for the first time for a given person, then one confirmation names that person and the new reach. It is not repeated for the same person and audience.

### 6.25 Minors (MINOR)

#### US-MINOR-01 Minimum age for an account
*Side: Both · Priority: MVP · Status: Open question*

- Question: what is the minimum age to hold an account, and how is it asked?
- Options: (a) 13, self-declared; (b) 16, self-declared; (c) 18 for the first release.
- Holds for any option: an under-age declaration ends sign-up without creating a profile; the App Store age rating matches.

#### US-MINOR-02 Profiles and stories about children
*Side: Both · Priority: MVP · Status: Open question*

- Question: may a parent create a ghost profile for their child and write stories about them?
- Options: (a) yes, treated like any ghost; (b) yes, flagged as a minor, with stories limited to the people in them and one family circle, and no photos beyond that; (c) not in the first release.
- Holds for any option: a profile flagged as a minor is never shown to connections outside the chosen family audience, and never used for question-of-the-week text sent outside the app.

#### US-MINOR-03 A child grows up and takes over
*Side: Both · Priority: Later · Status: New*

As a child who has reached the minimum age I want to claim my profile and review everything my parents wrote.
- Given the claim, then US-CLAIM-11 applies in full, and every story's audience is shown before I decide what stays.
- Not: a parent cannot block the claim once the owner-decided age is reached and the invitation is sent by any manager.

### 6.26 Memorial and deceased profiles (MEMORIAL)

#### US-MEMORIAL-01 Mark that someone has passed away
*Side: Archive · Priority: MVP · Status: Built 2026-12-12 — `setRemembered` (`src/ui/Remembered.tsx`); the date is a year only*

As Alex I want Grandma's profile to say she has passed away, with the date if I know it, so that the app treats her as someone remembered, not someone to invite. Decided 2026-11-25, item 10.
- Given a profile I own, when I mark it as remembered, with or without the year they died, then it shows as remembered to everyone who can see it.
- Then it cannot be claimed: an offer to claim it as "this is me" is refused (US-CLAIM-07).
- When US-SUCCESSION-08 is built: it is exempt from the twelve-month deletion of unstewarded profiles.
- Then a story dated after the date of death is still allowed (funerals and legacies are real stories).
- Then no proof is asked. Memorial verification is Not MVP in `docs/product.md`.
- Not: a manager or a stranger cannot set the marker. Only the owner can.
- Then one person can't erase its stories (US-MEMORIAL-06), and Home leaves the person alone for a while (US-RESURF-04).
- Not: the year, if given, cannot be in the future.

#### US-MEMORIAL-02 Undo a wrong marker, and the marker on a claimed profile
*Side: Archive · Priority: Next · Status: Open question*

- The decision says the owner sets the marker. It does not say whether it can be removed, or what happens for a claimed profile, whose owner is the person themselves.
- Question: (1) can the owner remove the marker? (2) for a claimed profile, is the marker set only as part of succession or account closure ("keep as a remembered profile", US-SELF-07)?
- Options for (1): (a) yes, audited; (b) yes within a stated period; (c) no. Options for (2): (a) only through succession or closure; (b) also by a successor's death report once its 90 days have passed (US-SUCCESSION-04).
- Holds for any option: a living owner is never shown as passed away without their own action or the completed succession process.
- Partly answered as built: (1a), the owner can undo it at any time and it is in the audit log, but it goes on protecting the person's stories for 30 days (US-MEMORIAL-06). (2) stays open.

#### US-MEMORIAL-03 The app speaks differently about someone who has died
*Side: Archive · Priority: Next · Status: Partly built — never offered "this is me", asked about instead of asked, and the page says "Remembered"; circles do not exist*

- Given a remembered profile, then it is never offered "invite to claim", never the subject of "ask them" prompts (US-PROMPT-05), and copy uses past tense.
- Given a circle contains a memorial profile, then the circle screen does not say "no account yet".

#### US-MEMORIAL-04 A memorial stays open to new memories
*Side: Both · Priority: Next · Status: Built — nothing about writing changes for a remembered page*

As Mom I want to keep adding stories about June after her death.
- Given a memorial profile I can mention, then I can write new stories about her and add memories to existing ones, as before.

#### US-MEMORIAL-05 When a person with an account dies
*Side: Archive · Priority: Next · Status: Planned*

As Walter's family I want his profile to continue after him.
- Given Walter owned his claimed profile and named Sam as successor, when succession completes (US-SUCCESSION-03 or -04), then Sam owns the profile, it is a memorial, and nobody can sign in as Walter.
- Not: Walter's account settings, private labels and circles are not exposed to Sam.

#### US-MEMORIAL-06 Extra protection for the record of someone who has died
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — `purgeStory` (`20261225010400_story_life.sql`); answered for single stories (decisions, 2026-12-25)*

- Question: should stories about a remembered profile be harder to erase, since the subject can no longer object or consent?
- Answer: yes. One person can't permanently delete a story about someone who has died, unless they look after every page in it that anyone looks after. It can still be deleted, which can be undone.
- Then a mark counts for 30 days after its owner clears it, so clearing it is no way round the rule.
- Given someone is marked while a permanent delete is waiting, then by the same rule it stops at once and the story stays deleted; not when whoever started it looks after everyone in it. If they stop looking after one of those people later, it stops then (US-DELETE-09).
- Given a memory, then only its own people count, so its writer can still erase it when the original mentions someone who has died.
- Not: erasing a whole page and closing an account keep their own rules, so a page's owner can still erase the stories only they can see.
- Still to build: a way for the sides to agree. Until then such a story stays deleted.

### 6.27 Succession, dormant owners and unstewarded profiles (SUCCESSION)

Decided 2026-11-25, items 6 and 7, which replace the earlier working value of five years.

#### US-SUCCESSION-01 Name a successor, who must accept
*Side: Archive · Priority: Next · Status: Planned*

As Alex I want to name one person who inherits every profile I own.
- Given I name Tomas, then Tomas is asked to accept; until he does I have no successor.
- Given Tomas declines, then I am told and have no successor.
- Given I change or remove my successor, then the previous one is told.
- Then at most one successor exists per account, and they inherit profiles, never the account: no credentials, settings, labels or circles.
- Not: the successor has no access to anything before succession happens.
- Not: naming a successor reveals nothing about whether an email has an account (US-INVITE-05).

#### US-SUCCESSION-02 Hand everything over now
*Side: Archive · Priority: Next · Status: Planned*

As Alex, while able, I want to pass all my owned profiles to my successor in one action.
- Given I confirm after seeing the inheritance preview (US-SELF-06), then Tomas, having accepted, owns each ghost profile I owned, I keep none unless he grants it, and managers are unchanged.
- Not: my own "this is me" profile is not included; it passes only through succession after inactivity or death, or through account closure (US-SELF-08). This is a reading of item 3; if a voluntary handover to the successor is meant to count as succession, this line changes.

#### US-SUCCESSION-03 Takeover after inactivity
*Side: Archive · Priority: Next · Status: Planned*

As the archive I want a dormant owner's profiles to pass on instead of freezing.
- Given I have an accepted successor, then my inactivity period is 24 months unless I set another value between 12 and 60 months. A value outside that range is refused.
- Given no sign-in, then notices are sent to me at 6 months, 3 months and 1 month before the end of the period.
- Given any sign-in before the end, then the count starts again and no transfer happens.
- Given the period ends with no sign-in, then my successor becomes owner of every profile I owned, including my self profile, and managers are unchanged.
- Not: nothing transfers if any of the three notices was not sent.
- Not: managers' rights are unaffected at every point in the process.

#### US-SUCCESSION-04 A successor reports a death
*Side: Archive · Priority: Next · Status: Planned*

As Tomas I want to report that Alex has died so that the family does not wait two years.
- Given Tomas is Alex's accepted successor, when Tomas reports the death, then Alex's account is notified on every channel it has, and a 90-day period starts.
- Given Alex signs in within the 90 days, then the report is cancelled, nothing transfers, and both are told.
- Given 90 days pass with no sign-in, then Tomas becomes owner of every profile Alex owned.
- Then no document is asked for.
- Then every step is in the audit log.
- Not: only the accepted successor can make the report. A manager or a stranger cannot.
- Not: Tomas gains no access during the 90 days.
- To state before build: whether Alex's self profile is then marked as passed away automatically (US-MEMORIAL-02), and what consequence a false report has.

#### US-SUCCESSION-05 An unstewarded profile, and asking to look after it
*Side: Archive · Priority: Next · Status: Planned*

As someone who shares a story with a profile that has lost its owner I want to be able to take it on.
- Given an account closes and an owned profile has no accepted recipient, no successor and no manager, then the profile becomes unstewarded: nobody can edit it or its stories, and everyone who could already see it and its stories still can.
- Given an unstewarded profile, when an account whose own profile shares at least one story with it requests stewardship, then every other account that can see the profile is notified, and after 30 days the requester becomes its owner.
- Then an account that shares no story with it cannot request, and gets the same response as for a profile that does not exist.
- To state before build: what happens when two eligible accounts request, or when someone notified objects within the 30 days. The decision gives the notice period but not its effect.

#### US-SUCCESSION-06 Closing or losing an account never leaves a profile with no owner
*Side: Archive · Priority: MVP · Status: Partly built — closing an account in the app is refused until each page has a home or is to be erased (US-SELF-07). A page whose last helper leaves or closes too during the 14 days ends with no owner, and so does one whose owner's login is deleted at the auth provider or by the operator*

As the archive I want it to be impossible for a profile to have neither an owner nor the unstewarded status.
- Given any account removal path (user request, operator action, deletion at the auth provider), then every profile it owned has an accepted new owner, or has passed to its longest-serving manager, or is unstewarded, before the account is removed.
- Given two managers, then "longest-serving" is the one whose current grant is oldest; a manager who left and returned counts from their return.
- Not yet: the 14 days of closing. A home is checked when closing is asked for, not again at the end. If the last helper has gone by then, the page stays, looked after by nobody (decided 2026-12-13, rather than block the closure). If nobody has access to anyone in a story about them, nobody can see it.
- Not yet: deleting the login row outside the app cascades to the account and its access rows, leaving its profiles with no owner and, where it was the only one with access, stories nobody can see (section 7, item 9).

#### US-SUCCESSION-07 A successor can say no
*Side: Archive · Priority: Next · Status: Planned*

- Given Tomas declines at nomination, then Alex has no successor (US-SUCCESSION-01).
- Given Tomas, having accepted earlier, cannot or will not take over when the time comes, then each profile follows the account-closure rule: longest-serving manager, otherwise unstewarded (US-SUCCESSION-05).

#### US-SUCCESSION-08 Unstewarded profiles of living people are not kept indefinitely
*Side: Both · Priority: Next · Status: Planned*

As a living person with no account I do not want a file about me held with no responsible human.
- Given an unstewarded profile not marked as passed away, when 9 and then 11 months have passed with no stewardship request, then warnings go to every account that can see it.
- Given 12 months pass with no request, then the profile is deleted. This cannot be undone and the warnings say so.
- Given a profile marked as passed away, then it is never deleted by this rule.
- To state before build: what happens to stories that involved the deleted profile and other people, since each must still involve someone other than its teller.

#### US-SUCCESSION-09 An inactive owner who named no successor
*Side: Archive · Priority: Later · Status: Open question*

- The decisions cover an owner who closes their account and an owner with a successor. They do not cover an owner who simply stops signing in and named nobody.
- Question: does ownership ever move in that case?
- Options: (a) no; managers carry on and access management stays frozen; (b) after the default inactivity period and the same notices, ownership passes to the longest-serving manager, and with no manager the profile becomes unstewarded; (c) as (b) only for profiles marked as passed away.
- Holds for any option: managers keep working throughout, which is how the model is built today.

### 6.28 Export, portability and backup (EXPORT)

#### US-EXPORT-01 Save a copy of my stories
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — You > "Save a copy of your stories" (`src/app/save-copy.tsx`, `src/domain/copy.ts`)*

As a user I want to download everything I can see so that the family holds a copy that does not depend on the service.
- Given I ask for a copy, then I get one file with everyone I look after and every story I can read, with titles, words, dates in words and as data, people, who told it, who wrote it down, and when it was added. Stories shared with me are in it and marked so.
- Then names are written out, and the file says when it was made and what is not in it: deleted stories and earlier versions; anyone's email, what I call people, and who each story is shared with; photos.
- Then the screen says that anyone who has the file can read it, and that a saved copy can't be taken back.
- Given one page of stories fails to load, then no copy is made and the screen says so.
- Not: it contains no story I cannot see. An account that is closing can't make one.
- Then the file is made on the phone and handed to the iPhone's share sheet; the app keeps none.

#### US-EXPORT-02 The export can be read without Stories
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — answered: one web page that a person can read, with the same content inside it for a program (decided for the owner, 2026-12-26)*

- Question: what is the export format?
- Options: (a) one human-readable document per person (HTML or PDF) plus photos; (b) a structured open format (JSON with a published schema) plus media folders; (c) both in one archive.
- Holds for any option: the file opens with ordinary software in twenty years; fuzzy dates are written in words as well as data; version history is included for owners and managers or its absence is stated.
- Answer: (c), in one HTML file with no links, scripts or pictures from elsewhere. The data inside carries a format name and a version number (`stories-copy`, 1). It holds no version history and no photos, and says so. A zip with photos can follow under a new version number.

#### US-EXPORT-03 Export one person's biography
*Side: Archive · Priority: Next · Status: Built 2026-11-30, with photos since 2026-12-25 — "Make a book" (`src/app/person/[id]/book.tsx`, `src/domain/book.ts`)*

As Sam I want Dad's timeline as one readable document to print for his birthday.
- Given a page I own or help with, then the book is a PDF with every story on that person's page in the order it happened, with tellers, whoever wrote a story down for its teller, dates, the page's photo, and the stories' photos with their words.
- Given a photo does not load, then no book is made without saying so; I can try again, or choose "Make it without photos".
- Not: stories that person keeps off their page, and memories of them, are not in it (US-CONSENT-03). The screen of my own book says so when there are any, and that there may be some until it knows. The PDF itself doesn't say it. For a page that somebody else has as their own it says so whether there are any or not, so it never tells that they keep one off.
- Not: a reader without a role on the page cannot make it. They can save a copy of the stories they can read (US-EXPORT-01).
- Not proven: how long a book with about 100 photos takes, and whether it finishes, on a real phone.

#### US-EXPORT-04 Take a copy before I lose access
*Side: Archive · Priority: Next · Status: Partly built — "Close my account" offers to save a copy first; handing a page over and stepping down do not*

As Alex, about to hand Dad's profile over, I want to be offered an export first.
- Given I start a handover, a manager removal of myself, or account closure, then an export of what I am about to lose access to is offered before I confirm.
- Not: after access is gone, export no longer includes it.

#### US-EXPORT-05 The operator can restore from backup, and has practised
*Side: Archive · Priority: Next · Status: Planned*

As the operator I want documented backups, off-site copies and a rehearsed restore.
- Given a backup taken at time T, when it is restored to a fresh environment, then every story, version, profile and grant as of T is present and the permission tests pass against it.
- Then the date of the last successful restore drill is recorded.
- Not: a restore does not bring back permanently deleted stories (US-DELETE-08).

#### US-EXPORT-06 Regular copies to my own storage
*Side: Archive · Priority: Later · Status: New*

As a steward I want an automatic export every so often to storage I control.
- Given I turn it on, then a fresh export is produced on the stated schedule and I am told only if it fails.

#### US-EXPORT-07 Bring an export back in
*Side: Archive · Priority: Later · Status: New*

As a family whose service ended I want to import an export into a new installation.
- Given a valid export, then importing it recreates profiles and stories owned by the importer, with original dates and authorship text. It grants no access to anyone else.

#### US-EXPORT-08 What the service promises if it ends
*Side: Archive · Priority: Next · Status: Open question*

- Question: what does Stories commit to if it shuts down or is sold?
- Options: (a) a stated minimum notice with export available throughout; (b) as (a) plus the export format and an importer published openly; (c) as (b) plus an arrangement for another organisation to hold the data for families to collect.
- Holds for any option: the wording never says or implies "forever" (`CLAUDE.md`). Testable as: no user-facing string promises permanent storage.

### 6.29 Sustainability (SUSTAIN)

These are all questions for the owner. Nothing here is decided. Subscriptions are Not MVP in `docs/product.md`.

#### US-SUSTAIN-01 What is never behind a paywall
*Side: Archive · Priority: Next · Status: Open question*

- Question: which abilities are guaranteed to free and lapsed accounts?
- Options: (a) reading, exporting and deleting everything you have access to, always; (b) as (a) plus writing text stories; (c) no guarantee.
- The thesis needs at least (a): an archive whose readers must keep paying is a rental.

#### US-SUSTAIN-02 What a paid tier could be
*Side: Both · Priority: Later · Status: Open question*

- Question: what is paid for?
- Options, not exclusive: (a) media storage above a free allowance (photos, audio); (b) a printed or typeset book of one person's timeline; (c) a family plan that covers a set of profiles, paid by one member; (d) a prepaid long-term plan for a memorial profile; (e) transcription minutes.
- Holds for any option: no advertising, no sale of data, no paid placement in feeds, nothing that charges per reader or per reaction.

#### US-SUSTAIN-03 When the payer stops paying or dies
*Side: Archive · Priority: Later · Status: Open question*

- Question: what happens to paid-for content when payment ends?
- Options: (a) everything stays readable and exportable; new uploads above the free allowance are blocked; (b) media above the allowance is archived to cold storage and restorable on payment; (c) media above the allowance is deleted after a long, warned period.
- Holds for any option: the managers and successor of affected profiles are warned, not only the payer; text is never removed for non-payment.

#### US-SUSTAIN-04 Say what things cost
*Side: Both · Priority: Later · Status: Open question*

- Question: will the service publish what storage costs and how it is funded?
- Options: (a) no; (b) a plain page stating how the service is paid for and what happens if it is not; (c) as (b) with annual figures.

#### US-SUSTAIN-05 Measure whether social use really feeds the archive
*Side: Both · Priority: Next · Status: New*

As the owner I want evidence for or against the thesis before building on it.
- Given aggregate, non-content metrics, then I can see: the share of accounts that write a second story; weekly return; time to first story; how many stories gain a second teller or an added memory; how many ghost profiles have two or more people looking after them; how many accounts have a successor.
- Not: no metric of time spent, no per-user content inspection, no third-party analytics that receives story text or names.
- The first three are named in `docs/product.md` (Validation).

### 6.30 Moderation, abuse and reporting (MOD)

#### US-MOD-01 Report a story or a profile
*Side: Both · Priority: Next · Status: Planned*

As someone who can see harmful content I want to report it.
- Given a story I can see, when I report it with a reason, then the report is recorded with my account, the story id and the reason, and I get an acknowledgement.
- Not: I cannot report what I cannot see, and a report never reveals to me anything further about the story.
- Not: the reported author is not told who reported.

#### US-MOD-02 Reports cannot be used as a weapon
*Side: Both · Priority: Next · Status: Open question*

- Question: what does a report do before a human looks at it?
- Options: (a) nothing visible; (b) hides the story from the reporter only; (c) hides it from everyone but the people in it after a threshold of distinct reporters.
- Holds for any option: one account, or one household of accounts, cannot remove a story from other people's view by reporting alone. The decisions log calls spam-report resistance a known difficulty.

#### US-MOD-03 Block someone
*Side: Social · Priority: Next · Status: New*

As Dev I want to block Mallory.
- Given Dev blocks Mallory, then Mallory cannot connect to, invite or mention Dev, and stories Mallory writes do not appear in Dev's feed.
- Then stories already involving both are handled by the rule chosen in US-CONNECT-04.
- Not: Mallory is not told, and cannot detect the block by a different error than "not available".

#### US-MOD-04 A ghost profile made to mock a real person
*Side: Both · Priority: Next · Status: New*

As a target I want harassment through a private ghost profile to have a remedy.
- Given Mallory creates a ghost named after Dev and shares cruel stories with a circle, then any reader can report it (US-MOD-01), Dev can object without an account (US-CONSENT-06), and the operator can remove the profile.
- Then an account's rate of creating profiles and sending invitations is limited to a stated number per day.

#### US-MOD-05 Nobody can speak in my voice unseen
*Side: Both · Priority: MVP · Status: Partly built — who wrote it down is shown everywhere since 2026-12-26 (US-HOME-07). A setting for whether helpers may still tell stories as him is planned*

As Walter I want any story told "as" me to show who actually wrote it.
- Given a story with a teller other than the writer's own profile, then every surface that shows the story shows "written down by <writer>".
- Then that is its card and page, a memory's card under a story, Home, "About you", a saved copy, and a book: "Told by Dad, written down by Sam". VoiceOver says it too. A writer who has closed their account has no name left to show, so only the teller is named.
- Given I told a memory as myself and later said "that's me" about another page, then it still counts as my own words and nobody is said to have written it down. What I write as the earlier page after that says who wrote it, and so does all of it once somebody else has that page as their own (2026-12-26, `20261226010000_remembered_and_claims.sql`).
- Given Walter has claimed his profile, then whether managers may still tell stories as him is his setting, off by default.
- Not: there is no way to hide the writer.

#### US-MOD-06 What the operator can see when reviewing
*Side: Both · Priority: Next · Status: Open question*

- Question: can the operator read a private story to act on a report?
- Options: (a) yes, only reported content, with every access audited and visible to the people in the story; (b) only what the reporter chooses to include in the report; (c) no; the operator can act only on metadata and the parties' statements.

#### US-MOD-07 Automated detection of bullying
*Side: Both · Priority: Later · Status: Open question*

- Question: should story text be scanned automatically?
- Options: (a) no; (b) on the device, as a prompt to the writer before posting; (c) on the server for shared stories.
- Deferred in the decisions log. Any scanning conflicts with the privacy-first position and needs an explicit decision.

### 6.31 Privacy and existence-leak errors (PRIVACY)

#### US-PRIVACY-01 "Not available" looks the same whether or not it exists
*Side: Both · Priority: MVP · Status: Built — `getProfile`, `getStory`, `storyHistory`, `listStories` (`profileId`), `editStory`, `deleteStory`, `restoreVersion`, `purgeStory`*

As a person written about I want strangers unable to tell whether a story or profile exists.
- Given Robin and a real story id, and Robin and a random id, then each of `getStory`, `storyHistory`, `editStory`, `deleteStory`, `restoreVersion` and `purgeStory` fails with kind `not_found` and the same message in both cases.
- Given a real and a random profile id, then `getProfile` and `listStories({ profileId })` fail with kind `not_found` and the same message in both cases.

#### US-PRIVACY-02 Refused writes reveal nothing either
*Side: Both · Priority: MVP · Status: Built — `updateProfile`, `setLabel`, `grantManager`, `revokeManager`, `transferOwnership`, `createStory`*

- Given Robin and a real profile id, and Robin and a random id, then each of `updateProfile`, `setLabel`, `grantManager`, `revokeManager` and `transferOwnership` fails with kind `forbidden` and the same message in both cases.
- Given a story draft by Robin mentioning a real profile Robin cannot access, and one mentioning a random id, then both fail with the same `forbidden` message. The same holds for the teller.

#### US-PRIVACY-03 The app does not reveal who has an account
*Side: Both · Priority: MVP · Status: Partly built — offers and asking for help answer the same for any email. Sharing one story by email does not*

As any email owner I want it impossible to test whether my address is registered. Decided 2026-11-25, item 1; the mechanism is US-INVITE-05.
- Given any signed-in account that owns any profile, when it offers access to an arbitrary email, then the response does not depend on whether that email has an account.
- Still open: `shareStory` says "No Stories account uses that email yet." for an unknown email and succeeds for a known one, so any account with a story can test addresses (section 7, item 4; e2e todo).

#### US-PRIVACY-04 The tables cannot be reached around the API
*Side: Both · Priority: MVP · Status: Built — schema grants (`app` not exposed; `api` executable by signed-in users only)*

- Given a signed-in client, when it tries to select from or write to any `app` table through the data API, then it fails.
- Given a signed-in client, when it calls an internal helper such as `app.role_for`, then it fails.

#### US-PRIVACY-05 Other accounts' email addresses are never shown
*Side: Both · Priority: MVP · Status: Built — `getProfile`, `getStory`, `storyHistory`, `me`*

- Given any response other than `me()`, then it contains no email address, except one the caller typed into an offer: the page shows it back to them while the offer waits, and for 30 days after a refusal. An offer to someone picked by name shows the name only. `owner`, `managers`, `createdByName`, `lastEditorName` and `editorName` carry display names only.
- `me()` returns only the caller's own email.

#### US-PRIVACY-06 No directory of people
*Side: Both · Priority: MVP · Status: Built — by absence: the contract has no function that searches profiles or accounts*

As a living ghost I want to be unfindable.
- Given the contract, then no function accepts a name or partial name and returns profiles or accounts outside the caller's own grants. `docs/architecture.md`: unclaimed people are not publicly discoverable.
- Testable as: the list of `api.*` functions equals the documented list.

#### US-PRIVACY-07 My private labels stay private
*Side: Both · Priority: MVP · Status: Built — `setLabel`, `getProfile`, `getStory`*

- Given Alex labels Uncle Ray "The Colonel", then no response to Sam or to a future owner of Ray's profile contains that label.

#### US-PRIVACY-08 Access ends when it is removed, everywhere
*Side: Both · Priority: MVP · Status: Built — `revokeManager`, `transferOwnership`, `editStory`*

- Given access is lost by removal as manager, by handover, or by a profile being edited out of a story, then on the very next call the profile and stories reached only through it return `not_found` and are absent from lists.
- The same holds for photos, whose access is checked at every open (US-MEDIA-02), and for readers (US-AUD-08).
- Still planned: a profile edited out of a story keeps the versions it appeared in (US-VERSION-11).

#### US-PRIVACY-09 Names follow access
*Side: Both · Priority: MVP · Status: Built differently — the owner chose nicknames instead (2026-11-26, `20261126030000_names_are_nicknames.sql`)*

As decided first (2026-11-25, item 9), a reader who cannot open a page would see only what the writer called the person. The owner replaced that on 2026-11-26: names work like nicknames.
- Given a story by Alex about June, when Sam, who cannot open June's page, reads it, then the people list says "June Rivera", the page's name, or Sam's own name for her if he has one. It is not linked. The story's words stay as Alex wrote them ("Mom").
- Given a page was made while writing and is called only "Dad", then others see "Dad" until its keeper gives a full name. The app asks for one after saving, and says that others will see it (2026-12-25).
- Then the page's id is still sent to Sam. It opens nothing: `getProfile` and `listStories` answer as for an id that does not exist.
- Then an account that is closing shows as "Someone" to people who don't look after its page, or by the name the story's teller used.

#### US-PRIVACY-10 A label ends with the access it was set under
*Side: Both · Priority: MVP · Status: Built 2026-11-26 — `20261126000000_rules_hardening.sql`*

As a new owner I want nothing of a former manager's private naming to linger. Decided 2026-11-25, item 9.
- Given Sam labelled Dad "Pop" and is then removed as manager, when Sam is later made a manager again, then Sam's label for Dad is empty.
- The same holds after a handover and after being edited out of the only story that gave access.
- A label does not come back when access does.

#### US-PRIVACY-11 The phone keeps no copy nobody asked for
*Side: Both · Priority: MVP · Status: Built 2026-12-26 — `src/lib/diskTraces.ts`, `modules/no-url-cache`; checked on the Simulator by `e2e/scripts/cache-check.sh`, not yet on a real iPhone*

As Sam I want reading and writing to leave nothing behind on my phone that I didn't choose to keep, so that whoever has the phone next finds nothing.
- Given I signed in, read, wrote, looked at photos and made a book, then the app's cache and temporary folders hold no sign-in, no email code, no story and nobody else's photo.
- Given an earlier version left such files, when this version opens, then they are gone and I am still signed in.
- Given I sign out, or the app is closed and opened again, then also the working copies of photos I chose, and of a book or a copy I was sharing, are gone.
- Not: the sign-in itself and unfinished stories, which the app keeps on purpose while I am signed in (US-OFFLINE-02), and what I saved elsewhere myself.

### 6.32 Accessibility and older users (A11Y)

#### US-A11Y-01 Large text works
*Side: Both · Priority: MVP · Status: Partly proven — built and checked in component tests and at the largest size in the Simulator. Not proven on a real iPhone: `docs/by-hand-iphone-checks.md`*

As Walter I want the app usable at the largest system text size.
- Given the largest accessibility text size, then on Home, Search, Write, You, a person's page and a story every label is readable, no text is cut off and every control is reachable.

#### US-A11Y-02 VoiceOver can do everything
*Side: Both · Priority: MVP · Status: Partly proven — names, headings and order are checked in component tests. Not proven on a real iPhone: `docs/by-hand-iphone-checks.md`*

- Given VoiceOver, then every control has a label, a row's buttons say who or what they are about, a mention is read as the person's name, a fuzzy date is read in words ("about 1962"), and a story can be written about at least one person and saved.

#### US-A11Y-03 Comfortable targets and contrast
*Side: Both · Priority: MVP · Status: Built — `src/ui/theme.ts`, `src/ui/components.tsx`; contrast is computed in a test (`typeAndContrast.test.tsx`)*

- Given any screen, then every tappable control is at least 44 by 44 points and body text meets WCAG AA contrast in the app's theme.

#### US-A11Y-04 Signing in is easy for someone unused to codes
*Side: Both · Priority: MVP · Status: Partly built — the keyboard offers the code, spaces are ignored and the sixth digit signs in. Not proven on a real iPhone: `docs/by-hand-iphone-checks.md`*

As Walter I want the code step to forgive me.
- Given a code in an email, then it can be pasted or filled from the keyboard suggestion, spaces around it are ignored, and it stays valid long enough to find the email (one hour in local configuration).
- Given a wrong code, then the message says it is wrong or has expired and what I typed can be corrected. There is no "send a new code" button: "Use a different email" goes back, and sending again gives a new one.

#### US-A11Y-05 Speak instead of type
*Side: Archive · Priority: Next · Status: Built 2026-12-25 — "Who is it about?" (`src/ui/PersonPicker.tsx`). Dictation itself is not proven: `docs/by-hand-iphone-checks.md`*

As an older storyteller I want to dictate a story with the system keyboard's dictation and add the person afterwards.
- Given dictated text with no mention, then I can pick the person by tapping a name, before or after, and never need to type @. The names are put into the text as "About Dad." if they aren't there.

#### US-A11Y-06 A simple way in for an elder
*Side: Archive · Priority: Later · Status: New*

As Walter I want a reduced view: stories about me, this week's question, and "answer".
- Given the simple view is on, then tabs and settings are reduced to those three things and can be switched back at any time.

#### US-A11Y-07 No moving parts I did not ask for, no timers
*Side: Both · Priority: Next · Status: New*

- Given "Reduce Motion" is on, then no animation plays beyond cross-fades.
- Given any task other than code expiry and the removal-request deadline, then there is no time limit.

#### US-A11Y-08 Other languages
*Side: Both · Priority: Later · Status: New*

As a family that tells its stories in two languages I want the app's text and the weekly questions in my language.
- Given the device language is supported, then all interface text and prompts use it; story text is never translated automatically.

#### US-A11Y-09 A refusal is a sentence I can act on
*Side: Both · Priority: MVP · Status: Built — every `StoriesApi` function (`ApiError.message`)*

As anyone, and especially someone unused to apps, I want to be told in plain words what went wrong.
- Given any refused call with kind `invalid`, `forbidden` or `not_found`, then the message is a complete sentence in everyday words, such as "Add a name." or "Stories here are always about someone. Mention at least one other person with @."
- Not: no message contains an error code, a table name or SQL.

### 6.33 Offline and drafts (OFFLINE)

#### US-OFFLINE-01 A network failure says so
*Side: Both · Priority: MVP · Status: Built — `ApiError` kind `network` (`toApiError` in `src/api/supabase.ts`)*

- Given the server cannot be reached, when any call fails, then the error has kind `network` and the message "Can't reach the server. Check your connection."
- Given an unrecognised server error, then the kind is `unknown` with a generic message and no internal detail.

#### US-OFFLINE-02 My draft survives
*Side: Both · Priority: MVP · Status: Built 2026-12-25 — `src/drafts/`; Write, the memory sheet and Edit*

As a writer interrupted mid-story I want my text back when I return.
- Given text in the composer, when I leave it, the app is closed or the save fails, then opening Write again brings back the title, words, people, teller and date. The screen says they are kept on this phone.
- Given another button opens Write about someone else, then the first story is under "Not finished yet", never overwritten.
- Given I leave an edit or a memory with changes, then I am asked whether to keep or delete them. Changes that can't be kept (only people, date or photos) are said to be lost first.
- Given I save or delete it, then the draft is gone.
- Not: photos and the words on them are not kept. The composer says so, and leaving asks first where it can. The draft remembers only that there were some: opened again, it says "Photos aren't kept, so add them again." until one is added (2026-12-26).
- Not: a draft is stored only on this phone, for this account, not encrypted by the app and left out of iPhone backups. It is removed on sign-out, which says so first. Signing out and closing the account also say when something that is only on the screen would be lost: photos, words this phone couldn't keep, or people chosen for a story with no words yet (2026-12-26).
- Not proven: that nothing is lost when iOS ends the app a moment after a word was dictated.

#### US-OFFLINE-03 Write now, send when connected
*Side: Both · Priority: Later · Status: New*

As Alex at Dad's kitchen table with no signal I want to save and have it sent later.
- Given no connection, when I save, then the story is queued and marked "not sent yet", and is created once when the connection returns.
- Given the server refuses it later (for example access to a mentioned person was removed), then I am told and the text is kept as a draft.

#### US-OFFLINE-04 Read what I have already loaded
*Side: Archive · Priority: Later · Status: New*

- Given stories I opened earlier, then they can be read offline, marked as possibly out of date.
- Not: cached content is removed on sign-out and when a refresh shows I lost access.

#### US-OFFLINE-05 Editing a story someone else changed meanwhile
*Side: Both · Priority: Next · Status: Built in the app 2026-12-25 — Edit asks "This story has changed" before saving (`src/app/story/[id]/edit.tsx`). The server itself does not refuse such a save*

- Given I opened a story to edit at version 2 and Sam saved version 3 before I saved, then I am told that it changed and can keep writing or save mine. Sam's version stays in History either way. If someone saves in the moment between the check and my save, mine becomes the next version without a warning.

#### US-OFFLINE-06 Trying Save again never makes two stories
*Side: Both · Priority: MVP · Status: Built — `createStory`, also for a memory (`saveKey`)*

As a writer on a bad connection I want to tap Save again without ending up with two copies.
- Given a save whose answer was lost, when I save the same draft again, then there is one story.
- Given I changed the words in between, then the story has my latest words and one more version.
- Given someone else edited the story in between and I repeat the same words, then their edit stays.
- The same holds for a memory.
- Given a key already used for something else (another story's memory, or a story instead of a memory), then the save is refused, and never reported as done.
- Not: the key means nothing to any other account, and a repeat makes every check an edit makes.

### 6.34 Operator and audit (OPS)

#### US-OPS-01 Every access change and story event is recorded
*Side: Both · Priority: MVP · Status: Built — written by every mutating function to `app.audit_events` (verifiable in the database only)*

- Given each of: onboarding, profile created, profile updated, manager added, manager removed, ownership transferred, story created, edited, deleted, restored, purged; then one audit row is written with actor, action and the profile or story id.
- Then failed or refused calls write no row.
- Not: audit rows contain no story text. No client function reads them.
- Not: `setLabel` writes no audit row, because a label is private (`docs/permissions.md`).

#### US-OPS-02 See what happened on a profile I own
*Side: Both · Priority: Next · Status: Planned*

As an owner I want an activity list: who was given access, who edited or deleted which story, when.
- Given I own Dad, then I see events for Dad and for stories involving Dad, with actor names and times.
- Not: a manager sees story events but not access changes made before they joined; someone with no role sees nothing. (Proposed split; the roadmap says only "audit trail".)

#### US-OPS-03 Operator access to private content
*Side: Both · Priority: Next · Status: Open question*

- Question: under what conditions may the operator read stories?
- Options: (a) never in normal operation; database access is restricted and every read of content is logged and reviewable; (b) as (a), and affected users are told after the fact; (c) no commitment.
- Linked to US-MOD-06.

#### US-OPS-04 Know what it costs
*Side: Archive · Priority: Next · Status: Planned*

As the operator I want storage, egress, operations and active accounts monitored so that costs are known before promises are made (`docs/architecture.md`, Media and costs).
- Given a month of use, then a report shows each figure and its trend. No paid service is provisioned without owner approval (`CLAUDE.md`).

#### US-OPS-05 Honour legal deletion and access requests
*Side: Both · Priority: Next · Status: Open question*

- Question: how are data-protection requests handled when they conflict with joint ownership, for example when one person asks for erasure of a story that is also another person's memory?
- Options: (a) treat as a removal request under US-DELETE-05 or -09; (b) operator-led process with legal advice per case; (c) a policy written with counsel before launch.
- Holds for any option: requests and outcomes are audited.

#### US-OPS-06 Move hosts without changing the app
*Side: Archive · Priority: Later · Status: Built — the `StoriesApi` and `AuthApi` interfaces in `src/api/contract.ts`*

As the operator I want to be able to move to another Postgres host or API service so that the archive is not tied to one vendor.
- Given a second implementation of `StoriesApi`, then the same integration tests pass against it with no screen changes. This catalogue's section 13 is that test list.

## 7. Where the code differs from the docs

Found by reading `supabase/migrations/*.sql` and `src/api/supabase.ts` when this catalogue was written. The last column says what the code does at 2026-12-26 and which migration changed it; "e2e" names the catalogue ID of the test in `tests/e2e` that checks it. I did not run the stack, so each item is a reading of the code, not an observed result, unless it says the e2e suite found it. "Decided" refers to the decisions-log entry dated 2026-11-25 (access, claiming, deletion and stewardship rules), in `docs/decisions.md`.

| # | What the code did | Why it matters | Story | Decided 2026-11-25 | State on 2026-12-26 |
|---|---|---|---|---|---|
| 1 | `grantManager` and `transferOwnership` take effect at once. The recipient is not asked and not told. | The 2026-10-30 decision asked for a single-use, expiring invite and verifiable consent. An account can be made owner of a profile, with its responsibilities, without acting. | US-MANAGE-08, US-CLAIM-06 | Item 1 | Fixed: handing over (`20261126020000_offers_and_requests.sql`), and helping (`20261212050500_offers_for_roles.sql`, FN-12), wait for the recipient's yes (e2e US-CLAIM-06 / US-MANAGE-08). |
| 2 | A transfer does not link "this is me". The profile keeps `isGhost` true and the recipient's account still points at the self profile from onboarding. | "Claim" as described in the docs does not exist yet. A claimed person ends up with two profiles. | US-CLAIM-07, US-CLAIM-08 | Item 2 | Fixed for offers and requests of kind "it's you" / "this is me" (`20261126020000_offers_and_requests.sql`; e2e US-CLAIM-07). Handing over as "someone else" does not link, on purpose. Merging a self profile that has stories is refused, not built (US-CLAIM-08). |
| 3 | An owner can transfer their own self profile. `me().selfProfileId` then points at a profile `getProfile` reports as not found. | Broken account state; the recipient cannot link it as themselves because of the unique index. | US-SELF-08 | Item 3 | Fixed (`20261126000000_rules_hardening.sql`; e2e US-SELF-08). |
| 4 | Any signed-in account can create a ghost and then call `grantManager` with arbitrary emails; the answer differs for registered and unregistered addresses. | Email enumeration is open to every user, not only to "profile owners" in a meaningful sense. | US-PRIVACY-03, US-INVITE-05 | Item 1 | Open for `shareStory` only (e2e todo US-PRIVACY-03). Offers and asking for help answer the same for any email (`20261126020000_offers_and_requests.sql`, `20261212050500_offers_for_roles.sql`; e2e US-INVITE-05). |
| 5 | `purgeStory` counts the people in the latest content only. Anyone involved can edit a three-person story down to two, delete and purge. | Sidesteps the removal-request rule. | US-DELETE-15 | Item 4 | Fixed (`20261126000000_rules_hardening.sql`; e2e US-DELETE-15). |
| 6 | `restoreVersion` does not check that the restorer could have chosen the restored teller and mentions. | A manager of one profile can put back a person who was deliberately removed. | US-VERSION-12 | Item 5 | Fixed (`20261126000000_rules_hardening.sql`; e2e US-VERSION-12). |
| 7 | Visibility follows the latest content only. A profile edited out loses the story and all its history, including versions it appeared in, and nobody is told. | Any involved party can cut another out silently. | US-VERSION-11 | Item 5 | Open (e2e todo US-VERSION-11). Since 2026-12-25 the reverse holds too: someone added later is not sent earlier versions (US-VERSION-03). |
| 8 | At onboarding, a display name or full name over 80 characters hits a table constraint and surfaces as kind `unknown`, not `invalid`. Found also by the e2e suite. | Unhelpful error at the first screen. | US-AUTH-02 | No | Fixed (`20261126000000_rules_hardening.sql`; e2e US-AUTH-02). |
| 9 | Deleting a login cascades to `app.accounts` and `app.profile_access`. Profiles the account owned are left with no owner; stories only it could see become invisible to everyone but remain stored. No account-deletion function exists. | Breaks "exactly one owner" and the archive's survival of its author. | US-SELF-07, US-SUCCESSION-06 | Item 6 | Closing an account through the app is built (US-SELF-07, 2026-12-13): owned pages pass to a helper or must be handed over or erased first. A login deleted outside that path still cascades (e2e todo US-SUCCESSION-06). |
| 10 | A signed-out call is refused by a missing grant. `kindFor` checks the Postgres code before the HTTP status, so the kind may be `forbidden` where the contract suggests `unauthenticated`. | The app's "signed out" handling may not trigger from this error. Needs one observed run. | US-AUTH-04 | No | Not re-checked. |
| 11 | `getStory` and `listStories` return the last title and body of a deleted story, with `isDeleted` true. The "deleted" placeholder is drawn by the app. | Harmless while every viewer can restore; a leak the moment read-only readers exist. | US-DELETE-14, US-AUD-04 | Item 8 | Fixed (`20261126000000_rules_hardening.sql`; e2e US-DELETE-14, US-DELETE-07). |
| 12 | `storyCount` counts deleted stories, and counts stories for a profile regardless of which the viewer can see. | A manager of Dad sees a count that includes nothing they cannot see today, but that changes with audiences. | US-PEOPLE-03 | No | Open (e2e todo US-PEOPLE-03). |
| 13 | `purgeStory` erases immediately and notifies nobody. | The other party to a two-person story learns only by its absence. | US-DELETE-09 | Item 8 | Fixed: it waits 30 days and tells the others when someone else looks after a person in the story (`20261225010400_story_life.sql`; pgTAP `story_life.test.sql`, e2e US-DELETE-09). With nobody else in it, it still erases at once. |
| 14 | `people[].displayName` gives the profile's full name to readers who cannot open the profile. | Reveals a living ghost's real name to co-managers of other people. | US-PRIVACY-09 | Item 9 | Changed by the owner (2026-11-26, names are nicknames, `20261126030000_names_are_nicknames.sql`): everyone sees the real name unless they have their own name for the person; story text is shown as written (e2e US-MENTION-03). |
| 15 | A relationship label row survives loss of access and is reused if access returns. Found by the e2e suite. | Minor, but private data outlives its basis. | US-PRIVACY-10 | Item 9 | Fixed (`20261126000000_rules_hardening.sql`; e2e US-PRIVACY-10). |
| 16 | "Not in the future" compares the story date with the database server's current date. | A writer east of the server's time zone, early in their morning, can have "today" refused as the future. Not observed; follows from `current_date`. | US-DATE-03 | No | Fixed (`20261225010200_identity_and_invites.sql`; pgTAP `identity.test.sql`). |
| 17 | `transferOwnership` with an account id that does not exist fails on a foreign key and surfaces as `unknown`. Found also by the e2e suite. | Should be `invalid`. | US-CLAIM-01 | No | Fixed (`20261126000000_rules_hardening.sql`; e2e US-CLAIM-01). |
| 18 | Found by the e2e suite, not re-checked here: only spaces are trimmed, so a name or body of line breaks passes "not empty"; a range may end in the future; a fractional year, month or day fails as `unknown`. | Validation gaps. | US-COMPOSE-04, US-DATE-02, US-DATE-03 | No | Fixed (`20261126000000_rules_hardening.sql`; e2e US-COMPOSE-04, US-DATE-02, US-DATE-03). |
| 19 | Story audit events carry the story id but not the profiles involved. | "What happened to Dad's stories" cannot be answered from the trail after a purge. Found by the e2e suite. | US-OPS-02 | No | Open (e2e todo US-OPS-02). |
| 20 | A manager can tell stories as a profile after its person has claimed it. | Writing in the voice of a living account-holder. The byline data exists; no rule limits it. | US-MOD-05 | No | Open: no rule limits it. Who wrote it down is shown wherever the story is, since 2026-12-26 also on a memory's card and in a book. |
| 21 | `docs/permissions.md` lists "View story (incl. deleted placeholder)" for owners and managers and says a former owner keeps no access. Both are true, but a former owner or removed manager keeps every story that involves their own profile, and may still edit it. | Correct by design (joint ownership) and worth stating in the matrix, since it surprises. | US-CLAIM-02, US-MANAGE-05 | No | By design. |

## 8. Feature ↔ story traceability

The feature list was built separately from the story list, from these sources: C = `src/api/contract.ts` and migrations; P = `docs/product.md`; A = `docs/architecture.md`; R = `docs/roadmap.md`; D = `docs/decisions.md` on `main`; D25 = the 2026-11-25 decisions entry; X = `docs/permissions.md`; G = designs on `origin/design/revamp-canvas`; H = the Home direction agreed in this session; U = app screens under `src/app`.

| # | Feature | Source | State | Stories |
|---|---|---|---|---|
| F01 | Email-code sign-in | C, D | Built | US-AUTH-01, -03, -04, US-A11Y-04 |
| F02 | Onboarding: account + self profile | C, D | Built | US-AUTH-02, US-SELF-01 |
| F03 | Sign in with Apple, passkeys | D | Planned | US-AUTH-05 |
| F04 | Secure token storage | D | Planned | US-AUTH-07 |
| F05 | Profile separate from account; roles owner and manager | C, D, X | Built | US-SELF-05, US-MANAGE-01 to -06 |
| F06 | Ghost profile create, view, edit | C, P | Built | US-GHOST-01 to -03 |
| F07 | Private relationship labels | C, D | Built | US-GHOST-04, US-PRIVACY-07, -10 |
| F08 | People list and on-device search; story search on the server | C, U | Built; paging the people list planned | US-PEOPLE-01 to -03, -08, US-SEARCH-01 |
| F09 | Profile photo, dates, bio | D | Name, note and photo built; birth and death dates planned | US-SELF-02, -04 |
| F10 | Merge duplicate profiles | D (open e) | Planned | US-PEOPLE-04 to -06 |
| F11 | Text story with required other person | C, P, A | Built | US-COMPOSE-01, -02, -04, -05 |
| F12 | Tell as a managed profile | C, D | Built | US-COMPOSE-03, US-MOD-05 |
| F13 | Inline mention tokens with writer's display text | C, D | Built | US-MENTION-01 to -05 |
| F14 | Fuzzy dates: precision, circa, range | C, D | Built | US-DATE-01 to -06 |
| F15 | Age-based date entry | D (P2) | Planned | US-DATE-07 |
| F16 | Story list: cursor pages, two sorts, per-person and two-person filters | C, A | Built | US-HOME-01, US-BIO-01 to -03, US-DATE-04 |
| F17 | Visibility = owners and managers of involved profiles | C, D, X | Built; also readers a story is shared with (`20261126010000_teller_names_and_readers.sql`). A share follows the person, not a page's helpers (`20261225010300_sharing_follows_the_person.sql`) | US-AUD-01, -02, -04, US-CONNECT-06, US-MENTION-06, US-PRIVACY-08 |
| F18 | Edit appends version; history; restore | C, D | Built | US-VERSION-01 to -07 |
| F19 | Delete as tombstone; permanent delete for two profiles | C, D | Built; permanent delete waits 30 days when someone else is in it (F29) | US-DELETE-01 to -04 |
| F20 | Removal request for three or more profiles | D | Planned; scrub and single-version purge open (D open a, b) | US-DELETE-05, -06, -10, -11, -15 |
| F21 | Manager add, remove, step down | C, X | Built | US-MANAGE-01 to -06 |
| F22 | Ownership transfer | C, X | Built, as an offer (F23) | US-CLAIM-01 to -05, -10 |
| F23 | Access offers must be accepted; identical response for any email | D25 item 1 | Built (`20261126020000_offers_and_requests.sql`, `20261212050500_offers_for_roles.sql`), except that sharing one story by email still tells whether it has an account | US-MANAGE-08, US-CLAIM-06, US-INVITE-05, US-PRIVACY-03 |
| F24 | Claim links "this is me" and merges old self profile | D25 item 2 | Partly built: "it's you" offers and "this is me" requests link the page, which takes the person's own name when it had only a nickname (`20261225010300_sharing_follows_the_person.sql`); merging a self profile that has stories is refused, not built | US-CLAIM-07, -08, -11 |
| F25 | Linked self profile cannot be handed over | D25 item 3 | Built (`20261126000000_rules_hardening.sql`) | US-SELF-08 |
| F26 | Edited-out profile keeps its versions; restore checked like edit | D25 item 5 | Partly built: restore checked like an edit (`20261126000000_rules_hardening.sql`), and nobody is sent versions from before they were added (`20261225010400_story_life.sql`); an edited-out profile still loses the story | US-VERSION-11, -12 |
| F27 | No profile without an owner; unstewarded state; stewardship request; 12-month rule | D25 item 6 | Partly built: closing an account waits for every page to have a home (2026-12-13); the rest planned | US-SELF-07, US-SUCCESSION-05, -06, -08 |
| F28 | Successor, inactivity takeover, death report | D, D25 item 7 | Planned | US-SUCCESSION-01 to -04, -07, US-SELF-06 |
| F29 | Server withholds deleted content; 30-day announced purge | D25 item 8 | Built: the server withholds deleted content (`20261126000000_rules_hardening.sql`); permanent delete is announced and waits 30 days when someone else is in the story, and is refused for one person when someone in it has died (`20261225010400_story_life.sql`) | US-DELETE-07, -09, -14, US-HOME-09, US-VERSION-08, US-MEMORIAL-06 |
| F30 | Names follow access | D25 item 9 | Built differently: labels end with the access they were set under (`20261126000000_rules_hardening.sql`); names are nicknames instead of following access (owner input 2026-11-26, `20261126030000_names_are_nicknames.sql`) | US-PRIVACY-09, -10 |
| F31 | "Passed away" marker; remembered profiles cannot be claimed | D25 item 10 | Built (2026-12-12: owner-only marker, claim blocked; the year they died is optional) | US-MEMORIAL-01, -03 to -06 |
| F32 | Errors that do not reveal existence | C, D | Built | US-PRIVACY-01, -02 |
| F33 | Tables unreachable; API-only surface | C, A | Built | US-PRIVACY-04, -05, -06, US-AUTH-04 |
| F34 | Audit trail | C, A, X | Built (write only) | US-OPS-01, -02, US-DELETE-12 |
| F35 | Swappable host behind one contract | C, A | Built | US-OPS-06 |
| F36 | Invitations | R (slice 3), D | Partly built: single-story links with a short code, typed also before signing in, kept through sign-up, listed and cancellable; helping and handing over are offers to an email; what an invitee sees before joining open | US-INVITE-01 to -07 |
| F37 | Connections; mention another user's claimed profile | D (known gap) | Partly built: connect on invite acceptance, mention a connection (ACT-10); a list of connections and ending one are not | US-CONNECT-01 to -05 |
| F38 | Tag consent: approval, hiding, "this is about me" | P, D (open f) | Partly built: keep a story off my page (2026-12-12); the rest planned / open | US-CONSENT-01 to -07 |
| F39 | Abuse reporting, moderation | R, D | Planned / open | US-MOD-01 to -07 |
| F40 | Photos; private media by signed URL | P, A, R | Built 2026-12-25, without signed URLs: the server checks every open (`20261225020000_photos.sql`) | US-MEDIA-01 to -04, US-DELETE-13, US-SELF-04 |
| F41 | Audio and transcription | P | Planned | US-MEDIA-05, -06 |
| F42 | Export in portable formats | P, A, R | Partly built: a person's book as a PDF, with photos; a copy of everything you can read as one file (2026-12-25). Regular copies and import planned | US-EXPORT-01 to -04, -06 to -08 |
| F43 | Backups, restore drills, retention honesty | A, R, D (open g) | Planned / open | US-EXPORT-05, US-DELETE-08, US-OPS-05 |
| F44 | Feed directions A, B, C | G | Planned | US-HOME-02, -06 to -08 |
| F45 | People-first Home; faces row | H | Planned | US-HOME-02 |
| F46 | Question of the week; write the answer; text the question | G, H | Built 2026-12-25; answering without an account, own questions and questions about friends are not | US-PROMPT-01 to -05 |
| F47 | "This month in <year>"; on this day | G, H | Built 2026-12-25 (`20261225030000_returning.sql`) | US-RESURF-01 to -04 |
| F48 | Finite "new since" list | H | Planned; the list has a clear end | US-HOME-03 |
| F49 | Names instead of counts; "remember this" | G, H | Planned | US-REACT-01 to -03 |
| F50 | Differing memory inline; "Add your memory" | G, H | Built: "Add your memory", seen by the original's people and shown under the story; telling the author is planned | US-MEMORY-01 to -04, -07 |
| F51 | Every card shows who can see it | H | Built 2026-12-25 | US-HOME-04 |
| F52 | First-week state; invite one person who was there | H | Partly built: a starting question and one next step; naming someone to invite is planned | US-HOME-05, US-INVITE-01 |
| F53 | Audience picker: story only, circles, specific people; reach sentence | G | Partly built: the teller's side shares a story with an account by email or a link; anyone in it can narrow (`20261126010000_teller_names_and_readers.sql`); the reach is said before and after saving (2026-12-25); choosing it before saving, and circles, planned | US-AUD-02, -03, -07, -08, -10, -13, US-COMPOSE-07 |
| F54 | Circles: private, hold people not logins | G | Planned | US-AUD-05, -06, -12 |
| F55 | "Show in feeds" toggle | G | Planned | US-AUD-11 |
| F56 | Per-viewer controls: hide from my feed; fewer from a person | G | Planned | US-FEEDCTL-01, -02 |
| F57 | Bylines: "about" and "written down by" | G | Built 2026-12-25; on a memory's card and in a book since 2026-12-26 | US-HOME-07, US-MOD-05 |
| F58 | Calm design, no dark patterns, accessibility | P | Partly built: large text, VoiceOver names, targets and contrast; no notifications at all. Not proven on a real iPhone | US-A11Y-01 to -03, -09, US-NOTIF-01, -03 |
| F59 | Validation metrics | P | Planned | US-SUSTAIN-05 |
| F60 | Cost monitoring; no paid services without approval | A, CLAUDE.md | Planned | US-OPS-04 |
| F61 | No "forever" claim | CLAUDE.md, A | Rule | US-EXPORT-08 |
| F62 | Minors, memorial verification, contested claims | P (owner questions) | Open | US-MINOR-01 to -03, US-MEMORIAL-02, US-CLAIM-09 |
| F63 | Paid storage limits, subscriptions | P | Open | US-SUSTAIN-01 to -04 |
| F64 | Start a story from a person's page | U | Built | US-COMPOSE-06 |
| F65 | Error kinds including `network` | C | Built | US-OFFLINE-01, US-A11Y-09 |
| F66 | Ask the owner for a person: "this is me" or "let me help"; the owner approves or declines | D (2026-11-26) | Built (`20261126020000_offers_and_requests.sql`) | US-MANAGE-01, US-CLAIM-07, US-PRIVACY-01 |

## 9. Gaps in each direction

### 9.1 Features in the sources that had no story after pass 1

Each now has one. They are listed because they were easy to miss, and are likely to be missed in tests as well.

- Private relationship labels and their per-viewer effect on story people (US-GHOST-04, US-MENTION-03).
- Telling a story as a managed profile, and the "written down by" byline (US-COMPOSE-03, US-HOME-07).
- The two-person filter `withProfileId` (US-BIO-02).
- `canOpen` on story people (US-CONNECT-06).
- `completeOnboarding` being safe to call twice (US-AUTH-02).
- `restoredFromNumber` in history (US-VERSION-04).
- Page-size clamping and the exactly-full last page (US-HOME-01).
- The audit trail outliving a purge (US-DELETE-12).
- "Show in feeds" as separate from audience (US-AUD-11).
- "Circles hold people, not logins" (US-AUD-06).
- The inheritance preview and the owned / managed split (US-SELF-05, -06).
- Token storage and Sign in with Apple, mentioned once each in the decisions log (US-AUTH-05, -07).
- Validation metrics from `docs/product.md` (US-SUSTAIN-05).

### 9.2 Features in the sources that still have no adequate story

- **History pagination.** `storyHistory` returns every version in one response (noted by the e2e suite). No story here; it becomes one when a story with hundreds of versions is plausible.
- **Rate limiting of sign-in codes.** The message exists in `src/api/supabase.ts`; the limit is auth-provider configuration. Covered only by a note under US-AUTH-01, because exercising it burns the test suite's code budget.
- **Feed direction choice.** The designs offer three feeds (A journal, B social cards, C people first). Stories are written for C plus the agreed Home direction. A and B have stories only where they overlap (bylines, circle filter chips).
- **`canvas.json` and the design canvas itself.** Not product features.

### 9.3 Stories with no feature in any source (proposed here)

*Written 2026-11-25. Since built, in full or in part: 1, 6 (the name, not the email), 10 (first contact), 12, 13 (drafts), 14 (except import), 15 (the warning, while writing) and 17 (dictation).*

These are the stories no doc, decision or design asks for. The most important are first. A script comparing every story ID against the table in section 8 leaves 49 stories with no feature row; all are New or Open question. The headings below group the most important; the rest are refinements of planned features (for example US-MEMORY-04 to -06 on added memories, US-REACT-04 and -05, US-AUD-09, US-VERSION-09 and -10, US-MEDIA-07, US-MEMORIAL-06, US-SUCCESSION-09, US-OPS-03).

1. A read-only reader role (US-AUD-04). Every audience and circle design assumes it; nothing defines it.
2. Who can read a story after its audience is gone (US-AUD-14) and how a descendant gets in (US-BIO-06).
3. Stories outliving their author's account (US-BIO-08).
4. Context notes for future readers (US-BIO-04) and keeping the prompt with the answer (US-PROMPT-09).
5. Curating what belongs on a timeline (US-BIO-07).
6. Changing an account's email or display name (US-AUTH-06, US-SELF-03). The email can't be changed yet.
7. Questions about friends, not only elders (US-PROMPT-08).
8. A connection having no power over a profile, and seeing my profile as a connection does (US-CONNECT-03, -05).
9. Block (US-MOD-03), and a ghost made to mock someone (US-MOD-04).
10. A route for a person with no account to object (US-CONSENT-06) and honest first contact (US-CONSENT-05).
11. The whole notification catalogue (US-NOTIF-01 to -06). The designs show none.
12. Stopping resurfacing for a person (US-RESURF-04) and precision-aware headings (US-RESURF-02).
13. Draft survival and offline writing (US-OFFLINE-02 to -05).
14. Export before losing access, per-person export, import (US-EXPORT-03, -04, -07).
15. Duplicate warning at creation (US-PEOPLE-04) and removing an empty ghost (US-GHOST-06).
16. Relations between profiles (US-PEOPLE-07), decade browsing (US-BIO-05), seasons (US-DATE-08).
17. Elder-friendly paths: dictation, a simple view, other languages (US-A11Y-05, -06, -08).
18. Shutdown commitment (US-EXPORT-08) and measuring the thesis itself (US-SUSTAIN-05).

### 9.4 Points the 2026-11-25 decisions leave unstated

*Answered since: item 8 twice (the other side can't restore while it waits; its people see who was in a deleted story, not who told it), item 9 (the id is sent and opens nothing), and the first half of item 10 (the owner can remove the marker).*

Found while turning the ten decisions into criteria. Each is small, and each blocks a test.

- Item 2: a story whose only two people are the claimant's old self profile and the claimed profile would, after the merge, involve one person (US-CLAIM-08).
- Item 2 and 3 together: a wrong claim cannot be handed back, because the claimed profile is now a linked self profile (US-CLAIM-09).
- Item 6: what a notified person can do during the 30-day stewardship notice, and what happens with two requesters (US-SUCCESSION-05).
- Item 6: what happens to stories involving an unstewarded profile that is deleted at 12 months (US-SUCCESSION-08).
- Item 6 and 7: an owner who goes inactive without a successor is covered by neither (US-SUCCESSION-09).
- Item 3 and 7: whether a voluntary "hand everything to my successor now" includes the self profile (US-SUCCESSION-02).
- Item 8: whether the other side restoring a story during the 30 days cancels the purge; if it does, restore is the veto the decision rules out (US-DELETE-09).
- Item 8: what a tombstone still shows to owners and managers so they can recognise the story (US-DELETE-14).
- Item 9: whether a reader who cannot open a profile still receives its id (US-PRIVACY-09).
- Item 10: whether the marker can be removed, and how it applies to a claimed profile (US-MEMORIAL-02).

## 10. What changed between passes

The first two passes were done as lists in planning before the file was drafted; the lists themselves were not kept, so what follows is a summary of what each pass added, not a diff. The last cross-check in pass 2 and the revision after the decisions were done against the written file.

**Pass 1: actors and loops to stories.** Wrote stories outward from the eight lifecycle loops. Result: strong on composing, ghosts, managers, deletion and the Home direction. Weak on anything that only shows up in the code.

**Pass 2: independent feature list, cross-checked both ways.** Built the feature table in section 8 from the contract, migrations, docs and designs without looking at the stories, then matched.
- Added the stories listed in 9.1.
- Reading the SQL line by line produced section 7. Items 1, 2, 3, 5, 6, 7, 9 and 11 each created or reshaped a story: US-SELF-08, US-CLAIM-06 to -08, US-VERSION-11 and -12, US-DELETE-14 and -15, US-SUCCESSION-06.
- Split several stories into a Built half and a Planned half so that tests can pin today's behaviour (for example US-MENTION-06 against US-VERSION-11, US-DELETE-03 against US-DELETE-09, US-AUD-01 against US-AUD-04).
- Moved the reactions stories from the first-round designs ("3 remember", "Sam and 2 others") to names only, as agreed for Home, and recorded the conflict in US-REACT-02.
- A script then checked every story ID against the feature table. It found ten Built or Planned stories with no feature row (for example US-MENTION-06, US-PRIVACY-05, US-AUD-02, US-DELETE-13); the table was corrected. It also confirmed that every ID referenced anywhere in this file exists.
- Research (section 12) changed three things: it made "text the question, no link" (US-PROMPT-03) and "answer without an account" (US-PROMPT-06) distinct stories; it turned the shutdown case into a story with a notice period (US-EXPORT-08); and it showed that the comparable prompt service charges for the archive product, which reshaped tension 3 and US-SUSTAIN-01.

**Pass 3: the sceptic's pass.** Asked which stories the thesis needs most and which were missing for it to be true. See the list below. Added: the reader role as a story of its own (US-AUD-04); audience after death (US-AUD-14); the descendant (US-BIO-06); stories outliving accounts (US-BIO-08); context notes (US-BIO-04); timeline curation (US-BIO-07); prompts about friends (US-PROMPT-08); measuring the thesis (US-SUSTAIN-05); "what is never behind a paywall" (US-SUSTAIN-01); extra protection for the record of the dead (US-MEMORIAL-06).

**Revision after the 2026-11-25 decisions.** The owner delegated ten decisions while this was being written. Stories that had been Open questions or New became Planned with the decided rule as criteria: US-SELF-07, US-SELF-08, US-CLAIM-08, US-DELETE-09, US-MEMORIAL-01, US-SUCCESSION-04 to -07, US-PRIVACY-03, US-INVITE-05. New Planned stories were added for rules that had none: US-VERSION-11, US-VERSION-12, US-DELETE-14, US-DELETE-15, US-PRIVACY-09, US-PRIVACY-10, US-SUCCESSION-08. Three questions were narrowed instead of closed, because the decisions do not reach them: US-CLAIM-09, US-MEMORIAL-02, US-SUCCESSION-09. Section 9.4 lists what the decisions leave unstated.

### The stories the thesis depends on most

In order. If one of these is not true, "social use sustains the archive" does not hold.

1. **US-CONNECT-01 and -02.** Friends with accounts can be mentioned. Without this there is no social use to sustain anything.
2. **US-AUD-04.** A reader who cannot delete. Without it, every share is a grant of destructive power and people will not share.
3. **US-MENTION-04 and US-BIO-03.** A casual story lands on the subject's timeline next to everyone else's. This is the actual mechanism by which social feeds the archive, and it is built.
4. **US-AUD-14 and US-BIO-06.** Someone can still read it when the first audience is gone. Without this the archive is sixty years of unreadable private posts.
5. **US-SUCCESSION-03 to -06 and US-SELF-07.** Stewardship passes on and no profile is orphaned. Decided on 2026-11-25; only closing an account is built.
6. **US-EXPORT-01 and -08.** The family holds a copy. This is the only durability that does not depend on the company.
7. **US-PROMPT-01 and -08, US-HOME-03, US-RESURF-01.** A weekly reason to open that ends: one question, a finite list, one old story. This is what has to carry retention without dark patterns, and it is unproven.
8. **US-CLAIM-07 and -11, US-CONSENT-02.** The subject arrives, owns their profile and has a say. Without this the social side produces resentment, not biography.
9. **US-BIO-04 and -07.** Context and curation, so that a joke from 2026 is legible and wanted in 2086.
10. **US-SUSTAIN-01 and -05.** Reading and export are never paywalled, and the thesis is measured. Otherwise the economic half of the claim is an assumption.

### What is still missing for the thesis to be true

- No story yet makes money. Every sustainability story is an open question. The thesis says social use sustains the archive economically; nothing in the catalogue shows how.
- No evidence yet that one question a week and a finite list bring a 25-year-old back. US-PROMPT-08 is a guess.
- Permanent delete by one side (decided) and the survival of the dead person's record (US-MEMORIAL-06) pull against each other. The decision favours consent. The archive pays for it.
- Private circles (designs) and an archive readable by descendants cannot both be the default. US-AUD-14 must choose.

## 11. Top decisions the owner must make

*Written 2026-11-25. Answered since, at least for now: 1 (by invitation only), 3 (yes; private by default; the teller's side widens), and the format half of 7 (one web page). What is waiting on the owner today is listed in `docs/decisions.md`, 2026-12-26.*

Ranked by how much else waits on them. The ten decisions of 2026-11-25 are treated as made and are not repeated here.

1. **How do two people with accounts connect, and what may a connection do?** (US-CONNECT-01 to -04.) Options: mutual connection by invitation only; connection implied by sharing a story; one-way "may mention me" permission. Nothing social can be built before this.
2. **What happens when a claimed profile is mentioned: approve first or object afterwards?** (US-CONSENT-02.) Listed as still open on 2026-11-25. It decides whether tagging feels safe to the person tagged or easy for the person writing.
3. **Is there a read-only reader, and what is the default audience?** (US-AUD-04, -10, -09.) Including who may change a story's audience: the writer only, or anyone in it.
4. **Who can read a story after its author and audience are gone?** (US-AUD-14, US-BIO-06.) Options run from "only successors of the profiles involved" to "opens to the family after N years". This is the decision the archive half of the thesis rests on, and it is hard to change once stories exist under one rule.
5. **Minors.** (US-MINOR-01, -02.) Minimum account age, and whether parents may keep profiles of their children. Listed as still open. Has legal weight; take advice.
6. **What is never behind a paywall, and what could be paid for?** (US-SUSTAIN-01 to -03.) Listed as still open. At least decide the floor (read, export, delete) before any tier is designed.
7. **What does the service promise if it ends, and in what format is the export?** (US-EXPORT-02, -08.) Notice period, open format, importer.
8. **Backups and permanent delete: what is the user told?** (US-DELETE-08.) Listed as still open. Needs a stated window.
9. **Comments or no comments, and what the social side is allowed to become.** (US-REACT-05, US-MEMORY-04, -05.) "Add your memory" as the only written response keeps the product distinct; comments make it familiar.
10. **Are circles live lists or snapshots?** (US-AUD-12.) Decides what adding or removing a person does to every past story.
11. **Merging the same person across two owners, and curation of a timeline.** (US-PEOPLE-06, US-BIO-07.) One biography per person needs the first; a biography the subject is comfortable with needs the second.
12. **What the operator may see, and how reports are kept from being a weapon.** (US-OPS-03, US-MOD-02, -06, US-CONSENT-06.) Including the route for a person with no account to object.

Smaller points the 2026-11-25 decisions leave unstated are in section 9.4. They need answers before those stories are built, but none is a product direction.

## 12. Research notes

Brief, and only to sharpen stories. No text is copied. Fetched 2026-11-25.

- **Weekly prompts as the product.** Storyworth sends one question a week, takes answers by web, email or phone recording, and charges a yearly fee that ends in a printed book. The paid thing is the archive artefact; there is no social feed. This shaped US-PROMPT-01, -03, -06, US-A11Y-08 and US-SUSTAIN-02. <https://en.wikipedia.org/wiki/Storyworth>
- **Inactive accounts.** Google's Inactive Account Manager lets the account holder choose the waiting period and up to ten contacts, each of whom may be given chosen data; separately Google may delete an account left unused for two years. This shaped US-SUCCESSION-03 and the notices before transfer. <https://support.google.com/accounts/answer/3036546?hl=en>
- **Legacy contacts.** Facebook's legacy contact can pin a post, change the picture and, if allowed in advance, download an archive, but cannot sign in as the person or read their messages; the alternative is deletion on death. This supports "profiles are inherited, accounts never are" (US-SUCCESSION-01, US-MEMORIAL-05). <https://about.fb.com/news/2015/02/adding-a-legacy-contact/>
- **Proof of death and time limits.** Apple asks a legacy contact for an access key and a death certificate, limits access to three years and then deletes the account. Stories has decided on no document check and a 90-day cancel window; US-SUCCESSION-04 notes that the consequence of a false report is unstated. <https://support.apple.com/en-ca/102678>
- **A small-circle social app ending.** Path capped friends at 50, later 150, was sold, and closed in 2018 about a month after the announcement, with a data download available until the last day. This shaped tension 2 and US-EXPORT-08. <https://techcrunch.com/2018/09/17/rip-path/>
- **Could not read:** WikiTree's help page on profiles of living people (<https://www.wikitree.com/wiki/Help:Living_People>) was blocked by the fetch tool. The 2026-11-25 decisions cite WikiTree, FamilySearch and Find a Grave; I did not verify those citations.

## 13. For the test agent

The stories that were Built on 2026-12-12, in catalogue order, with the rows that have changed since corrected. For stories built later, `tests/e2e/coverage.md` and the test names are the list. "Provisional" is the ID the e2e tests used for the same behaviour before they were renamed.

**Renamed 2026-12-12.** Every test in `tests/e2e` is now named with the catalogue ID of the story it checks, and keeps its provisional ID for one release as a suffix written without the `US-` prefix, for example `US-AUTH-01: a wrong code is refused and signs nobody in (was AUTH-02)`. Several tests share one catalogue ID instead of taking a letter, so that tools that match `US-AREA-NN` find them. `tests/e2e/coverage.md` (generated from the test names, with a Was column) is the current map and wins where it differs from the table below; `.claude/skills/audit-functionality/trace.sh` reports no ORPHAN. The handover tests (provisional OFFER and REQ) map to US-INVITE-05, US-CLAIM-01, -06, -07, -08, US-MANAGE-01 and US-PRIVACY-01; the reader tests (SHARE, TELLER) to US-AUD-03, -04, -08, -09, US-DELETE-07, US-MENTION-03 and US-GHOST-04. The provisional todo OWN-07 was removed: offers and requests now link "this is me" (section 7, item 2).

**Renaming warning (historical).** The provisional IDs and the catalogue IDs share prefixes with different meanings (provisional `US-AUTH-02` is the wrong-code test; catalogue `US-AUTH-02` is onboarding). A direct find-and-replace will collide. Rename in two steps through a temporary prefix (for example `US-AUTH-02` → `TMP-AUTH-02` → final), or rename the provisional areas `STORY`, `FEED`, `VER`, `DEL`, `REM`, `MGR`, `OWN`, `ISO`, `AUDIT` first, since those prefixes do not exist in the catalogue.

One catalogue story often covers several provisional tests. Suggested form for test names: catalogue ID plus a letter, for example `US-AUTH-01a`, `US-AUTH-01b`.

Cast: Alex owns Dad, Grandma, Ray. Sam manages Dad. Robin is unrelated. Error kinds are `ApiError.kind`.

| ID | Contract function | Key assertions | Negative cases | Provisional |
|---|---|---|---|---|
| US-AUTH-01 | `sendCode`, `verifyCode` | Code is 6 digits; verify gives non-null `currentUserId`; same email later gives same account id | Wrong code → `invalid`, no session; code for another email fails; a used code fails | AUTH-01, -02, -03, -09 |
| US-AUTH-02 | `me`, `completeOnboarding` | `me()` null before; after: displayName, email, selfProfileId; one profile, `isSelf`, owner, not ghost; second call changes nothing | Blank display or full name → `invalid`; other calls before onboarding → `forbidden` | AUTH-04, -05, -06, -07 |
| US-AUTH-03 | `signOut`, `currentUserId`, `onChange` | Listener gets null; `currentUserId` null | Calls after sign-out fail; unsubscribed listener not called | AUTH-08 |
| US-AUTH-04 | all | Every function fails with no session | Same failure for real and random ids; record the kind (section 7, item 10) | AUTH-10, -11 |
| US-SELF-01 | `me`, `getProfile` | Self profile: `isSelf`, not ghost, owner is me, no managers | Robin → `not_found` | SELF-01, -03 |
| US-SELF-02 | `updateProfile` | Name and bio change; account `displayName` does not | Blank name, name > 80, bio > 500 → `invalid` | SELF-02 |
| US-SELF-05 | `listProfiles` | `role` owner or manager per item; ghosts flagged | Unshared profiles absent | PEOPLE-02 |
| US-GHOST-01 | `createProfile` | Returns id; ghost, owner is creator, `storyCount` 0, label set | Blank name, name > 80, label > 40, bio > 500 → `invalid` | GHOST-01, -02 |
| US-GHOST-02 | `getProfile`, `listProfiles` | — | Robin → `not_found`, same message as random id; absent from others' lists | ISO-02, -03 |
| US-GHOST-03 | `updateProfile` | Manager's edit visible to owner | Robin → `forbidden`, same for random id; manager of Dad cannot edit Grandma | GHOST-03, -06 |
| US-GHOST-04 | `setLabel` | Per-account label; affects `people[].displayName`; empty clears | Label > 40 → `invalid`; Robin → `forbidden`; my label never in others' responses | GHOST-04, -07 |
| US-PEOPLE-01 | `listProfiles` | Self first; rest by label, else name | Nothing outside own grants | PEOPLE-01 |
| US-PEOPLE-02 | `listProfiles` + app filter | UI only: matches name or label | Never shows a profile outside the list | PEOPLE-04 (todo) |
| US-PEOPLE-03 | `listProfiles`, `getProfile` | `storyCount` = stories told or mentioned | Record: includes deleted | PEOPLE-03, -06 (todo) |
| US-BIO-01 | `listStories` | `profileId` + `occurred` asc gives life order; told and mentioned both included | Robin → `not_found`, same as random id | FEED-02, -04, -07 |
| US-BIO-02 | `listStories` | `withProfileId` narrows to stories with both | Never widens what caller can see | FEED-03 |
| US-BIO-03 | `listStories`, `getStory` | Stories by three tellers on one timeline; one `isTeller` each; `createdByName` is writer | — | FEED-02, STORY-05 |
| US-COMPOSE-01 | `createStory`, `getStory` | v1, not deleted, `createdByMe`, people = teller + mentioned | Robin → `not_found` | STORY-01 |
| US-COMPOSE-02 | `createStory`, `editStory` | — | No mention → `invalid`; only self-mention → `invalid`; edit removing last other → `invalid`, no version added | MENTION-01, VER-04 |
| US-COMPOSE-03 | `createStory` | Teller = managed ghost; `createdByName` = writer; manager can do it too | Teller not managed → `forbidden` | STORY-02, -04 |
| US-COMPOSE-04 | `createStory`, `editStory` | Empty title accepted; body of only a mention accepted | Title > 120, empty body, plain text > 20,000 → `invalid` | STORY-03 |
| US-COMPOSE-05 | `createStory` | Body + one mention, no title and no date, succeeds | — | STORY-03 |
| US-COMPOSE-06 | `createStory` + app | UI only: `about` pre-mentions; `teller` sets teller | Unmanaged id in link ignored | — |
| US-MENTION-01 | `createStory` | Token returned unchanged; repeated profile listed once; several people allowed | Malformed token is plain text and does not count | MENTION-03, -04, -05 |
| US-MENTION-02 | `createStory`, `editStory` | — | Mention without access → `forbidden`; same message for random id | MENTION-02 |
| US-MENTION-03 | `getStory` | Teller first; `canOpen` per reader; reader's own label used, else the page's name | `getProfile` of `canOpen: false` → `not_found`; writer's label never shown to others | STORY-06, MENTION-05 |
| US-MENTION-04 | `listStories` | Story on each involved profile's timeline; counts rise | — | FEED-02 |
| US-MENTION-05 | `createStory` | Teller = ghost, only mention = own profile, succeeds; `isSelf` true, `isTeller` false | — | — |
| US-MENTION-06 | `editStory` | Removed profile gone from `people` and its timeline | Its managers → `not_found` on story and history (to change: US-VERSION-11) | VER-06, -11 (todo) |
| US-DATE-01 | `createStory`, `editStory` | Day, month, year, decade, circa round-trip unchanged | A date without a year, unknown field → `invalid` | DATE-01, -02 |
| US-DATE-02 | `createStory` | Range accepted | End before start → `invalid` | DATE-03, -06 (todo) |
| US-DATE-03 | `createStory`, `editStory` | Today accepted | Future, year < 1000, month 13, day without month, 30 Feb → `invalid` | DATE-04, -05, -07 (todo) |
| US-DATE-04 | `listStories` | `occurred` order: decade at first year, missing month/day as first; `created` order independent | Unknown sort or direction → `invalid` | FEED-04, -09 |
| US-DATE-05 | `createStory`, app | No date is accepted and read back as none; the composer starts without one | — | DATE-08 |
| US-DATE-06 | `editStory`, `storyHistory` | Date-only change adds a version; both dates in history; sort position moves | — | VER-01, -02 |
| US-HOME-01 | `listStories` | Newest first; cursor pages with no repeat or gap; limit clamped 1 to 50, default 20; exactly-full page followed by empty page; deleted included with `isDeleted` | Robin's list empty | FEED-01, -05, -06, -08, -10, -11 |
| US-AUD-01 | `getStory`, `listStories`, `storyHistory` | Owner and managers of any involved profile can read | Robin → `not_found`; manager of Dad cannot see Grandma-only story | ISO-01, -05 |
| US-CONNECT-06 | `getStory` | Unmanaged person listed with `canOpen` false | `getProfile` and `listStories(profileId)` on them → `not_found` | STORY-06 |
| US-MANAGE-01 | `grantManager` | An offer; once Sam says yes, Sam in `managers`; Dad in Sam's list as manager; email match ignores case and spaces; several managers allowed | Unknown email → same answer as any; already helps → `invalid` | MGR-01, -02, -03 |
| US-MANAGE-02 | profile and story functions | Manager edits profile, labels, tells as, mentions, edits, deletes, reads history, restores, including older stories | Only within profiles they manage | MGR-04, GHOST-06 |
| US-MANAGE-03 | `grantManager`, `revokeManager`, `transferOwnership` | — | Manager: grant, transfer, revoke another → `forbidden` | MGR-05 |
| US-MANAGE-04 | `revokeManager` | Owner removes manager; manager removes self | Target owner → `forbidden`; target not a manager → `invalid`; Robin → `forbidden` | MGR-06, -07, -08 |
| US-MANAGE-05 | `revokeManager` then reads | Stories involving own profile stay | Profile → `not_found`; stories via that profile gone; mention or tell-as → `forbidden` | MGR-08, -09 |
| US-MANAGE-06 | `getProfile` | `owner`, `managers` in order added | Only id and displayName; no email | GHOST-05 |
| US-CLAIM-01 | `transferOwnership` | An offer, by account id or email; once accepted, one owner; promoted manager not also a manager | Non-owner → `forbidden`; to self → `invalid`; unknown email → same answer as any | OWN-01, -02, -06 |
| US-CLAIM-02 | `transferOwnership` then reads | Former owner keeps and can edit stories involving own profile; Dad shown `canOpen` false | Profile → `not_found`; cannot mention or tell as Dad; Dad-only stories → `not_found` | OWN-02, -04 |
| US-CLAIM-03 | `grantManager`, `transferOwnership` | New owner grants back; transfers back | After transfer back, interim owner has no access | OWN-05 |
| US-CLAIM-04 | `transferOwnership`, `listProfiles` | Other owned profiles unchanged | New owner cannot see them | OWN-03 |
| US-CLAIM-05 | `transferOwnership`, `getProfile` | Other managers remain | — | OWN-06 |
| US-CLAIM-10 | `getStory`, `storyHistory` | `createdByName` and v1 `editorName` stay the writer after handover; new owner's edit sets `lastEditorName` only | — | STORY-05 (part) |
| US-VERSION-01 | `editStory`, `getStory` | New body; `versionCount` +1; new `currentVersionId`; `createdAt` unchanged | Robin → `not_found` | VER-01 |
| US-VERSION-02 | `editStory` | — | Identical (after trim) → `invalid`, count unchanged | VER-03 |
| US-VERSION-03 | `storyHistory` | Newest first; kinds; editor names; deleted entry has nulls; someone added later gets only the versions from then on | Robin → `not_found` | VER-02 |
| US-VERSION-04 | `restoreVersion` | Adds version with `restoredFromNumber`; old versions remain | Same as current → `invalid`; deleted-kind → `invalid`; other story's version → `invalid`; Robin → `not_found` | VER-07, -08, -12 (todo) |
| US-VERSION-05 | `editStory` | Co-owner keeps existing teller and mentions; changing the teller needs a role on the current teller (MC-1, 2026-12-13) | Adds anyone, when not the teller's side or the writer → `forbidden`; teller to unmanaged → `forbidden` | VER-05 |
| US-VERSION-06 | `getStory` | `createdByMe`, `lastEditedByMe`, `lastEditorName` relative to reader | — | STORY-05 |
| US-VERSION-07 | `editStory` | Two editors, two consecutive versions, both restorable | — | VER-09, -10 (todo) |
| US-DELETE-01 | `deleteStory` | `isDeleted`; count +1; history newest is `deleted`; still listed to owners and managers | Robin → `not_found` | DEL-01 |
| US-DELETE-02 | `deleteStory`, `editStory`, `restoreVersion` | Restore clears `isDeleted` | Edit while deleted → `invalid`; delete twice → `invalid` | DEL-02, -03 |
| US-DELETE-03 | `purgeStory` | `canPurge` true only when deleted and two profiles; after purge, gone everywhere and counts drop, at once when nobody else looks after anyone in it, otherwise after 30 days (US-DELETE-09) | Not deleted → `invalid`; Robin → `not_found` | DEL-04, -05, -06 (todo) |
| US-DELETE-04 | `purgeStory` | Three profiles ever in it: `canPurge` false; restore still works; profiles counted, not accounts | Purge → `invalid` | REM-01, -02 (todo), -03 (todo) |
| US-DELETE-12 | `purgeStory` + database | Audit rows for created, edited, deleted, purged remain with actor and story id | No content for that story anywhere; no client read | AUDIT-01 |
| US-PRIVACY-01 | read and story-write functions | — | Real and random ids give same `not_found` kind and message, for stories and profiles, including deleted stories | ISO-03, -06 |
| US-PRIVACY-02 | profile-write functions, `createStory` | — | Real and random ids give same `forbidden` kind and message; nothing changes | ISO-04 |
| US-PRIVACY-04 | schema | — | Signed-in or not: no `app` table read or write; no `app.*` helper callable | AUTH-11 |
| US-PRIVACY-05 | `getProfile`, `getStory`, `storyHistory`, `me` | `me()` has own email | No other response contains any email the caller didn't type into an offer | — |
| US-PRIVACY-06 | contract | Set of `api.*` functions equals documented list | No function searches profiles or accounts | — |
| US-PRIVACY-07 | `setLabel`, `getProfile`, `getStory` | — | My label absent from every other account's responses, including a later owner's | GHOST-07 |
| US-PRIVACY-08 | `revokeManager`, `transferOwnership`, `editStory` | — | Next call after loss of access: `not_found`, absent from lists | MGR-08, OWN-02, VER-06 |
| US-A11Y-09 | all | Every refusal carries a sentence a person can act on | No internal codes or SQL in messages | A11Y-01 |
| US-OFFLINE-01 | `toApiError` | Unreachable → `network` with fixed message; unrecognised → `unknown` with generic message | No internal detail | — |
| US-OFFLINE-06 | `createStory`, also for a memory | Same key and words twice → one story, one version; changed words → one more version | Another account's same key → its own story; a repeat makes `editStory`'s checks | pgTAP `save_once` |
| US-OPS-01 | all mutating functions + database | One audit row per successful change, with actor and target | Refused calls write none; no story text | AUDIT-01, -02 |
| US-OPS-06 | contract | Suite passes against any implementation of `StoriesApi` | — | — |

### Provisional tests with no Built story of their own

| Provisional | Where it belongs in the catalogue |
|---|---|
| GHOST-08 (a person added while writing can be mentioned straight away) | The API half of US-GHOST-05; test as `createProfile` followed by `createStory`. |
| AUTH-12, OWN-10, DATE-07, STORY-07, DATE-06 (todos) | Section 7, items 8, 17 and 18. Validation gaps; no story. |
| AUTH-13 (todo) | Note under US-AUTH-01 and section 9.2. |
| AUTH-14 (todo) | US-SELF-03, US-AUTH-06. |
| AUTH-15 (todo) | US-SUCCESSION-06, US-SELF-07. |
| PEOPLE-05 (todo) | US-PEOPLE-08. |
| GHOST-09 (todo) | US-GHOST-06, US-PEOPLE-05. |
| FEED-12 (todo) | US-DELETE-14, US-HOME-09. |
| FEED-13 (todo) | US-BIO-02, negative case. |
| VER-13 (todo) | Section 9.2, history pagination. |
| DEL-07 (todo) | US-DELETE-14. |
| OWN-07, -08, -09 (todos) | US-CLAIM-07 and -08; US-SELF-08; US-CLAIM-06 and US-MANAGE-08. |
| MGR-10, -11 (todos) | US-INVITE-05 and US-PRIVACY-03; US-NOTIF-02. |
| AUDIT-03, -04 (todos) | US-OPS-02. |
| ISO-07, -08 (todos) | US-PRIVACY-10; US-PRIVACY-09. |

### Planned stories from the 2026-11-25 decisions, ready to be written as `it.todo`

*Built since: US-MANAGE-08, US-CLAIM-06, US-INVITE-05, US-CLAIM-07, US-SELF-08, US-DELETE-15, US-VERSION-12, US-SELF-07, US-DELETE-14, US-DELETE-09, US-PRIVACY-10 and US-MEMORIAL-01; US-PRIVACY-09 was replaced by nicknames. The list is left as written.*

US-MANAGE-08, US-CLAIM-06, US-INVITE-05 (item 1); US-CLAIM-07, US-CLAIM-08 (item 2); US-SELF-08 (item 3); US-DELETE-15 (item 4); US-VERSION-11, US-VERSION-12 (item 5); US-SELF-07, US-SUCCESSION-05, -06, -08 (item 6); US-SUCCESSION-01, -03, -04, -07 (item 7); US-DELETE-14, US-DELETE-09 (item 8); US-PRIVACY-09, US-PRIVACY-10 (item 9); US-MEMORIAL-01 (item 10). When these are built, the Built stories they replace must change with them: US-MANAGE-01, US-CLAIM-01, US-MENTION-06, US-MENTION-03, US-DELETE-03, US-DELETE-01 and US-HOME-01 (deleted content in lists), and US-VERSION-04.

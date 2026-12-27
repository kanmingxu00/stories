# Round 5 build plan

Base: `main` @ 652007d. Four waves, 17 batches. Written from the four specs in this folder (edited so they agree), the 43 confirmed findings, and the last SQL definitions by filename order. Nothing here has been built.

- Specs: `spec-writing.md` (W), `spec-reading.md` (R), `spec-photos.md` (P), `spec-returning.md` (T), all in `docs/design/round-5/`.
- Last definitions of the functions this plan replaces, dumped from the live local database: `plan-defs.sql` (same folder). `defs.sql` is the spec authors' larger dump.

| Wave | What users get | Batches |
|---|---|---|
| 1 Safe | No silent loss of access control or of a story being typed | 1A identity and saving · 1B sharing follows the person · 1C a story's life · 1D client foundation · 1E design system |
| 2 Calm | The new Write, story page, person page, Home, You | 2A photo engine · 2B writing and drafts · 2C story page and share sheet · 2D person page and settings · 2E Home, You, Search, Waiting |
| 3 Rich | Photos everywhere, a reason to come back, a copy to keep | 3A photos when reading, faces · 3B photos when writing · 3C Home card, quiet, name · 3D save a copy, book with photos · 3E Maestro catches up with wave 2 |
| 4 Proven | Evidence and docs | 4A Maestro and screens for wave 3 · 4B docs, ledger, leftovers |


## Owner answers (2026-12-25), which override the text below where they differ
1. **Only the teller's side, or the account that wrote the story, may add a person to it** (edit and restore), including pages the editor looks after and the editor's own page. Everyone else in the story can still edit its words and remove mentions as today. (1B item 6; 1C updates `docs/permissions.md`; 2B hides adding in edit for anyone else.)
2. Erasing a whole page keeps today's rule. Asking to look after a living person's page stays, with the second question before yes.
3. Save a copy is one HTML file and may include stories shared with you; the screen says a saved copy can't be taken back.
4. Database work is tested in a throwaway database: `supabase/scripts/pgtest.sh <name> <worktree> [test files]`.

---

## 0. Rules for every batch

1. **Files.** Touch only the files listed for your batch. If you need another, stop and say so in the PR. New files are fine if no other batch in the wave lists them.
2. **SQL.** Copy the last definition by filename order *at build time*, change only what is asked, and say in the header what you copied. `SECURITY DEFINER`, `search_path = ''`, explicit revoke and grant. Never edit an applied migration. When changing a signature or return type, drop the old function first.
3. **Do not test on the shared local stacks.** `supabase_db_stories` and `supabase_db_stories_e2e` are shared by every worktree, so two batches applying migrations there would break each other. SQL batches use a throwaway container of the same image with no network, as in `pt/run.sh`, `pt/tap.sh` and `pt/stand.sql` (change the container name; the expected image is the one `supabase_db_stories` runs). Remove it afterwards. The integrator runs `db:reset`, `test:db`, `test:e2e`, `e2e:api`, `e2e` and `screens`, one at a time, at the wave gate.
4. **Stale tests.** A test file belongs to one batch per wave. If your change makes an assertion in someone else's test file wrong, write the replacement in your own test file and list the stale `it(...)` titles in the PR. The integrator removes those titles at the merge, before the gate. Beware negative queries on old wording: they pass without testing anything.
5. **Docs.** `docs/user-stories.md` is edited by 1A only in wave 1; `docs/decisions.md`, `docs/permissions.md` by 1C only in wave 1; after that by 4B only. `tests/e2e/coverage.md` is generated: run `./e2e/scripts/trace.sh --write` locally to check, don't commit it; the integrator does.
6. **Maestro.** Nobody edits `e2e/flows/` or `e2e/scripts/screens.sh` in waves 1 and 2, except that 1E may change `common/` lines for the sign-in screen labels. So the simulator flows are **expected to fail between the wave 2 merge and batch 3E**. Keep every existing `testID` unless the spec removes it, and list changed ones in the PR.
7. Commit, PR and test-title rules: CLAUDE.md, US-IDs first in test titles. All fixtures fictional.
8. No screen may say a story is seen by fewer people than the server allows, promise "forever", show counts as pressure, or mention backups.

### Wave gate (integrator, before the next wave branches)
Merge in batch order (A to E) → delete listed stale tests → `npm install` if `package.json` changed → `npm run check` → `db:reset`, `test:db` → `e2e:db`, `test:e2e`, `e2e:api` → `trace.sh --write` → review of every replaced SQL function: compare each with its previous definition and confirm only the intended lines changed. After waves 3 and 4 also `e2e`, `e2e:tour`, `screens`, and a look at the pictures.

### SQL ownership (no function is replaced twice in one wave)

| Function | W1 | W2 | W3 |
|---|---|---|---|
| `api.create_story`, `api.add_memory`, `app.saved_before` | 1A | 2A | |
| `app.my_email`, `app.current_account`, `app.live_offer_for_me`, `app.offer_json`, `api.complete_onboarding`, `api.accept_story_invite`, `api.accept_story_invite_code`, `app.validate_occurred` | 1A | | |
| `app.validate_draft`, `app.adopt_self`, `api.respond_offer`, `api.respond_request`, `app.story_access`, `app.story_shared_by`, `api.list_stories`, `api.search_stories`, `api.unshare_story`, `api.story_audience`, `app.memories_follow_their_audience` | 1B | | |
| `app.erase_page_now` | 1B | 2A | |
| `app.story_json`, `api.story_history`, `api.restore_version` | 1C | 2A | |
| `api.purge_story`, `api.waiting` | 1C | | |
| `api.edit_story`, `app.profile_json` | | 2A | |
| new functions only | | | 3C |

Migration order: `20261225010100_save_once`, `010200_identity_and_invites`, `010300_sharing_follows_the_person`, `010400_story_life`, `020000_photos`, `030000_returning`.

---

## 1. The contract between wave 1's server and client batches

1D writes these types and calls; 1A, 1B and 1C return exactly this JSON. Every new field is optional in TypeScript so existing fixtures compile.

```ts
// StoryBase (1C)
seenBy?: SeenBy | null;                              // R 2.1, 8.1
purgeBlocked?: 'people' | 'remembered' | null;       // deleted stories, for someone who may change it; else null
purgeWaits?: boolean;                                // erasing would take 30 days: someone else looks after a person in it
erasesAt?: string | null;                            // set while a permanent delete is waiting; null for readers
erasesByMe?: boolean;
// Waiting (1C)
goingStories?: { storyId: string; title: string; about: string; byName: string; erasesAt: string }[];
// IncomingOffer (1A)
nameIsNickname?: boolean;                            // the page's name is only what the sender calls them
// StoryDraft (1A)
saveKey?: string;
// new
export type KnownPerson = { names: string[]; storyId: string; toldBy: string };   // no page id (A5, 2026-11-25)

purgeStory(id): Promise<{ erasesAt: string | null }>;          // purge_story now returns jsonb
cancelPurge(id): Promise<void>;                                // cancel_purge {p_story}
dismissStoryNotice(id): Promise<void>;                         // dismiss_story_notice {p_story}
searchStoriesPage(query, cursor?): Promise<Page<Story>>;       // search_stories_page {p_query,p_cursor,p_limit}
peopleInMyStories(): Promise<KnownPerson[]>;                   // people_in_my_stories {}
completeOnboarding(displayName, fullName?, claimOfferId?)      // unchanged; with a claim, fullName renames the page
```
`p_key` is sent only when `saveKey` is set, so the client works against the old server until 1A lands.

---

## Wave 1: safe

### 1A Identity, invites and saving (server)
**Findings:** SEC-1, NEW-3 (server), REL-6 (server), REL-7 / NEW-11 (server), REL-9.
**Migrations:** `20261225010100_save_once.sql`, `20261225010200_identity_and_invites.sql`.

*save_once*: W 4.1 as written.

*identity_and_invites*:
1. **SEC-1.** `enable_confirmations = true` under `[auth.email]` in both `config.toml` files. New `app.signed_in_by_code()`: true when the token has no `amr` claim, or one of its entries has method `otp`; a token whose `amr` lists only other methods (a password) is refused. Auth signs the token and always sets `amr`, so a caller can't leave it out; allowing "missing" keeps pgTAP fixtures valid. **First confirm on the e2e stack at the gate that a code sign-in really carries `otp`, also after a token refresh**; that is from knowledge of Auth, not a test. `app.current_account()` and `api.complete_onboarding` refuse otherwise with 42501 "Sign in with the code from your email." `app.my_email()` also needs `email_confirmed_at is not null` and `signed_in_by_code()`.
2. **`app.live_offer_for_me` must compare with `is distinct from`.** Today it is `o.to_email <> app.my_email()`. When `my_email()` is null that comparison is null, the check is skipped and *any* offer id is accepted. I ran this in a rolled-back transaction: an account that is closing declined an offer addressed to somebody else. With `my_email()` returning null for unconfirmed people, as the SEC-1 fix proposes, the same hole would let them *claim* any page whose offer id they know. This line and its tests are the most important in the batch.
3. **NEW-3.** `app.offer_json` adds `nameIsNickname`: the page's name equals `from_account`'s own label for it (ignoring case). In `complete_onboarding`'s claim branch, worked out **before** `give_profile` (which can delete that label): if `p_full_name` was given, the page takes it; else if the name is only the sender's nickname, the page takes the display name; else the page keeps its name. Audit `profile.updated`. The same rule for people who already have an account is in 1B.
4. **REL-7, NEW-11.** In both accept functions, before the "already used" refusal: if `accepted_by` is the caller **and** `app.story_access(me, story) is not null`, return the story id. In the code function this doesn't count as a failed try. Someone who was removed since still gets the neutral sentence.
5. **REL-9.** `app.validate_occurred` compares with `(now() at time zone 'Pacific/Kiritimati')::date` for start and end.

**Tests.** New `save_once.test.sql` (W section 6) and `identity.test.sql`: unconfirmed user sees no offer, can't claim one by id, can't decline one by id, can't onboard; password-only `amr` refused by `current_account`, `complete_onboarding`, `waiting`; closing account can't answer someone else's offer; repeat accept by link and by code, and after being removed; nickname rename and the three name cases; tomorrow relative to the same Kiritimati expression, the day after refused. Add `email_confirmed_at` to the `auth.users` fixtures of every existing pgTAP file **except** `permissions` and `authorship` (1C does those). `auth.e2e.ts`: a password sign-up gives no usable session, and a password set before confirming can't be used after a code sign-in.
**Files.** the two migrations; `supabase/config.toml`; `e2e/supabase/config.toml`; new `supabase/tests/database/{save_once,identity}.test.sql`; the 11 other existing pgTAP files; `tests/e2e/auth.e2e.ts`, `handover.e2e.ts`, `profiles.e2e.ts`; `docs/user-stories.md` (add US-OFFLINE-06, W section 6; US-DATE-03).

### 1B Sharing follows the person (server)
**Findings:** SEC-3 (blocking), SEC-4, SEC-2, NEW-3 (existing accounts), REL-11 (server), NEW-5 (server), SEC-8 (list part).
**Migration:** `20261225010300_sharing_follows_the_person.sql`.

1. `alter table app.story_audience add column if not exists account_id uuid references app.accounts (id) on delete cascade;` (1C's migration has the same line, so each branch stands alone). Meaning: null = the page and whoever looks after it, as today; set = only that account, through that page.
2. **Everyone who reads the table honours it**: a row counts for an account only if `account_id is null or account_id = that account`. Checked list of functions that mention the table: `story_access`, `story_shared_by`, `list_stories`, `search_stories`, `story_audience`, `unshare_story` (a reader may only leave a row that counts for them), `erase_page_now` ("someone else can still read it" and so on). `share_story` and the two accept functions need no change: they only add rows for a page its person calls their own, and stop early when that person can already read the story, so they never meet a bound row.
3. **SEC-3 and SEC-4 together.** `app.adopt_self` no longer copies shares or deletes the old page; drop and recreate it to return the old page's id. New `app.finish_adoption(account, old_page, page)`, called by `respond_offer` and `respond_request` **after** `give_profile`: insert the old page's rows on the new page with `account_id = account` (skip where the page is already an audience), **then** delete the old page's rows, then delete the old page if no story involves it. In that order: deleting first, or before ownership moves, makes the person's memories collapse to themselves alone (the verifier ran that).
4. Bound rows never pass to a new owner; they end when the account does. Finishing a closure must still never change who can read a memory (MD-1), and the cascade fires `memories_follow_their_audience`, so that trigger must return early while `app.finishing_closure` is on, as `memories_follow_access` does. Test it.
5. Clean-up: where one account's own page and another page it owns are both audiences of a story, and the second never belonged to anyone else, delete the second row. Stories already widened by past claims can't be told apart; say so in the header.
6. **SEC-2.** In `app.validate_draft`: when `p_prev_teller` is not null and the actor has no role on it, a mention not in `p_prev_people` that is allowed only by `is_connected_self` is refused with "Only whoever tells this story can add someone new to it." Covers restore. Pages the editor looks after stay allowed (docs/permissions.md); see "Needs the owner".
7. **NEW-3** in `respond_offer` and `respond_request` for claims: if the page's name is only the previous owner's label, it takes the claimant's display name. Work it out before `give_profile`.
8. **SEC-8, list part.** In `list_stories` sorted by when it happened, a deleted story uses the undated key in the order, the comparison and the cursor.
9. **REL-11.** New `api.search_stories_page(p_query text, p_cursor jsonb default null, p_limit int default 20)` returning `{items, nextCursor}` on `(created_at, id)` desc. `api.search_stories` stays for older apps.
10. **NEW-5.** New `api.people_in_my_stories()`: people in live stories the caller can read, on whom the caller has no role and who aren't the caller's connection. For each: `names` = the name shown to the caller plus the wording used in the story, the newest such `storyId`, `toldBy`. No page id. At most 200.

**Tests.** New `sharing_follows.test.sql`: SEC-3 with a kept helper and with another existing helper (get, list, both searches); unshare and leave after a claim by someone with a memory; the memory has the same people before and after the claim; bound row gone after closure and memory unchanged; SEC-2 edit and restore, and that the teller's side still can; paging without gaps or repeats; deleted story's date not in the cursor; people list shows nothing from unreadable or deleted stories. `sharing.e2e.ts`, `timelines.e2e.ts`: the same through the client where the calls already exist.
**Files.** the migration; `supabase/tests/database/sharing_follows.test.sql`; `tests/e2e/sharing.e2e.ts`; `tests/e2e/timelines.e2e.ts`. `authorship.test.sql` must keep passing unedited for the ACT-R4-02 part; if it can't, tell 1C.

### 1C A story's life: history, erasing, who can see it (server)
**Findings:** SEC-5, SEC-6, SEC-7, SEC-8, NEW-10 (server).
**Migration:** `20261225010400_story_life.sql` (starts with the same `add column if not exists account_id` line as 1B).

1. **SEC-5.** New `app.can_see_version(p_actor, p_version)`: true if the actor has a role on that version's teller, on anyone mentioned in it, or on the story's current teller; or it is the current content of a live story they can read. For a memory "mentioned" means in the memory itself. `story_history` returns deletion entries and visible content versions only; `restoredFromNumber` is null when it points at a hidden one. `restore_version` treats a hidden version as "That version has no content to restore."
2. **SEC-7 and SEC-6, one shared helper.** `app.purge_block(p_actor, p_story)` returns null, `'people'` or `'remembered'`, over the same pages `app.removal_count` counts (a memory: its teller and the pages in the memory itself, so FN-R4-04 holds). `'people'`: more than 2. `'remembered'`: one of them is remembered and the actor doesn't have a role on every one of them that anyone looks after (A4). Used by `purge_story`, `story_json` and the job.
3. **SEC-6, decision item 8.** Columns on `app.stories`: `purge_after timestamptz`, `purge_by uuid references app.accounts on delete set null`. `purge_story`: when no other account has a role on a counted page, erase now as today and return `{"erasesAt": null}`; otherwise set both columns, add a row per such account to new `app.story_notices (story_id, account_id, created_at)`, audit `story.purge_started`, return the date. New `cancel_purge` (only `purge_by`; audit `story.purge_cancelled`; removes notices) and `dismiss_story_notice`. While waiting, `restore_version` is refused to everyone but `purge_by` ("Sam is erasing this story on …. Only they can stop it."), for whom it also cancels. Edit and share are already refused on a deleted story. Nobody can veto or extend. `app.finish_story_purges()` erases what is past `purge_after`, audits `story.purged` with `purge_by` as the actor, and **stops** a purge instead if `purge_block` is no longer null because someone was marked as remembered. pg_cron daily, like `finish-account-closures`; grant to `service_role` only. `erase_page_now` and account closure keep their own paths.
4. `api.waiting` adds `goingStories` (section 1) for undismissed notices whose story is still waiting and which the caller may still see as one of its people.
5. **`story_json`**: add `seenBy` with `app.story_seen_by` (R 8.2, with the account condition), the four purge fields, `canPurge` also needs access `coowner`, no block and no purge already waiting; **SEC-8**: for a deleted story, readers get `people: []`, everyone gets `isTeller: false` and `writerIsTeller: null`.

**Tests.** `story_seen_by.test.sql` (R section 10, plus: a share bound to one account doesn't name the page's other helpers), `story_life.test.sql` (each rule above; someone added in version 3 gets no words of 1 and 2; the teller's side gets all; two-sided purge waits, can be undone only by its starter, restore isn't a veto, the job erases at 30 days, one-sided purge is immediate; remembered block and its exceptions; a memory about a remembered person can still be erased by its writer). Update purge expectations in `permissions.test.sql` and `authorship.test.sql` (and add `email_confirmed_at` there), `deletion`, `access`, `isolation`, `composing`, `history` e2e files and `api.itest.ts`. The 30-day job is tested in pgTAP by moving the date.
**Docs.** `docs/permissions.md` (history, erase, share bound to a person, connections only for the teller's side). `docs/decisions.md`, one dated entry "2026-12-25 — Round 5, access and erasing": code-only sign-in; shares follow the person and not the page's helpers; the SEC-5 reconciliation (the 2026-11-25 item 5 rule applies to people *added* later; giving edited-out people read access is still to build); item 8 is now built and replaces the 2026-12-12 "erases the story now" wording when someone else looks after a person in it; A4 is built for single stories and not for erasing a page; saving with a key; the new invite wording of NEW-6. Correct the AUTH-1 and AUTH-2 lines in `docs/audits/2026-12-13-stories-improve.md`.
**Files.** the migration; `supabase/tests/database/{story_seen_by,story_life}.test.sql` (new), `permissions.test.sql`, `authorship.test.sql`; `tests/e2e/{deletion,access,isolation,composing,history}.e2e.ts`; `tests/integration/api.itest.ts`; `docs/decisions.md`; `docs/permissions.md`; `docs/audits/2026-12-13-stories-improve.md`.

### 1D Client foundation: contract, hooks, network, sign-in state
**Findings:** NEW-1 (blocking) and REL-1 (first half), REL-5, REL-6 (client), REL-7 / NEW-11 (client), REL-12 (hooks), NEW-6 (guard and message).
1. Contract, `supabase.ts` and hooks for section 1. New hooks: `useSearchStoriesPage`, `usePeopleInMyStories`, `useCancelPurge`, `useDismissStoryNotice`. Keep `useSearchStories` until wave 4.
2. 20 s limit on saves (W 3.5), network test widened to `abort`. Auth network errors use "Can't reach the server. Check your connection."
3. **REL-6.** `useCreateStory` no longer waits for the lists to reload; `useCreateProfile` still does (`/create?about=` needs the new person); `useEditStory` waits only for that story.
4. **REL-12.** In one place (the session provider's signed-in part): when a waiting poll shows one of my requests went from pending to approved, refresh everything once.
5. **REL-5.** `currentUserId`/`onChange` tell "no session" from "couldn't refresh": a retryable error, or a null first event while a session is still stored, becomes the existing error state after at most 5 s, and Try again runs the refresh. Only a real refusal leads to sign-in. `signOut` always works offline (W 2.3). New `src/auth/useSignOut.ts`: `{ askToSignOut(), busy }`, owning the "Sign out?" alert. Use it on the closing screen (which signs out without asking, as today).
6. **REL-7.** The invite token stays until the server has answered: cleared on success, `invalid`, `forbidden`, `not_found`; kept (with its original date) otherwise, with "We couldn't open your story just now." / "Try again" / "Later", and another try when the app is opened or comes back. One accept at a time. Cleared on sign-out.
7. **NEW-1, now.** In `create.tsx`, a link that arrives while the composer has words does not reseed. Alert "You're in the middle of a story" / "Start a new one, or keep writing?" / "Keep writing" (cancel) / "Start a new one" (destructive). From "Add a person" there is no question: the text stays and "@Name " is added at the end. The composer's key uses only the seed number. Wave 2 replaces the question with drafts, so nothing is ever lost.
8. New `src/ui/openWrite.ts`: `openWrite({ about?, teller?, prompt? })`, which returns to the existing tabs (`router.dismissAll()` when it can) and then opens Write, so a second set of tabs never stacks up. Use it in `person/new.tsx`.
9. `_layout.tsx`: register `story/[id]/share` (`modalOptions('', 'Done')`), `story/[id]/photo` (full screen, no header), `person/[id]/settings`, `save-copy` (`modalOptions('')`), and let `invite/code` open when signed out. Create those four route files as stubs that show the existing "can't open" screen, so routes type-check and later waves don't touch `_layout.tsx`. `modalOptions(title, closeWord = 'Cancel')`.
10. `inviteMessage`: "Here's a story for you in Stories. If you have the app, open this link: … . If not, get Stories, tap "Someone sent me a code", and type: K7QM-3XTP."
11. Dependencies in one go: `npx expo install expo-image-picker expo-image-manipulator expo-file-system`, and the picker's `app.json` plugin entry (P section 6). Free, all in Expo Go.

**Tests.** `hooks.test.tsx`, `closureHooks.test.tsx`, new `src/api/__tests__/supabaseAuth.test.ts`, `src/auth/__tests__/*`, `ClosingScreen`, `modalOptions`, `CreatePrompt` (typed text survives about, teller and prompt links and "Add a person"), `AddMemory`, `ErrorStates`. e2e files run at the gate: `memories.e2e.ts` and new `saving.e2e.ts` (US-OFFLINE-06, W section 6; search paging; people in my stories; purge dates).
**Files.** `src/api/**`; `src/auth/**`; `src/lib/supabase.ts`; `src/app/_layout.tsx`; `src/app/(tabs)/create.tsx`; `src/app/person/new.tsx`; the four stub routes; `src/ui/modal.tsx`; `src/ui/openWrite.ts`; `package.json`, `package-lock.json`, `app.json`; tests above.

### 1E Design system, date field, code entry
**Findings:** VIS-4, VIS-5, VIS-6, VIS-10, VIS-11, VIS-12, REL-10, NEW-6 (screens).
1. `components.tsx`: secondary buttons get a 1 pt `inputBorder` edge (1 pt on every kind, transparent where unused; disabled stays neutral); labels centred, `paddingVertical: space.sm`; `Chip` uses `radius.lg` and more padding when stacked, `flexShrink: 1`, optional `testID`; single-line inputs drop `lineHeight`; ghost `align="start" | "end"` with the negative margin from the button's size, `start` when stacked; `EmptyState` title centred, less padding at large text; `Segmented` selected edge 1 pt `inputBorder`, other labels `textMuted`, no check mark; `Button` gains `maxFontSizeMultiplier` and a `danger` ghost kind; `Screen` gains `titleAction`, and `paddingBottom: space.xl` when it has a footer; new `ActionFooter` (W 1.1).
2. `theme.ts`: `reading` type (R 3.2), a `switchTrack` token (dark about `#5C8A63`; check 3:1 with the white thumb and the background).
3. New `src/ui/HeaderActions.tsx`, `src/ui/menu.ts` (R 3.1, 3.3), `src/ui/useLeaveGuard.ts` (W 2.5): `useLeaveGuard({ when, title, body, stay, leave, later? })` returns `leaveNow()`.
4. `OccurredPicker` (REL-10 and W 1.3): emptying Day drops the day; a year of 1 to 3 digits, or an emptied year, is incomplete: "Type all four digits of the year, or remove the date." shown on blur or on Save, and reported with new prop `onIncomplete(boolean)`; `inputAccessoryViewID` prop.
5. **NEW-6.** Sign-in: ghost "Someone sent me a code" (`have-a-code`; "Change code" once one is waiting), and the second step's field is "Code from your email". `invite/code.tsx`: goes back to sign-in when signed out, to Welcome before the name step. Copy "Sign in and we'll check your code." No promise of a story.

**Tests.** `components`, `typeAndContrast`, `largeText`, `polish`, `OccurredPicker`, `sign-in`, `InviteCode`, new `HeaderActions`, `menu`, `useLeaveGuard`.
**Files.** `src/ui/{components,theme,OccurredPicker,HeaderActions,menu,useLeaveGuard}.*`; `src/app/(auth)/sign-in.tsx`; `src/app/invite/code.tsx`; those tests; `e2e/flows/common/sign_in.yaml` if a label it waits for changed.

---

## Wave 2: calm

### 2A Photo engine (server, Storage, phone side)
**Migration:** `20261225020000_photos.sql`. P sections 6 to 11 steps 1 to 4, with the **"Read this first"** table at the top of P section 9: neither ready-made SQL file may be applied as it is.
Also `src/photos/**`, `src/ui/Photo.tsx`, `Avatar` with a photo, `usePhotoSource()`. Nothing on a screen uses them until wave 3. Storage is step 1: if `create policy` on `storage.objects`, or clearing `owner`, is refused on the real service, stop and report before writing app code. Storage in both stacks stays local and free.
**Files.** the migration; `supabase/tests/database/photos.test.sql`; both `config.toml`; `supabase/scripts/photo-keys.sh`; `e2e/scripts/db.sh`; `package.json` (scripts only); `src/api/{contract,supabase,hooks}.ts` and `src/api/__tests__`; `src/photos/**`; `src/ui/Photo.tsx`; `src/ui/Avatar.tsx`, `Avatar.test.tsx`; `tests/e2e/photos.e2e.ts`; `tests/e2e/support/stack.ts`; `e2e/fixtures/*.jpg` (drawn, never photos of people); `docs/architecture.md`.

### 2B Writing and drafts
**Findings:** REL-1, REL-2, REL-3, REL-4, REL-8, NEW-1, NEW-2, NEW-4, NEW-5 (picker), NEW-3 (adding and asking), VIS-8, REL-10 (blocking Save), SEC-2 (hide in edit).
Spec W, all of it except what wave 1 built. Order inside the batch: `people.ts` and `mentions.ts` with tests → composer and picker → drafts → sheets and guards.
- Run the lookbehind check in Expo Go first (W 4.2). If Hermes refuses it, capture the character before the name instead.
- REL-8 and NEW-2 go away because a chosen name no longer carries "@"; still make `activeMentionQuery` treat a chosen name followed by a non-letter as finished, unless a known name goes on matching. Never offer "+ Add" in that case.
- REL-4: adding a person applies to the text as it is when the answer arrives, through a ref; the typed "@Ray" is replaced only if it is still there. Fields are not editable while saving.
- NEW-3: "Add "Dad"" sends `label: 'Dad'` too. On the saved note, when a person's page name is still only what you call them: "What's Dad's full name? Others will see it." with a field, "Save" and "Not now" (kept on this phone, not asked again for that person). It says "Others in Stories see "Dad" until you add it."
- New `src/ui/afterSave.ts` (`useAfterSave()`, does nothing yet), called after a new story is saved.
**Files.** `src/ui/{StoryComposer,PersonPicker,DraftList,NextStory,FullNameQuestion}.tsx`, `src/ui/{addPerson,afterSave,openWrite}.ts`; `src/drafts/**`; `src/domain/{people,mentions,draft}.ts` and tests; `src/auth/{SessionProvider.tsx,useSignOut.ts}` and tests; `src/app/(tabs)/create.tsx`; `src/app/person/new.tsx`; `src/app/story/[id]/{edit,memory}.tsx`; tests `StoryComposer`, `CreatePrompt`, `CreateDrafts`, `EditStory`, `AddMemory`, `LeaveGuard`, `SignOut`, `people`, `mentions`, `drafts/store`; `tests/e2e/{composing,memories}.e2e.ts`.

### 2C Story page, cards, share sheet, history
**Findings:** NEW-8, NEW-10, VIS-2 and VIS-3 (story, history), and the screens for SEC-5, SEC-6, SEC-7.
R sections 2, 3, 4, 6, including 3.5. Replace the `share.tsx` stub. "Restore this version, version 1", "Remove Rhea", "Cancel ask" names as in VIS-2's correction: every spoken name starts with the visible words. In History only "Version N" is a heading. Export `aboutLine(story)` for T 2.2. **Keep exporting** `listAudience`, `memoryAudience` and `audienceSentence`: other batches still import them; 4B removes what is unused. `ask/[id].tsx` also gets the leave guard and error copy of W 3.7.
**Files.** `src/ui/{story,Memories,InviteLinks}.tsx`; `src/domain/audience.ts`; `src/app/story/[id]/{index,share,history}.tsx`; `src/app/ask/[id].tsx`; tests `story`, `StoryPage`, `ShareSheet`, `KeepOffMyPage`, `StoryAfterSave`, `InviteLink`, `InviteLinks`, `MemoryFixes`, `largeText`, `CantOpenRetry`, `AskScreen`, `audience`.

### 2D Person page and settings
**Findings:** VIS-1, VIS-7, VIS-9 (page), VIS-10 (this page), VIS-2 and VIS-3 (this page), REL-12 (this page).
R section 5. Initials come from what the viewer calls them (`label ?? name`), here and in 2E's rows. Pull to refresh reloads the person and their stories. Buttons go through `openWrite()`. The switch in `give.tsx` gets its name, `switchTrack`, and the hand-over leave guard and error copy of W 3.7. `settings.tsx` only lays out sections exported by `PageSettings.tsx`, one component each, because wave 3 has two batches adding to them. "Hand over to Sam", "Remove Sam as a helper", "Cancel ask, sam@…" as spoken names.
**Files.** `src/app/person/[id]/{index,settings,give}.tsx`; `src/ui/PageSettings.tsx`; `src/ui/Remembered.tsx`; tests `PersonScreen`, `PersonRoles`, `PersonAccessReturn`, `PersonConsent`, `ProfileHeader`, `MemorialMarker`, `GiveScreen`, `polish`, `PageSettings`.

### 2E Home, You, Search, Waiting, Welcome
**Findings:** NEW-7, NEW-9, NEW-5 (Home), NEW-3 (Welcome), REL-11 (client), REL-12 (You), VIS-2 and VIS-3 (You, Waiting, Welcome), VIS-6 (search field), VIS-9 (rows), and the SEC-6 notice.
R section 7. Also:
- **NEW-9.** Under each request: help: "If you say yes, Sam can read and change every story with Dad in it, including ones you wrote, and memories Dad told. Other memories can only be changed by whoever told them, or by someone who looks after that person's page." *(Corrected 2026-12-26 to what was built: the first wording, "Memories can only be changed by whoever told them", was untrue, because whoever looks after the teller's page can change them too.)* Claim: "If you say yes, this page becomes Walter's. They decide who else looks after it. You stay on to help, unless they change that." A claim yes, and a help yes on **your own** page, ask again: "Give Dad's page to Walter?" / "Let Sam look after your page?" with Cancel first.
- **NEW-3.** Welcome: with `nameIsNickname` the name field starts empty and the question reads "Alex has been keeping stories about someone they call Dad. Is that you?"
- **NEW-5.** A reader with nobody of their own sees "Were you there too? Add your memory to "Fishing at the lake"." (the newest story shared with them) in place of the starter question; new `src/ui/ReaderNext.tsx`.
- **REL-11.** Search uses the paged hook with the list's own "Load more" and end line.
- "Have a code?" on You. Sign out through `useSignOut`. The jest scan that `auth.signOut(` appears nowhere else lives here.
- `goingStories` card in Waiting and in the banner's rule (R 3.5).
**Files.** `src/app/(tabs)/{index,you,people}.tsx`; `src/app/(auth)/welcome.tsx`; `src/ui/{PersonRow,Waiting,ReaderNext}.tsx`; tests `HomeFeed`, `HomeEmpty`, `PeopleYou`, `Search`, `Waiting`, `WaitingRoles`, `WaitingNotNow`, `welcome`, `ErrorStates`, `CloseAccount`, `signOutScan`.

---

## Wave 3: rich

### 3A Photos when reading, faces
P sections 3 and 4. Story page order and Settings place as reconciled. Replace the `photo.tsx` stub. Warnings in `audience.ts` gain "and photos".
**Files.** `src/ui/{story,Memories,PageSettings,PersonRow,AboutYou}.tsx`; `src/domain/audience.ts`; `src/app/story/[id]/{index,history,photo}.tsx`; `src/app/person/[id]/index.tsx`; tests `story`, `StoryPage`, `StoryHistory`, `PhotoFull`, `ProfileHeader`, `PersonScreen`, `PageSettings`, `AboutYou`, `audience`.

### 3B Photos when writing
P section 2, plus the draft, leave-guard and "nothing changed" rules in P 9.1. An edit that only adds a photo must save. Null photos on a retry after a restart, never `[]`.
**Files.** `src/ui/{StoryComposer,ComposerPhotos}.tsx`; `src/drafts/useDraft.ts`; `src/app/(tabs)/create.tsx`; `src/app/story/[id]/{edit,memory}.tsx`; tests `StoryComposer`, `ComposerPhotos`, `CreateDrafts`, `EditStory`, `AddMemory`, `LeaveGuard`.

### 3C A gentle reason to come back; your name
**Migration:** `20261225030000_returning.sql` (T section 6; adds only). T parts A, B, D. Fill in `afterSave.ts`. The one place above the feed also has to share with 2E's `ReaderNext`, which counts as the starter question. Put both new buttons on You ("Save a copy of your stories" opens the existing route).
**Files.** the migration; `supabase/tests/database/returning.test.sql`; `src/api/{contract,supabase,hooks}.ts` and `src/api/__tests__`; `src/domain/{questions,returning}.ts`; `src/ui/{ThisWeek,HomeQuiet,ChangeName,NextStory}.tsx`; `src/ui/{returning,afterSave}.ts`; `src/app/(tabs)/{index,you}.tsx`; `src/app/person/[id]/settings.tsx`; tests `questions`, `returning`, `ThisWeek`, `HomeQuiet`, `ChangeName`, `HomeEmpty`, `HomeFeed`, `PeopleYou`, `CreatePrompt`; `tests/e2e/{returning,auth}.e2e.ts`.

### 3D Keeping: save a copy, and a book with photos
T part C and P section 5. `rememberedLine` moves to `src/domain/remembered.ts`. The copy leaves photos out and says so; it never has a page limit. While here, `book.tsx` stops silently at 40 pages of stories: follow the pages to the end, or say so on the screen.
**Files.** `src/app/save-copy.tsx`; `src/app/close-account.tsx`; `src/app/person/[id]/book.tsx`; `src/domain/{copy,remembered,book}.ts`; `src/ui/{Remembered.tsx,saveFile.ts}`; tests `copy`, `SaveCopy`, `book`, `BookScreen`, `CloseAccount`, `MemorialMarker`; `tests/e2e/isolation.e2e.ts`.

### 3E Maestro catches up with waves 1 and 2
W and R Maestro sections. Starts from the merged wave 2. New `drafts.yaml`, `reading.yaml`, `common/story_menu.yaml`. Screens 51 to 57. This is the first time waves 1 and 2 run on a simulator, so it also reports what looks wrong, with pictures, as a list for the integrator; it does not edit `src/`.
**Files.** `e2e/flows/**`, `e2e/scripts/screens.sh`.

---

## Wave 4: proven

### 4A Maestro, screens and by-hand checks for wave 3
P 10.4, T section 7 Maestro. `photos.yaml`, `returning.yaml`, `add-photos.sh`, `make-older.sh`. Screens 60 to 70. Run the full pack in default, large text and dark, look at every picture, and list defects. Lists the checks only a real iPhone can do (dictation, app kill, airplane mode, location stripped from a photo, 100-photo book, VoiceOver).
**Files.** `e2e/flows/**`, `e2e/scripts/{screens,add-photos,make-older}.sh`.

### 4B Docs, ledger, leftovers
Decisions, statuses, permissions, README and round ledger for waves 2 and 3, from the "docs" sections of the four specs **checked against the merged code**. Remove exports nobody imports (`listAudience`, `shareHint`, `useSearchStories`, …). Fix `src/` defects reported by 3E and 4A in small commits, blocking and major first.
**Files.** `docs/**`, `README.md`, `tests/e2e/coverage.md`, `src/**` for leftovers only.

---

## Contradictions settled

1. **Three migrations claimed the same functions and numbers.** Fixed order and ownership above. The photo SQL files must be rebased; P section 9 says how.
2. **Photos and SEC-5.** P let everyone in a story open every photo it ever had. Now only those who may see a version with it.
3. **Photos, reading and SEC-6 on erasing.** "Erases it now" is true only when nobody else looks after anyone in it. Otherwise 30 days, with its own wording.
4. **Offline sign-out.** W refused to sign out without a signal; REL-5 says that leaves an account open on a handed-over phone. Sign-out always works on the phone, and drafts are wiped with it.
5. **Person page buttons.** R's natural-width pills would still wrap one per line. One main button and one equal row, wording kept.
6. **You.** R and T gave each other as the reason not to touch the account card. "Change your name" goes under Account.
7. **Where photos sit** when writing (between Story and Title) and reading (after the audience line).
8. **Changing a face** is in the page's Settings, not "Edit details". Adding the first one stays on the page.
9. **Save a copy** said photos can be saved from each story. They can't; the line points to the book.
10. **Leave guard and photos.** Drafts keep words only, and the question says so. *(Corrected 2026-12-26: with one exception, a yes that there were photos (`hadPhotos`), so that a story opened again can say to add them again. Nothing else about them is kept.)*
11. **NEW-8's "already belongs to someone" flag** would reveal who has an account (US-PRIVACY-03), which `seenBy` takes care not to do. No flag; the server's refusal is shown.
12. **REL-2.** W's body rules are safe for stories (run), but memories still lost the second "@Mom" (run). `mentions.ts` is fixed too.
13. **SEC-4's proposed fix** broke the person's memories, and **SEC-1's** would have opened every offer to anyone with its id. Both are replaced.
14. **Screenshot numbers** collided: 51–54 writing, 55–57 reading, 60–65 photos, 66–70 returning.

## Findings: where each one goes

SEC-1 1A · SEC-2 1B, 2B · SEC-3 1B · SEC-4 1B · SEC-5 1C, 2A, 2C · SEC-6 1C, 2C, 2E · SEC-7 1C, 2C · SEC-8 1C, 1B · REL-1 1D, 2B · REL-2 2B · REL-3 2B · REL-4 2B · REL-5 1D · REL-6 1A, 1D · REL-7 1A, 1D · REL-8 2B · REL-9 1A · REL-10 1E, 2B · REL-11 1B, 1D, 2E · REL-12 1D, 2D, 2E · VIS-1 2D · VIS-2 2C, 2D, 2E · VIS-3 2C, 2D, 2E · VIS-4 1E · VIS-5 1E · VIS-6 1E, 2E · VIS-7 2D · VIS-8 2B · VIS-9 2D, 2E · VIS-10 1E, 2D · VIS-11 1E · VIS-12 1E · NEW-1 1D, 2B · NEW-2 2B · NEW-3 1A, 1B, 2B, 2E · NEW-4 2B · NEW-5 1B, 2B, 2E · NEW-6 1D, 1E · NEW-7 2E · NEW-8 2C · NEW-9 2E · NEW-10 1C, 2C · NEW-11 1A, 1D.

**No finding is dropped.** Parts of proposed fixes that are not built: the account flag (NEW-8), an undo list for put-away stories, read access for people edited out of a story (the other half of US-VERSION-11), and the interim rule that only the teller's side may erase (SEC-6; not needed once the 30 days exist).

## Needs the owner

Building doesn't wait for these. Each has a safe default in the plan.
1. **May someone who isn't on the teller's side add a page they look after to a story?** Its helpers would then read it. Today yes (docs/permissions.md), and the plan keeps that. Recommendation: no, as for connections.
2. **May erasing a whole page still erase stories about someone who has died?** A4 covers single stories only in this plan.
3. **Asking to help look after a page that belongs to a living person with an account.** Allowed since 2026-11-26 and kept, with a second question before saying yes.
4. **Erasing one version or one photo** (open question b, 2026-10-30). Until then a wrong photo can only go with the whole story.
5. Before real families: where it is hosted and what photo storage costs, how long backups keep deleted things, photos of children and objections to a picture, encrypted storage on the phone.
6. The copy is one HTML file and includes stories shared with you to read. A saved copy can't be recalled.
7. A real iPhone is needed for dictation, app kill, no signal, VoiceOver, photo location and book size.

## Largest risks

- **Batch 2B is the biggest.** If it runs late, split after "composer and picker": wave 1's question already protects a story being typed.
- **1B and 1C carry the most security-critical SQL.** They deserve a second reader and the function-by-function comparison at the gate.
- **UI is not seen on a simulator until 3E.** If that is too late, run `npm run screens` by hand after wave 2 and accept failing steps.
- `amr` contents, Hermes lookbehind, and real Storage permissions are assumptions. Each has a first step that proves it.

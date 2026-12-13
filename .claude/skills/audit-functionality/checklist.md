# audit-functionality: checklists

Companion to `SKILL.md`. Line numbers were correct on 2026-12-11 (commit 278e818); re-locate each with `grep -n` before citing. Every lead below must end the audit as a finding (confirmed, with evidence) or as a line under "Leads refuted" with the counter-evidence at file:line. Never copy a lead into a finding without reproducing it. IDs such as US-ISO-03, US-SHARE-02, US-FEED-06, US-REM-01 and US-STORY-07 below are provisional **test IDs** (grep them in `tests/e2e/`), not catalogue IDs; see the ID note in `SKILL.md`.

## A. Known leads to confirm or refute

| # | Lead | Where to look | How to settle it (E1 preferred) | Likely class / layer / sev |
|---|---|---|---|---|
| L1 | `app.live_offer_for_me` sets status `cancelled` when the sender is no longer owner, then `perform app.invalid(...)` raises, which rolls the update back: the stale offer stays `pending` in the table. `api.waiting()` already hides it from the recipient (`:322` checks the sender is still owner), but the profile page's `pendingOffer` (`:366`) does not check who sent it, so the **new** owner sees "Offered to <email> · waiting for them to accept" for an offer they never made, and the unique pending index (`:27`) keeps it as the profile's one live offer. | `supabase/migrations/20261126020000_offers_and_requests.sql:121-133`, `:320-322`, `:366`; `app.invalid` at `20261031000000_core_schema.sql:137-138` | A offers Grandma to C, then A transfers Grandma to B (`transferOwnership`). C calls `respondOffer` (expect `invalid`). Then psql: `select status from app.profile_offers where id='<id>'` (expect still `pending` if the lead holds), C's `waiting()` (expect empty), B's `getProfile(grandma).pendingOffer` (lead holds if it is A's offer). | REAL-BUG, db, 2-3 (4 if C can still accept) |
| L2 | `app.give_profile` (used by `transfer_ownership`, accepted offers and approved claims) never cancels the profile's pending offer, so a transfer leaves the previous owner's offer `pending`. (Two pending offers for one profile cannot exist: `offer_profile` cancels the old one first, `:155`, and the unique index `:27` enforces it.) | same migration `:89-104`, `:155-156` | A offers Grandma to C; A transfers Grandma to B; psql the offer status; B opens Grandma (see L1); B makes a new offer to D and checks A's offer becomes `cancelled`. Also: C accepts after A has transferred: must be refused with nothing changed. | REAL-BUG, db, 2 (merge with L1 if same root cause) |
| L3 | An expired offer disappears from `waiting()` and the profile page, and acting on it returns "This offer has ended." and changes nothing. | `:127`, `:321`, `:366` | Time-travel on the e2e DB only (section D). | Confirm behaviour; finding only if wrong |
| L4 | `respond_request` when the requester already has access gives a clear result, not a silent "approved". | same migration `:295-303` | Sam (manager of Dad) requests manage of Dad, Alex approves. Read status and audit row. | SPEC-QUESTION or REAL-BUG, db |
| L5 | Every row of `docs/permissions.md` has a server test per actor, including reader for edit, delete, restore, history, purge and share (US-SHARE-02), and removed manager for mention and tell-as. | `docs/permissions.md:7-31`, `tests/e2e/access.e2e.ts`, `sharing.e2e.ts` | Permission matrix (section B). | GAP, test, 2; REAL-BUG, db, 4 if a probe passes that must fail |
| L6 | Purging a 3+ person story is refused even after people are edited out (US-REM-01/02), and the tombstone stays visible to every co-owner. | `api.purge_story`; `tests/e2e/deletion.e2e.ts` | Probe: story with Dad, Grandma, Ray; edit out Ray; delete; purge must be `invalid`/`forbidden`; each owner's `getStory` returns the tombstone. | REAL-BUG, db, 4 if purge succeeds |
| L7 | "Cancel offer" runs `.catch(() => {})`: failure is swallowed. | `src/app/person/[id]/index.tsx:286` | `grep -rn "catch(() => {})" src/app src/ui`; force an error with the stack stopped and screenshot. | REAL-BUG, ui, 2 |
| L8 | People tab has no error branch; a search with no matches renders nothing because the empty state is gated on `!q`. Home passes no `error` prop to `StoryList`. | `src/app/(tabs)/people.tsx:48`, `:65`; `src/app/(tabs)/index.tsx:26-37`; `StoryList` in `src/ui/story.tsx` | Read; then the offline drill (SKILL step 6). | REAL-BUG, ui, 2 |
| L9 | Book silently truncates at `MAX_PAGES`; an untitled story yields an empty line, the label "In the book: " and an empty `<h2>`; `['book', id]` is missing from `storyKeys` invalidation. | `src/app/person/[id]/book.tsx:17`, `:33-38`, `:102-105`; `src/domain/book.ts:43` (unit tests in `src/domain/__tests__/book.test.ts`); `src/api/hooks.ts:72-73` | Jest probe on the book HTML builder; edit a story, reopen the book without restart. | REAL-BUG, ui; D7 |
| L10 | `useOfferProfile` and `useCancelOffer` invalidate only `keys.profile(id)`; `useGrantManager` only `keys.profile(id)` (not `keys.profiles`); `useShareStory` only `keys.audience(id)` (not `keys.story`). Note `waiting()` lists only items addressed to the caller, so an offer or cancel changes the **recipient's** `waiting`, on another device, refreshed by `refetchInterval: 30_000` (`hooks.ts:175`): a missing `keys.waiting` on the sender side is not by itself a bug. | `src/api/hooks.ts:125-131`, `:155-161`, `:178-193` | For each hook, list which query results the mutation changes for the caller (section C) and compare with its `touched` list. | REAL-BUG, api-client, 2, or refuted |
| L11 | The profile page says an offer is "waiting for them to accept", but nothing tells the recipient: no pg_net, no edge function, `supabase/templates` holds only `code.html`. The recipient learns of it only if they happen to open the app with that email (`api.waiting`). (`give.tsx` itself says "Nothing changes until they accept.", which is true.) | `src/app/person/[id]/index.tsx:280`, `src/app/person/[id]/give.tsx:53-55` | `grep -rnE "pg_net\|functions\.invoke\|net\.http" supabase src`; `ls supabase/templates`. Judge whether "waiting for them" implies they were told. | G4.2, ui (copy), 3-4 if the claim implies a notification |
| L12 | "Only the people in this story can see it." (shown only when the story has no readers) is narrower than the truth: owners and managers of every involved profile can read it, for example Sam, who manages Dad but is not in a story about Dad. | `src/app/story/[id]/index.tsx:164` | Probe: Alex writes a story mentioning Dad; Sam (manager of Dad) calls `getStory` and gets it; compare with the sentence. | G1.2, ui, 4 |
| L13 | "Delete forever" wording. | `src/app/story/[id]/index.tsx:77` | Is there any restore after purge? Backups? Then judge against G4.1. | G4.1, ui, 3-4 |
| L14 | `e2e/flows/common/go.yaml:4` navigates with `openLink`, so routes reached that way have no real-tap test. | `e2e/flows/common/go.yaml`, every `runFlow: common/go.yaml` call site | List each route only reached by `go.yaml`. | GAP, test, 1-2. Not a product bug. |
| L15 | Traceability: US-AUTH-02 means "wrong code refused" in `tests/e2e/coverage.md:24` but "onboarding creates account+profile" in the catalogue; US-MENTION-04 differs from `docs/user-stories.md:502`; tests use provisional prefixes that are not catalogue headings (`US-STORY`, `US-VER`, `US-DEL`, `US-REM`, `US-MGR`, `US-OWN`, `US-OFFER`, `US-REQ`, `US-ISO`, `US-AUDIT`, `US-FEED`, `US-SHARE`, `US-TELLER`; `trace.sh` on 2026-12-11 marked 105 IDs ORPHAN); `handover.e2e.ts` (US-OFFER-01..06, US-REQ-01..04) has no rows in coverage.md; coverage.md totals (111 real + 21 todo) do not match the 142 `it`/`it.todo` entries. | `trace.sh` output | `trace.sh`, then hand-compare behaviour text. | GAP or SPEC-QUESTION, test, 1-2 |

## B. Permission matrix template

Actors: **owner** (Alex), **manager** (Sam), **removed manager**, **former owner** (after transfer), **reader** (shared with), **stranger** (Robin), **signed-out**, **not-onboarded** (has a session, no `complete_onboarding`).

Columns: every function from
`grep -ohE "create (or replace )?function api\.[a-z_]+" supabase/migrations/*.sql | sed 's/.*api\.//' | sort -u`.
On 2026-12-11 that was 28: cancel_offer, complete_onboarding, create_profile, create_story, delete_story, edit_story, get_profile, get_story, grant_manager, list_profiles, list_stories, me, offer_profile, purge_story, request_profile, respond_offer, respond_request, restore_version, revoke_manager, set_label, share_story, story_audience, story_history, transfer_ownership, unshare_story, update_profile, waiting, withdraw_request.

Cell format: `expected / observed / evidence`, for example `forbidden / forbidden / access.e2e.ts:88` or `not_found / ok (HOLE) / probe-perm.e2e.ts:12`. Expected values come from `docs/permissions.md` first, then the catalogue's **Not:** lines, then `docs/decisions.md`. Where none of them says, expected is `?` and the cell becomes a SPEC-QUESTION.

Rules for a cell:

- Exercise it through the real client (`createSupabaseApi` via `tests/e2e/support/stack.ts`: `signUp`, `signedOut`, `kind`, `refusal`, `auditTrail`). A raw SQL call does not count as tested.
- After every refusal, re-read the state as the owner (`getStory`, `getProfile`, `listStories`, `waiting`) and assert nothing changed.
- "Hidden" must be indistinguishable from "missing" (US-ISO-03/04): compare the refusal for a real-but-hidden id against `nobody()` (a random uuid). Same `kind` and same message, or it is a G1.3 leak.
- Mark list functions (`list_*`, `waiting`, `story_audience`) by what they return, not by a refusal: the stranger must get the same shape as for an empty account.
- A rule enforced only in a `.tsx` file (button hidden, but the API accepts the call) is severity 4, class REAL-BUG, layer db.

## C. Cache freshness table

For each mutation hook in `src/api/hooks.ts` (`grep -n "export function use" src/api/hooks.ts`), list the keys it invalidates (`storyKeys`, `profileKeys` or its own list) and the queries whose data it changes. A missing key is a stale-state finding (severity 2-3, layer api-client). Check at least: `keys.waiting`, `keys.story(id)`, `keys.history(id)`, `keys.profiles`, `keys.profile(id)`, `keys.stories()`, `keys.audience(id)`, and the book query key `['book', id]` used in `src/app/person/[id]/book.tsx:29`. Confirm one stale case at E1 in the simulator (only with the simulator slot; otherwise E0 and list the E1 check under Not assessed): do the mutation, go back without pull-to-refresh, screenshot.

## D. Boundary probes

Run on the e2e stack only (API 55321, DB 55322, container `supabase_db_stories_e2e`). Never on the dev stack (543xx).

| Area | Cases | Expected source |
|---|---|---|
| Names | 80 and 81 characters; whitespace only; leading/trailing spaces | migrations' `check` constraints and api validation; US-GHOST, US-AUTH-05 |
| Story text | whitespace-only title and body (US-STORY-07 in tests) | catalogue US-COMPOSE criteria |
| Dates | yesterday, today, tomorrow; range end = start; end before start; month without year | `OccurredDate` in `src/domain/types.ts`; US-DATE |
| Paging | 49, 50, 51 stories; an exactly full page of 50 (US-FEED-06): is there a phantom empty next page? | `api.list_stories`, `useStories` in hooks.ts |
| Offer expiry | 14 days, plus and minus 1 second | `update app.profile_offers set expires_at = now() - interval '1 second' where id = '<uuid>';` |
| Involved people | 1, 2, 3+ (purge allowed only at 2, per permissions.md:29) | permissions.md, US-REM |
| Plurals | copy for 0, 1, 2 items (stories, people, readers) | grep the screen for template strings |
| Book | untitled story; deleted story (filtered out at `book.tsx:35`); more than `MAX_PAGES` (40) pages of 50, i.e. 2001+ readable stories (seed with a psql loop on the e2e DB): is the truncation shown? | US-EXPORT, D7 |

Time travel and seeding command shape (e2e DB only):

```bash
docker exec supabase_db_stories_e2e psql -U postgres -AtX -c "update app.profile_offers set expires_at = now() - interval '1 second' where id = '<uuid>' returning id, status, expires_at;"
```

## E. Screen-state sweep table

Data screens: Home `src/app/(tabs)/index.tsx`, People `src/app/(tabs)/people.tsx`, Person `src/app/person/[id]/index.tsx`, Story `src/app/story/[id]/index.tsx`, Edit `src/app/story/[id]/edit.tsx`, History `src/app/story/[id]/history.tsx`, Book `src/app/person/[id]/book.tsx`, Give `src/app/person/[id]/give.tsx`, Ask `src/app/ask/[id].tsx`, You `src/app/(tabs)/you.tsx`, Create `src/app/(tabs)/create.tsx` + `src/ui/StoryComposer.tsx`, Waiting `src/ui/Waiting.tsx`.

Columns: loading | empty | error (query) | populated | mutation errors (shown / Alert / swallowed, with file:line) | offline result (screenshot path) | text kept after failed save (composer screens only).

## F. Honest-claims (G4) sweep

```bash
grep -rnE "forever|always|never lost|backup|waiting for|will see|Sent|notify|Only the people|can see|safe|private|permanent" src/app src/ui
```

For each hit, record: string, file:line, the claim in plain words, the mechanism that makes it true (file:line of RLS/api function/notification) or "none". No mechanism = G4.2. Audience sentence narrower than the real audience = G1.2. Claims of permanence = G4.1 and CLAUDE.md ("Do not claim 'forever' storage is guaranteed").

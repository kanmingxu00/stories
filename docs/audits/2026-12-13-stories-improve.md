# Stories improve run: 2026-12-13 (round 4)

- Base branch: `main`   - Baseline branch: `improve/2026-12-13-baseline`   - Start SHA: 7261de7e00fe947b8ca81560abb2612438fc55af   - End SHA: 539d17d (`improve/2026-12-13-features`)
- Branches/PRs: none yet. Planned branches `improve/2026-12-13-<theme>` for batches B1-B11 below.
- Merge permission: owner memory "POC: merge PRs freely". The owner also said "merge everything and keep going" in chat this session.
- Evidence pack: `e2e/artifacts/screens/` generated 2026-12-12 18:36 (36/36 default, large-text and dark, at 98a17a9, whose app code matches main)
- Highest evidence level: E1   - Round: 4 (a new audit round after rounds 1-3 of 2026-12-12)   - Budget: one audit-verify-fix round   - Stop reason: round complete; all confirmed findings fixed or deferred by owner decision; PRs open for review
- Reports: `docs/audits/2026-12-13-audit-{functionality,fewest-taps,visual-clarity,enjoyability,activation-loop}-r4.md`
- Scratch: `$SCRATCH/verified.json` (52 verified findings), `$SCRATCH/merged.json` (43 after the merge), `$SCRATCH/priority.json`, `$SCRATCH/build-r4.mjs` (the merge script)
- Baseline (`$SCRATCH/baseline-r4.json`): `npm run check` 294 jest pass; `test:db` PASS; `test:e2e` 149 pass / 18 todo; Maestro main + 5 guard flows PASS on 98a17a9

## Counts per lens

| Lens | Raised | Dropped (reason) | After merge (owner) | CONFIRMED | REFUTED | PLAUSIBLE | Refutation rate |
|---|---|---|---|---|---|---|---|
| functionality | 11 | 0 (FN-R4-11 failed `validate`, see the validation log, but was verified and kept) | 11 | 11 | 0 | 0 | 0% |
| fewest-taps | 8 | 0 | 6 (TAP-R4-04 into ACT-R4-04, TAP-R4-06 into ACT-R4-06) | 8 | 0 | 0 | 0% |
| visual-clarity | 18 | 0 | 15 (VC-R4-02 into ACT-R4-06, VC-R4-06 into TAP-R4-03, VC-R4-07 into TAP-R4-05) | 18 | 0 | 0 | 0% |
| enjoyability | 7 | 0 | 4 (JOY-R4-03 into ACT-R4-06, JOY-R4-04 into VC-R4-05, JOY-R4-05 into VC-R4-08) | 7 | 0 | 0 | 0% |
| activation-loop | 8 | 0 | 7 (ACT-R4-05 into TAP-R4-02) | 8 | 0 | 0 | 0% |
| **Total** | **52** | **0** | **43** (37 fixable, 6 owner decisions) | **52** | **0** | **0** | **0%** |

Verifiers changed two severities: FN-R4-03 went from 3 to 2 (the joint-ownership decision, decisions.md:13-15), and JOY-R4-01 went from 3 to 2 (the composer states the audience before Save). No lens is above 40% refutation. A 0% rate in every lens is itself worth noting: next round, spot-check one lens with a second verifier.

### Merges by root cause

| Kept ID | Merged from | Root cause | Severity kept |
|---|---|---|---|
| ACT-R4-06 | TAP-R4-06, VC-R4-02, JOY-R4-03 | `memoryRoot` (story/[id]/index.tsx:107) ignores who is viewing, so "Add your memory" is a second filled primary for the teller at the T1 END | 3 (from VC-R4-02) |
| TAP-R4-02 | ACT-R4-05 | The memory composer lives in Write-tab state (`create.tsx` seed.replyTo), which survives leaving the tab | 2 |
| TAP-R4-05 | VC-R4-07 | Home's field-look search button goes to `/people` without `focus=1`. It also has the same VO name as the Search tab and a weak edge | 2 (from VC-R4-07) |
| TAP-R4-03 | VC-R4-06 | `KeepOffMyPage` renders last, after Delete, with no heading, and its explanation comes before the control | 2 |
| VC-R4-05 | JOY-R4-04 | `StoryCard`/byline and the story screen never read `isMemory`, so a memory reads as a standalone story | 2 |
| VC-R4-08 | JOY-R4-05 | Refusal buttons on the Waiting offer card: "Not now" and "Not me" look identical, and claim offers say "No thanks" instead of "Not me" | 2 |
| ACT-R4-04 | TAP-R4-04 | The invite-link entry point is buried in, and duplicated across, the sharing card. The T1 END offers no send | 2 (owner decision) |

Kept separate on purpose, although they touch overlapping lines: VC-R4-13 ("Accept" vs "say yes", Waiting.tsx:142) and JOY-R4-06 (no acknowledgement after Accept) are different mechanisms in the same card as VC-R4-08. FN-R4-06 (swallowed error) and VC-R4-14 (bare "Cancel") are on the same helper-ask button. All four go in the same batch as their neighbour.

### Handoffs
Handoffs were processed only where a CONFIRMED finding already covers them (recorded in `extra.handoffs` in merged.json). These are covered: Home search focus (5 lenses, TAP-R4-05); Keep off my page placement (TAP-R4-03); memories shown without context, cardAudience on memories (VC-R4-05); invite message truth and tone (FN-R4-08); offer banner returning every launch (TAP-R4-07); Write tab holding the memory composer (TAP-R4-02); second primary and teller adding memories (ACT-R4-06); signed-out invite landing on plain sign-in (ACT-R4-03); US-INVITE-03 status and missing test IDs (FN-R4-10); "said they're not" after "No thanks" (VC-R4-08); stories:// link (ACT-R4-01).

These handoffs are not covered by any finding and were not filed. They are candidates for the next audit round:
- Search stops at 20 story results without saying more exist (search_stories.sql:17,41).
- "Remove from my stories" acts immediately with no confirmation or undo (story/[id]/index.tsx:157-166).
- The author is not told when someone adds a memory (US-MEMORY-07, UNBUILT relatedness edge).
- A reader by share or invite is offered "Add your memory" but cannot see others' memories (B7 narrowing).
- The memory composer pre-fills the original story's date (create.tsx:176).
- "Add your memory" is two taps from a feed card (D5 anchor 3).
- A failed pending invite after sign-up shows a system Alert over an empty Home (_layout.tsx:59).
- US-CONSENT-01 is marked Built, but its scenario cannot happen (useConnections unused, hooks.ts:318). This is related to the ACT-10 gap below.
- Each "Invite with a link" tap mints a new 30-day token, with no list and no revoke. This is the US-INVITE-06 gap below.
- Tone of the About-you line for someone who never asked to be written about. JOY-R4-02 fixes the authorship part; the tone itself was not filed.

## Priority list (CONFIRMED, fixable)

Gate failures come first (G1, then G2). After that, order is by score = sev × weight × (1 + reach/5) / size.

| Rank | ID | Sev | Gate/Dim | Weight | Reach | Size | Score | Also seen by | Batch |
|---|---|---|---|---|---|---|---|---|---|
| 1 | FN-R4-01 | 4 | G1.2 GATE | 10 | 2 | S | 56 | - | B2 |
| 2 | VC-R4-01 | 4 | G2.4 GATE | 8 | 11 | S | 102.4 | - | B1 |
| 3 | ACT-R4-03 | 3 | D3 | 16 | 2 | S | 67.2 | - | B8 |
| 4 | ACT-R4-06 (+TAP-R4-06, VC-R4-02, JOY-R4-03) | 3 | D5 | 10 | 6 | S | 66 | fewest-taps, visual-clarity, enjoyability | B2 |
| 5 | VC-R4-03 | 3 | D4 | 10 | 3 | S | 48 | - | B2 |
| 6 | ACT-R4-07 | 2 | D1 | 14 | 3 | S | 44.8 | - | B10 |
| 7 | ACT-R4-08 | 2 | D3 | 16 | 2 | S | 44.8 | - | B8 |
| 8 | TAP-R4-01 | 2 | D2 | 12 | 4 | S | 43.2 | - | B1 |
| 9 | TAP-R4-03 (+VC-R4-06) | 2 | D2 | 12 | 4 | S | 43.2 | visual-clarity | B2 |
| 10 | TAP-R4-05 (+VC-R4-07) | 2 | D2 | 12 | 4 | S | 43.2 | visual-clarity | B5 |
| 11 | VC-R4-04 | 2 | D4 | 10 | 3 | S | 32 | - | B5 |
| 12 | JOY-R4-02 | 3 | D8 | 6 | 3 | S | 28.8 | - | B4 |
| 13 | TAP-R4-02 (+ACT-R4-05) | 2 | D2 | 12 | 6 | M | 26.4 | activation-loop | B9 |
| 14 | VC-R4-09 | 2 | D9 | 8 | 3 | S | 25.6 | - | B6 |
| 15 | VC-R4-10 | 2 | D9 | 8 | 3 | S | 25.6 | - | B10 |
| 16 | VC-R4-08 (+JOY-R4-05) | 2 | D9 | 8 | 2 | S | 22.4 | enjoyability | B6 |
| 17 | FN-R4-02 | 3 | G1.2 | 10 | 2 | M | 21 | - | B3 |
| 18 | TAP-R4-07 | 1 | D2 | 12 | 3 | S | 19.2 | - | B6 |
| 19 | TAP-R4-08 | 1 | D2 | 12 | 3 | S | 19.2 | - | B7 |
| 20 | VC-R4-05 (+JOY-R4-04) | 2 | D9 | 8 | 6 | M | 17.6 | enjoyability | B4 (+B9 memory-page line) |
| 21 | JOY-R4-01 | 2 | D8 | 6 | 2 | S | 16.8 | - | B9 |
| 22 | FN-R4-05 | 2 | D10 | 6 | 2 | S | 16.8 | - | B3 |
| 23 | FN-R4-06 | 2 | D10 | 6 | 2 | S | 16.8 | - | B7 |
| 24 | JOY-R4-06 | 2 | D8 | 6 | 1 | S | 14.4 | - | B6 |
| 25 | VC-R4-11 | 1 | D9 | 8 | 3 | S | 12.8 | - | B4 |
| 26 | VC-R4-13 | 1 | D9 | 8 | 3 | S | 12.8 | - | B6 |
| 27 | VC-R4-15 | 1 | D9 | 8 | 3 | S | 12.8 | - | B7 |
| 28 | FN-R4-10 | 1 | G1.1 | 10 | 1 | S | 12 | - | B11 |
| 29 | VC-R4-14 | 1 | D9 | 8 | 2 | S | 11.2 | - | B7 |
| 30 | VC-R4-17 | 1 | D9 | 8 | 2 | S | 11.2 | - | B5 |
| 31 | VC-R4-18 | 1 | D9 | 8 | 2 | S | 11.2 | - | B1 |
| 32 | JOY-R4-07 | 1 | D8 | 6 | 2 | S | 8.4 | - | B2 |
| 33 | FN-R4-07 | 1 | D10 | 6 | 2 | S | 8.4 | - | B4 |
| 34 | FN-R4-08 | 1 | G4.2 | 6 | 2 | S | 8.4 | - | B8 |
| 35 | FN-R4-09 | 1 | D10 | 6 | 2 | S | 8.4 | - | B5 |
| 36 | FN-R4-11 | 1 | G1.1 | 10 | 3 | M | 8 | - | B11 |
| 37 | VC-R4-16 | 1 | D9 | 8 | 3 | M | 6.4 | - | B5 |

Owner decisions (not in the fix queue): ACT-R4-01 (4), ACT-R4-02 (3), FN-R4-03 (2), FN-R4-04 (2), ACT-R4-04 (+TAP-R4-04) (2), VC-R4-12 (1).

## Fix batches (round 4)

Lowest level first (theme > component > screen > server). Batches in the same wave touch **disjoint files** and can run in parallel; each starts from `main`. The test names below are the US-IDs the new tests must use. Only B6 edits `docs/decisions.md`. Other batches put decision notes in their PR body, and B11 copies them into `docs/decisions.md`.

| Batch | Theme (branch `improve/2026-12-13-<theme>`) | Findings | Files | Depends on | Tests to add |
|---|---|---|---|---|---|
| B1 | theme-components | VC-R4-01, TAP-R4-01, VC-R4-18 | `src/ui/components.tsx` (EmptyState title `accessibilityRole="header"`), `src/ui/OccurredPicker.tsx` (no year until 4 digits typed, autoFocus), `src/ui/Avatar.tsx`, `src/ui/theme.ts` (avatar size table); tests `src/ui/__tests__/components.test.tsx`, `Avatar.test.tsx`, new `OccurredPicker.test.tsx` | none (wave 1) | RNTL US-A11Y-02 (EmptyState title is a header); RNTL US-DATE-05 (pressing occurred-change leaves occurred null and focuses the year field); RNTL US-A11Y-01 (avatar font sizes come from theme) |
| B2 | story-screen | FN-R4-01, ACT-R4-06 (+TAP-R4-06, VC-R4-02, JOY-R4-03), VC-R4-03, TAP-R4-03 (+VC-R4-06), JOY-R4-07 | `src/app/story/[id]/index.tsx` (memory audience from the memory's people, not replyTo; Add your memory hidden for creator/teller; KeepOffMyPage card moved under the people chips; deleted-view wording "look after"), `src/ui/Memories.tsx` (memoryAudience line under the header); tests `StoryAfterSave.test.tsx`, `KeepOffMyPage.test.tsx`, `MemoryFixes.test.tsx` | none (wave 1) | RNTL US-MEMORY-04 (purged original: memory with other people does not say "Only you"); RNTL US-MEMORY-01 (teller/creator sees no Add your memory; a reader does); RNTL US-MEMORY-02 (Memories list states its audience); RNTL US-CONSENT-03 (keep-off control precedes the Delete link and has a header); RNTL US-DELETE-01 (no "owner or manager" on screen); the probe `zz-probe-r4.e2e.ts` R4-01 passes |
| B3 | memory-access | FN-R4-02, FN-R4-05 | new `supabase/migrations/20261213000100_memory_access_follow.sql` (recompute memories on `app.profile_access` insert/update/delete, or from revoke_manager / give_profile / step_down; existing migrations untouched), new `supabase/tests/database/memory_access.test.sql`, new `tests/e2e/memories.e2e.ts`, `src/api/hooks.ts` (useShareStory invalidates audience, story and stories) | none (wave 1) | pgTAP US-MEMORY-04 (a removed helper's memory stays with its teller; step-down and hand-over cases); e2e US-MEMORY-04 (probe R4-02 as a real test); jest `src/api/__tests__/hooks.test.tsx` US-MEMORY-02 (share invalidates the memories key) |
| B4 | cards-and-about-you | JOY-R4-02, VC-R4-05 (+JOY-R4-04; card part), VC-R4-11, FN-R4-07 | `src/ui/story.tsx` (memory byline and label; "written down by" when the writer differs from the teller; "no date yet"), `src/ui/AboutYou.tsx` ("<writer> wrote down a story <teller> told about you"; page through stories until older than 14 days); tests `story.test.tsx`, `AboutYou.test.tsx` | none (wave 1) | RNTL US-HOME-07 (byline names who wrote it down); RNTL US-MEMORIAL-03 (remembered teller is never named as the writer in About you); RNTL US-MEMORY-01 (memory card reads as a memory); RNTL US-DATE-01 (undated byline says no date yet); RNTL US-CONSENT-01 (About you finds a story past the first 20) |
| B5 | search | TAP-R4-05 (+VC-R4-07), VC-R4-04, VC-R4-17, FN-R4-09, VC-R4-16 | `src/app/(tabs)/index.tsx` (SearchButton only: focus param, label, border), `src/app/(tabs)/people.tsx` (title "Search", listAudience line above results, refresh both lists, one-line match excerpt rendered in StoryResults, with no change to StoryCard); tests `HomeFeed.test.tsx`, `Search.test.tsx` | none (wave 1) | RNTL US-HOME-01 (home-search navigates with focus 1 and has a unique name); RNTL US-PEOPLE-02 (pull to refresh refetches story results; results show the audience line and a match excerpt; screen has a title) |
| B6 | offers | VC-R4-09, VC-R4-08 (+JOY-R4-05), TAP-R4-07, JOY-R4-06, VC-R4-13 | `src/ui/Waiting.tsx` (banner action label; Not me / Not now look and caption; "Yes" wording; put-aside ids in AsyncStorage per account), `src/ui/arrival.ts` (arrival text for owner/manager accepts), `docs/decisions.md` (amend 2026-12-12 "Not now ... in app memory" to "on this device"); tests `Waiting.test.tsx`, `WaitingNotNow.test.tsx`, `WaitingRoles.test.tsx` | none (wave 1) | RNTL US-CLAIM-06 (claim refusal reads "Not me" in every case; caption says who is told); RNTL US-CONSENT-05 (Not now persists across a remount with AsyncStorage mocked; nothing is sent); RNTL US-MANAGE-08 (accepting a helper or hand-over offer leads to the one-time line); RNTL US-NOTIF-02 (banner shows a visible action word) |
| B7 | person-page | TAP-R4-08, FN-R4-06, VC-R4-15, VC-R4-14 | `src/app/person/[id]/index.tsx` (roles line links/scrolls to AccessCard; helper Cancel through attempt() with invalidate on error; label "Cancel ask"; arrival "Got it" ghost); tests `PersonScreen.test.tsx`, `PersonRoles.test.tsx` | none (wave 1) | RNTL US-MANAGE-01 (roles line opens the helper section); RNTL US-MANAGE-08 (cancel failure shows "This offer has ended." and the row clears); RNTL US-CLAIM-11 (arrival Got it is not primary) |
| B8 | invite-arrival | ACT-R4-03, ACT-R4-08, FN-R4-08 | `src/auth/pendingInvite.ts` (token in AsyncStorage for up to 30 days, cleared on accept or refuse; neutral message "Here's a story for you in Stories:"), `src/app/(auth)/sign-in.tsx`, `src/app/(auth)/welcome.tsx` (one line "Someone shared a story with you. Sign in to read it." with no name, title or text), `src/app/invite/[token].tsx`, `src/app/_layout.tsx` (await the async take); tests `sign-in.test.tsx`, `welcome.test.tsx`, new `src/auth/__tests__/pendingInvite.test.ts` | none (wave 1) | RNTL US-INVITE-03 (sign-in and welcome say a story waits, with no story details, G1.8); jest US-INVITE-03 (token survives a module reload, expires after 30 days, taken once); jest US-INVITE-01 (message makes no authorship claim) |
| B9 | memory-composer | TAP-R4-02 (+ACT-R4-05), JOY-R4-01, VC-R4-05 (memory-page "A memory of <title>" line) | new `src/app/story/[id]/memory.tsx` (modal with Cancel, modalOptions), `src/app/(tabs)/create.tsx` (remove replyTo), `src/app/_layout.tsx` (register the modal), `src/app/story/[id]/index.tsx` (push the modal; acknowledgement line after a memory is added; memory-of line), `src/ui/Memories.tsx` (call site :48); tests `AddMemory.test.tsx`, `CreatePrompt.test.tsx`, `modalOptions.test.tsx` | B2 (index.tsx, Memories.tsx), B8 (_layout.tsx), B4 (memory wording) | RNTL US-MEMORY-01 (Add your memory opens the modal; the Write tab never shows "Adding to"; after save a line names who will see it); Maestro US-MEMORY-01 guard in `e2e/flows/main.yaml` (B11) |
| B10 | home-modules | ACT-R4-07, VC-R4-10 | `src/app/(tabs)/index.tsx` (starter when the viewer has no non-self people even with shared stories; NextStep only when neither the banner nor About-you shows), `src/ui/NextStory.tsx`; tests `HomeFeed.test.tsx`, `HomeEmpty.test.tsx` | B5 (index.tsx, HomeFeed.test.tsx) | RNTL US-PROMPT-02 (invited reader with one shared story sees a starter); RNTL US-HOME-05 (at most 2 modules above the feed when About-you shows) |
| B11 | traceability-flows | FN-R4-10, FN-R4-11 | `tests/e2e/coverage.md` (regenerated from test names, totals checked), `docs/user-stories.md` (US-SEARCH-01 heading or rename; US-INVITE-03 status), new `e2e/flows/invite.yaml`, `e2e/flows/main.yaml` (add-memory, keep-off), `e2e/flows/screens.yaml` + `e2e/flows/scripts` (invite, memory modal, keep-off, about-you, search-results screens), `docs/decisions.md` (decision notes carried from B1-B10 PRs) | B2, B6, B8, B9, B10 (flows drive the final UI; B6 edits decisions.md first) | Maestro US-INVITE-01/02/03 (openLink invite while signed out, sign up, land on the story); Maestro US-MEMORY-01 and US-CONSENT-03; `trace.sh` gives 0 NOT-IN-COVERAGE/ORPHAN |

Waves: wave 1 is B1-B8 in parallel (disjoint files). Wave 2 is B9 (after B2, B4, B8) and B10 (after B5). Wave 3 is B11. Every batch runs the O6.4 guardrail diff checks. B3 adds a migration only and edits no existing migration. B2's FN-R4-01 is copy and UI only; the server behaviour behind it already follows the decision.

## Fixed
All batches merged into `improve/2026-12-13-features` (one PR into `main`). Each batch had a fresh re-verifier; none reported a blocking regression.

| Batch | Branch | Findings | Re-verify |
|---|---|---|---|
| B1 | theme-components | VC-R4-01, TAP-R4-01, VC-R4-18 | RESOLVED |
| B2 | story-screen | FN-R4-01, ACT-R4-06 (+TAP-R4-06, VC-R4-02, JOY-R4-03), VC-R4-03, TAP-R4-03 (+VC-R4-06), JOY-R4-07 | RESOLVED |
| B3 | memory-access | FN-R4-02, FN-R4-05 | RESOLVED (pgTAP `memory_access.test.sql`) |
| B4 | cards-and-about-you | JOY-R4-02, VC-R4-05 (card part), VC-R4-11, FN-R4-07 | RESOLVED (pgTAP `written_down_by.test.sql`) |
| B5 | search | TAP-R4-05 (+VC-R4-07), VC-R4-04, VC-R4-17, FN-R4-09, VC-R4-16 | RESOLVED |
| B6 | offers | VC-R4-09, VC-R4-08 (+JOY-R4-05), TAP-R4-07, JOY-R4-06, VC-R4-13 | RESOLVED |
| B7 | person-page | TAP-R4-08, FN-R4-06, VC-R4-15, VC-R4-14 | RESOLVED |
| B8 | invite-arrival | ACT-R4-03, ACT-R4-08, FN-R4-08 | RESOLVED |
| B9 | memory-composer | TAP-R4-02 (+ACT-R4-05), JOY-R4-01, VC-R4-05 (memory page) | RESOLVED |
| B10 | home-modules | ACT-R4-07, VC-R4-10 (reversible part) | RESOLVED (one-frame NextStep flash noted) |
| B11 | traceability-flows | FN-R4-10, FN-R4-11 | RESOLVED; `trace.sh` now in `npm run check`; Maestro `invite.yaml` PASS |
| D1 | authorship | FN-R4-03, FN-R4-04 (owner: only its writer) | RESOLVED (pgTAP `authorship.test.sql`) |
| D2 | invite-code | ACT-R4-01 stopgap (owner: short code now, https link at TestFlight) | RESOLVED (pgTAP `invite_code.test.sql`) |
| D3 | page-wording | VC-R4-12 (owner: "page") | RESOLVED |
| D4 | closure-hardening | account closure review findings | RESOLVED (pgTAP `closure_hardening.test.sql`) |
| R1 | closure-memories | MD-1 (final review: closure shrank a closing writer's memory) | pgTAP fails on the old code (2 of 35), passes on the fix |
| R2 | client-safety | CL-1 to CL-6 (final review) | RESOLVED (jest) |

Features built this round (owner decisions 2026-12-13): see and cancel invite links (US-INVITE-06), mention connected people (US-CONNECT), close an account with 14 days to change your mind (US-SELF-07).

### Final review (integrated branch)
Three reviewers (dropped behaviour across replaced functions, privacy and access, client), each finding checked by two independent verifiers. 9 raised; 7 confirmed by both (MD-1, CL-1 to CL-6, fixed in R1/R2); 2 refuted by both (AUTH-1, AUTH-2: claimed a mentioned connection could widen or purge someone else's story). *Corrected 2026-12-25: refuting them was wrong, both were true. The authorship rules stop a connection from taking over the teller or sharing, but they could still widen a story by adding their own connections or pages to it (SEC-2), and delete and at once erase a two-person story (SEC-6). Round 5 fixes both; see docs/decisions.md "2026-12-25 — Round 5, access and erasing".*

## Deferred, and why
- ACT-R4-01 (real fix): an https link that opens the app or a page about getting it needs a domain and hosting; waits for owner approval at TestFlight.
- ACT-R4-04 (+TAP-R4-04): waits for the https link.
- VC-R4-10 (feed-card part): owner kept About-you as its own card.
- Pre-existing, noted by R2: edit, give and ask sheets have no unsaved-changes guard (the memory sheet now has one).
- Known limit from R1: after a closure, a later change to the original story can still recompute a former writer's memory; a lasting fix needs a stored marker (owner question if it matters).

### Known feature gaps to build (not audit findings; planned slices)
- **US-INVITE-06: see and revoke my invite links.** Each "Invite with a link" tap mints a single-use 30-day token (story_invites.sql:55-71), even when the share sheet is dismissed, and there is no list or revoke. Slice: `api.list_story_invites(story)` and `api.revoke_story_invite(token)` (SECURITY DEFINER, teller-side only), a "Links you've sent" row in the sharing card, pgTAP plus e2e. Reuse a still-unused token when the sheet is dismissed. This does not widen access, but it touches invite links, so build it after the ACT-R4-01 decision.
- **ACT-10: connected people in the mention picker.** `useConnections` exists but is unused (hooks.ts:318), and the composer mentions only owned or managed profiles. That is why the US-CONSENT-01 scenario (mentioning another account's claimed profile) cannot happen. Slice: show connected people's claimed profiles in the picker, with the server checking mention rights in `create_story`/`edit_story`. Decide what the mentioned account is told (About you already covers it). This needs an owner check on whether mentioning someone else's page is allowed without their consent (G1.4).

## Owner decisions (answered 2026-12-13)
- ACT-R4-01: honest stopgap now (short invite code, "Have a code?"), https link at TestFlight with approval. Built (D2).
- ACT-R4-02: memories don't block claiming. Built (D1/authorship migration).
- FN-R4-03 / FN-R4-04: only a memory's writer may edit, delete or restore it; the writer can always delete their own. Built (D1).
- VC-R4-12: "page" on screen. Built (D3).
- VC-R4-10: kept About-you as its own card (default taken; re-measure later).
- ACT-R4-04: one "Send this story" entry waits for the https link (default taken).
- Account closure: stories stay for the people in them; pages pass to a helper; 14 days to change your mind. Built.

The briefs below are kept as the record of what was asked.

## Owner decisions needed (as briefed)

### ACT-R4-01: the invite link opens nothing for someone without the app (sev 4)
The only invite is `stories://invite/<token>` (pendingInvite.ts:13) and app.json has no associated domain. A recipient without Stories, who is the person the "No Stories account yet?" caption targets, gets text that opens nothing and no way to get the app. The B1 loop edge (story to someone without an account) is BROKEN. Options: (a) a universal https link on a Stories domain that opens the app, or a page saying how to get it. This needs public hosting and an approved domain, which is a deploy. Privacy: the page must show nothing about the story (G1.8). Effort M plus hosting. (b) Keep the link and add one plain line on how to get the app, plus a short code to type once installed. No hosting is needed. ux-evaluation.md pattern 1 warns that sending an elder to an app store first is out of line, which costs D3. Effort S-M. (c) Keep it as is, but say in the caption "Send this to someone who already has Stories". This is honest, but the loop stays broken. Effort S. **Recommendation:** (c) now, as a truthful stopgap with no new contact surface, and (a) as the real fix once the owner approves a domain and hosting (TestFlight stage).

### ACT-R4-02: an invited person who adds a memory can never claim their page (sev 3)
Accepting an invite makes Walter a reader under a new self profile. If he then adds a memory, his self profile is recorded in story_involvement, so a later "this is you" offer shows "Joining two pages isn't built yet" with no "That's me". Options: (a) a link made from a ghost profile's story carries a "this is you" offer. This contacts non-users with a claim and identity-claim risk; effort M. (b) After accepting, ask "Is this you?" only when the maker also sent an offer. Privacy-neutral; effort M. (c) Memories do not count toward selfHasStories / adopt_self until page merging exists. This is a server-only change; effort S; no one sees more. **Recommendation:** (c) now, and (b) later with the merge feature.

### FN-R4-03: may the people in a story rewrite or delete someone else's memory? (SPEC-QUESTION, sev 2)
`lock_story` checks only `can_view_story`, so Alex can rewrite Robin's memory ("Robin never held anything.") and delete it, while Robin is still shown as its teller. Joint ownership (decisions.md:13-15) allows this for stories; B5 and "you control your presence, not other people's memory" (decisions.md:70,93) point the other way for memories. Options: (a) only the memory's teller side may edit, delete or restore a memory (server refusal "Only whoever told this memory can change it.", Edit/Delete hidden). Privacy: it protects authorship. Effort S. (b) Keep joint ownership, but stamp edits by others ("Edited by Alex") and notify the teller. Effort M. (c) No change. **Recommendation:** (a). A memory is one person's words, and the original's people can still use Keep off my page or Remove from my stories.

### FN-R4-04: can a memory's teller erase their own memory? (SPEC-QUESTION, sev 2)
A memory's story_involvement includes the original's people, so a reader's memory of a two-person story already counts 3 and needs a "removal request (coming soon)". Robin cannot erase his own words. Options: (a) for memories, count only the teller side plus profiles actually mentioned in the memory. Effort S. Privacy: the teller regains control, and the others lose nothing that is theirs. (b) Do not insert followed people into story_involvement for memories at all. Effort S, but this touches the access model, so it needs a careful migration. (c) No change until removal requests exist. **Recommendation:** (a), as a new migration with pgTAP. It fits together with FN-R4-03 (a).

### ACT-R4-04 (+TAP-R4-04): one "Send this story" entry, and a send step at the T1 END (sev 2)
The sharing card offers email Share and then, below the fold, "Invite with a link", and neither names the person in the story. The T1 END offers no send at all. Both fixes add or rearrange entry points to invite links for non-users (Hard limits B1/B2), and ACT-R4-01 shows that the link does not open without the app. Options: (a) after ACT-R4-01 is decided, one "Send this story to Dad" button at the top of "Who can see it" and as a secondary button on the Saved note. It asks "Do they have Stories?" and leads to email or link. One explicit tap, one recipient (G3.5). Effort S-M. (b) Merge only the sharing card, with no T1 END entry. Effort S. (c) No change. **Recommendation:** (a), sequenced after ACT-R4-01.

### VC-R4-12: "page" or "profile" on screen? (sev 1)
Seven on-screen strings say "profile" and fifteen or more say "page", sometimes one line apart ("Who looks after this profile" over "You look after this page"). decisions.md:26 says the UI says "profile", while the later entries (:153-167) use "page". Options: (a) "page" everywhere on screen, and amend decisions.md:26. Effort S. (b) "profile" everywhere, and rewrite the later strings. Effort S-M. **Recommendation:** (a). It matches the newer decisions and the consent wording.

### VC-R4-10 (side question): About-you as a feed card?
B10 makes only the reversible change: NextStep is hidden while the banner or About-you shows. Whether About-you should become the first feed card with an "About you" label (fewer modules at large text) changes decisions.md:160. Recommendation: keep the decision and re-measure after B10.

### Account closure (design brief needed)
There is no way to close an account, and what happens to the stories, pages and memories it holds is undecided. It is irreversible and touches every person in those stories. Brief questions: what happens to stories told by the account (kept for co-owners or erased); pages it looks after with no other helper (hand-over first, or kept as remembered); its memories; its audit trail; an export before closing; and a grace period. Options: (a) closing requires handing over or erasing each sole-owned page, and the account's own stories stay with their co-owners under "a former member". (b) Close and erase everything the account alone owns after a 30-day grace period with export. (c) Defer until after TestFlight. **Recommendation:** write the design brief now (a with b's grace and export) and build after the owner signs off. Do not implement in this run.

## Needs people or a device (E2)
- No PLAUSIBLE findings this round: all 52 were CONFIRMED.
- Real iPhone: ACT-R4-08 (does iOS end the app during the trip to Mail for the code; the fix is planned anyway); ACT-R4-01 (what a stories:// link does in Messages/Mail without the app).
- Largest Dynamic Type on a real iPhone: Home with an About-you card (VC-R4-10 is an E0 estimate; the pack has no About-you state); TAP-R4-03 and TAP-R4-04 scroll counts at large text are estimates.
- VoiceOver on a real iPhone: the invite error route and other EmptyState screens (VC-R4-01), the memory card labels (VC-R4-05), and the offer card captions (VC-R4-08).
- Hallway test, person over 65: T2 invite arrival (ACT-R4-03 line), T5 offer answers (Not me / Not now), and the provisional TAP budgets (replace them after 5 sessions).

## Not assessed
- States missing from the evidence pack (E0 only): the invite route and accepting an invite after sign-up, the memory composer and Memories list with entries, Keep off my page as the subject, the About-you card, search results, a remembered teller in About you, and the accept acknowledgement. FN-R4-11 / B11 adds these to `npm run screens`.
- E2/E3 (people, cohorts): never claimed.

## Scorecards (docs/ux-evaluation.md §9), before → after
Not re-scored this round: the five audits were not re-run after the fixes. Every fixed finding was re-verified individually (table above). Re-score at the start of round 5.

## Commands and outcomes
| Command | Before (7261de7 / 98a17a9) | After (`improve/2026-12-13-features` 539d17d) |
|---|---|---|
| npm run check (typecheck, lint, trace, jest) | 294 jest pass | 427 jest pass; `trace.sh` 0 problems |
| npm run test:db | PASS | PASS (MD-1 test fails on the old code: 2 of 35) |
| npm run e2e:api | (not in baseline-r4.json) | PASS |
| npm run test:e2e | 149 pass / 18 todo | 159 pass / 18 todo |
| Maestro main + guards | main + 5 guards PASS | main + 6 guards PASS (new: invite.yaml) |
| npm run screens | 36 per variant | 49 per variant (default, large-text, dark) |

### Seen while running the pack (not yet filed as findings)
- At the largest text size the "Add your memory" sheet opens focused on the story field, already scrolled past "Adding to: <title>", so you don't see which story you're adding to without scrolling up (VC, sev 1-2). Candidate fix: don't auto-focus at accessibility sizes, or put the line in the header.
- At the largest text size, mentions of connections appear below the keyboard; the composer has to be scrolled to reach them (VC/TAP, sev 1).
- In the simulator, typing "@" in the title after "The swim" produced "...swimming pools @Pri" — iOS predictive text completing the word. Same account; not a draft leak. Confirm once on a device.

## Dropped findings (validation log)
- FN-R4-11: `findings.mjs validate` drops it ("files must be non-empty path:line entries": `e2e/flows/main.yaml` is cited without a line). The finding is about the absence of a flow, so there is no line to cite; the verifier confirmed it with the grep (0 flow files). It was kept as CONFIRMED, as relayed by the orchestrator, and not repaired.
- No other drops (51 kept by `validate` from the five r4 reports).

## Run on an iPhone
`npm run db:start`, then `npm run ios` (Simulator), or Expo Go on the same Wi-Fi (README.md "On your iPhone").

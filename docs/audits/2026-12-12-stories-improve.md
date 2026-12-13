# Stories improve run: 2026-12-12

- Base branch: `feat/quality-skills` (PR #13, which has the skills and `npm run screens`; `main` does not yet)
- Branches/PRs (stacked, all open):
  - wave 1: [#14](https://github.com/kanmingxu00/stories/pull/14), `improve/2026-12-12-wave1` → `feat/quality-skills`
  - wave 2: [#15](https://github.com/kanmingxu00/stories/pull/15), `improve/2026-12-12-wave2` → wave 1
  - wave 3: [#16](https://github.com/kanmingxu00/stories/pull/16), `improve/2026-12-12-wave3` → wave 2
  - round 3: [#17](https://github.com/kanmingxu00/stories/pull/17), `improve/2026-12-12-round3` → wave 3
- Start SHA: 4316cf5 (`feat/quality-skills`)   - Round-2 SHA: 78d5e90 (`improve/2026-12-12-wave3`)   - End SHA: 38d6f39 (`improve/2026-12-12-round3`)
- Merge permission: owner memory "POC: merge PRs freely". Finished PRs may be merged without review while Stories is a POC. No PR is merged, and the stack #14-#17 does not meet the O8 ship rule (see "Round 3").
- Evidence packs:
  - round 1: `e2e/artifacts/screens/`, generated 2026-12-12 00:49 at 4316cf5. Default 36, dark 36, large-text 5 + 2 failure shots.
  - round 2 (E1): generated 2026-12-12 10:31 at 78d5e90. Default 36, dark 36, large-text 22. The large-text run stops in the composer at 26.
  - round 3 (E1): generated 2026-12-12 11:50-12:11 at 38d6f39. Default 36, dark 36, large-text 36 (complete).
- Highest evidence level: E1   - Rounds: 3/3   - Budget: 3 rounds (O9)
- Stop reason (round 3, O9): the 3-round budget is spent. Round 3 resolved 18 of 23 re-verified items; 3 are open (TAP-05, FN-R2-04, JOY-R2-04), 1 PARTIAL (VC-R2-05), 1 owner decision (FN-R2-06). The stack is not shippable: one fixable G2.3 blocker (pill buttons, sev 3) plus owner decisions and device/person checks. See "Round 3" and "Stop (O9)".
- Round-2 stop note (kept): round 2 re-verified and re-scored. CONFIRMED severity-2+ findings that need no owner decision still exist (VC-R2-01, VC-R2-02, VC-R2-03, VC-R2-05, FN-R2-01, FN-R2-02, ACT-R2-01, ACT-R2-02), so O9 does not stop the loop yet. Round 3 is available.
- Scratch: `$SCRATCH` = /private/tmp/claude-501/s/263425467140/scratchpad (`merged.json`, `plan.json`, `priority.json`; round-1 draft of this ledger at `ledger-r1-draft.md`)
- Round 2 reports: `docs/audits/2026-12-12-audit-{functionality,fewest-taps,visual-clarity,enjoyability,activation-loop}-r2.md`
- Round 3: re-verification only (no new audit reports); results are in the "Round 3" section below.

## Round 3 (final round, O9)

- Branch/PR: [#17](https://github.com/kanmingxu00/stories/pull/17), `improve/2026-12-12-round3` → `improve/2026-12-12-wave3` (#16). Open, not merged. Stack: #14 → #15 → #16 → #17.
- End SHA: 38d6f39. Diff `origin/improve/2026-12-12-wave3..HEAD`: 43 files, +1416 / −114. One new migration, `20261212030100_names_and_refusals.sql`.
- Evidence pack (E1) from 38d6f39, 2026-12-12 11:50-12:11. Default 36, dark 36, large-text 36. The large-text run is complete for the first time (accessibility-extra-extra-extra-large, `screens.sh:48`).
- Tests on 38d6f39, as reported by the orchestrator (this writer did not re-run them): jest 194, pgTAP 80, `e2e:api` pass, `test:e2e` 130 pass / 20 todo, Maestro main + 5 guard flows pass.
- Re-verification: one fresh verifier per lens, each against the finding's `verify_how` / `fixed_if` and the new pack.

### Round-3 batches

| Batch | Commit | Findings targeted | What changed |
|---|---|---|---|
| R3-a large-text-layout | c100b63 | VC-R2-01 (sev 4), VC-R2-02 (sev 3), VC-R2-05, TAP-R2-02 | `Row stack` + `useStacked` for action pairs; `maxFontScale` display 1.6 / title 1.8 (`theme.ts:68`); modal Cancel `maxFontSizeMultiplier` 1.5; Edit/History above the sharing card |
| R3-b+d starter-and-audience | 03b691d | VC-R2-03, JOY-R2-01, ACT-R2-02, ACT-06 | `listAudience` said once per list; starter question carried into the composer by key (`promptText`); `NextStep` on a populated Home |
| R3-c retry-and-names | 4d6ce0e (+ d2ce2c3) | FN-R2-01, FN-R2-02, FN-R2-06, FN-R2-07, JOY-R2-02, ACT-R2-01 | `MyRequest.profileName`; `get_profile.lastOfferAnswer` (sender only, latest offer, 30 days); `onRetry` on story, person and history; `set_remembered` audits each closed request; `useGrantManager` invalidates `profileKeys` |
| R3-e small-polish | 6603fd2 | TAP-R2-01, TAP-R2-03, FN-R2-03, VC-R2-07, VC-R2-08, JOY-R2-03, VC-R2-09, TAP-07 | Return sends an offer; title gets the keyboard-bar Save; "Showing: …" + Clear; `DangerLink` for Delete permanently; "Mark as remembered" / "Undo remembered"; ask sheet read-only after Sent; tell-as focuses the body |
| harness | 38d6f39 | VC-20 (evidence), FN-R2-05/VC-R2-06 harness note | Maestro centres every scroll target; offers sent with Return. The large-text run now reaches 39 |

Not attempted in round 3: TAP-05 (second miss), JOY-R2-04, FN-R2-04.

### Re-verification of round-2 findings and round-1 PARTIALs

| ID | Sev | Round-3 verdict | Evidence (verifier) |
|---|---|---|---|
| VC-R2-01 | 4 | RESOLVED | large-text/13-you-scrolled: "Let them help" and "No thanks" both full width on screen; 21-story: Edit and History (2) stacked, no "Hist/ory"; 16-person-scrolled: "Sort and filter" wraps under "Stories" |
| VC-R2-02 | 3 | RESOLVED | `modal.tsx:19`; large-text/05-ask-sent and 20-give: Cancel inside its pill |
| ACT-R2-02 | 2 | RESOLVED | `create.tsx:16-35`; `StoryComposer.tsx:182-185` `composer-prompt`; `CreatePrompt.test.tsx`. E0/E2: no PNG of the starter entry. A brand-new account's question still names nobody |
| VC-R2-05 | 2 | **PARTIAL** | Titles no longer split (large-text/17). Body long words still split: 12-you-waiting "granddaught/er", 13-you-scrolled "exampl/e.com". Body is uncapped on purpose (PR #17 notes it) |
| VC-R2-03 (+JOY-R2-01) | 2 | RESOLVED | `story.tsx:155-162`, `audience.ts:22`; default/10-home one line above the cards; per-card text only in the VoiceOver label |
| FN-R2-02 | 2 | RESOLVED | `onRetry` in story/[id]/index.tsx:42, person/[id]/index.tsx:41, history.tsx:27, gated by `ErrorState.canRetry` (network/unknown only); `CantOpenRetry.test.tsx` |
| ACT-R2-01 | 2 | RESOLVED (display-name part held) | `names_and_refusals.sql:117-130`; refused line above Hand over (`person/[id]/index.tsx:313-333`); pgTAP `permissions.test.sql:252-274`, `handover.e2e.ts:158-171`, `PersonScreen.test.tsx:169-184`. E0/E2: no PNG of the refused state |
| TAP-R2-02 | 1 | RESOLVED | Edit :236 and History :242 before `<SharingCard>` :247; large-text/21-story first screenful |
| TAP-R2-03 | 1 | RESOLVED | `inputAccessoryViewID` on story-title :175 and story-body :214 |
| FN-R2-01 (+JOY-R2-02) | 2 | RESOLVED (naming who declined held) | `contract.ts:83`; trigger stores `app.display_name` at insert; `Waiting.tsx:152`; `Waiting.test.tsx:82` "…look after June Rivera"; e2e row in `handover.e2e.ts` |
| TAP-R2-01 | 1 | RESOLVED | `give.tsx:47-48` `returnKeyType="send"` + `onSubmitEditing`; large-text/20-give shows the send key |
| FN-R2-04 | 1 | **OPEN** | `trace.sh` still 1 NOT-IN-COVERAGE (US-MEMORIAL-01); `coverage.md:22` says 126 vs 130 real (handover row 12, now 14); F31 still "Planned" |
| VC-R2-07 | 1 | RESOLVED | `DangerLink` (`story/[id]/index.tsx:75,266-279`); default/38-story-deleted |
| VC-R2-08 (+JOY-R2-03) | 1 | RESOLVED | `Remembered.tsx:46,50,60,92`; no "passed-away marker" left in src. E0: remembered state not in the pack |
| VC-R2-09 | 1 | RESOLVED | `ask/[id].tsx:26,38`; large-text/05-ask-sent segment greyed (note field keeps its border, nit) |
| FN-R2-03 | 1 | RESOLVED | "Showing: with you, sorted by when added" + Clear (`person/[id]/index.tsx:58,128-142`); `polish.test.tsx` |
| FN-R2-06 | 1 | **OWNER-DECISION** (audit half fixed) | `set_remembered` audits `profile.request_declined` per closed request with the asker as target, pgTAP `permissions.test.sql:285-289`. The "They said no thanks" wording is held |
| FN-R2-07 | 1 | RESOLVED | `hooks.ts:135` invalidates `profileKeys(profileId)`, which includes `['story']` |
| JOY-R2-04 | 1 | **OPEN** | `arrival.ts:21` still `Alert.alert`; not in the round-3 diff |
| TAP-05 (r1 PARTIAL) | 2 | **OPEN** (second miss) | No "Owner: … · Manager: …" under the name; `AccessCard` still at :157 after `StoryList` :144; default/15-person; IC-13 still 2 scrolls |
| TAP-07 (r1 PARTIAL) | 1 | RESOLVED | `create.tsx:51,71`; `polish.test.tsx:258-275`. E0/unit only: `main.yaml:96-105` still taps the title first |
| VC-20 (r1 PARTIAL) | 2 | RESOLVED | large-text/35-you-new: Sign out full width above the tab bar; `maestro-large-text.log:83-87,270-273` taps it and reaches sign-in |
| ACT-06 (r1 PARTIAL) | 2 | RESOLVED | `(tabs)/index.tsx:26`, `NextStory.tsx:94-115`; default/10-home "Write a story about Uncle Ray" (count never shown, G3 ok). At AX5 it sits below the first screenful |

Counts: 23 items re-verified (19 round-2 merged findings + 4 round-1 PARTIALs).

| | RESOLVED | PARTIAL | OWNER-DECISION | OPEN |
|---|---|---|---|---|
| Round-2 findings (19) | 15 | 1 (VC-R2-05) | 1 (FN-R2-06) | 2 (FN-R2-04, JOY-R2-04) |
| Round-1 PARTIALs (4) | 3 (TAP-07, VC-20, ACT-06) | 0 | 0 | 1 (TAP-05) |
| **Total (23)** | **18** | **1** | **1** | **3** |

All 5 verifiers agreed on every shared ID (TAP-05 NOT-RESOLVED ×5; TAP-07, VC-20, ACT-06 RESOLVED ×5). Two RESOLVED calls also carry a held privacy part (FN-R2-01/JOY-R2-02, ACT-R2-01); those parts are in the owner decisions below.

Overall status of the 77 round-1 findings after round 3: 63 RESOLVED (60 + TAP-07, VC-20, ACT-06), 0 PARTIAL, 13 OWNER-DECISION, 1 OPEN (TAP-05).

### Regressions and new evidence (visual-clarity verifier)

| Title | Sev | Gate/Dim | Evidence | Cause |
|---|---|---|---|---|
| Multi-line pill buttons turn into circles at the largest size; white label text spills off the fill onto the white card | 3 | G2.3 | large-text/36-story-just-saved (`Write another story about Dad`: a circle with "W" and "about Dad" outside the fill); 13-you-scrolled "Let them help"; 16-person-scrolled "Hand over Dad's page" overruns the curve | `components.tsx:349` `borderRadius: radius.pill` on a button whose label wraps. Not introduced by the round-3 diff; first visible now because the large-text pack reaches 36. Round-3 stacking gives more buttons a full-width wrapped label, so it shows on more screens |
| Capping display/title growth inverts hierarchy at the largest size: titles render smaller than body | 2 | D9 (G2.3 not failed: nothing is cut off) | large-text/02-home-sam: title ~40 pt under body ~53 pt; 10-home "Stories" smaller than its subtitle; 13-you-scrolled card title "Alex" smaller than the email under it | **Introduced by round 3** (`theme.ts:68` `maxFontScale`, the R3-a fix for VC-R2-05) |

The other four verifiers reported no regressions. Neither item lowers a scored dimension (D9 stays 2), but the sev-3 item keeps G2 failing.

Still unfiled from round 1 (no verifier has run them; carried to the follow-up list): share and Add manager reveal account existence (G1.3, accepted in decisions.md); "Every change is kept." (`history.tsx:38`, still present) while purge erases every version; claim-card count may include deleted stories; swipe-down discards edit-sheet text; what "Remove from my stories" does; no successor and no line saying it isn't built (`grep -rniE "successor|succession" src` still empty).

### Scorecards after round 3 (docs/ux-evaluation.md §9)

Same method as round 2: scores 0-3, never 4 at E1; points = weight × score ÷ 4; weighted = 100 × Σpoints ÷ Σweights of the applicable dimensions. "R1" = 4316cf5, "R2" = 78d5e90, "R3" = 38d6f39.

#### Release scorecard

| Gate | R1 | R2 | R3 | Line relied on (R3) |
|---|---|---|---|---|
| G1 Privacy and consent | Fail | Fail | Fail | G1.3 known and recorded (unchanged; `profileName` is only kept where the asker could see the person, no new leak). G1.4 owner decision ACT-03. G1.1 Pass: `lastOfferAnswer` and `profileName` are gated in SQL (owner-sender only; asker's own requests only). G1.2, 1.5, 1.8 Pass |
| G2 Accessibility | Fail (7 of 8) | Fail (G2.3) | Fail (G2.3) | Old G2.3 causes fixed (VC-R2-01, -02, VC-20). New G2.3 cause: pill buttons spill text (large-text/36). 2.4 reading order Unverified |
| G3 No dark patterns | Fail (6, 7, 9) | Fail (7) | Fail (7) | 9 Pass, 1 Fail: G3.7 account closure, owner decision JOY-04. `NextStep` never shows a count |
| G4 Honest claims | Fail | Pass (minor gaps) | Pass (minor gaps) | FN-R2-01 fixed; FN-R2-06 audit fixed, wording held. Gaps: `coverage.md` totals (FN-R2-04, sev 1); "Every change is kept." and the successor line are unfiled round-1 handoffs |

| # | Dimension | W | R1 | R2 | R3 | Points R1 → R2 → R3 | Clause that decided R3 |
|---|---|---|---|---|---|---|---|
| D1 | First-run value | 14 | 2 | 2 | 2 | 7.0 → 7.0 → 7.0 | Starter question now carries into the composer, but on a brand-new account it names nobody (32-home-empty) |
| D2 | Effort to first story | 12 | 2 | 2 | 2 | 6.0 → 6.0 → 6.0 | IC-10 down to 4T; Give sends on Return; Edit/History 0 S at large text. Held by anchor 3's first clause and IC-13 still 2 S (TAP-05) |
| D3 | "A story about you" loop | 16 | 1 | 1 | 1 | 4.0 → 4.0 → 4.0 | Sender now told of a refusal; nothing reaches a person without an account (ACT-01, -02, -05) |
| D4 | Who can see what | 10 | 1 | 2 | 2 | 2.5 → 5.0 → 5.0 | Said once per list in one phrasing; still not tappable to list readers by name |
| D5 | Second story and reply | 10 | 1 | 2 | 2 | 2.5 → 5.0 → 5.0 | Named next step after save and on Home (below the fold at AX5). Anchor 3 needs Add your memory (ACT-04) |
| D6 | Weekly reason that ends | 12 | 1 | 1 | 1 | 3.0 → 3.0 → 3.0 | Calm named next step and an end line; nothing dated to this week |
| D7 | Archive durability | 6 | 2 | 2 | 2 | 3.0 → 3.0 → 3.0 | No change; purge/backup wording is an owner decision |
| D8 | Emotional tone | 6 | 1 | 2 | 2 | 1.5 → 3.0 → 3.0 | Card disclaimer gone, "Undo remembered". Held by the system-alert arrival (JOY-R2-04), Owner/Manager nouns (JOY-14), remembered state not in the pack |
| D9 | Readability | 8 | 1 | 2 | 2 | 2.0 → 4.0 → 4.0 | Rows stack, titles don't split. Held by body mid-word splits (VC-R2-05), titles smaller than body at AX5, circle buttons |
| D10 | Error/empty/offline | 6 | 2 | 2 | 2 | 3.0 → 3.0 → 3.0 | 12 of 12 data screens have Try again (upper 2). Offline drill and draft-not-lost still unobserved |

R1 Σ = 7.0+6.0+4.0+2.5+2.5+3.0+3.0+1.5+2.0+3.0 = **34.5**.
R2 Σ = 7.0+6.0+4.0+5.0+5.0+3.0+3.0+3.0+4.0+3.0 = **43.0**.
R3 Σ = 7.0+6.0+4.0+5.0+5.0+3.0+3.0+3.0+4.0+3.0 = **43.0** (÷ 100 × 100), coverage 100, E1. Change R2 → R3: **0.0**. Round 3 removed the blockers that sat below the next anchors (G2.3 clipping, retry, named answers) but no dimension reached its next anchor; each is now held by an owner decision or by one named item (TAP-05, JOY-R2-04, body word splits, pill buttons).

#### Flows

No dimension score moved in any flow, so every weighted score equals round 2. Only the gates changed.

| Flow | Evidence | Coverage | R1 | R2 | R3 | Σpoints R3 | Gates R3 (G1 / G2 / G3 / G4) | Gate change in R3 |
|---|---|---|---|---|---|---|---|---|
| Release | E1 | 100 | 34.5 | 43.0 | 43.0 | 43.0 | Fail / Fail / Fail / Pass | G2.3 cause changed (pill buttons) |
| T1 First story, alone | E1 | 56 | 42.0 | 50.0 | 50.0 | 7.0+6.0+5.0+3.0+4.0+3.0 = 28.0 | Pass / Fail / Pass / Pass | "Hist/ory" fixed; after-save "Write another story about Dad" is a circle with spilled text (large-text/36) |
| T2 Invited read | E1 + E0 | 40 | 18.8 | 40.0 | 40.0 | 4.0+5.0+3.0+4.0 = 16.0 | Fail / Unverified / Pass / Pass | — |
| T3 Add your memory | — | — | not built | not built | not built | — | Fail (G1.4) | — |
| T4 Choose and check an audience | E1 | 24 | 20.8 | 50.0 | 50.0 | 5.0+3.0+4.0 = 12.0 | Fail / Unverified / Pass / Pass | G2 Fail → Unverified: 21-story stacks, no clipping; 2.4 order |
| T5 Claim a profile | E1 + E0 | 30 | 25.0 | 36.7 | 36.7 | 4.0+3.0+4.0 = 11.0 | Fail / Fail / Pass / Pass | "No thanks" now reachable; "Let them help" overruns its pill (13-you-scrolled) |
| T6 Mark as remembered | E0 | 14 | 25.0 | 50.0 | 50.0 | 3.0+4.0 = 7.0 | Pass / Unverified / Pass / Pass | G4 gap FN-R2-06 now audited; wording held |
| T7 Get a copy | E1 | 20 | 40.0 | 50.0 | 50.0 | 3.0+4.0+3.0 = 10.0 | Pass / Unverified / Pass / Pass | — |
| T8 Older user at large text | E1 (complete AX5 pack) | 26 | 25.0 | 38.5 | 38.5 | 3.0+3.0+4.0 = 10.0 | Fail / Fail / Pass / Pass | VC-R2-01/-02, VC-20 fixed; pill buttons (36, 13, 16) |
| T9 Object to being mentioned | — | — | not built | not built | not built | — | Fail (G1.4) | — |
| T10 A normal Monday | E1 | 42 | 32.1 | 42.9 | 42.9 | 5.0+3.0+3.0+4.0+3.0 = 18.0 | Pass / Unverified / Pass / Pass | — |
| T11 Second story | E1 | 36 | 37.5 | 50.0 | 50.0 | 6.0+5.0+3.0+4.0 = 18.0 | Pass / Fail / Pass / Pass | Edit-sheet Cancel and "Hist/ory" fixed; the after-save primary is the circle button (large-text/36) |
| T12 Something goes wrong | E0 (offline) + E1 | 20 | 40.0 | 50.0 | 50.0 | 3.0+4.0+3.0 = 10.0 | Pass / Unverified / Pass / Pass | Detail screens now retry; code step at AX5 now in the pack (large-text/30-code) |
| T13 Who looks after this? | E1 | 20 | 32.5 | 50.0 | 50.0 | 3.0+3.0+4.0 = 10.0 | Fail / Fail / Pass / Fail | "Sort and filter" fixed; "Hand over Dad's page" overruns its pill (16-person-scrolled). G4 successor line unfiled |

No flow went down; no flow went up. Every flow still has a Fail or an Unverified gate.

### Ship rule (O8) for the stack #14 → #15 → #16 → #17

The stack is judged as one change: R1 (4316cf5) → R3 (38d6f39). Clauses: (1) every gate Pass, Unverified is not Pass; (2) no open severity-4 finding; (3) no open severity-3 finding in D1-D3; (4) the score is not lower.

| Clause | Result | What passes | What fails, and why |
|---|---|---|---|
| 1 Gates | **Fail** | G1.1, G1.2, G1.5, G1.6, G1.7 (vacuous), G1.8; G2.1, 2.2, 2.5, 2.6, 2.7, 2.8, 2.4 names/roles/headings; G3 lines 1-6, 8-10; G4 (minor gaps) | **Fixable, not an owner decision:** G2.3 pill buttons (sev 3). **Owner decisions only:** G1.4 (ACT-03), G3.7 (JOY-04), G1.3 (accepted in decisions.md; still a Fail by §2). **Unverified (needs a real iPhone or a person):** G2.4 reading order and VoiceOver; G2.3 for a very long story in the composer at AX5; T13 G4 successor line (unfiled handoff) |
| 2 No sev 4 | **Fail, owner decisions only** | VC-R2-01 resolved; no fixable sev 4 open | ACT-01, ACT-02, ACT-03 |
| 3 No sev 3 in D1-D3 | **Fail, owner decisions only** | No fixable sev 3 in D1-D3 (the pill item is G2/D9) | ACT-04, ACT-05, ACT-10 |
| 4 Score not lower | **Pass** | Release 34.5 → 43.0 → 43.0; every flow ≥ round 2 | — |

**Verdict: not shippable.** One fixable blocker is left (the pill-button spill, G2.3 sev 3, a one-file change in `components.tsx:349`: use a rounded-rectangle radius when the label wraps or when stacked). After that, the stack would fail only on owner decisions and on lines that need a person or a device:
- **Unverified until a real iPhone / a person:** G2.4 reading order and VoiceOver labels on Home, story, person, You and the composer; the hallway test with a person over 65 (T1, T5, T6, T8, T12, SEQ and completion); the composer with a long story at AX5; the offline drill (simulator is enough, not run).
- **Fail only because of owner decisions:** G1.4, G3.7, G1.3, and severity 4/3 ACT-01, -02, -03, -04, -05, -10.

Per PR: #14, #15 and #16 are unchanged from round 2 except that their G2.3 failures (VC-R2-01, VC-R2-02) are now fixed by #17; none ships on its own. None was merged: O6 allows merging only a batch that met O8, and the owner's "merge freely" memory does not override that rule for this run.

### Stop (O9)

Three rounds are done, which is the budget. The loop stops here. It does not stop because the release is shippable: it is not.

Left for a follow-up (not owner decisions), in priority order:
1. Pill buttons with a wrapping label (sev 3, G2.3). Small.
2. Title smaller than body at AX5 (sev 2, D9, introduced by round 3). Raise the title cap or scale titles relative to body.
3. TAP-05 owner/manager line under the name (sev 2, D2/D7). Missed in rounds 2 and 3, so per O7 it leaves the loop as OPEN.
4. VC-R2-05 body long-word splits (sev 2, PARTIAL).
5. JOY-R2-04 claim arrival as a system alert (sev 1), FN-R2-04 coverage totals and F31 status (sev 1).
6. File the six round-1 handoffs listed above, starting with "Every change is kept." and the successor line (both G4).
7. Harness: mark June remembered in the seed so T6 can be seen at E1; add a Maestro flow for the tell-as and starter entries.

Then the owner decisions below, and the device/person checks under "Needs people or a device".

---


## Counts per lens

### Round 1 (77 findings after merging by root cause)

| Lens | Raised | Dropped (reason) | After merge | CONFIRMED | REFUTED | PLAUSIBLE | Refutation rate |
|---|---|---|---|---|---|---|---|
| audit-functionality (FN) | 18 | 0 | 17 | 17 | 1 (FN-18) | 0 | 6% |
| audit-fewest-taps (TAP) | 12 | 0 | 11 (TAP-09 into VC-01) | 12 | 0 | 0 | 0% |
| audit-visual-clarity (VC) | 25 | 0 | 24 (VC-16 into TAP-03) | 25 | 0 | 0 | 0% |
| audit-enjoyability (JOY) | 18 | 0 | 12 (6 merged) | 18 | 0 | 0 | 0% |
| audit-activation-loop (ACT) | 13 | 0 | 13 | 13 | 0 | 0 | 0% |
| **Total** | **86** | **0** | **77** | **85** | **1** | **0** | 1% |

### Round 2: status of the 77 round-1 findings

| Lens | Merged | RESOLVED | PARTIAL | OWNER-DECISION | OPEN / REGRESSED |
|---|---|---|---|---|---|
| FN | 17 | 15 | 0 | 2 (FN-12, FN-16) | 0 |
| TAP | 11 | 8 | 2 (TAP-05, TAP-07) | 1 (TAP-02) | 0 |
| VC | 24 | 22 | 1 (VC-20) | 1 (VC-23: the 14 pt body only, `.meta` is fixed) | 0 |
| JOY | 12 | 10 | 0 | 2 (JOY-04, JOY-14) | 0 |
| ACT | 13 | 5 | 1 (ACT-06) | 7 (ACT-01, -02, -03, -04, -05, -10, -12) | 0 |
| **Total** | **77** | **60** | **4** | **13** | **0** |

Round 1 listed 12 owner decisions. VC-23 now counts as the 13th, because its only open part is the owner's 14 pt question. FN-06 counts as RESOLVED: "forever" is gone. Its sub-question (whether the purge happens after 30 days or at once, and what to say about backups) is still with the owner.

Notes on the round-2 status calls:
- The TAP auditor's note says "7 RESOLVED", but its own carried list shows 8 (TAP-01, -03, -04, -06, -08, -10, -11, -12). This ledger uses 8.
- FN-04 and FN-11 were judged from migrations, code and passing suite tests (`handover.e2e.ts:80-94`, `book.test.ts:40-52`). The probes were not re-run, because the e2e database was off-limits to the auditor.

### Round 2: new findings

| Lens | Raised | Dropped (reason) | After merge | CONFIRMED | REFUTED | PLAUSIBLE | Refutation rate |
|---|---|---|---|---|---|---|---|
| FN | 7 | 0 | 6 | 6 | 1 (FN-R2-05) | 0 | 14% |
| TAP | 3 | 0 | 3 | 3 | 0 | 0 | 0% |
| VC | 9 | 0 | 7 | 7 | 2 (VC-R2-04, VC-R2-06) | 0 | 22% |
| JOY | 4 | 0 | 1 (JOY-R2-01 into VC-R2-03, JOY-R2-02 into FN-R2-01, JOY-R2-03 into VC-R2-08) | 4 | 0 | 0 | 0% |
| ACT | 2 | 0 | 2 | 2 | 0 | 0 | 0% |
| **Total** | **25** | **0** | **19** | **22** | **3** | **0** | 12% |

No lens is over the 40% refutation threshold.

Round-2 merges by root cause:

| Kept ID | Merged from | Root cause |
|---|---|---|
| FN-R2-01 (sev 2) | JOY-R2-02 | `MyRequest` has no profile name, and the asker can't see the profile, so the decline reads "…look after them" (`Waiting.tsx:59-70,146`; `contract.ts:71-77`; `offers_and_paging.sql:186-191`) |
| VC-R2-03 (sev 2) | JOY-R2-01 | One fixed `cardAudience` sentence on every non-reader card (`story.tsx:63,124`) |
| VC-R2-08 (sev 1) | JOY-R2-03 | `Remembered.tsx` copy: "Mark as passed away", "Mark as remembered" and "Remove the passed-away marker" all name one act |

What the three REFUTED findings leave behind:
- **FN-R2-05 and VC-R2-06 (composer at the largest text size).** The large-text run stopped because Maestro's snapshot timed out ("main thread busy for 30.0s") inside `common/dismiss_composer_keyboard.yaml`. Its `scrollUntilVisible UP` swipe probably starts inside the multiline body.
  - In `step-196` and `26-create-mention-picker` the body fills about 40% of the screen, and the About/When area and the picker can be dragged.
  - `Screen` sets `keyboardDismissMode="interactive"` (`components.tsx:73-76`), and Save rides on the keyboard bar at the largest size.
  - **Verdict:** not shown to be a real-user problem.
  - **Left over (nit, severity 1):** the keyboard bar has no Done or hide-keyboard button.
  - **Still unproven, needs a device (E2):** a very long story at AX5 could leave nothing outside the box to drag.
  - **Harness fix:** start the swipe outside the story field, or dismiss the keyboard through a control, so the pack captures 27-39 at large text.
- **VC-R2-04 (person page opens with 4 buttons).** These buttons are the deliberate TAP-05 placement. At most a severity-1 nit: make the secondary actions smaller at AX sizes.

## Fixed

Each round-1 finding was re-verified on `improve/2026-12-12-wave3` against its `verify.fixed_if` (details in the `-r2.md` reports). "Failed before" is the round-1 CONFIRMED evidence in `docs/audits/2026-12-12-audit-*.md`.

| PR | Batch | IDs RESOLVED | Tests added or changed (US-ID, file) | RESOLVED by (round-2 evidence) | Notes |
|---|---|---|---|---|---|
| [#14](https://github.com/kanmingxu00/stories/pull/14) | B1 component-controls | VC-05, VC-03, VC-04, VC-06, VC-11 | RNTL US-A11Y-03 / -01, `src/ui/__tests__/components.test.tsx` | `components.tsx:317,325,332` minHeight 44; stacks at fontScale > 1.35 (`:208`); check mark on selected Chip (`:181-186`); large-text/11-home-scrolled | Waiting pairs at 44 pt with more padding now overflow at the largest size (VC-R2-01) |
| #14 | B2 modal-cancel-ask | VC-01 (+TAP-09), VC-02, VC-24 | Maestro `e2e/flows/modal-cancel.yaml` (US-A11Y-02/03/07) | `modal.tsx:28` CancelButton on 4 sheets; no `setTimeout` in `ask/[id].tsx`; "Ask about X" | Brought in VC-R2-02 (Cancel label uncapped) and VC-R2-09 (sheet still editable after Sent) |
| #14 | B3 waiting-cards | FN-02, JOY-02, VC-25, JOY-12 | RNTL `src/ui/__tests__/Waiting.test.tsx` (US-NOTIF-02, US-MANAGE-01/-08, US-HOME-03) | `Waiting.tsx:146-148` shows decided requests; equal `secondary` pairs; "No thanks"; banner names Sam | The decline can't name the person (FN-R2-01) |
| #14 | B4 sign-in-code | TAP-03 (+VC-16), TAP-04 | RNTL `sign-in.test.tsx` (US-AUTH-01, US-A11Y-04) | `sign-in.tsx:56,74` autoFocus; verifies at the 6th digit (`:42-46`); default/30-code | — |
| #14 | B5 story-screen-truth | FN-01, FN-05 (+JOY-07), FN-06, JOY-17, VC-15 | e2e `tests/e2e/sharing.e2e.ts:142-147` (US-AUD-07, US-AUD-04); migration `20261212000100_story_audience_truth.sql` | `audienceSentence(lookedAfterBy)`; `readerNote(sharedByName)`; no "forever" in src; Delete is a small link | Longer sharing card pushes Edit and History down at large text (TAP-R2-02); `useGrantManager` misses `['story']` (FN-R2-07); deleted view uses a pink button (VC-R2-07) |
| #14 | B6 book-export | FN-10, FN-11 | Jest `src/domain/__tests__/book.test.ts:40-52` (US-EXPORT-03) | `keys.book` invalidated; `storyHeading` fallback | VC-23 `.meta` fixed; 14 pt body is an owner decision |
| #14 | B7 server-offers-paging | FN-04, FN-17 | e2e `handover.e2e.ts:80-94`, `timelines.e2e.ts:87`; migration `20261212000200_offers_and_paging.sql` | `end_pending_offers`, `offer_is_live`; page_size+1 fetch | — |
| #14 | B8 person-page-actions | TAP-12, FN-03 (+JOY-18), FN-09 (TAP-05 PARTIAL) | Maestro `e2e/flows/person-actions.yaml` | Book and Give above the list; one "Sort and filter"; "We don't send them anything…"; cancel error shown | TAP-05: owner/manager line still 2 scrolls down. The hidden-but-applied filter is FN-R2-03 |
| [#15](https://github.com/kanmingxu00/stories/pull/15) | B9 claim-arrival | ACT-08 (+JOY-06), ACT-09 (+JOY-09), JOY-01 | RNTL `welcome.test.tsx`; Maestro `e2e/flows/claim-arrival.yaml`; migration `20261212010000_decline_offer_before_onboarding.sql` | "Not me" really declines (`welcome.tsx:86-93`); `offerMeaning`; arrival routes to `/person/[id]` | Sender is never told about a refusal (ACT-R2-01); arrival is a system alert (JOY-R2-04) |
| #15 | B10 composer | TAP-01, TAP-08, VC-13 (TAP-07 PARTIAL) | RNTL `StoryComposer.test.tsx` (US-COMPOSE-05/-06, US-DATE-01, US-AUD-07) | Keyboard-bar Save (`StoryComposer.tsx:257-277`); one-line When; audience sentence above Save | TAP-07: the tell-as entry still opens unfocused. Title field has no keyboard Save (TAP-R2-03) |
| #15 | B12 people-and-you-copy | ACT-11 (+JOY-10), JOY-11, JOY-13, TAP-06, ACT-13 | Maestro `e2e/flows/people-you.yaml`; RNTL `PeopleYou.test.tsx:105` | No deficit labels; no tallies; You lists names; You → book in 2 taps; Add a person → composer | — |
| [#16](https://github.com/kanmingxu00/stories/pull/16) | B11 handover-wording | VC-21 (+JOY-16), TAP-11 | grep, RNTL | "Hand over" everywhere; give-email autoFocus | Return does nothing on the give email (TAP-R2-01) |
| #16 | B13 story-card-a11y | VC-07, VC-12, VC-09, VC-08, VC-19 | Jest `occurred.test.ts`; RNTL `story.test.tsx` (US-A11Y-02, US-HOME-04, US-CLAIM-06) | Card labels from their parts; 7 header roles; underline only when it opens; ask chip verb | Same generic audience sentence on every card (VC-R2-03 + JOY-R2-01) |
| #16 | B14 after-save-next-step | JOY-05, ACT-07, VC-22, TAP-10 (ACT-06 PARTIAL) | Maestro `e2e/flows/after-save.yaml` | "Saved to Dad's stories." + "Write another story about Dad"; starter question; tab "Write"; Return sends | ACT-06: no named step on a populated Home. Starter question is dropped on tap (ACT-R2-02) |
| #16 | B15 type-and-contrast | VC-14, VC-17, VC-10, VC-18 (VC-20 PARTIAL) | `contrast.mjs`; RNTL disabled Button | caption and overline 15 pt; inputBorder 3.13-4.11:1; no capitals; neutral disabled fill | VC-20: Sign out at the largest size not re-run (pack stops at 26) |
| #16 | B16 error-and-end-states | FN-07, FN-08, JOY-15, JOY-08 | RNTL `ErrorStates.test.tsx:105,114,127` (US-OFFLINE-01, US-PEOPLE-02, US-HOME-03, US-AUD-04) | LoadError + Try again on lists and tabs; "No one matches"; "That's every story for now."; CantOpen | Story, person and history pages have no Try again (FN-R2-02) |
| #16 | B17 memorial-marker | JOY-03 | pgTAP `permissions.test.sql:185-192`; e2e `profiles.e2e.ts:179,204` (US-MEMORIAL-01); RNTL `MemorialMarker.test.tsx` | Owner-only marker; no Give or "This is me" for a remembered profile | Brought in FN-R2-06 (auto-decline reads as "no thanks"), VC-R2-08 + JOY-R2-03 (wording) |
| #16 | B18 traceability | FN-13, FN-14, FN-15 | `trace.sh` 0 ORPHAN | coverage.md regenerated; §8 states | Drifted again after the memorial merge (FN-R2-04: 126 vs 128; F31 still "Planned") |

Totals: #14 resolved 26 (+1 PARTIAL), #15 resolved 11 (+1 PARTIAL), #16 resolved 23 (+2 PARTIAL), 60 in all.

## Still open

- **PARTIAL (4)**:
  - TAP-05: who owns and manages the profile is ≥2 scrolls down on the person page (IC-13).
  - TAP-07: the tell-as composer (`?teller=`) opens unfocused (+1 T on IC-10).
  - VC-20: Sign out at the largest text size was not re-run.
  - ACT-06: a Home that has stories offers no named next step.
- **OWNER-DECISION (13)**: see "Owner decisions needed".
- **Round-2 CONFIRMED (19 after merge)**: see the priority list.
- **Round-1 handoffs never filed** (still open, to route next round):
  - share and Add manager reveal whether an email has an account (G1.3, recorded as accepted in decisions.md);
  - "Every change is kept." (`history.tsx`) while purge erases every version;
  - the claim-card story count may include deleted stories;
  - swiping an edit sheet down discards text;
  - what "Remove from my stories" does;
  - the person page has no successor and does not say that this isn't built. `grep -rniE "successor|succession" src` is empty, so the T13 G4 line below fails on this.

## Deferred, and why

- The 13 owner decisions below: they are not to be built until the owner answers.
- FN-R2-05, VC-R2-06: REFUTED. Device check listed under E2.
- VC-R2-04: REFUTED. It reverses the TAP-05 fix.
- PARTIALs TAP-05, TAP-07, VC-20, ACT-06: not resolved in round 2. Each gets one more attempt in round 3 (O7: not resolved goes back to O6 once). VC-20 needs only the large-text run to reach You.

## Priority list (round 2, CONFIRMED, after merge; `sev × weight × (1 + reach/5) / size`, S=1 M=2 L=4)

Severity-4 gate findings come first, then the rest by score. Reach is the number of screens or flows affected, estimated from the cited evidence. "Introduced by" names the wave fix that caused or exposed the finding.

| Rank | ID | Sev | Gate/Dim | Weight | Reach | Size | Score | Also seen by | Introduced by | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | VC-R2-01 | 4 | G2.3 | 8 | 4 | S | 57.6 | fewest-taps (handoff) | #14 (VC-05/JOY-02 Waiting pairs, VC-15 Edit/History row, TAP-12 SectionHeader action) | next batch |
| 2 | VC-R2-02 | 3 | G2.3 | 8 | 4 | S | 43.2 | — | #14 (VC-01 CancelButton) | next batch |
| 3 | ACT-R2-02 | 2 | D1 | 14 | 2 | S | 39.2 | fewest-taps (D2 anchor 3) | #16 (ACT-07 only partly built) | next batch |
| 4 | VC-R2-05 | 2 | D9 | 8 | 6 | S | 35.2 | — | there before the waves; the fuller large-text pack exposed it | next batch (with VC-R2-02) |
| 5 | VC-R2-03 | 2 | D4 | 10 | 3 | S | 32.0 | enjoyability (JOY-R2-01) | #16 (VC-12 fix) | next batch; keep G1.2 (never narrower) |
| 6 | FN-R2-02 | 2 | D10 | 6 | 3 | S | 19.2 | — | gap in the B16 scope (#16) | next batch |
| 7 | ACT-R2-01 | 2 | D3 | 16 | 1 | M | 19.2 | — | #15 makes it more frequent (JOY-01 real decline) | next batch; decisions.md:66 says the owner is told |
| 8 | TAP-R2-02 | 1 | D2 | 12 | 2 | S | 16.8 | visual-clarity | #14 (longer sharing card) | next batch |
| 9 | TAP-R2-03 | 1 | D2 | 12 | 2 | S | 16.8 | — | #15 (TAP-01 scope) | next batch |
| 10 | FN-R2-01 | 2 | G4.2 / D8 | 6 | 1 | S | 14.4 | enjoyability (JOY-R2-02) | #14 (FN-02 fix) | next batch (needs a new migration for `api.waiting`) |
| 11 | TAP-R2-01 | 1 | D2 | 12 | 1 | S | 14.4 | — | #16 (TAP-11 scope) | next batch |
| 12 | FN-R2-04 | 1 | G1.1 | 10 | 1 | S | 12.0 | — | #16 (memorial merged after traceability) | next batch |
| 13 | VC-R2-07 | 1 | D9 | 8 | 1 | S | 9.6 | — | #14 (FN-06 / VC-15) | when passing |
| 14 | VC-R2-08 | 1 | D9 / D8 | 8 | 1 | S | 9.6 | enjoyability (JOY-R2-03) | #16 (JOY-03) | when passing |
| 15 | VC-R2-09 | 1 | D9 | 8 | 1 | S | 9.6 | — | #14 (VC-02) | when passing |
| 16 | FN-R2-03 | 1 | G4.2 | 6 | 1 | S | 7.2 | — | #14 (TAP-12) | when passing |
| 17 | FN-R2-06 | 1 | G4.2 | 6 | 1 | S | 7.2 | — | #16 (JOY-03) | when passing |
| 18 | FN-R2-07 | 1 | D10 | 6 | 1 | S | 7.2 | — | #14 (FN-01 lookedAfterBy) | when passing (one line: `profileKeys(profileId)`) |
| 19 | JOY-R2-04 | 1 | D8 | 6 | 1 | S | 7.2 | — | #15 (ACT-09 arrival) | when passing |

By severity: 1 at sev 4, 1 at sev 3, 6 at sev 2, 11 at sev 1. Wave 1 introduced 8 of the 19, wave 2 introduced 3 and wave 3 introduced 7. VC-R2-05 was there before the waves.

Proposed round-3 batches:
- **R3-a large-text-rows** (VC-R2-01, VC-R2-02, VC-R2-05, TAP-R2-02):
  - stacking `Row` at fontScale > 1.35 for the Waiting pairs;
  - drop `flexBasis: 140` on Edit/History, or stack them, and move them above the sharing card;
  - let the SectionHeader action wrap;
  - `maxFontSizeMultiplier` about 1.4 on the modal Cancel label and on the display and title variants;
  - long words: shrink to fit, or wrap at a symbol.
- **R3-b first-run-prompt** (ACT-R2-02, ACT-06, TAP-07):
  - carry the starter question into the composer as the prompt;
  - a named next step on a populated Home;
  - focus the body on the tell-as entry.
- **R3-c answers-and-retry** (FN-R2-01, ACT-R2-01, FN-R2-02, FN-R2-06, FN-R2-07):
  - `profileName` in `api.waiting` (new migration);
  - an answer to the sender's own offers;
  - `onRetry` and a network message in CantOpen on story, person and history;
  - a distinct line for marker auto-declines;
  - `profileKeys` in `useGrantManager`.
- **R3-d card-audience** (VC-R2-03, JOY-R2-01): say it once above the list, or give each card a server-side audience summary in the `audienceSentence` phrasing.
- **R3-e polish**:
  - TAP-R2-01, TAP-R2-03, VC-R2-07, VC-R2-08, VC-R2-09, FN-R2-03, JOY-R2-04, FN-R2-04;
  - the keyboard-bar Done nit;
  - the screens-harness swipe origin.

## Scorecards (docs/ux-evaluation.md §9), before → after (round 1 → round 2; round 3 is in "Round 3")

How these were scored:
- Before = round 1 (4316cf5, round-1 reports). After = round 2 (78d5e90, `-r2.md` reports and re-verification).
- Scores are 0-3, never 4 at E1. Points = weight × score ÷ 4. Weighted = 100 × Σpoints ÷ Σweights of the applicable dimensions. Coverage = Σweights. Ceiling 75.
- Scenario numbers are those of `docs/ux-evaluation.md` §4.
- **Gates.** A gate line is judged on the surfaces the flow walks.
  - G1.3 is the email-existence leak. It is Fail both rounds wherever a flow types someone's email (it was recorded as accepted in decisions.md 2026-10-31 and 2026-11-26, but it is still a Fail).
  - G1.4 is owner decision ACT-03.
  - G3.7 is account closure, owner decision JOY-04. It is a release-level line, shown in the release card only.
  - G2.4 reading order and anything that needs VoiceOver or a person stays **Unverified** on every flow. So a flow with no failing G2 line is "Unverified", never "Pass".
- **Reviewers.** One agent per lens, with fresh verifiers; this scorer merged their scores. No second human reviewer.

### Summary

| Flow | Evidence | Coverage | Before | After | Δ | Gates after (G1 / G2 / G3 / G4) |
|---|---|---|---|---|---|---|
| Release (all dimensions) | E1 | 100 | 34.5 | 43.0 | +8.5 | Fail / Fail / Fail / Pass |
| T1 First story, alone | E1 | 56 | 42.0 | 50.0 | +8.0 | Pass / Fail / Pass / Pass |
| T2 Invited read | E1 (send) + E0 (reader view) | 40 | 18.8 | 40.0 | +21.2 | Fail / Unverified / Pass / Pass |
| T3 Add your memory | — | — | not built | not built | — | Fail (G1.4) / — / — / — |
| T4 Choose and check an audience | E1 | 24 | 20.8 | 50.0 | +29.2 | Fail / Fail / Pass / Pass |
| T5 Claim a profile | E1 + E0 (arrival) | 30 | 25.0 | 36.7 | +11.7 | Fail / Fail / Pass / Pass |
| T6 Mark as passed away | E1 → E0 (state not in pack) | 14 | 25.0 | 50.0 | +25.0 | Pass / Unverified / Pass / Pass |
| T7 Get a copy | E1 | 20 | 40.0 | 50.0 | +10.0 | Pass / Unverified / Pass / Pass |
| T8 Older user at large text | E1 (large-text) | 26 | 25.0 | 38.5 | +13.5 | Fail / Fail / Pass / Pass |
| T9 Object to being mentioned | — | — | not built | not built | — | Fail (G1.4) / — / — / — |
| T10 A normal Monday | E1 + E0 (end line) | 42 | 32.1 | 42.9 | +10.8 | Pass / Unverified / Pass / Pass |
| T11 Second story | E1 | 36 | 37.5 | 50.0 | +12.5 | Pass / Fail / Pass / Pass |
| T12 Something goes wrong | E0 (offline drill not run) + E1 (sign-in) | 20 | 40.0 | 50.0 | +10.0 | Pass / Unverified / Pass / Pass |
| T13 Who looks after this? | E1 | 20 | 32.5 | 50.0 | +17.5 | Fail / Fail / Pass / Fail |

No flow's score went down. Every flow still fails or has Unverified gates, so none is shippable.

### Release scorecard (all ten dimensions, E1)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 Privacy and consent | Fail | Fail | Before: G1.2 (FN-01), G1.3 (known), G1.4 (ACT-03). After: G1.2 Pass (`audienceSentence(lookedAfterBy)`, `story_audience_truth.sql:15-27`). Still failing: G1.3 known, unchanged; G1.4 owner decision ACT-03. G1.1, 1.5, 1.6, 1.8 Pass; G1.7 Pass (vacuous) |
| G2 Accessibility | Fail (7 of 8 lines) | Fail (G2.3) | Before: 2.1-2.6, 2.8 failed. After: G2.3 fails (VC-R2-01 large-text/13, 17, 21; VC-R2-02 on 04, 20, 24). 2.1, 2.2, 2.5, 2.6, 2.7, 2.8 Pass. 2.4 names and roles Pass, reading order Unverified |
| G3 No dark patterns | Fail (6, 7, 9) | Fail (7) | Lines 6 and 9 fixed (`welcome.tsx:86-93`; `Waiting.tsx:95,102,122,129`). Line 7 is owner decision JOY-04 |
| G4 Honest claims | Fail | Pass (minor gaps) | FN-02, -03, -05, -06 fixed; `grep forever src/app src/ui` empty. Gaps at sev 1-2: FN-R2-01, FN-R2-06; successor not stated (T13) |

| # | Dimension | Weight | Before | After | Points before → after | Clause that decided "after" |
|---|---|---|---|---|---|---|
| D1 | First-run value | 14 | 2 | 2 | 7.0 → 7.0 | The starter question names no person on a new account and is lost on tap (ACT-R2-02) |
| D2 | Effort to first story | 12 | 2 | 2 | 6.0 → 6.0 | Anchor 3's first clause fails: the first screen after sign-up names nobody. All 12 tasks are within budget at default text |
| D3 | "A story about you" loop | 16 | 1 | 1 | 4.0 → 4.0 | Nothing reaches a person without an account (ACT-01, -02, -05, owner decisions) |
| D4 | Who can see what | 10 | 1 | 2 | 2.5 → 5.0 | Stated in words everywhere, but the card line is generic and not tappable (VC-R2-03) |
| D5 | Second story and reply | 10 | 1 | 2 | 2.5 → 5.0 | Named next step after save. None on a populated Home (ACT-06); no Add your memory (ACT-04) |
| D6 | Weekly reason that ends | 12 | 1 | 1 | 3.0 → 3.0 | End line exists; nothing is dated to this week |
| D7 | Archive durability | 6 | 2 | 2 | 3.0 → 3.0 | Book is 2 taps from You. Nothing says what is not built (whole-account export, backups, successor) |
| D8 | Emotional tone | 6 | 1 | 2 | 1.5 → 3.0 | Warm overall. Repeated card disclaimer; Owner/Manager wording (JOY-14) |
| D9 | Readability | 8 | 1 | 2 | 2.0 → 4.0 | 44 pt, contrast, ≥15 pt. Rows don't stack and words split mid-word at the largest size |
| D10 | Error/empty/offline | 6 | 2 | 2 | 3.0 → 3.0 | 10 of 12 data screens have error + retry. Story, person and history don't (FN-R2-02); offline drill not run |

Before: Σpoints = 7.0+6.0+4.0+2.5+2.5+3.0+3.0+1.5+2.0+3.0 = **34.5**; ÷ 100 × 100 = **34.5**, coverage 100, E1.
After: Σpoints = 7.0+6.0+4.0+5.0+5.0+3.0+3.0+3.0+4.0+3.0 = **43.0**, coverage 100, E1. Change **+8.5**.

### T1 First story, alone (Alex; Walter as the older proxy)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Pass | Pass | Lines 1, 2, 5. In T1's state (fresh account, no managers) "Only the people in this story can see it." was true. After: `audienceSentence` names whoever looks after them |
| G2 | Fail (2.1 chips 30 pt, 2.2 input edge 1.26:1, 2.5 chip selection by colour only) | Fail (2.3) | After: the Edit/History row on the just-saved story splits "Hist/ory" at the largest size. This is the same row as large-text/21-story (36 at large text was not captured). 2.4 reading order Unverified. Composer at the largest size: REFUTED stall, device check under E2 |
| G3 | Pass | Pass | No count or urgency on the path |
| G4 | Fail (4.1 "Delete forever" on 36) | Pass | "Delete permanently" + `purgeWarning` |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D1 | 14 | 2 | 2 | Deficit labels gone; starter question unnamed and dropped on tap (ACT-R2-02) |
| D2 | 12 | 2 | 2 | IC-1 after sign-in went from 4T 1S 1H to 4T 0S 0H; sign-in from 5T to 2T. The first screen names nobody |
| D4 | 10 | 1 | 2 | Composer and story screen now state the audience (VC-13, FN-01). Not tappable by name |
| D8 | 6 | 2 | 2 | Before: "No stories yet" and "Just you so far" (deficit). After: "Saved to Dad's stories."; the starter question is generic |
| D9 | 8 | 1 | 2 | 44 pt, ≥15 pt. Rows not stacking at the largest size |
| D10 | 6 | 2 | 2 | Empty Home designed. Draft-never-lost and offline unverified |

Before Σ = 7.0+6.0+2.5+3.0+2.0+3.0 = 23.5; 100 × 23.5 ÷ 56 = **42.0**. After Σ = 7.0+6.0+5.0+3.0+4.0+3.0 = 28.0 → **50.0**. Coverage 56, E1.

### T2 Invited person reads "a story about you" (Sam, then Walter)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Fail (1.3, 1.4) | Fail (1.3, 1.4) | 1.3: share answers "No Stories account uses that email yet." (`teller_names_and_readers.sql:310`, known). 1.4: owner decision ACT-03. 1.7 Pass (vacuous) |
| G2 | Fail (2.1 small "Remove", 2.4 labels) | Unverified | Reader view not in the large-text pack; 2.4 order |
| G3 | Fail (3.9 unshare "Remove" ghost vs Share primary) | Pass | Remove is `secondary` (`story/[id]/index.tsx:188-190`) |
| G4 | Fail (FN-05 named the wrong sharer) | Pass | `readerNote(sharedByName)` from `story_audience.added_by` |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D3 | 16 | 1 | 1 | Send to a non-account fails; no link or landing (ACT-01, -02 owner decisions); sender not told of a refusal (ACT-R2-01) |
| D4 | 10 | 0 | 2 | Before: "Only the people in this story can see it." while Sam (manager) reads it (FN-01 = anchor 0). After: names who looks after Dad; card line generic |
| D8 | 6 | 1 | 2 | Before: the reader note told Walter "only the people in it can change it" and named the wrong sharer. After: neutral "shared this with you to read." (END 0) |
| D9 | 8 | 1 | 2 | Same component changes as T1 |

Before Σ = 4.0+0+1.5+2.0 = 7.5; 100 × 7.5 ÷ 40 = **18.8**. After Σ = 4.0+5.0+3.0+4.0 = 16.0 → **40.0**. Coverage 40.

### T3 Add your memory, and T9 Object to being mentioned

Neither flow is built, before or after (owner decisions ACT-04 and ACT-03). G1.4 Fails. No weighted score is computed for a flow that does not exist, and IC-9 is blocked. Their absence is what holds D3 and D5 down in the release card.

### T4 Choose and check an audience (Alex: Sam and a cousin, not friends)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Fail (1.2 FN-01; 1.3 known) | Fail (1.3 known) | 1.2 Pass after (`lookedAfterBy`, `sharing.e2e.ts:142-147`); share by email still answers whether the account exists |
| G2 | Fail (2.1, 2.2, 2.4, 2.5) | Fail (2.3) | large-text/21-story "Hist/ory" (VC-R2-01). 2.4 order Unverified |
| G3 | Fail (3.9) | Pass | Equal-weight Remove |
| G4 | Fail (FN-01 statement, FN-06 "forever") | Pass | — |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D4 | 10 | 0 | 2 | Before: a narrower statement (anchor 0). After: every surface says it in words; card line generic, not tappable (VC-R2-03) |
| D8 | 6 | 2 | 2 | After: the same disclaimer under every card (JOY-R2-01) |
| D9 | 8 | 1 | 2 | 44 pt; sharing card pushes the actions ~1 screen further at AX sizes (TAP-R2-02) |

Before Σ = 0+3.0+2.0 = 5.0; 100 × 5.0 ÷ 24 = **20.8**. After Σ = 5.0+3.0+4.0 = 12.0 → **50.0**. Coverage 24.

### T5 Claim a profile (Walter, 71)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Fail (1.1 a stale offer could revive after a transfer, FN-04; 1.4) | Fail (1.4) | `end_pending_offers`, `offer_is_live`. 1.4: no per-story choices after claiming (owner decision ACT-03) |
| G2 | Fail (2.1 Waiting buttons 36 pt) | Fail (2.3) | large-text/13-you-scrolled: "No thanks" off screen on the request card. Same `Row` on the offer card (`Waiting.tsx:91`) |
| G3 | Fail (3.6 "Not me" re-asked; 3.9 Decline ghost) | Pass | `welcome.tsx:86-93` declines on the server; equal pairs |
| G4 | Fail (FN-03 "waiting for them to accept" with no delivery) | Pass | "We don't send them anything…" (`person/[id]/index.tsx:310`) |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D3 | 16 | 1 | 1 | Claim card says what yes means and lands on his page. Delivery is still owner decision ACT-01; sender not told of a refusal (ACT-R2-01) |
| D8 | 6 | 1 | 2 | Before: "added you as…", "6 stories so far", "No account yet". After: warm card, no count; arrival is a system alert (JOY-R2-04); Owner/Manager words (JOY-14) |
| D9 | 8 | 1 | 2 | 44 pt; consent pair overflows at the largest size |

Before Σ = 4.0+1.5+2.0 = 7.5; 100 × 7.5 ÷ 30 = **25.0**. After Σ = 4.0+3.0+4.0 = 11.0 → **36.7**. Coverage 30.

### T6 Mark someone as passed away (Alex, Grandma)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Pass | Pass | Owner-only marker enforced on the server (pgTAP `permissions.test.sql:185-192`); `is_remembered` uses the `request_profile` visibility rule |
| G2 | Fail (2.6 ask auto-closed; 2.8 no Cancel, on Sam asking about June) | Unverified | The Remembered card isn't in the pack (seed leaves June unmarked); 2.4 order |
| G3 | Pass | Pass | 3.8: no death-as-pressure copy |
| G4 | Pass | Pass | Gap: auto-declined requests read "They said no thanks" (FN-R2-06, sev 1) |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D8 | 6 | 1 | 2 | Before: June shown as "No account yet" and offered asks (anchor 1). After: markable and spoken of differently (E0). Held at 2 by "marker" and three verbs for one act (VC-R2-08 + JOY-R2-03) |
| D9 | 8 | 1 | 2 | Component-level (E0 for the card) |

Before Σ = 1.5+2.0 = 3.5; 100 × 3.5 ÷ 14 = **25.0**. After Σ = 3.0+4.0 = 7.0 → **50.0**. Coverage 14. After is E0 for the remembered state: the seed or `screens.yaml` should mark June so it can be seen at E1.

### T7 Get a copy (Alex, Dad's book)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Pass | Pass | Book built only from what the viewer can read |
| G2 | Fail (2.1) | Unverified | 19-book has no failing line; 2.4 order |
| G3 | Pass | Pass | 3.10 no paywall |
| G4 | Pass | Pass | Book doesn't claim to be a backup |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D7 | 6 | 2 | 2 | IC-7 from You went from 4T 2S to 2T 0S (copy cue in two taps). Held at 2: nothing says what the book leaves out or that whole-account export and backups are not built |
| D9 | 8 | 1 | 2 | 44 pt; `.meta` 12 pt upright 7.26:1; body 12 pt is owner decision VC-23 |
| D10 | 6 | 2 | 2 | Book error now offers Try again (`book.tsx:56`); offline not run |

Before Σ = 3.0+2.0+3.0 = 8.0; 100 × 8 ÷ 20 = **40.0**. After Σ = 3.0+4.0+3.0 = 10.0 → **50.0**. Coverage 20.

### T8 An older user at the largest text size (Walter)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Fail (1.4) | Fail (1.4) | Owner decision ACT-03 |
| G2 | Fail (2.1; 2.3 Home sort split mid-word, Sign out under the tab bar; 2.4) | Fail (2.3) | VC-R2-01 (13, 17, 21), VC-R2-02 (04, 20, 24). VC-06 fixed (11-home-scrolled stacks). VC-20 Sign out not re-run |
| G3 | Pass | Pass | — |
| G4 | Fail (FN-05) | Pass | — |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D6 | 12 | 1 | 1 | "Answer this week's question" does not exist |
| D8 | 6 | 1 | 2 | Reader note fixed |
| D9 | 8 | 1 | 2 | Held: "morning/s", "granddaught/er" mid-word (VC-R2-05); rows don't stack |

Before Σ = 3.0+1.5+2.0 = 6.5; 100 × 6.5 ÷ 26 = **25.0**. After Σ = 3.0+3.0+4.0 = 10.0 → **38.5**. Coverage 26.

### T10 A normal Monday (Alex)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Pass | Pass | 1.8: no notifications |
| G2 | Fail (2.1 segments 34 pt; 2.3 sort mid-word; 2.4 labels) | Unverified | 10, 11 and 02 at large text clip nothing (title splits are D9); 2.4 order |
| G3 | Pass | Pass | 3.3: manual Load more, end line |
| G4 | Pass | Pass | — |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D4 | 10 | 1 | 2 | Cards had no audience; now a generic line |
| D6 | 12 | 1 | 1 | "That's every story for now." exists; nothing dated to this week or new since the last visit |
| D8 | 6 | 2 | 2 | Before: "1 thing is waiting" count. After: banner names Sam; disclaimer under every card |
| D9 | 8 | 1 | 2 | — |
| D10 | 6 | 2 | 2 | List error + Try again, end line; no "nothing new" state |

Before Σ = 2.5+3.0+3.0+2.0+3.0 = 13.5; 100 × 13.5 ÷ 42 = **32.1**. After Σ = 5.0+3.0+3.0+4.0+3.0 = 18.0 → **42.9**. Coverage 42.

### T11 Second story (Alex, day three)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Fail (1.2: Dad has a manager, FN-01) | Pass | — |
| G2 | Fail (2.1, 2.5, 2.8 edit sheet swipe-only) | Fail (2.3) | Cancel clipped on the edit sheet (large-text/24-edit, VC-R2-02); "Hist/ory" |
| G3 | Pass | Pass | — |
| G4 | Fail (FN-06) | Pass | — |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D2 | 12 | 2 | 2 | IC-2 went from 4T 1S 1H to 4T 0S 0H; IC-10 from 5T 1S 1H to 5T 0S 0H (tell-as unfocused, TAP-07) |
| D5 | 10 | 1 | 2 | "Write another story about Dad" on the first screenful after save; none on a populated Home |
| D8 | 6 | 2 | 2 | END 0 → +1 ("Saved to Dad's stories."); card disclaimer |
| D9 | 8 | 1 | 2 | — |

Before Σ = 6.0+2.5+3.0+2.0 = 13.5; 100 × 13.5 ÷ 36 = **37.5**. After Σ = 6.0+5.0+3.0+4.0 = 18.0 → **50.0**. Coverage 36.

### T12 Something goes wrong (Walter: wrong code; Alex: network off)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Pass | Pass | — |
| G2 | Fail (2.3 code field below the fold at large text, shot 90) | Unverified | Code field autofocused (default/30-code); the code step at the largest size is not in the round-2 pack; 2.4 order |
| G3 | Pass | Pass | — |
| G4 | Pass | Pass | — |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D8 | 6 | 2 | 2 | "Not available" → "We can't open this", but a network failure on story, person and history reads as a refusal (FN-R2-02) |
| D9 | 8 | 1 | 2 | — |
| D10 | 6 | 2 | 2 | Lists and tabs have error + Try again (`ErrorStates.test.tsx`); detail screens have no retry and show raw network text (FN-R2-02); no offline drill; draft-not-lost unverified |

Before Σ = 3.0+2.0+3.0 = 8.0; 100 × 8 ÷ 20 = **40.0**. After Σ = 3.0+4.0+3.0 = 10.0 → **50.0**. Coverage 20, E0 for the failure states.

### T13 Who looks after this? (Alex, Grandma's page)

| Gate | Before | After | Line relied on |
|---|---|---|---|
| G1 | Fail (1.3 known: Add manager reveals account existence) | Fail (1.3 known) | `api.sql:160`, unchanged. FN-12 (grants apply instantly) is an owner decision |
| G2 | Fail (2.1, 2.2) | Fail (2.3) | large-text/17-person-scrolled-more: "Sort and filter" clipped (VC-R2-01) |
| G3 | Pass | Pass | — |
| G4 | Fail (FN-03 pending card; no successor and not said) | Fail (4.2) | No successor and no line saying it is not built: `grep -rniE "successor\|succession" src` is empty. This is a round-1 handoff that was never filed, so no verifier has run it. File it in round 3 |

| Dim | W | Before | After | Clause |
|---|---|---|---|---|
| D7 | 6 | 2 | 2 | "Owner:" / "Manager:" lines exist but ≥2 scrolls down (TAP-05 PARTIAL); no successor cue |
| D8 | 6 | 1 | 2 | Deficit identity line gone; Owner/Manager nouns remain (JOY-14) |
| D9 | 8 | 1 | 2 | — |

Before Σ = 3.0+1.5+2.0 = 6.5; 100 × 6.5 ÷ 20 = **32.5**. After Σ = 3.0+3.0+4.0 = 10.0 → **50.0**. Coverage 20.

### Not assessed, and why

- E2 and E3: agents never claim them (SEQ, UX-Lite, hallway completion, real VoiceOver).
- Large-text screens 27-39: the run stops at 26. That covers composer ready, sign-in code, claim card, after-save and You/Sign out at AX sizes.
- The offline drill, in both rounds: the simulator and e2e database were off-limits.
- The remembered state at E1: the seed leaves June unmarked.
- The reader view, the post-claim alert and the deleted view are E0 or come from flows only.

## Ship rule (O8), per wave PR (round 2; for the round-3 stack verdict see "Round 3")

The rule is applied to each PR's scope (SKILL.md O8). The clauses are:
1. Every gate Pass (Unverified is not Pass).
2. No open severity-4 finding.
3. No open severity-3 finding in D1-D3.
4. The score is not lower.

Waves were not scored one at a time: the "after" is the stacked state at 78d5e90. Clause 4 per wave is inferred because no dimension fell between round 1 and round 2 and no round-2 finding lowers a score.

| PR | Scope | Clause 1 gates | Clause 2 no sev 4 | Clause 3 no sev 3 in D1-D3 | Clause 4 score | Result |
|---|---|---|---|---|---|---|
| [#14](https://github.com/kanmingxu00/stories/pull/14) wave 1 (B1-B8) | controls, Cancel, waiting cards, sign-in, story screen, book, offers/paging, person page | **Fail.** Pass: G1.1, G1.2, G2.1, G2.5, G2.6, G2.8, G3.9, G4. Fail: G2.3, where the wave brought in new failures (Waiting pairs, Edit/History, Sort and filter, Cancel; VC-R2-01/02). Still Fail until wave 3: G2.2, G2.4. G1.3 known | **Fail**: VC-R2-01 (caused in part by this wave) | **Fail** at this point: TAP-01 (D2), ACT-07 (D1), ACT-08/-09 (D3) still open, fixed in #15/#16 | Pass (inferred) | Not shippable; stays draft |
| [#15](https://github.com/kanmingxu00/stories/pull/15) wave 2 (B9, B10, B12) | claim arrival, composer, People/You copy | **Fail**: G2.3 on You at the largest size (`Waiting.tsx`, touched by B9). G3.6 Fail→Pass. Composer at largest size Unverified (refuted stall). G2.2, G2.4 still Fail until wave 3 | **Fail**: VC-R2-01 (Waiting pairs; this wave touched `Waiting.tsx` but didn't cause it) | **Fail** at this point: ACT-07 (D1) open until #16. Non-owner-decision D3 findings fixed (ACT-08, -09) | Pass (inferred: D2 effort and T5 up) | Not shippable; stays draft |
| [#16](https://github.com/kanmingxu00/stories/pull/16) wave 3 (B11, B13-B18) | story cards, after-save, type and contrast, errors, remembered, hand over, traceability | **Fail**: G2.3 (Edit/History on the story screen, touched by B13/B14; Cancel clipping in scope via the edit sheet). G2.2 and G2.4 names Fail→Pass. G2.4 order and Sign out at AX5 Unverified (unchanged Unverified) | **Fail**: VC-R2-01. JOY-03 is fixed here | **Pass in scope.** The only open sev 3 in D1-D3 are owner decisions ACT-04, -05, -10 | Pass: 34.5 → 43.0; every flow up | Not shippable; stays draft |

Outside every PR's scope, these also block a release-level ship claim: G1.4 (ACT-03), G3.7 (JOY-04), and open severity-4 ACT-01, -02, -03 (owner decisions).

What would flip clauses 1 and 2 for all three PRs:
- **A follow-up batch, R3-a**, fixing VC-R2-01 and VC-R2-02.
- **Lines that stay "Not shippable until checked on a real iPhone"**: G2.4 reading order, G2.3 at AX5 for the composer, Sign out and the code step.
- **Merging.** The owner memory allows merging finished POC PRs. The O6 rule allows merging only a PR whose batch met O8. None does, so none was merged.

## Owner decisions needed

These are unchanged from round 1 (plan.json). Each status line says what the waves did around the decision.

### ACT-01 + ACT-02 (+ ACT-10): how a story reaches a person without an account, and what they see first (B1, B2, B3)
**Status:** unchanged. `teller_names_and_readers.sql:310` still refuses unknown emails, and there is no invite route. It still holds D3 at 1 and blocks T2.
Options:
- (a) A single-story invite link through the iOS share sheet, using a server token with expiry, single redemption and revoke. Before the code it shows only the sender and "a story about you"; after the code, only that story. Effort L, no provider.
- (b) Stories emails the address. Needs a provider, possibly paid, so approval is required. Effort L.
- (c) A short code given in person. Effort M.

Connections (ACT-10): (a) accepting the invite creates the connection, (b) an explicit Connect, (c) a mention creates a pending request.
**Recommendation:** (a), with the connection made on acceptance (ACT-10 a). Record it in docs/decisions.md B1/B2/B3.

### ACT-03: how a person written about responds from the story (G1.4, B4)
**Status:** unchanged. G1.4 fails on T2, T5, T8 and T9.
Options:
- (a) "Keep off my timeline": a per-profile hide that only narrows. Effort M.
- (b) The removal request (3+ rule). Effort L.
- (c) An interim "I'd rather this wasn't here" request. Effort S-M.

**Recommendation:** (a) now, then (b).

### ACT-04: who sees an "Add your memory" reply (B7)
**Status:** unchanged. IC-9 and T3 are blocked.
Options:
- (a) The original's audience, copied at save time (B7 as written).
- (b) The original's people only.
- (c) An annotation on the original.

**Recommendation:** (b). It cannot widen the audience, and it can grow into (a) later.

### ACT-05: how an account holder hears about a new story that mentions them (B4, C1)
Options:
- (a) An in-app "About you" line on Home.
- (b) Push with no story text (needs an Apple Developer account).
- (c) An email digest.

**Recommendation:** (a). It would also give D6 a "new since last visit" list.

### ACT-12: "That's me" when the account's own profile already has stories (decision 2, A1/A2)
**Status:** `offers_and_requests.sql:75` still refuses with "Joining two profiles into one isn't possible yet.", and "That's me" is still shown (`Waiting.tsx:96`).
Options:
- (a) Build the merge with the 14-day undo. Effort L.
- (b) Hide "That's me" for these accounts and say plainly that joining isn't built. Effort S.
- (c) The owner makes them a manager instead.

**Recommendation:** (b) now, and schedule (a).

### FN-12: "Hand over" and grant_manager apply instantly without acceptance (decision 1)
**Status:** renamed "Hand over" (B11), still immediate. US-OWN-09 todo kept.
Options:
- (a) Route both through offers.
- (b) Record that direct transfer to an existing manager is accepted.
- (c) Offers for ownership only.

**Recommendation:** (a). It closes US-OWN-09.

### FN-16: approving a request when the asker already has a role
Options:
- (a) Refuse with a sentence.
- (b) Grants and transfers close the matching pending requests.
- (c) Both.

**Recommendation:** (c). No privacy impact, effort S.

### TAP-02: the story date defaults to today (decisions.md:38/40)
**Status:** `create.tsx:52` still defaults to today, now shown as a one-line "When: … Change" (TAP-08). 36-story-just-saved reads "Dec 12, 2026".
Options:
- (a) Keep the default.
- (b) No date until one is set; the book puts undated stories last.
- (c) Year precision, with "around".

**Recommendation:** (b), recorded as a new decision. The enjoyability lens notes that at AX sizes the date line is easy to miss, which makes this worse.

### JOY-04: no way to close an account (G3.7, US-SELF-07)
Options:
- (a) Build closure now, with a hand-over choice for each profile (irreversible deletes).
- (b) One honest line under Sign out ("Closing your account isn't built yet."), then (a).
- (c) Defer with no copy.

**Recommendation:** (b). It keeps G4.2 true while G3.7 stays Fail until (a).

### JOY-14: Owner/Manager wording on screens
Options:
- (a) Keep the role nouns.
- (b) Warm wording on screens ("You look after Dad's page", "Sam helps"), with role nouns only in confirmations; update decisions.md:35.
- (c) Warm headers only.

**Recommendation:** (b).

### FN-06 (sub-question): purge timing and backup wording
`api.purge_story` deletes at once, but decisions.md:73 says it happens after 30 days.
Options:
- (a) Implement the 30-day delay.
- (b) Amend the decision to an immediate purge, with copy that says so.
- (c) (b), plus a stated backup retention period.

**Recommendation:** (c) once a backup policy exists; the (b) copy until then. `purgeWarning` already follows (b).

### VC-23 (sub-question): print body size in the book
Options:
- (a) Keep 12 pt.
- (b) 14 pt, which means more pages.

**Recommendation:** (b). Large-print readers are the audience.

### Round 3: status of the decisions above

All 13 round-1 decisions are unchanged after round 3 and are still the only reason clauses 2 and 3 of O8 fail. One-line summary, with the recommendation:

| Decision | Recommendation |
|---|---|
| ACT-01 + ACT-02 (+ ACT-10) reach a person without an account | (a) single-story invite link via the share sheet; connection made on acceptance |
| ACT-03 respond from the story (G1.4) | (a) "Keep off my timeline" now, then (b) the removal request |
| ACT-04 who sees "Add your memory" | (b) the original's people only |
| ACT-05 hearing about a new story about you | (a) in-app "About you" line on Home |
| ACT-12 "That's me" when the account's profile has stories | (b) hide it and say joining isn't built; schedule the merge |
| FN-12 Hand over / grant manager apply instantly | (a) route both through offers |
| FN-16 approving a request when the asker has a role | (c) refuse with a sentence and close matching requests |
| TAP-02 date defaults to today | (b) no date until set; undated last in the book |
| JOY-04 no account closure (G3.7) | (b) one honest line under Sign out now, then build closure |
| JOY-14 Owner/Manager wording | (b) warm wording on screens, role nouns in confirmations |
| FN-06 purge timing and backup wording | (b) immediate purge stated now; (c) once a backup policy exists |
| VC-23 print body size | (b) 14 pt |

Three new privacy holds from round 3 follow. In each the fixable half was built in #17 and only the privacy choice is held.

### JOY-R2-02 (part of FN-R2-01): name who declined a request
**Status:** the decline now names the person the request was about ("They said no thanks to you helping look after June Rivera", `Waiting.tsx:152`, name stored at request time). It does not say who said no, and it disappears after 30 days.
Options:
- (a) Keep it as built: name the page, not the decider.
- (b) Name the owner or manager who declined.
- (c) (a), and keep the line until dismissed instead of 30 days.

**Recommendation:** (a). The asker has no access, so naming the decider tells them who controls the page, which G1.3 forbids. (c) is a safe later change if the 30-day disappearance confuses people in the hallway test.

### ACT-R2-01 (part): a recipient's display name instead of the typed email on a refused offer
**Status:** the sender sees "…said no thanks" with the email they typed (`get_profile.lastOfferAnswer`, sender-only, latest offer, 30 days).
Options:
- (a) Keep the typed email.
- (b) Show the recipient's display name.
- (c) Show the display name only if the sender can already see that person elsewhere (shared connection).

**Recommendation:** (a). The email is what the sender already knows; showing a display name would turn a refusal into a lookup of who holds that email (G1.3), and the refuser gave no consent to be named.

### FN-R2-06 (part): what an asker is told when a request closed because the person was marked remembered
**Status:** `set_remembered` closes open "this is me" requests and now audits each one (`profile.request_declined`, asker as target). The asker still reads "They said no thanks", which is not what happened.
Options:
- (a) Keep "They said no thanks".
- (b) A neutral line: "This request is closed." with no reason.
- (c) Say the page is now kept in memory.

**Recommendation:** (b). (a) is untrue (G4.2) and (c) tells someone without access that the person has died. Record the choice in docs/decisions.md.

## Needs people or a device (E2)

- **Hallway test with a person over 65** (fictional seed family, not recorded unless they agree):
  - T1 first story: the starter question, keyboard-bar Save, and whether TAP-02's today-date is noticed.
  - T5 claim card and arrival: is the system alert (JOY-R2-04) read as an error?
  - T8 reading a story about himself at his own text size.
  - T6 marking Grandma: the marker wording (VC-R2-08 + JOY-R2-03).
  - T12 a wrong code, then a network failure on a story (FN-R2-02).
  - Record SEQ and completion. Replace the provisional KLM budgets with medians after 5 sessions.
- **VoiceOver on a real iPhone:**
  - reading order on Home, story, person, You and the composer (G2.4, Unverified in every flow);
  - StoryCard and PersonRow labels (VC-07); headings (VC-08);
  - modal Cancel on all 4 sheets;
  - the ask sheet after Sent (VC-R2-09);
  - the Remembered card; the claim-arrival alert;
  - the keyboard-bar Save (`submit-story-keyboard`, guarded by jest only; no Maestro flow taps it).
- **Largest Dynamic Type on a real iPhone:**
  - The composer: write a long story at AX5, then reach Title and When and dismiss the keyboard. This settles the refuted FN-R2-05/VC-R2-06 and the missing Done.
  - You request and offer cards: is "No thanks" reachable (VC-R2-01)?
  - Modal Cancel (VC-R2-02); Sign out (VC-20); give sheet Send under the keyboard (TAP-R2-01).
  - Sign-in code step; claim card; after-save (screens 27-39).
- **Offline drill** (simulator is enough, E1): network off mid-story (US-OFFLINE-02, draft not lost); open a story, a person and History offline (FN-R2-02).
- **PLAUSIBLE findings:** none this round.

## Commands and outcomes

"After" figures were reported by the orchestrator for 78d5e90. This scorer did not re-run them; it only ran read-only greps and `git log`.

| Command | Before (4316cf5) | After (78d5e90) |
|---|---|---|
| npm run check | exit 0, jest 20 passed | exit 0, jest 145 passed |
| npm run test:db | exit 0, pgTAP 42 passed | exit 0, pgTAP 64 passed |
| npm run e2e:api | exit 0, 8 passed | exit 0, pass |
| npm run test:e2e | exit 0, 121 passed / 21 todo / 142 total | exit 0, 128 passed. `coverage.md` still says 126 (FN-R2-04) |
| Maestro main + guard flows | main only | main, modal-cancel, person-actions, claim-arrival, people-you, after-save: pass |
| npm run screens | 00:49: default 36, dark 36, large-text 5 + 2 failure shots | 10:31: default 36, dark 36, large-text 22 (stops in the composer at 26; Maestro snapshot timeout) |
| findings.mjs validate (round-1 reports) | 86 kept, 0 dropped | — |
| findings.mjs validate (round-2 reports) | — | 25 kept, 0 dropped (TAP 3, VC 9, JOY 4 confirmed by their auditors; FN and ACT reported no drops) |
| `trace.sh` | ORPHANs + US-AUTH-02 collision | 0 ORPHAN, 77 MATCH, 1 NOT-IN-COVERAGE (US-MEMORIAL-01) |
| `contrast.mjs` | 30+30 text pairs pass; input edge 1.26/1.42:1 | 30+30 pass; inputBorder 3.44/3.13 light, 3.71/4.11 dark |

## Dropped findings (validation log)

- Round 1: none dropped. FN-18 was REFUTED, not dropped.
- Round 2: none dropped. FN-R2-05, VC-R2-04 and VC-R2-06 were REFUTED (reasons under "Counts per lens").

## Run on an iPhone

1. `npm run db:start`: local Supabase with migrations and the fictional demo family. No production resources.
2. `npm run ios` opens the app in Expo Go on the iOS Simulator. On a real iPhone, install Expo Go, put the phone on the same Wi-Fi as the Mac, then run `npm start` and scan the QR code (README.md, "On your iPhone").
3. Sign in as `alex@example.com` or `sam@example.com`. Read the code in Mailpit at http://127.0.0.1:54324 on the Mac.
4. To check the round-2 items on a device, try each of these:
   - Settings → Accessibility → Display & Text Size → Larger Text, set to the largest size.
   - VoiceOver on.
   - Airplane mode while a story is open.

---

# Appendix: round 1 detail (unchanged from the round-1 draft)


#### Merges by root cause

| Kept ID (owner) | Merged from | Why | Final sev |
|---|---|---|---|
| VC-01 (visual-clarity, G2.8) | TAP-09 | Same mechanism: the four modal `Stack.Screen`s at `src/app/_layout.tsx:77-83` have no headerLeft | 4 |
| TAP-03 (fewest-taps, autofocus) | VC-16 | Same mechanism: the code Field at `src/app/(auth)/sign-in.tsx:61` has no autoFocus. Severity raised to 3 for the large-text sign-in | 3 |
| FN-05 (functionality, truth of claim) | JOY-07 | Same string at `src/app/story/[id]/index.tsx:138` (ReaderNote) | 3 |
| FN-03 (functionality, promise without mechanism) | JOY-18 | Same pending-offer card at `src/app/person/[id]/index.tsx:278-280` | 2 |
| ACT-08 (activation, claim edge h) | JOY-06 | Same claim-card copy at `src/app/(auth)/welcome.tsx:56-60` and `Waiting.tsx:20-24` | 3 |
| ACT-09 (activation, claim edge h) | JOY-09 | Same mechanism: nothing acknowledges a claim or routes after it (`welcome.tsx` finish(), `Waiting.tsx:38`) | 3 |
| ACT-11 (activation, D1 deficit labels) | JOY-10 | Same strings: "No account yet" at `people.tsx:12` and `person/[id]/index.tsx:61` | 2 |
| VC-21 (visual-clarity, label drift) | JOY-16 | Same labels: "Give X their profile" at `give.tsx:26` and `person/[id]/index.tsx:271` | 2 |

Not merged on purpose: the T1 END root causes (JOY-05 acknowledgement, ACT-06 next step, VC-15 hierarchy) stay separate, following README §1. VC-02 (ask timer) and FN-02 (declined requests filtered) share `ask/[id].tsx:36` but have different mechanisms. VC-03, VC-11 and VC-19 share the Chip component but have separate causes (size, colour-only selection, look versus behaviour). VC-04 and VC-06 share Segmented but have separate causes (height, large-text stacking).

#### Handoffs

These handoffs were covered by a CONFIRMED finding and recorded in that finding's `extra.also_seen_by`:
- modal Cancel → VC-01
- code field below the fold → TAP-03
- tab bar covers Sign out or Save → VC-20
- ask timer → VC-02
- give title and pronoun, "same act, many names" → VC-21
- ask chip looks like a profile link → VC-19
- T1 END red Delete and disabled Share → VC-15
- capitals → VC-17
- "1 thing is waiting" → JOY-12
- Home list has no end → JOY-08
- "Not me" does not persist → JOY-01
- Grandma shown as "No account yet" → JOY-03
- T1 END acknowledgement → JOY-05
- T1 END next step → ACT-06
- Add your memory unbuilt → ACT-04
- first-run empty Home → ACT-07
- Walter's only option is to leave → ACT-03
- offers never reach the recipient → FN-03 and ACT-01
- audience sentence → FN-01
- "Delete forever" → FN-06
- Cancel offer swallows errors → FN-09
- catalogue drift → FN-13 and FN-15
- date defaults to today → TAP-02
- Make a book placement → TAP-05 and TAP-06

No CONFIRMED finding covers the handoffs below, so they are **not filed** (the task forbids new findings this round). Next round, send each to its owner:
- FN: sharing by email and "Add manager" reveal whether an email has an account (G1.3; `teller_names_and_readers.sql:310`, `api.sql:160`).
- FN: "Every change is kept." (`history.tsx:34`) although purge erases every version (G4.2).
- FN: the claim card's story count may include deleted stories (`offers_and_requests.sql:115`).
- FN: swiping an edit sheet down discards typed text with no prompt (`story/[id]/edit.tsx:35`). VC-01 adds Cancel; Cancel must ask before discarding.
- FN: does "Remove from my stories" hide the story or remove access (`story/[id]/index.tsx:144-147`)? This is needed before any rename to "Hide".
- FN: the person page has no successor and does not say that this is not built (G4.2; `person/[id]/index.tsx:183-186`).
- FN: if a known-recipient share picker is adopted, the server must limit suggestions to accounts already visible to the caller (conditional).
- TAP: the "about someone else" rule first appears as red text after typing (`StoryComposer.tsx:222-225`).

### Priority list (CONFIRMED, fixable; `findings.mjs score`)

Gate failures (severity 4) come first, in the order G1, G4, G2, G3. After them, findings are ordered by `sev × weight × (1 + reach/5) / size`.
**Manual flag:** JOY-03 (severity 4, D8, size L) ranks 64th by score. Severity 4 here means "harms a person written about who is not a user", and that blocks shipping (README §3). Treat JOY-03 as must-do before any public test, even though it is scheduled last because it is size L.

| Rank | ID | Sev | Gate/Dim | Weight | Reach | Size | Score | Also seen by (merged from) | Status |
|---|---|---|---|---|---|---|---|---|---|
| 1 | FN-01 | 4 | G1.2 (gate) | 10 | 2 | M | 28 | visual-clarity | batch B5 |
| 2 | FN-02 | 4 | G4.2 (gate) | 6 | 2 | S | 33.6 | - | batch B3 |
| 3 | VC-05 | 4 | G2.1 (gate) | 8 | 22 | S | 172.8 | - | batch B1 |
| 4 | VC-01 | 4 | G2.8 (gate) | 8 | 14 | S | 121.6 | fewest-taps, functionality, enjoyability, activation-loop (TAP-09) | batch B2 |
| 5 | VC-03 | 4 | G2.1 (gate) | 8 | 10 | S | 96 | - | batch B1 |
| 6 | VC-04 | 4 | G2.1 (gate) | 8 | 10 | S | 96 | - | batch B1 |
| 7 | VC-08 | 4 | G2.4 (gate) | 8 | 8 | S | 83.2 | - | batch B13 |
| 8 | VC-02 | 4 | G2.6 (gate) | 8 | 2 | S | 44.8 | functionality, fewest-taps, enjoyability | batch B2 |
| 9 | VC-06 | 4 | G2.3 (gate) | 8 | 8 | M | 41.6 | - | batch B1 |
| 10 | VC-07 | 4 | G2.4 (gate) | 8 | 7 | M | 38.4 | - | batch B13 |
| 11 | JOY-01 | 4 | G3.6 (gate) | 12 | 2 | S | 67.2 | activation-loop | batch B9 |
| 12 | JOY-02 | 4 | G3.9 (gate) | 12 | 2 | S | 67.2 | - | batch B3 |
| 13 | TAP-03 | 3 | D2 | 12 | 7 | S | 86.4 | visual-clarity, functionality, enjoyability, activation-loop (VC-16) | batch B4 |
| 14 | VC-14 | 3 | D9 | 8 | 12 | S | 81.6 | - | batch B15 |
| 15 | ACT-08 | 3 | D3 | 16 | 3 | S | 76.8 | enjoyability (JOY-06) | batch B9 |
| 16 | TAP-05 | 2 | D2 | 12 | 7 | S | 57.6 | visual-clarity, enjoyability | batch B8 |
| 17 | VC-09 | 3 | G2.1 | 8 | 6 | S | 52.8 | - | batch B13 |
| 18 | ACT-11 | 2 | D1 | 14 | 4 | S | 50.4 | enjoyability (JOY-10) | batch B12 |
| 19 | VC-17 | 2 | D9 | 8 | 10 | S | 48 | enjoyability | batch B15 |
| 20 | TAP-07 | 2 | D2 | 12 | 5 | S | 48 | - | batch B10 |
| 21 | VC-10 | 3 | G2.2 | 8 | 5 | S | 48 | - | batch B15 |
| 22 | VC-11 | 3 | G2.5 | 8 | 5 | S | 48 | - | batch B1 |
| 23 | ACT-06 | 3 | D5 | 10 | 3 | S | 48 | visual-clarity, enjoyability | batch B14 |
| 24 | TAP-04 | 2 | D2 | 12 | 4 | S | 43.2 | - | batch B4 |
| 25 | FN-04 | 3 | G1.1 | 10 | 2 | S | 42 | - | batch B7 |
| 26 | VC-15 | 3 | D9 | 8 | 3 | S | 38.4 | enjoyability, activation-loop | batch B5 |
| 27 | ACT-09 | 3 | D3 | 16 | 3 | M | 38.4 | enjoyability (JOY-09) | batch B9 |
| 28 | TAP-01 | 3 | D2 | 12 | 5 | M | 36 | - | batch B10 |
| 29 | JOY-08 | 2 | D6 | 12 | 2 | S | 33.6 | fewest-taps | batch B16 |
| 30 | ACT-07 | 3 | D1 | 14 | 2 | M | 29.4 | fewest-taps | batch B14 |
| 31 | VC-21 | 2 | D9 | 8 | 4 | S | 28.8 | enjoyability, functionality, fewest-taps, activation-loop (JOY-16) | batch B11 |
| 32 | JOY-05 | 3 | D8 | 6 | 3 | S | 28.8 | visual-clarity, activation-loop | batch B14 |
| 33 | FN-05 | 3 | G4.2 | 6 | 3 | S | 28.8 | enjoyability (JOY-07) | batch B5 |
| 34 | TAP-12 | 1 | D2 | 12 | 6 | S | 26.4 | - | batch B8 |
| 35 | VC-19 | 2 | D9 | 8 | 3 | S | 25.6 | fewest-taps, enjoyability | batch B13 |
| 36 | VC-22 | 2 | D9 | 8 | 3 | S | 25.6 | - | batch B14 |
| 37 | VC-24 | 2 | D9 | 8 | 3 | S | 25.6 | - | batch B2 |
| 38 | FN-06 | 3 | G4.1 | 6 | 2 | S | 25.2 | visual-clarity, enjoyability | batch B5 |
| 39 | VC-12 | 3 | D4 | 10 | 3 | M | 24 | - | batch B13 |
| 40 | VC-13 | 3 | D4 | 10 | 3 | M | 24 | - | batch B10 |
| 41 | VC-18 | 2 | D9 | 8 | 2 | S | 22.4 | - | batch B15 |
| 42 | TAP-10 | 1 | D2 | 12 | 4 | S | 21.6 | - | batch B14 |
| 43 | TAP-08 | 2 | D2 | 12 | 4 | M | 21.6 | - | batch B10 |
| 44 | ACT-13 | 1 | D1 | 14 | 2 | S | 19.6 | - | batch B12 |
| 45 | JOY-11 | 2 | D8 | 6 | 3 | S | 19.2 | - | batch B12 |
| 46 | TAP-06 | 1 | D2 | 12 | 3 | S | 19.2 | visual-clarity, enjoyability | batch B12 |
| 47 | TAP-11 | 1 | D2 | 12 | 3 | S | 19.2 | - | batch B11 |
| 48 | FN-03 | 2 | G4.2 | 6 | 3 | S | 19.2 | enjoyability, visual-clarity, activation-loop (JOY-18) | batch B8 |
| 49 | JOY-12 | 2 | D8 | 6 | 2 | S | 16.8 | fewest-taps | batch B3 |
| 50 | JOY-13 | 2 | D8 | 6 | 2 | S | 16.8 | - | batch B12 |
| 51 | JOY-17 | 2 | D8 | 6 | 2 | S | 16.8 | - | batch B5 |
| 52 | FN-07 | 2 | D10 | 6 | 2 | S | 16.8 | - | batch B16 |
| 53 | FN-08 | 2 | D10 | 6 | 2 | S | 16.8 | - | batch B16 |
| 54 | FN-09 | 2 | D10 | 6 | 2 | S | 16.8 | enjoyability | batch B8 |
| 55 | FN-10 | 2 | D7 | 6 | 2 | S | 16.8 | - | batch B6 |
| 56 | FN-11 | 2 | D7 | 6 | 2 | S | 16.8 | - | batch B6 |
| 57 | VC-20 | 2 | G2.3 | 8 | 3 | M | 12.8 | functionality, fewest-taps, enjoyability, activation-loop | batch B15 |
| 58 | FN-14 | 1 | G1.1 | 10 | 1 | S | 12 | - | batch B18 |
| 59 | FN-13 | 2 | G1.1 | 10 | 1 | M | 12 | activation-loop | batch B18 |
| 60 | VC-23 | 1 | D9 | 8 | 2 | S | 11.2 | - | batch B6 |
| 61 | VC-25 | 1 | D9 | 8 | 2 | S | 11.2 | - | batch B3 |
| 62 | JOY-15 | 1 | D8 | 6 | 2 | S | 8.4 | - | batch B16 |
| 63 | FN-17 | 1 | D10 | 6 | 2 | S | 8.4 | - | batch B7 |
| 64 | JOY-03 | 4 | D8 | 6 | 2 | L | 8.4 | activation-loop | batch B17 |
| 65 | FN-15 | 1 | G4.2 | 6 | 1 | S | 7.2 | activation-loop | batch B18 |

### Fix batches (planned, O6)

Each batch is at most about 5 findings or about 300 changed lines. Batches in the same wave touch **disjoint files** and can run in parallel. Later waves list what they depend on.
Every fix is made at the lowest level that works, in this order: theme, component, screen, server.
Maestro steps go in a **new flow file per batch** (`e2e/flows/<theme>.yaml`). Batches must not edit `screens.yaml`, because parallel batches would collide in it.
Jest RNTL tests go under `src/ui/__tests__/`, never under `src/app/`, which expo-router reads as routes.
Each new migration is a new file (`supabase/migrations/20261212xxxxxx_*.sql`). Existing migrations are never edited.

#### Wave 1 (parallel)

| Batch | Theme | Findings | Files | Tests to add (US-ID) |
|---|---|---|---|---|
| B1 | component-controls | VC-05, VC-03, VC-04, VC-06, VC-11 | `src/ui/components.tsx`, `src/ui/OccurredPicker.tsx` (drop the manual ✓ once Chip draws it), `src/ui/__tests__/components.test.tsx` (new) | RNTL US-A11Y-03: Button small, Chip and Segmented have minHeight ≥ 44; a selected Chip has a non-colour cue. RNTL US-A11Y-01: Segmented stacks when `fontScale > 1.35` (mock useWindowDimensions). Regenerate large-text 02-home-sam. |
| B2 | modal-cancel-ask | VC-01 (+TAP-09), VC-02, VC-24 | `src/app/_layout.tsx` (shared modal options with headerLeft Cancel), `src/app/ask/[id].tsx` (no timer, Done button, title "Ask about X" + one line that does not name the owner), `e2e/flows/modal-cancel.yaml` (new) | Maestro US-A11Y-02/03: Cancel closes give, edit, add person and ask. Maestro US-A11Y-07: after Ask, "Sent" stays until Done. Cancel on edit must not discard silently (see the unfiled FN handoff). |
| B3 | waiting-cards | FN-02, JOY-02, VC-25, JOY-12 | `src/ui/Waiting.tsx`, `src/ui/__tests__/Waiting.test.tsx` (new) | RNTL US-NOTIF-02 / US-REQ-03: a declined myRequest renders. RNTL US-MANAGE-08 (G3.9): Decline and No thanks have the same kind as their partner. RNTL US-MANAGE-01: one refusal word. RNTL US-HOME-03: the banner names a person and shows no number. JOY-02's second half (the story "Remove") is done in B5. |
| B4 | sign-in-code | TAP-03 (+VC-16), TAP-04 | `src/app/(auth)/sign-in.tsx`, `src/ui/__tests__/sign-in.test.tsx` (new) | RNTL US-AUTH-01: email and code fields autoFocus, and the code step has no tagline. RNTL US-A11Y-04: a 6th digit calls verify once, and the Sign in button stays for retry. Regenerate large-text 90. |
| B5 | story-screen-truth | FN-01, FN-05 (+JOY-07), FN-06, JOY-17, VC-15 | `supabase/migrations/20261212000100_story_audience_truth.sql` (new: audience includes owners/managers; `sharedByName` from `story_audience.added_by`), `src/api/contract.ts`, `src/api/supabase.ts`, `src/app/story/[id]/index.tsx`, `tests/e2e/sharing.e2e.ts` | e2e US-AUD-07: the audience for a story about Dad names Sam as someone who looks after Dad. e2e US-AUD-04: Cole's reader note names Bea as sharer. grep US-DELETE-08: no "forever" in src. e2e US-DELETE-01: the soft-delete copy names the full reach and is checked against the 3+ removal-request case. Squint check on 36-story-just-saved: Delete is not in the top 2. The "Remove" button gets equal weight here (JOY-02). |
| B6 | book-export | FN-10, FN-11, VC-23 | `src/api/hooks.ts` (add `['book']` to storyKeys and profileKeys), `src/domain/book.ts`, `src/app/person/[id]/book.tsx`, `src/domain/__tests__/book.test.ts` | Jest US-EXPORT-03: an untitled story has no empty `<h2>` and gets a fallback heading. Jest US-EXPORT-03: a storyKeys mutation invalidates `['book', id]`. Jest US-EXPORT-01: `.meta` ≥ 12pt, upright, ≥ 7:1. VC-23 includes only the uncontroversial part; the 14pt body is an owner nod (see below). |
| B7 | server-offers-paging | FN-04, FN-17 | `supabase/migrations/20261212000200_offers_and_paging.sql` (new: transfer_ownership/give_profile cancel pending offers; no update-then-raise in live_offer_for_me; pendingOffer filtered by from_account; list_stories fetches page_size+1), `tests/e2e/handover.e2e.ts`, `tests/e2e/timelines.e2e.ts`, `supabase/tests/database/permissions.test.sql` | e2e US-OFFER-03 / US-CLAIM-06: after a transfer the offer is cancelled, the new owner does not see it, and it cannot revive (probe `fn/probe-stale-offer.e2e.ts`). pgTAP: an ended offer cannot be accepted. e2e US-FEED-06 rewritten as US-HOME-01: an exactly full last page has nextCursor null. |
| B8 | person-page-actions | TAP-05, TAP-12, FN-03 (+JOY-18), FN-09 | `src/app/person/[id]/index.tsx`, `src/app/person/[id]/give.tsx` (Send caption says nothing is sent and the owner should tell them), `e2e/flows/person-actions.yaml` (new) | Maestro US-EXPORT-03 / US-CLAIM-06: Make a book and Give are reachable with no scroll on Dad's page. Maestro US-COMPOSE-06: one Sort and filter control above the list. Maestro US-CLAIM-06: the pending card leads with the person, shows the email second and says nothing was sent. RNTL or Maestro: a cancel offer error is shown (offline stub). |

#### Wave 2 (after its dependencies)

| Batch | Theme | Findings | Depends on | Files | Tests to add (US-ID) |
|---|---|---|---|---|---|
| B9 | claim-arrival | ACT-08 (+JOY-06), ACT-09 (+JOY-09), JOY-01 | B3, B7 | `src/app/(auth)/welcome.tsx`, `src/ui/Waiting.tsx` (claim copy, accept navigates), `src/ui/__tests__/welcome.test.tsx` (new), `tests/e2e/handover.e2e.ts` | RNTL US-CLAIM-06 / G3.6: "Not me" calls respondOffer(accept false), and the offer no longer appears in waiting (e2e US-OFFER-04). RNTL US-CONSENT-05: the claim card says the profile becomes his and whether the sender stays, with no count. Maestro US-CLAIM-11: after "That's me" he lands on the claimed profile with one acknowledgement line. |
| B10 | composer | TAP-01, TAP-07, TAP-08, VC-13 | B1, B5 (audience wording) | `src/ui/StoryComposer.tsx`, `src/ui/OccurredPicker.tsx`, `src/app/(tabs)/create.tsx`, `src/ui/__tests__/StoryComposer.test.tsx` | RNTL US-COMPOSE-05: Save is in an InputAccessoryView / sticky footer, and the body has inputAccessoryViewID. RNTL US-COMPOSE-06: the body autoFocuses only with an `about` param. RNTL US-DATE-01: the date picker is collapsed to a one-line summary with Change. RNTL US-AUD-07: an audience sentence is shown above Save, with B5 wording. TAP-02 (date default) is **not** in this batch: it is an owner decision. |
| B11 | handover-wording | VC-21 (+JOY-16), TAP-11 | B3, B8 | `src/app/person/[id]/give.tsx`, `src/app/person/[id]/index.tsx`, `src/ui/Waiting.tsx` | grep: one verb family for ownership transfer (button, alert, give option, incoming card). RNTL US-CLAIM-06: give-email has autoFocus. Role nouns (Owner/Manager) are not changed here (JOY-14 is an owner decision). |
| B12 | people-and-you-copy | ACT-11 (+JOY-10), JOY-11, JOY-13, TAP-06, ACT-13 | B8 | `src/app/(tabs)/people.tsx`, `src/app/(tabs)/you.tsx`, `src/app/person/[id]/index.tsx` (line 61 only), `src/app/person/new.tsx`, `e2e/flows/people-you.yaml` (new) | grep US-HOME-05 / US-GHOST-01: no "No account yet" or "Just you so far" outside the give card. RNTL US-REACT-02: no per-person story tally. RNTL US-MANAGE-06: You lists names, not counts. Maestro US-EXPORT-03: You → book in 2 taps. Maestro US-GHOST-05: Add a person → composer with `about`. JOY-03 later branches the same identity line. |

#### Wave 3 (sequential, because these batches share screen files)

| Batch | Theme | Findings | Depends on | Files | Tests to add (US-ID) |
|---|---|---|---|---|---|
| B13 | story-card-a11y | VC-07, VC-12, VC-09, VC-08, VC-19 | B1, B5 | `src/ui/story.tsx`, `src/domain/occurred.ts` (spoken variant), `src/ui/components.tsx` (SectionHeader role, Chip variant), `src/app/story/[id]/index.tsx` (heading roles, chips), `src/app/person/[id]/index.tsx` (heading roles), `src/app/(tabs)/people.tsx` (row label), `src/domain/__tests__/occurred.test.ts`, `src/ui/__tests__/story.test.tsx` (new) | Jest US-A11Y-02: formatOccurred spoken gives "around 1962". RNTL US-A11Y-02: the StoryCard label has title, spoken date, teller and audience; SectionHeader and the story title have the header role. RNTL US-HOME-04: every non-reader card shows an audience line at ≥ 15 pt, and reader cards show only "Shared with you" (decisions.md:117). RNTL US-CLAIM-06: the ask chip has a visible verb, and non-interactive chips render as plain names. |
| B14 | after-save-next-step | JOY-05, ACT-06, ACT-07, VC-22, TAP-10 | B10, B13 | `src/app/(tabs)/create.tsx` (saved flag), `src/app/story/[id]/index.tsx`, `src/app/(tabs)/index.tsx` (starter question, dismissible next-step card), `src/app/(tabs)/_layout.tsx` (tab "Write"), `src/app/person/[id]/index.tsx` (line 70 label), `e2e/flows/after-save.yaml` (new) | Maestro US-COMPOSE-01: after save, "Saved to Dad's stories." shows and does not dismiss itself. Maestro US-HOME-05 / US-PROMPT-02: the T1 END offers "Tell another story about Dad", which opens the composer with `about`. RNTL US-HOME-05: empty Home shows a starter question about a named person and no "No stories yet". grep US-COMPOSE-01: one "Write …" label family. TAP-10: returnKeyType send on the share/manager email fields, and the Send button is kept. |
| B15 | type-and-contrast | VC-14, VC-17, VC-10, VC-18, VC-20 | B1, B3, B10, B13 | `src/ui/theme.ts` (caption 15/20, overline 15 with no letterSpacing, inputBorder token ≥ 3:1), `src/ui/components.tsx` (Field, SectionHeader, disabled Button, Screen inset), `src/ui/Waiting.tsx`, `src/ui/StoryComposer.tsx`, `src/ui/OccurredPicker.tsx`, `src/app/story/[id]/history.tsx` (literal capitals) | `contrast.mjs`: the inputBorder token is ≥ 3:1 on background and surface in light and dark. grep US-A11Y-01: no `toUpperCase` and no capitals literals. RNTL US-A11Y-03: a disabled Button uses the neutral fill. Regenerate the large-text pack: Sign out on You is tappable (91), and Save is not under the tab bar at default size (25). |
| B16 | error-and-end-states | FN-07, FN-08, JOY-15, JOY-08 | B3, B5, B6, B8, B12, B14 | `src/ui/story.tsx` (error, refetch and end line in StoryList), `src/app/(tabs)/index.tsx`, `src/app/(tabs)/people.tsx`, `src/app/(tabs)/create.tsx`, `src/app/(tabs)/you.tsx`, `src/ui/Waiting.tsx`, `src/ui/components.tsx` (shared "We can't open this" + Back helper), `src/app/story/[id]/index.tsx`, `src/app/person/[id]/index.tsx`, `src/app/story/[id]/history.tsx`, `src/app/person/[id]/book.tsx` | RNTL US-OFFLINE-01: a failed first page shows "Try again" and no spinner. RNTL US-PEOPLE-02: a search with no match says "No one matches". RNTL US-HOME-03: the end line renders when hasNextPage is false. RNTL US-AUD-04: the not-available title has a Back action. Device: offline drill (E1 on the simulator). |
| B17 | memorial-marker | JOY-03 | B2, B11, B12, B13 | `supabase/migrations/20261212000300_memorial_marker.sql` (new: owner-only column + RPC, decision 10), `src/api/contract.ts`, `src/api/supabase.ts`, `src/api/hooks.ts`, `src/app/person/[id]/index.tsx`, `src/app/(tabs)/people.tsx`, `src/app/ask/[id].tsx`, `tests/e2e/profiles.e2e.ts`, `supabase/tests/database/permissions.test.sql` | pgTAP US-MEMORIAL-01: only the owner can set or clear the marker. e2e US-MEMORIAL-01. RNTL US-MEMORIAL-03: a remembered profile shows no "No account yet", no Give and no "This is me". Size L: split into server and UI PRs if over 300 lines. |
| B18 | traceability | FN-13, FN-14, FN-15 | B5, B7, B9 (all test edits merged) | `tests/e2e/*.e2e.ts` (rename IDs to catalogue headings), `tests/e2e/coverage.md` (regenerate, add handover rows), `docs/user-stories.md` (§7 and §8 state) | `trace.sh`: 0 ORPHAN and 0 collisions. coverage.md totals match the jest run (121 + 21 → new totals). US-OWN-07 todo removed; US-OWN-09 kept until FN-12 is decided. |

## After round 3: last fixes (same day)

Made after the round-3 re-verification, on `improve/2026-12-12-round3` (PR #17):

| Finding | Severity | Fix | Evidence |
|---|---|---|---|
| R3 regression: at the largest text size, a button with a wrapped label became a circle and its text spilled out (G2.3) | 3 | Buttons get rounded-rectangle corners above `STACK_FONT_SCALE` (`components.tsx` Button). Test: `largeText.test.tsx` "buttons at large text"; it fails without the fix. | `e2e/artifacts/screens/large-text/36-story-just-saved.png`, `13-you-scrolled.png`, regenerated with 36/36 screens |
| R3 regression: titles were smaller than body text at the largest size (D9) | 2 | The title cap is raised to 2.4 and display to 1.7, so a title reaches at least the size of body text at about 3.1x | `largeText.test.tsx` |
| FN-R2-04: coverage drift | 1 | `coverage.md` totals are now 130 real / 20 todo, with US-MEMORIAL-01 rows; F31 is marked Built; `trace.sh` reports 0 NOT-IN-COVERAGE | `tests/e2e/coverage.md` |

With these, no finding that can be fixed without an owner decision is open at severity 2 or above. Still open:
- TAP-05: an owner/manager summary line is missing (severity 1).
- JOY-R2-04: the claim arrival is still a system alert (severity 1).
- VC-R2-05: a single long word in body text breaks mid-word at the largest size (severity 1). This is accepted, because body text stays fully scalable.

What still stops a ship claim:
- The owner decisions listed above.
- Lines only a real iPhone or a person can check: VoiceOver reading order, a hallway test with a person over 65, and an offline drill.

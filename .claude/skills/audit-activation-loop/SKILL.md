---
name: audit-activation-loop
description: "Audit the cross-screen journey that decides whether Stories succeeds: fresh install to a first story while alone (D1), the 'a story about you' loop from mention to the mentioned person reading, responding and claiming (D3, decisions B1-B7, G1.4, G1.6, G1.7), and the way into a second story (D5). Marks each of ten loop edges BUILT/BROKEN/UNBUILT/FRICTION with file:line, PURE-rates T1 and T2, and lists owner decisions. Report only; edits no app code."
---

# audit-activation-loop

Report only. You write one file, `docs/audits/<YYYY-MM-DD>-audit-activation-loop.md`. You never edit app code, migrations, tests or docs other than that report.

Shared rules are in `.claude/skills/README.md`. Read it first. It covers ownership routing (section 1), evidence levels (2), severity (3), the finding format (4), output location (5), shared resources (6) and the verifier procedure (7). This file only adds what is specific to this audit. When the two disagree, the README wins.

## What this audit answers

1. Does a new person who is alone reach felt value on day one? (D1, weight 14)
2. Does a story ever reach the person it is about, and bring them in? (D3, weight 16)
3. After the first story, is there a named way into the second? (D5, weight 10)

The ship rule in `docs/ux-evaluation.md` section 1 ("Ship rule") bars any open severity-3 finding in D1-D3, so every finding here can block a release. Be exact.

### You own

- D1, D3 and D5 scores.
- G1.4 (the person written about can respond, starting from the story), G1.6 (no address-book or bulk invites) and G1.7 (only the one story is visible before sign-up).
- The ten-edge loop graph (step 1), the PURE ratings for T1 and T2 (step 4), and T1, T2, T3, T5, T9 and T11 judged as journeys across screens.

### You do not own (put one line under Handoffs)

- Raw tap, keystroke and scroll counts inside a task: `audit-fewest-taps`. You may count only to decide whether a path reaches value at all.
- Server enforcement of permissions that exist, and whether copy tells the truth. That includes "waiting for them to accept" with no way to reach them: `audit-functionality`. You record the missing notification as an UNBUILT edge and cross-reference the FN finding.
- How the end of a flow feels: `audit-enjoyability`.
- Layout and readability: `audit-visual-clarity`, unless the problem blocks a loop step outright.

## Inputs (read in this order; all paths exist)

| Input | What to take from it |
|---|---|
| `.claude/skills/README.md` | Shared conventions. |
| `docs/ux-evaluation.md` section 1 | Evidence levels, scoring rule, ship rule. |
| `docs/ux-evaluation.md` section 2 | G1.4, G1.6 and G1.7, and the D1/D3/D5 weights. |
| `docs/ux-evaluation.md` section 3 | D1, D2, D3 and D5 anchors, and the severity scale. |
| `docs/ux-evaluation.md` section 4 | Scenarios T1, T2, T3, T5, T9 and T11. |
| `docs/ux-evaluation.md` section 7 and Appendix A | The PURE step rating and the four cognitive-walkthrough questions. |
| `docs/decisions.md` | B1-B7 (lines ~88-95) and C1. The 2026-11-26 "For now sharing is by Stories email…" note (~line 119). The "Not yet:" line (~line 138). A1 (14-day claim undo, ~line 82). |
| `docs/product.md` | "Validation" section: second-story creation and time-to-first-story are the named tests. |
| `docs/user-stories.md` | US-INVITE-01..07, US-CLAIM-01..11, US-PROMPT-01..09, US-MEMORY-01..07, US-CONSENT-01..07, US-COMPOSE-06, US-HOME-05. The line under each `#### US-…` heading reads `*Side: … · Priority: … · Status: <Built — api…|Planned|New|Open question>*`. Also the actor table (section 3, ~line 46) and the life stages L1/L2/L4 (section 4, ~line 67). |
| `tests/e2e/coverage.md` and `tests/e2e/*.e2e.ts` | Which loop behaviour has a test. Note that coverage.md uses provisional IDs (SHARE, OFFER, REQ…) and not the catalogue's INVITE/CLAIM/MEMORY IDs. Grep both. |
| `e2e/artifacts/screens/index.md` and `e2e/artifacts/screens/{default,large-text,dark}/*.png` | The E1 evidence pack. The new-user, empty-Home and reader states matter most here. |
| `e2e/flows/main.yaml`, `e2e/flows/screens.yaml`, `e2e/flows/common/*.yaml` | Tap scripts. `common/go.yaml` uses `openLink`, so it is not proof that a path can be reached by tapping. |
| The `audit-fewest-taps` report for the same date, if it exists | Its per-task table, for T1 and T11 counts. |
| `checklist.md` (next to this file) | Per-edge probes, expected baselines and exact strings. |

Personas come from the actor table in `docs/user-stories.md` section 3 ("Actors") and the standing cast at the top of `docs/ux-evaluation.md` section 3: Alex Rivera (34, storyteller); Walter Rivera ("Dad", 71, ghost profile, never chose the app); Sam Rivera (sibling, has an account, helps look after Dad); Dev Okafor (26, a friend who is tagged). Data comes only from the fictional seed (`supabase/seed.sql`, the Rivera family). Dev is not in the seed: walk T9 from code, and never add a real or new person to any data.

## Procedure

Record the run's facts first. Every report header needs them.

```bash
cd "$(git rev-parse --show-toplevel)"   # repo root; also correct inside a worktree
date +%F; git rev-parse --short HEAD; git branch --show-current; git status --porcelain
ls -l e2e/artifacts/screens/index.md 2>/dev/null || echo "NO EVIDENCE PACK"
ls docs/audits/ 2>/dev/null | grep -E "$(date +%F)-audit-(activation-loop|fewest-taps|functionality)" || true
```

### Step 0. Evidence pack

- If `e2e/artifacts/screens/index.md` exists, read it and use those PNGs. Never regenerate the pack while running under `stories-improve`.
- If it is missing and you are running alone, run `npm run screens` once, in the foreground, with a timeout of 10 minutes or more. It resets only the e2e DB (ports 553xx).
- If that fails, continue at E0. Every check that needed a screenshot goes under "Not assessed".
- Do not run the whole `npm run test:e2e` suite or other suites that sign up many users (a single named test for `verify.how` is fine, run alone). Local auth allows 30 sign-in requests per 5 minutes (`tests/e2e/support/stack.ts:18`). Read test files instead.

### Step 1. Loop graph (10 edges)

For each edge (a)-(j), run the probes in `checklist.md` section 1 and fill one row:

`edge | US-IDs | decision | route (src/app/…) | api.* function | SQL file:line | status | evidence`

Status values:

- **BUILT**: the edge works from the UI, the server function exists, and a test or the screens pack shows it.
- **FRICTION**: it works, but a journey break or a missing default slows most people (for example, adding a person lands on the person page and not in the composer).
- **BROKEN**: code exists but dead-ends. Example: the server raises `No Stories account uses that email yet.`.
- **UNBUILT**: a decision or US story exists, and the code does not.

Rules:

- **Cite the definition that is live.** Several `api.*` functions are redefined in later migrations. Cite the highest-timestamp `create … function api.<name>` in `supabase/migrations/`. List all definitions with `grep -n "function api\.<name>" supabase/migrations/*.sql`.
- **A dead-end is evidence.** For BROKEN and UNBUILT edges, record what the person sees instead: the exact string with `grep -nF`, and a screenshot region if the pack has one.
- **Draw the graph.** Add a `mermaid` `flowchart LR` of the ten edges. Label each arrow with its status, and give BROKEN and UNBUILT edges dashed arrows (`-.->`).

### Step 2. T1 and T11 walkthroughs (Alex, alone)

Walk T1 from install to a saved story, using the new-user PNGs from `index.md`, `e2e/flows/main.yaml:10-80` and the route files. At each screen, ask the four questions from Appendix A, "Cognitive walkthrough":

1. Will Alex try for the right result?
2. Will Alex notice the right action?
3. Will Alex connect that action with the result?
4. Will Alex see progress afterwards?

Record each step in this table:

`# | screen (route) | action | Q1 | Q2 | Q3 | Q4 | evidence | note`

Mark each question Y or N. Every N becomes a finding, or a handoff if another skill owns it.

Then measure:

- **Onboarding debt.** Count the inputs and screens that are required before the first story is saved: sign-in email, code, name and anything else. Every input that is not email, code, name, story text or one person counts as debt (D2 anchor 0/1). Report the count as a metric only. D2 and its effort are owned by `audit-fewest-taps`: file a finding here only when the debt stops Alex reaching a saved story at all (for example, text is lost); otherwise write a Handoff. Take tap counts from the TAP report if you have it. Otherwise give only the count of screens and required inputs.
- **T1 success criterion.** Can Alex create the person without leaving the composer? Check `src/ui/StoryComposer.tsx` for the inline "+ Add … as a new person" action and `src/app/(tabs)/create.tsx` for `onCreatePerson`. Then check the other path. People > Add a person goes to `src/app/person/new.tsx`. Where does it land after save? Is that a journey break for "I added Dad to write about him"? Whether it is a break is your call. How many taps it costs belongs to TAP.
- **D5 next step, first screenful.** Look at the screen after saving (the T1 END) and at Home with one story. Is there a next step that names a person (for example "Tell a story about Dad", or a question about Dad) on the first screenful, without scrolling? Answer yes or no and give the evidence: a PNG region, or `src/app/(tabs)/index.tsx` and `src/ui/story.tsx` lines.
- **T11.** Which entry point starts a second story that already names a person? List every one: `grep -rn "'/create'" src/` (catches both `router.push('/create')` and `{ pathname: '/create', params: … }`) and `grep -rn "about:" src/app`. Only an entry that passes `params: { about: … }` names a person (`src/app/(tabs)/create.tsx:28-35` turns it into a pre-filled mention). The Create tab itself opens blank. Is any named entry on Home?

### Step 3. T2, T3, T5 and T9, from the side of the person mentioned

Walk each scenario as the person written about. Use the start state from section 4.

| Scenario | Persona | What you trace |
|---|---|---|
| T2 | Sam, then Walter | Is anything sent? Can the link be opened? What is visible before the code? Is it only that one story? |
| T3 | Sam | Is "Add your memory" reachable from a story Sam can read? |
| T5 | Walter | Is there a claim card at sign-up (`src/app/(auth)/welcome.tsx:51-75`), and the in-app offer card for an existing account (`src/ui/Waiting.tsx` `OfferCard`, shown on Home and You)? Can Walter tell what Alex can still do (`keepSender`; compare the two cards)? Is the 14-day undo (A1) visible, or honestly absent? |
| T9 | Dev | From the story, does Dev find "keep this off my timeline" and "request removal" (B4)? |

Where an edge is BROKEN or UNBUILT, record three things:

- the file:line that blocks it;
- what the person sees instead, as an exact string;
- the PNG if one exists.

Ghost profiles cannot sign in, so for Walter as a ghost the question is whether anything reaches him at all. If nothing can, the edge is UNBUILT. It is not "not applicable".

### Step 4. PURE ratings (T1 and T2)

Rate every step of T1 and T2 twice: once for Walter (71) and once for Alex (34). Use the method in section 7, "Step rating":

- 1 = easy;
- 2 = some effort;
- 3 = hard, or the step fails.

Rules:

- A step that is UNBUILT or BROKEN is rated 3. For T2 today that may be every step. Still list them, so later runs can be compared.
- Any step rated 3 is at least severity 3. If it stops an invited read, it is severity 4 (README section 3).
- Table: `scenario | # | step | Walter | Alex | why (one line, evidence)`.
- Then give, per scenario and persona: the sum, the count of steps rated 3, and the worst step.

### Step 5. First-run value (D1)

With nobody else joined, check each item below and cite file:line or a PNG region for each:

- Is there a starter question that names a person (US-PROMPT-*)? `grep -rniE "prompt|question" src/app src/ui`.
- Does the empty Home suggest a specific first memory, or only a generic "Write a story"? See `src/app/(tabs)/index.tsx` (the `EmptyState` block).
- Does the welcome screen say what the app is for? See `src/app/(auth)/welcome.tsx` and the Home subtitle.
- Does anything on the first-run path need other people (invite, find friends, empty social modules)? Are there labels that count what is missing ("No stories", "No account yet", "Just you so far")? These hold D1 at 2 (anchor wording).
- Is there a notebook view of Alex's own stories once one exists?

### Step 6. Gates

Mark each of G1.4, G1.6 and G1.7 as Pass, Fail or Unverified, with evidence. Use `checklist.md` section 2.

- G1.7 cannot be Fail when no pre-sign-up view exists at all. It is "Pass (vacuous) and edge (f) UNBUILT". Say so plainly. The loss is scored in D3, not hidden in the gate.
- G1.4 is Fail if a person who is written about and can see the story has no response that starts from the story. "Remove from my stories" leaves a shared story. It is not hiding a story about oneself, and it is not a removal request.

### Step 7. Score D1, D3 and D5

- Use the section 3 anchors. Give the highest anchor whose every clause you can point to. Cap at 3, because agents reach E1 at most.
- For each dimension, write the score, the evidence level and the clause that stopped the next anchor.
- Compute points as `weight × score ÷ 4`.
- Score D3 from both ends: the sender and the person arriving. Score D1 on the new-user state. Following section 2, "Computing the score", a surface gets the lower score of its states.

### Step 8. Findings

Write findings in the README section 4 format, with prefix `ACT-`, most severe first, at most 25.

`extra` must hold three fields:

```json
"extra": { "loop_edge": "e", "edge_status": "BROKEN", "privacy_impact": "needs-decision" }
```

- `loop_edge`: one of `a`-`j`. Use `none` only for pure D1 findings.
- `edge_status`: BUILT, BROKEN, UNBUILT or FRICTION.
- `privacy_impact`: `none` or `needs-decision`.

**privacy_impact = needs-decision** applies to any fix that does one of these:

- widens who can see a story;
- sends anything to a non-user (invite link, email, SMS, share sheet with story content);
- needs an email or notification provider (paid or not);
- creates a pre-sign-up view;
- is an irreversible product choice.

For those findings, `fix` lists two or three options with their trade-offs and does not prescribe one. `fix_size` is the size of the smallest option.

Severity rules for this audit (apply the README scale and do not add to it):

- An invited read that cannot happen is severity 4. A person who is written about and has no response from the story is severity 4. Both are D3 or G1.
- Add the `non-consenting` raise when the person affected is a ghost profile or a non-user.
- A step rated 3 in PURE is severity 3 or more.
- A D1 or D3 problem that slows most users is severity 3 and blocks shipping (section 1 "Ship rule"). D2 problems go to `audit-fewest-taps`.

Fixes for UNBUILT edges are usually size L. When a size S change exists, say which. Example: an S change routes the "Add person" result into the composer, with no privacy impact.

`verify.how` must run without your notes. Prefer one of these:

- `grep -nF '<string>' <file>`, with confirms_if "1 match" and fixed_if "0 matches, or replaced by …";
- `grep -rlE '<pattern>' src/app` that returns nothing (UNBUILT), with fixed_if "a route file appears";
- a PNG region in the screens pack.

Where a test proves an edge, also give `npm run test:e2e -- tests/e2e/<file>.e2e.ts -t '<US-ID>'` (one file, one test, because of the sign-in rate limit), but never as the only method. The test name must exist: `grep -n "it('<US-ID>" tests/e2e/*.e2e.ts`.

## Measurements (report every one; no invented targets)

| Metric | How | Budget or anchor |
|---|---|---|
| Loop edges BUILT / FRICTION / BROKEN / UNBUILT | Step 1 counts, out of 10 | D3 anchor 3 needs edges e, f and g BUILT |
| Required inputs and screens from install to the first saved story | Step 2 | D2 anchor 3: email, code, name, text and one person only. T1 budget: 5 minutes, including the code. |
| Can a person without an account be reached at all? | Step 3 | yes or no |
| A person-named next step on the first screenful after the first story? | Step 2 | yes or no (D5 anchor 3) |
| PURE sums for T1 and T2, for Walter and for Alex, and the count of 3s | Step 4 | Compare with the previous report, if any (`ls docs/audits/*activation-loop*`) |
| D1, D3 and D5 scores, evidence level, points | Step 7 | Ceiling 3 at E0 or E1 |
| Findings with privacy_impact = needs-decision | Step 8 | count, and their IDs |
| Untested loop US-IDs | `checklist.md` section 3 | list them (traceability gaps are handed to FN) |

## Report

Path: `docs/audits/<YYYY-MM-DD>-audit-activation-loop.md`. If it exists, add `-2`. Write it in this order:

1. **Header.** Date, short SHA, branch, evidence pack path and its mtime, highest evidence level reached, and coverage. Coverage is the number of scenarios walked out of 6 (T1, T2, T3, T5, T9, T11) and the number of edges probed out of 10.
2. **Scorecard rows.** The section 9 rows this skill owns: G1.4, G1.6 and G1.7 under Gates, and D1, D3 and D5 under Dimensions. Use the template's columns.
3. **Metrics.** The table above, filled in.
4. **Loop graph.** The table and the mermaid diagram.
5. **Walkthroughs.** The T1/T11 four-question table, then notes on T2, T3, T5 and T9.
6. **PURE.** The tables and the sums.
7. **Findings.** The markdown table, then the fenced `json` array. The JSON is the source of truth.
8. **Owner decisions needed.** At least the items below. Give each its options, the decision it depends on, and the finding IDs:
   - the invite mechanism for B1/B2: a single-story link through the iOS share sheet, or an email sent by Stories;
   - which email provider to use, if any. It may be paid, and CLAUDE.md requires approval;
   - the scope of reading before sign-up: what the person sees, how long the link lasts, and how it is revoked;
   - whether hiding a story from your own timeline (B4) needs a new server concept;
   - whether the reply is "Add your memory" (B7) or something else, and who sees the memory.
9. **Not assessed, and why.** Everything that needs E2 (real people), a real iPhone, or a missing screenshot.
10. **Handoffs.** One line each: `-> audit-<skill>: <what>, <file:line>`.
11. **Proposals.** Ideas, E0, unscored, each with the US-ID it serves.

The report is the only file you write. Scratch output goes in the session scratchpad.

## Done when

- [ ] Header has date, SHA, branch, pack path and time, evidence level and coverage.
- [ ] All 10 edges have a row with a status, at least one file:line, and the live SQL definition where an `api.*` function applies.
- [ ] The mermaid diagram matches the table.
- [ ] T1 and T11 have the four-question table. T2, T3, T5 and T9 each have a blocking file:line or a working path.
- [ ] PURE tables cover T1 and T2 for Walter and Alex, with sums and counts of 3s.
- [ ] G1.4, G1.6 and G1.7 are each marked Pass, Fail or Unverified, with evidence.
- [ ] D1, D3 and D5 are scored ≤3, each with its stopping clause and points.
- [ ] Every finding has `ACT-` ID, file:line, `extra.loop_edge`, `extra.edge_status` and `extra.privacy_impact`, and a `verify.how` that runs alone.
- [ ] Every `quoted_text` passes `grep -F` in a cited file. Check each one before writing: `grep -nF "<quoted_text>" <file>`.
- [ ] Every needs-decision finding gives options and does not prescribe one. Each appears under Owner decisions.
- [ ] No finding duplicates another skill's root cause. Those go in Handoffs.
- [ ] Compared with `git status --porcelain` taken at the start, the only new change is the report file (parallel skills may have changes of their own).

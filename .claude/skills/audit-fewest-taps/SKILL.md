---
name: audit-fewest-taps
description: "Count the real effort (taps, keystrokes, scrolls, keyboard dismissals, screen changes, choices) for each core Stories task, from code, Maestro flows and screenshots. Compare against written budgets and propose concrete removals that never remove a consent or confirmation step. Use when asked to make Stories quicker, fewer clicks/taps, or to audit effort, defaults or entry points (D2). Report only: edits no app code."
---

# audit-fewest-taps

Turn the effort of each core task into a number, compare it with a budget, and propose specific
removals that keep every privacy and consent step. Findings use the prefix `TAP-`.

Shared rules are in `.claude/skills/README.md`: ownership routing (§1), evidence levels (§2),
severity (§3), finding schema (§4), output location (§5), shared resources (§6), verifier
procedure (§7). Read it first. Definitions come from `docs/ux-evaluation.md`: D2 anchors (§3),
severity scale (§3, "Severity scale for findings"), scenarios T1-T13 and their budgets (§4),
the code-review checklist (§6) and the scorecard (§9). **Do not invent a parallel scale.**

The long material (path seeds per task, every concrete check with its grep, a worked encoding,
rejected-proposal examples) is in `checklist.md` next to this file. `flow-ops.mjs` lists the
operators in a Maestro flow segment.

## Scope

**Owns** (README §1 row "fewest-taps"): counts of taps, keystrokes, scrolls and keyboard
dismissals; where the primary action sits on a task path (fold, keyboard); pre-fill, autofocus and
defaults, including a plausibly wrong default; progressive disclosure (visible choices per
decision); entry-point placement (for example Make a book from You, T7); typed-recall costs (an
email that a picker could supply); one-time-code auto-submit. Scored dimension: **D2** only.

**Does not own.** Record these in tables if useful, but file them as one line in `Handoffs`:

| Seen while counting | Owner | What this skill does |
|---|---|---|
| Target under 44 pt, contrast, clipping at large text | audit-visual-clarity | May add a Fitts note in a table; no finding |
| A control whose look does not say what it does (the ask chip) | audit-visual-clarity | Adds +1 M for discoverability in the KLM string; hands off the label |
| A path that does not exist at all (invite a non-user, Add your memory) | audit-activation-loop | Marks the task `blocked`, counts nothing |
| Wrong behaviour, swallowed error, stale cache | audit-functionality | Hands off |
| Tone, endless lists (G3.3), the timer on the ask screen (`setTimeout` in `src/app/ask/[id].tsx:42`, G2.6 is VC) | enjoyability / visual-clarity | IC-6 counts taps to the end only |

## Inputs

- `docs/ux-evaluation.md` §2 (G1, G3 lines that protect steps), §3 (D2 anchors, severity), §4
  (T-scenarios and budgets), §6 ("Starting and continuing" lines).
- `docs/user-stories.md` (US-IDs; note `US-DATE-05` "A new story defaults to today"),
  `docs/decisions.md` (line 40: occurred date "defaults to the creation date"; B1, B6).
- Maestro flows: `e2e/flows/main.yaml`, `e2e/flows/tour.yaml`, `e2e/flows/screens.yaml`,
  `e2e/flows/common/*.yaml`.
- Evidence pack: `e2e/artifacts/screens/default/`, `e2e/artifacts/screens/large-text/`, and
  `e2e/artifacts/screens/index.md` (file to route and state). Produced by `npm run screens`.
- Code: `src/app/**` (Expo Router screens; route `(tabs)` is the tab bar: Home, People, Create,
  You), `src/app/_layout.tsx` (which routes are modals), `src/ui/StoryComposer.tsx`,
  `src/ui/OccurredPicker.tsx`, `src/ui/components.tsx` (`Screen` is a ScrollView with
  `keyboardShouldPersistTaps="handled"`, line 74), `src/ui/story.tsx` (`StoryList`, "Load more"),
  `src/ui/Waiting.tsx`.

## Task set

Each IC task is an alias onto existing scenario and story IDs. Use the T and US IDs in findings;
`IC-n` appears only in this report's tables.

| Task | Scenario / US | Start state (fictional Rivera seed) | Budget | Budget source |
|---|---|---|---|---|
| IC-1 First story from a fresh install | T1; US-COMPOSE-05, US-AUTH-01, -02, US-GHOST-01 | No app session, no account | Whole task ≤5 min incl. code; composer <1 min. After sign-in: ≤4 T outside the text, 0 S, no screen change to add a person | ux-eval §4 T1; rest provisional |
| IC-2 Story about Dad from People | T11; US-COMPOSE-06 | Alex signed in, on People tab | ≤2 min; ≤4 T from People incl. Save | ux-eval §4 T11; T count provisional |
| IC-3 Share a story with a cousin who has an account | T4; US-AUD-03 | Alex on a story. The seed has only Alex and Sam, so count from `tour.yaml:236-258` (Rhea) and take the fold from `21-story`, `22-story-scrolled` | ≤3 T, no free typing when the recipient is already known | provisional |
| IC-4 Give Dad his profile | T5; US-CLAIM-01, -06 | Alex on Dad's page | ≤4 T plus the email | provisional |
| IC-5 Ask for a profile seen in a story | US-CLAIM-07, US-MANAGE-01, US-SUCCESSION-05 | Sam on a story with June | ≤3 T from the story, through a visible label | provisional |
| IC-6 Read what is new and stop | T10; US-HOME-03 | Alex on Home, populated | 0 extra taps to reach a visible end | provisional |
| IC-7 Make a book | T7; US-EXPORT-03 | Alex on Dad's page; and on You | ≤3 T from You (T7); ≤3 T from the person page, no scroll past the stories | ux-eval §4 T7; person-page part provisional |
| IC-8 Answer what is waiting (an offer or an ask) | T5; US-CLAIM-06, US-MANAGE-08, US-SUCCESSION-05 | Offer: Sam on Home with Alex's offer of Dad waiting (`main.yaml:300-308`; the seed has no offer, so no PNG: E0). Ask: Alex on Home with Sam's ask about Grandma waiting (made by `screens.yaml` itself; `10-home`, `12-you-waiting`) | ≤2 T from Home | provisional |
| IC-9 Add your memory | T3; US-MEMORY-01 | Sam on Alex's story | ≤2 min | ux-eval §4 T3; mark `blocked` if not built |
| IC-10 Write down a story Dad told (tell-as) | T11; US-COMPOSE-03, -06 | Alex signed in, on People tab | ≤4 T from People incl. Save, plus one mention of someone other than Dad | provisional (same shape as IC-2) |
| IC-11 Bring back an earlier version | US-VERSION-03, -04 | Alex on a story with 2 versions (`21-story`) | ≤3 T from the story, no scroll to find History | provisional |
| IC-12 Delete a story, then undo it | US-DELETE-01, -02; G3.7 | Alex on a story he co-owns | Delete ≤3 T incl. the protected Alert; undo no more taps than delete (G3.7) | G3.7 for the symmetry; counts provisional |
| IC-13 Find who looks after Grandma | T13; US-MANAGE-06, US-SELF-05 | Alex on Home | ≤3 T to read owner and managers in words | provisional |

IC-10 to IC-13 have no PNG of their end state in the pack except `23-history`; count them at E0 from
code and the Maestro segments in `checklist.md` §A, and say so.

Every provisional budget is written in the report as **"provisional budget, replace after 5
hallway sessions"** (ux-eval §4 says the same of its own budgets).

## Operators (KLM)

Card, Moran and Newell's keystroke-level model, adapted to a touch phone.

| Op | Meaning | Seconds (comparison only) |
|---|---|---|
| T | Tap (including a chip, a tab, a row, Save). Back taps are T and also counted in "backs" | 0.2 + pointing ≈ 1.1 |
| K | One soft keystroke. Fixed strings: `Dad` = 3 K, `sam.rivera@example.com` = 22 K | 0.28 |
| S | One scroll gesture; at least 1 per screenful the PNG shows between start and target | 1.0 |
| H | Keyboard shown by a focus that was not already a T, or dismissed | 0.5 |
| M | Mental preparation, 1.35 s, before each choice or field. **+1 M** for any step a cognitive walkthrough (ux-eval Appendix A, four questions) says people would not discover | 1.35 |
| R | System wait. Recorded, never counted against the design | — |

Also count per task: **screen changes**, **backs**, and **Hick n** (visible choices) at each
decision. Write a KLM string as operator counts in a fixed order, e.g. `7T 12K 2S 1H 5M | 3 screens, 0 backs`.
Typed story text is the person's content: count it once as `+text`, never as a cost to remove.

## Procedure

0. **Set up.**
   ```bash
   cd "$(git rev-parse --show-toplevel)"   # repo root; also correct inside a worktree
   DATE=$(date +%F); SHA=$(git rev-parse --short HEAD); BRANCH=$(git rev-parse --abbrev-ref HEAD)
   # Set SCRATCH to your session scratchpad (from your environment block); mktemp is the fallback.
   SCRATCH="${SCRATCH:-$(mktemp -d)}/tap" && mkdir -p "$SCRATCH" docs/audits && echo "$SCRATCH"
   ls e2e/artifacts/screens/default e2e/artifacts/screens/large-text e2e/artifacts/screens/index.md
   stat -f %Sm e2e/artifacts/screens/index.md      # pack generation time, for the header
   ```
   Shell variables do not survive between tool calls: re-set `DATE` and `SCRATCH` (to the path echoed above) in
   any later command that uses them, and run every command from the repo root (`flow-ops.mjs`
   prints paths relative to the current directory).
   If the pack is missing and you are running standalone (not under `stories-improve`), run
   `VARIANTS="default large-text" npm run screens` once (this skill does not need `dark`; single
   simulator, resets the e2e DB, several minutes per variant). Under `stories-improve`, never run
   it. If it cannot run, continue at E0: every S count and every "above/below the fold" claim then
   goes under "Not assessed" (or is stated as an E0 estimate from layout order, clearly marked).
   Scratch files go in the session scratchpad, not the repo. **Edit no app code.**

1. **Map each task's path in code.** From the entry route, find every control the person touches:
   ```bash
   grep -rn "router.push\|router.replace\|href=\|<Link" src/app src/ui
   grep -rn "testID=" src/app src/ui
   grep -n "presentation" src/app/_layout.tsx      # modals (sheet, no tab bar)
   ```
   Cite file:line for each control. Path seeds with line numbers are in `checklist.md` §A; re-check
   them, because lines move.

2. **Flow-observed path.** Find the matching segment in `e2e/flows/*.yaml` (`checklist.md` §A gives
   the line ranges) and list every operator with its line number:
   ```bash
   node .claude/skills/audit-fewest-taps/flow-ops.mjs e2e/flows/main.yaml 54 87
   ```
   It expands `runFlow` sub-files and labels each row `person`, `harness` or `review`.

3. **Normalise into a human path** (rules in `checklist.md` §B). In short:
   - Remove harness steps: the conditional second tap in `common/focus.yaml:7-14`; `openLink` in
     `common/go.yaml:4` (replace with the real tab or row tap, and count it); the `runScript` code
     fetch in `common/sign_in.yaml:17` plus its `inputText ${output.code}` (replace with **1 T**
     on the iOS one-time-code suggestion); all waits, assertions and screenshots.
   - Remove steps a person would not take, e.g. `main.yaml:64` (`eraseText: 20` erases the
     pre-filled `@Dad ` and the flow retypes the mention). Typing the optional Title
     (`main.yaml:55-59`, `tour.yaml:107-111`) is content, not cost: keep it in flow-observed,
     leave it out of the human path (C3 asks whether its position costs a decision).
   - Email inputs count as 22 K whatever the seed address is (`flow-ops.mjs` already does this).
   - Keep real costs: keyboard dismissal, scrolls, back taps. `common/dismiss_composer_keyboard.yaml`
     is 3 actions in the flow (scroll up, focus title, Return). A person can tap blank space instead
     (`keyboardShouldPersistTaps="handled"`, `src/ui/components.tsx:74`): record the flow's 3 actions
     as flow-observed and **1 H + 1 M** in the human path, noting that people do not always discover it.
   - Recount S from the **large-text** PNGs as well as the default ones: Save, Give and Make a book
     move further down.

4. **Optimal path from the code.** The shortest path the code allows today, using its defaults
   (teller defaults to Me, `src/app/(tabs)/create.tsx:27`; occurred date defaults to today,
   `create.tsx:36`; `?about=` pre-fills `@Name `, `create.tsx:34-35`). If the shortest path relies
   on something people would not discover, keep it and add the +1 M.

5. **Encode both paths in KLM** (operators above) and record screen changes, backs and Hick n at
   each decision. Count Hick n from the PNG of that screen (every visible tappable choice before the
   next action), or from code order if no PNG.

6. **Compare with the budget.** Delta = human path minus budget, in the budget's own unit (T, S,
   screens, or seconds). Status: `within`, `over`, or `blocked` (path does not exist; hand off).

7. **Run the concrete checks** in `checklist.md` §C (C1-C20). Each has a grep that shows the count
   before; reuse it in `verify.how`.

8. **Propose removals.** For each over-budget step: one concrete removal, its predicted `klm_after`,
   and the lowest level it can be made at (component > screen > server). Check every proposal
   against the protected steps below. Count protected consent steps per task before and after:
   **they must be equal.**

9. **Severity** (below), then write findings in the README §4 schema with the TAP `extra` fields.

10. **Write the report** (template below), run the validator, and fix anything it drops:
    ```bash
    node .claude/skills/stories-improve/findings.mjs validate docs/audits/$DATE-audit-fewest-taps.md \
      --out "$SCRATCH/tap-findings.json" --dropped "$SCRATCH/tap-dropped.json"
    ```
    (`$SCRATCH` is the session scratchpad.) Also `grep -F` every `quoted_text` in its cited file
    yourself; quote paths that contain `(`, `)` or `[`.

## Protected steps

Never remove, merge into a default, or pre-tick any of these. A proposal may make one **faster**
(pick a known person instead of typing an email; put Accept inline while keeping its explanation).

| Protected step | Where (re-check lines) | Why |
|---|---|---|
| Hand-over confirmation Alert | `src/app/person/[id]/index.tsx:168` | ux-eval §6 "every destructive or widening action confirmed"; US-CLAIM-06 |
| Delete and permanent-delete Alerts | `src/app/story/[id]/index.tsx:221` and `:74` | §6; G3.7 symmetry is about *not adding* steps, not removing these |
| Sign-out Alert | `src/app/(tabs)/you.tsx:41` | §6 |
| Explicit recipient choice, and "Nothing changes until they accept" | `src/app/person/[id]/give.tsx:27-35`, `:54` | decisions 2026-11-25 item 1; US-CLAIM-06 |
| Per-person, per-story sharing: no bulk send, no contacts upload | `src/app/story/[id]/index.tsx:154-207` | G1.6, G3.5, decision B1 |
| The emailed code | `src/app/(auth)/sign-in.tsx:61-72` | US-AUTH-01 |
| A story must mention another person | `src/ui/StoryComposer.tsx:222-226`, `src/domain/draft.ts` | US-COMPOSE-02 |
| Any widening of an audience is explicit | — | G1.5, decision B6 |

Every proposal is tagged `protected_step_touched: "none"` or `"faster"`. A proposal that would
remove, merge or pre-tick a protected step, or reduce the number of consent decisions, is **not
filed**: log it under "Rejected proposals" with the step it would remove (examples in
`checklist.md` §D).

## Severity

Use the scale in README §3 / ux-eval §3. For this skill:

- **3**: a T1, T2, T3 or T11 task (IC-1, IC-2, IC-9, and Walter's sign-in on T2) is over budget by
  at least 2 actions, or needs a step most people would not discover.
- **2**: over budget but recoverable.
- **1**: polish (one extra tap off the main tasks, a Hick n of 3 that could be 2).
- **+1** (`severity_raise: "over-65-recurring"`) when Walter (71) hits it every session, e.g. the
  scroll to Save at large text on every story. Not the code's "Sign in" tap: the session persists
  (`persistSession: true`, `src/lib/supabase.ts:26`), so sign-in is per device, not per session.
- A wrong default that silently records something false (the 1985 memory saved as today) may be 3
  even at 0 extra taps, but it **conflicts with a recorded decision** (`docs/decisions.md:40`,
  `US-DATE-05`, and D2 anchor 3 which rewards "today's date already set"). File it with
  `extra.owner_decision: true`, cite those three in `expected`, and state the harm the decision did
  not weigh (a false date on a saved memory). The verifier answers CONFIRMED if the default and the
  correction cost reproduce, and the orchestrator routes it to Owner decisions (README §7). Do not
  pretend the decision does not exist.

Severity 4 is rare here: only when a first story cannot be saved without leaving the composer
(D2 anchor 0). Each finding names **one** removal and gives its `klm_after`.

## Finding format

README §4 schema, ID `TAP-01` upward, `skill: "audit-fewest-taps"`, `gate_or_dimension` usually
`"D2"`. `extra` must contain:

```json
{
  "task": "IC-1",
  "klm_before": "6T 4K 1S 1H 6M +text | 2 screens, 0 backs",
  "klm_after": "4T 4K 0S 0H 4M +text | 2 screens, 0 backs",
  "budget": "≤4 T outside the text, 0 S (provisional budget, replace after 5 hallway sessions)",
  "protected_step_touched": "none",
  "protected_steps_before_after": "1 → 1",
  "hick_n": {"before": 9, "after": 3},
  "call_sites": ["src/app/(tabs)/create.tsx:41", "src/app/story/[id]/edit.tsx:36"],
  "owner_decision": false
}
```

Rules specific to TAP:

- `evidence.flow_steps` cites the Maestro lines counted; `evidence.screenshots` cites PNG regions
  for every S and fold claim (`e2e/artifacts/screens/large-text/27-create-ready.png#region=x,y,w,h`).
  Without a PNG the level is E0 and the fold claim says "estimated from layout order".
- `verify.how` is a command another agent can run: a grep for the control's position or a missing
  prop, or a `flow-ops.mjs` segment. Example: `grep -n "autoFocus" src/ui/StoryComposer.tsx`,
  `confirms_if`: "no output", `fixed_if`: "a line inside the story-body TextInput".
- Where safe, propose a regression guard under its US-ID: a Maestro assertion or a jest test that
  fails if the count rises again (e.g. assert `submit-story` is visible with the keyboard up, no
  scroll). Put it in `extra.guard`.
- One finding per root cause. The Save button's position is a `StoryComposer` finding with call
  sites `create.tsx` and `story/[id]/edit.tsx`, not one per screen.
- At most 25 findings, most severe first; the rest as one-line titles.

## Report

Write `docs/audits/<DATE>-audit-fewest-taps.md` (add `-2` if it exists). Sections, in order:

1. **Header**: date, git SHA, branch, evidence pack path and generation time, highest evidence level
   reached (E0 or E1), coverage (tasks assessed / 13; screens with PNGs used / screens on paths).
2. **Scorecard row** (ux-eval §9) for D2 only: score 0-3 with the anchor clause met and the clause
   missed. Never 4 at E0/E1.
3. **Per-task table**: `Task | Scenario/US | Flow-observed | Human | Optimal today | Budget | Delta | Status`.
4. **Decisions table**: `Task | Step | Screen (PNG) | Hick n | Default pre-selected?`.
5. **Fold table**: `Primary action | Screenfuls to reach, default | at large text | PNGs`.
6. **Pre-fill table**: `Entry point | Fields pre-filled | Fields the person must fill | Autofocus?`.
7. **Protected steps per task**: `Task | Protected steps today | After proposals` (equal, or the
   proposal was rejected).
8. **Findings** table (`ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify`)
   and the fenced `json` array (source of truth).
9. **Rejected proposals**: each with the protected step it would have removed.
10. **Not assessed, and why** (E2 timings, real-iPhone keyboard behaviour, anything without a PNG).
11. **Handoffs**: one line each, `owner-skill: route file:line: problem`.
12. **Proposals**: ideas beyond the findings, marked E0 and unscored, each with its US-ID.

## Done when

- [ ] All 13 tasks have a row with flow-observed, human and optimal KLM strings, or `blocked` with the
      reason and a Handoff to audit-activation-loop.
- [ ] Every cited control has file:line; every Maestro step counted has file:line.
- [ ] S counts at default and large text come from PNGs, or are listed under Not assessed.
- [ ] Every budget is labelled with its source or as provisional.
- [ ] All C1-C20 in `checklist.md` §C are answered (finding, no-finding with reason, or handoff).
- [ ] Every finding has `extra.klm_before`, `klm_after`, `budget`, `protected_step_touched`, and
      protected-step counts before and after are equal.
- [ ] No proposal removes a protected step; any that would are under Rejected proposals.
- [ ] `findings.mjs validate` drops nothing; every `quoted_text` passes `grep -F`.
- [ ] D2 scored ≤3 with evidence level stated; no E2/E3 claims.
- [ ] No app code, flows or tests edited; no git commits made by this audit.

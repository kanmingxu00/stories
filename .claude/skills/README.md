# Stories quality skills

These skills audit the Stories app and then improve it. Five of them audit and one orchestrates. Every audit uses the definitions in `docs/ux-evaluation.md`: gates G1-G4, dimensions D1-D10, the severity scale in section 3, evidence levels E0-E3, scenarios T1-T13 and the section 9 scorecard. Every audit also uses the canonical story IDs in `docs/user-stories.md`. **Do not invent a parallel scale, ID scheme or scenario list.**

| Skill | What it does | Owns | Prefix |
|---|---|---|---|
| `audit-functionality` | Checks that Stories works and that the server enforces its rules. Covers user-story traceability, the role-by-api permission matrix, state transitions (story, offer, request, ownership), boundaries, error/empty/offline states, cache freshness, and whether on-screen claims are true. Report only. | Correctness, server enforcement, truth of claims | `FN-` |
| `audit-fewest-taps` | Counts the real effort for each core task: taps, keystrokes, scrolls, keyboard dismissals, screen changes and choices. Compares each count with a written budget and proposes removals. It never removes a consent or confirmation step. Report only. | Effort, defaults, entry points | `TAP-` |
| `audit-visual-clarity` | Checks each screen against the code and the screenshots (default, large-text, dark). Covers hierarchy and one primary action, type size and capitals, contrast computed from `theme.ts`, 44 pt targets, Dynamic Type, VoiceOver labels, colour-only states, timers, consistent labels and whether "who can see this" is legible. Report only. | G2, D9, D4 | `VC-` |
| `audit-enjoyability` | Walks three personas: Alex writing about Dad, Walter (71) reading about himself, and Grandma being remembered. Scores the peak and the end of each scenario, the tone of every string, how people who have died are treated, and a calm weekly return. Every fix is checked against G3: no streaks, guilt or urgency. Report only. | D8, D6, G3 | `JOY-` |
| `audit-activation-loop` | Follows the journey across screens: fresh install to a first story while alone (D1), the "a story about you" loop from mention to the mentioned person reading, responding and claiming (D3, decisions B1-B7), and the way into a second story (D5). Marks each loop edge BUILT, BROKEN or UNBUILT with file:line. Report only. | D1, D3, D5 | `ACT-` |
| `stories-improve` | Orchestrator. Builds one evidence pack and runs the five audits as parallel subagents. Has every finding checked by a separate verifier, dedupes by root cause, and sets priority by gate, then severity x weight x reach. Fixes CONFIRMED findings on a feature branch in small tested batches with PRs, then re-runs checks and re-verifies. Use it when asked to improve Stories or "make Stories a success". | Merging and fixing | none |

## 1. Ownership routing: one owner per problem

Ownership follows the **root cause**, not the screen. If an auditor finds a problem another skill owns, it does not file it. It adds one line to its report's `Handoffs` section naming the owner, and the orchestrator routes it there.

| Root cause | Owner |
|---|---|
| A rule enforced only on the client, a server permission hole, a leak that something exists (G1.1, G1.3), story text in a notification (G1.8), default audience enforcement (G1.5) | functionality |
| Copy that claims something the code does not do: an audience statement narrower than the truth (G1.2), a promise with no mechanism ("waiting for them to accept"), "forever" or "Delete forever" wording, backup or export claims (G4, D7) | functionality |
| A loading, empty, error or offline state that is missing or wrong; a swallowed error; text lost on failure; stale cache after a mutation; broken export or book output (D10 existence) | functionality |
| Test traceability: US-ID collisions, untested Built stories, gaps in `tests/e2e/coverage.md` | functionality |
| Counts of taps, keystrokes, scrolls and keyboard dismissals; where the primary action sits on a task path; pre-fill, autofocus and defaults, including a wrong default (for example, the date defaulting to today); entry-point placement, such as a book that cannot be reached from You (D2). This covers every core task: first story, story about Dad, Dad's own story (tell-as), share, give, ask, accept, read what's new, restore a version, delete and undo, make a book, and finding who looks after a profile (T13) | fewest-taps |
| A touch target under 44 pt, contrast, Dynamic Type clipping, VoiceOver names and roles, meaning shown by colour alone, a timer that dismisses something (G2.6), code-entry ergonomics (G2.7) | visual-clarity |
| Hierarchy: not exactly one primary action, a destructive or disabled control that draws the eye, density, duplicate titles, meaningful text under 15 pt or in capitals (D9) | visual-clarity |
| A control whose look does not say what it does (the ask chip looks like a profile link); the same act labelled differently in different places; whether a person can see and understand "who can see this" (D4) | visual-clarity |
| Tone, guilt, urgency, warmth; how the peak and the end of a flow feel; treatment of people who have died; any streak, count, endless list or pre-ticked option (all of G3); a weekly reason to return that ends (D6); the tone score (D8) | enjoyability |
| A loop edge that is BUILT, BROKEN or UNBUILT: a story reaching the person mentioned, reading before sign-up, "Add your memory", claiming a profile, how a person written about can respond (G1.4), bulk or contact-based invites and what is visible before sign-up (G1.6, G1.7); a named next step after a first story (D5); first-run value when alone (D1, D3) | activation-loop |

One screen can hold several root causes. The screen after saving a story (the T1 END) has three: no named next step (ACT), a red Delete and a disabled Share that draw the eye (VC), and no acknowledgement of what was saved (JOY). Each owner files its own one.

## 2. Evidence levels (`docs/ux-evaluation.md` section 1, not redefined)

- **E0**: markup, a spec or a static picture. Reading code, grep output, contrast computed from `theme.ts`, and counts taken from Maestro YAML.
- **E1**: a running build walked through. PNGs from `npm run screens`, the agent's own simulator taps, test runs (`npm run test:e2e`, `test:db`, `e2e:api`) and psql probes against the e2e DB.
- **E2 and E3**: people watched, and cohort data. **Agents never claim them.** Anything needing them goes under "Not assessed" or the PLAUSIBLE list.
- No dimension scores above 3 at E0 or E1. Command output is not its own level; put it in `evidence.command`.

## 3. Severity (`docs/ux-evaluation.md` section 3)

| Sev | Meaning |
|---|---|
| 4 | Breaks a gate, blocks a first story or an invited read, or harms a person who is written about but is not a user. Blocks shipping. |
| 3 | Most target users are slowed or misled on a T-scenario, or a privacy statement is unclear though true. Fix before shipping if in D1-D3. |
| 2 | Some users, some of the time; they recover without help. |
| 1 | Polish. |
| 0 | Reviewers disagree that it is a problem. |

Raise by +1 (maximum 4) when the person affected is over 65 and the problem recurs every session, or when the person affected never agreed to be in the app. Record the raise in `severity_raise`.

## 4. Finding format

Each report has a markdown table, `ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify`, and the same findings in a fenced `json` array. **The JSON is the source of truth for machines.**

```json
{
  "id": "VC-07", "skill": "audit-visual-clarity", "severity": 4,
  "severity_raise": "none | over-65-recurring | non-consenting",
  "gate_or_dimension": "G2.1", "scenario": ["T8"], "user_story": ["US-A11Y-01"],
  "route": "/story/[id]", "state": "populated | empty | error | new-user | large-text | dark",
  "files": ["src/ui/components.tsx:306"],
  "evidence": {
    "level": "E0 | E1",
    "screenshots": ["e2e/artifacts/screens/default/05-story.png#region=40,610,200,650"],
    "flow_steps": ["e2e/flows/main.yaml:75-79"],
    "command": "grep -n minHeight src/ui/components.tsx",
    "output_excerpt": "306:    minHeight: 30,",
    "quoted_text": "exact on-screen or source string, must grep in a cited file"
  },
  "observed": "one falsifiable sentence with a measured value",
  "expected": "threshold or behaviour and its source (gate line, D-anchor, budget, decision, US story)",
  "fix": "smallest change at the lowest level (theme > component > screen > server)",
  "fix_size": "S | M | L",
  "verify": { "method": "grep | command | screenshot | flow | sql", "how": "exact command or file+region",
              "confirms_if": "output that means the finding is true", "fixed_if": "output that means it is resolved" },
  "verdict": "UNVERIFIED",
  "extra": {}
}
```

`extra` per skill: **FN** `class` (REAL-BUG, TEST-ARTIFACT, GAP, SPEC-QUESTION) and `layer` (db, api-client, ui, test). **TAP** `klm_before`, `klm_after`, `budget`, `protected_step_touched` (none or faster). **JOY** `moment` (peak, end, other), `persona`, `emotion_word`, `fix_g3_check` (pass). **ACT** `loop_edge`, `edge_status`, `privacy_impact` (none or needs-decision). **VC** `measured`, `threshold`.

Rules:

- Every finding cites file:line. Every quoted string matches exactly (`grep -F`) in a cited file. Every `verify.how` can be run by a different agent without the auditor's reasoning.
- The orchestrator drops any finding missing file:line, or missing both a screenshot and a command.
- One finding per root cause. If a component causes it, file it at the component and list the call sites.
- At most 25 findings per audit, most severe first. The rest go in a list of one-line titles.

## 5. Where outputs go

- Each audit writes `docs/audits/<YYYY-MM-DD>-<skill>.md` (for example `docs/audits/2026-12-11-audit-visual-clarity.md`). If the name exists, add `-2`.
- Header: date, git SHA, branch, evidence pack path and its generation time, highest evidence level reached, coverage (screens and scenarios assessed out of total).
- Body: the section 9 scorecard rows this skill owns; metrics; findings table and JSON; Not assessed, and why; Handoffs; Proposals (ideas, E0, unscored, each with the US-ID it serves).
- The orchestrator writes `docs/audits/<date>-stories-improve.md`: the merged ledger with verdicts, priority order, what was fixed in which PR, what was deferred and why, and decisions the owner must make.
- Scratch scripts and raw logs go in the session scratchpad. Quoted excerpts in a report are enough.

## 6. Shared evidence and resources

- **Evidence pack.** `npm run screens` writes `e2e/artifacts/screens/{default,large-text,dark}/<NN>-<screen>.png` and `index.md` (file to route and state). Audits only read it and never regenerate it in parallel: there is one simulator. If it is missing, a standalone audit may run it once; under `stories-improve` the orchestrator runs it once first. If it cannot run, fall back to E0 and list every screenshot-dependent check as "Not assessed".
- **States the pack does not capture** (check `index.md`; at the time of writing): the screen right after saving a first story (the T1 END), a story seen as a reader ("Shared with you"), the sign-up claim card, an incoming offer on Home/You, a deleted story, an error or offline state. Findings about these are E0 from code (or the older default-only tour shots in `e2e/artifacts/*.png`), never E1, and every audit lists them under "Not assessed" at E1.
- **Maestro flows** (`e2e/flows/*.yaml`) are tap scripts, but `common/go.yaml` uses `openLink` deep links and `common/focus.yaml` double-taps. Flows do not prove a path exists by tapping, and their counts include harness steps.
- **Shared resources.** Only `audit-functionality` mutates a database, and only the e2e DB (ports 553xx). One agent drives the simulator at a time. Local auth allows 30 sign-in code requests per 5 minutes (`tests/e2e/support/stack.ts:18`), so never run sign-up-heavy suites back to back or in parallel.
- **Data.** Fictional Rivera family seed only. Never real names or real stories.
- **No code edits during audits.** Fixes happen only in `stories-improve`, on a feature branch, never on `main`.

## 7. How verifiers confirm a finding

A verifier is a fresh subagent given only the finding JSON and the repo. It:

1. opens every cited file:line and checks the quoted text with `grep -F`;
2. opens each cited screenshot region;
3. runs `verify.how` exactly as written;
4. looks for counter-evidence: a hitSlop the auditor missed, a server check in another migration, an entry point that already exists, a G-line that permits the behaviour, or a recorded decision in `docs/decisions.md`.

Verdicts: **CONFIRMED** (evidence reproduces, no counter-evidence), **REFUTED** (give counter-evidence with file:line), **PLAUSIBLE** (the defect itself cannot be settled at E0/E1; needs a person or a real iPhone). If the defect reproduces but the *fix* needs an owner decision (`extra.privacy_impact: "needs-decision"`, `extra.owner_decision: true`, `SPEC-QUESTION`), the verdict is **CONFIRMED**: the orchestrator routes it to Owner decisions, never to the fix queue. A finding that only restates a recorded decision in `docs/decisions.md` as a defect is REFUTED unless it also shows harm the decision did not weigh. The verifier may move severity by one level, with a reason. Only CONFIRMED findings are fixed. After a fix, the same procedure must return "resolved", meaning `verify.fixed_if` holds.

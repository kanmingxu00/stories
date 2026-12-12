# stories-improve: prompts, guardrails and ledger template

Fill `<…>` before sending. Keep prompts self-contained: subagents do not see this conversation.

## 1. Auditor prompt (O2)

```text
Run the skill .claude/skills/<skill>/SKILL.md on the Stories repo at <repo path>, branch <branch>,
git SHA <sha>.
Read .claude/skills/README.md first; its routing table (§1), severity (§3) and finding schema (§4)
are binding. Definitions come from docs/ux-evaluation.md; story IDs from docs/user-stories.md.

Evidence pack: e2e/artifacts/screens/ generated <time> at <sha> (index.md maps files to routes),
or: ABSENT, work at E0 and list screenshot checks under "Not assessed".
Baseline logs: <SCRATCH>/base-check.log, base-db.log, base-api.log, base-e2e.log, baseline.json.
Date for the file name: <DATE>. Write docs/audits/<DATE>-<skill>.md (suffix -2 if it exists).

Rules: report only. No code edits, no git operations, do not regenerate the evidence pack.
At most 25 findings, most severe first, one per root cause, each with file:line, a verify.how another
agent can run, and quoted_text that matches `grep -F` in a cited file. Never claim E2 or E3.
Problems you do not own go in Handoffs, one line each, naming the owner.
Only audit-functionality may mutate a database, and only the e2e DB (ports 553xx). Do not drive the
simulator and do not run `npm run screens`, `npm run e2e` or `npm run e2e:tour` (the last two delete
e2e/artifacts/). Under stories-improve, reuse the baseline logs instead of re-running the suites.
<Only for the audit-functionality simulator slot, replace the previous two sentences with: "You hold
the simulator slot. The app is running from Metro on :8082 against the e2e stack (Expo Go,
exp://127.0.0.1:8082; sign-in codes in Mailpit at http://127.0.0.1:55324). Run only the simulator work
(offline drill, step 8 charters). Write docs/audits/<DATE>-audit-functionality-sim.md, numbering from
FN-<next>.">
Return: the report path, finding count, highest severity, and the Handoffs lines.
```

## 2. Verifier prompt (O4)

```text
You are an independent verifier for the Stories repo at <repo path>. You get only these findings
(JSON below) and the repo. Do not look in docs/audits/ and do not edit any file.
Procedure for EACH finding (.claude/skills/README.md §7):
1. Open every cited file:line. Run `grep -nF '<quoted_text>' <file>` for each cited file; the text
   must be present and the line must say what `observed` claims.
2. Open each cited screenshot (with its #region) if any; say what you see there.
3. Run verify.how exactly as written. Compare with confirms_if.
4. Search for counter-evidence, and report what you searched:
   - FN client-only claims: the same rule in supabase/migrations/*.sql or a pgTAP test in
     supabase/tests/database/;
   - TAP / ACT: another entry point already reaching the target (grep router.push, href, Link in src/app);
   - any lens: a docs/decisions.md entry that permits the behaviour;
   - VC targets: hitSlop, padding on a wrapping Pressable, or a parent that sets the size;
   - the proposed fix: a G1 or G3 line in docs/ux-evaluation.md §2 that forbids it.
Verdict per finding: CONFIRMED (evidence reproduces, no counter-evidence), REFUTED (give the
counter-evidence as file:line + quote), or PLAUSIBLE (the defect cannot be settled at E0/E1: needs a
person or a real iPhone). If the defect reproduces but its fix needs an owner decision
(extra.privacy_impact "needs-decision", extra.owner_decision true, or class SPEC-QUESTION), answer
CONFIRMED: the orchestrator routes it to owner decisions, not to fixing. You may move severity by one
level with a reason.
Return a JSON array: [{"id", "verdict", "severity", "severity_reason", "counter_evidence",
"commands_run", "notes"}]. "severity" is the final value (unchanged if you did not move it). No prose
outside the JSON. (The orchestrator saves it as <SCRATCH>/verify-<n>.json and applies it with
`findings.mjs verdicts`.)
Findings:
<JSON array>
```

## 3. Re-verifier prompt (O7)

```text
Fresh verifier, Stories repo at <repo path>, branch <branch>. For each finding below, run verify.how
exactly as written and compare with verify.fixed_if. Also re-check that quoted_text for the defect is
gone or changed in the cited files, and that the fix did not add the same defect at another call site
(grep the pattern repo-wide). Do not edit files.
Return JSON only: [{"id", "verdict": "RESOLVED" | "NOT-RESOLVED", "evidence", "commands_run"}].
Findings:
<JSON array>
```

## 4. Guardrail checks on a batch diff (O6.4)

Run on the batch branch with `B` set to the PR base (`$BASE`, or the branch a stacked batch is on):

```bash
git diff $B...HEAD -- src | grep -niE '^\+.*\b(forever|permanent(ly)?|always kept|never lost)\b'      # must be empty (G4.1)
git diff $B...HEAD -- src | grep -niE '^\+.*\b(streak|badge|in a row|don.t miss|last chance|hurry|before it.s too late)\b' # must be empty (G3.1, G3.8)
git diff $B...HEAD -- src | grep -nE '^\+.*(defaultValue|initial|useState)\(?.*(true|everyone|public|all)' # review each hit: no pre-ticked widening (G1.5, G3.5)
git diff --name-only --diff-filter=MDR $B...HEAD -- supabase/migrations       # must be empty: only add new migrations
git diff --name-only $B...HEAD | grep -E '^e2e/artifacts/|\.env|settings\.local\.json' # must be empty
git diff $B...HEAD | grep -nE '^\+.*\b(contacts|addressbook|expo-contacts)\b'       # review each hit: no address-book access or bulk invites (G1.6)
```

Also by reading the diff:
- TAP: list every consent/confirmation step on the task path before and after; none removed (protected_step_touched none or faster).
- JOY: no guilt, urgency, counts or endless lists (all of G3); people who have died keep memorial treatment.
- G1: any new client-side check has a matching server check in an `api.*` SECURITY DEFINER function or RLS policy, with a pgTAP or e2e test.
- Names in tests and copy come from the fictional Rivera seed (`supabase/seed.sql`: Alex, Sam, Walter, June, Ray Rivera) or the catalogue cast in `docs/ux-evaluation.md` §4 (also Priya, Dev).

## 5. Ledger template: docs/audits/<DATE>-stories-improve.md

```markdown
# Stories improve run: <DATE>

- Base branch: <BASE>   - Branches/PRs: <list>   - Start SHA: <sha>   - End SHA: <sha>
- Merge permission: <none | owner in chat on <date> | owner memory "<name>">
- Evidence pack: e2e/artifacts/screens/ generated <time> at <sha> (or: absent, E0)
- Highest evidence level: E1   - Rounds: <n>/3   - Budget: <given>   - Stop reason: <O9 condition>

## Counts per lens
| Lens | Raised | Dropped (reason) | After merge | CONFIRMED | REFUTED | PLAUSIBLE | Refutation rate |
|---|---|---|---|---|---|---|---|

## Priority list (CONFIRMED)
| Rank | ID | Sev | Gate/Dim | Weight | Reach | Size | Score | Also seen by | Status (PR / deferred / decision) |
|---|---|---|---|---|---|---|---|---|---|

## Fixed
| ID | PR | Test (US-ID, file) | Failed before | RESOLVED by | Notes |
|---|---|---|---|---|---|

## Deferred, and why
- <ID>: <reason: needs decision / too large for this run / reviewers disagree / not resolved twice>

## Owner decisions needed
### <ID>: <title>
<one-paragraph brief> Options: (a) … (b) … (c) … Recommendation: …

## Needs people or a device (E2)
- Hallway test, person over 65: <T-scenarios, findings>
- VoiceOver on a real iPhone: <screens>
- Largest Dynamic Type on a real iPhone: <screens>
- <PLAUSIBLE findings by ID>

## Scorecards (docs/ux-evaluation.md §9), before → after
<one scorecard per touched flow; gates, D-scores with evidence level, weighted score and coverage with the sum shown>

## Commands and outcomes
| Command | Before | After |
|---|---|---|
| npm run check | | |
| npm run test:db | | |
| npm run e2e:api | | |
| npm run test:e2e | <n passed / n todo> | |
| npm run screens | <files per variant> | |

## Dropped findings (validation log)
- <ID>: <rule failed>

## Run on an iPhone
`npm run db:start`, then `npm run ios` (Simulator), or Expo Go on the same Wi-Fi (README.md "On your iPhone").
```

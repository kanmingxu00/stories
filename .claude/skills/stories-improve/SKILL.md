---
name: stories-improve
description: "Orchestrate the Stories quality loop: build one evidence pack, run the five audit-* skills (functionality, fewest-taps, visual-clarity, enjoyability, activation-loop) as parallel subagents, validate and dedupe findings by root cause, have fresh verifiers confirm or refute each one, prioritise by gate then severity x weight x reach, fix CONFIRMED findings on feature branches in small tested batches with PRs, then re-verify and re-score. Use when asked to improve Stories, run the audits end to end, or 'make Stories a success'."
---

# stories-improve: audit, verify, fix, prove

You coordinate. You do **not** write findings of your own: anything new that turns up while fixing is
filed in the owning audit's format (`.claude/skills/README.md` section 4) with `"filed_by": "orchestrator"`
in `extra`. Definitions (gates G1-G4, D1-D10, severity, E0-E3, T1-T13, scorecard) live in
`docs/ux-evaluation.md`; shared rules (routing, finding JSON, verifier procedure) live in
`.claude/skills/README.md`. Read both before step 1. Never redefine them.

Purpose: turn the five audits into verified, shipped improvements with proof, while keeping `CLAUDE.md`
intact: privacy is security-critical, enforcement is server-side (SECURITY DEFINER `api.*` + RLS),
fictional Rivera data only, feature branches + PRs, no "forever" claims.

## Inputs

| Input | Default |
|---|---|
| Run budget (rounds, hours, or "one round") | 3 audit-fix-verify rounds max (O9) |
| Scope (routes / scenarios / lenses) | whole app, all five lenses, T1-T13 |
| `BASE` | `main` if it already has this skill and `npm run screens`; otherwise the branch that has them (O1.1) |
| Merge permission | **none** unless the owner granted it, in chat this session or in a saved owner memory (for example "POC: merge PRs freely"); record which (O6.6) |
| `DATE` | `$(date +%F)` at preflight; reuse it for every file name in the run |
| `SCRATCH` | the session scratchpad directory; all logs and intermediate JSON go there |

Supporting files in this folder:
- `checklist.md`: subagent prompts (auditor, verifier, re-verifier), the ledger template, guardrail diff checks.
- `findings.mjs`: `validate` audit JSON (O3 drop rules), apply verifier `verdicts` (O4, O7) and `score`
  the O5 priority. Run with `node .claude/skills/stories-improve/findings.mjs --help`; it resolves cited
  files from the repo root wherever it is run.

## Hard limits (stop and ask the owner in chat instead)

- Anything with `extra.privacy_impact: "needs-decision"`, `extra.class: "SPEC-QUESTION"`, or that
  widens who can see a story, contacts non-users (decisions B1/B2: invite links, real email), needs a
  paid provider, deletes or migrates data irreversibly, or reverses an entry in `docs/decisions.md`.
- Pushing to `main`, deploying, provisioning anything paid, sending real email, real-person data.
- Weakening a test to make it pass. Moving a permission check from the server to the client.

## O1. Preflight and baseline

1. `git status` and `git branch --show-current`. If there are uncommitted changes to app code that are
   not yours, do not discard them: `git stash push -m "pre-improve <what>" -- <those paths>` or stop and
   ask. Never stash or clean `.claude/` (this skill lives there) or `e2e/artifacts/`. Then pick `BASE`:
   ```bash
   git fetch origin
   git show origin/main:package.json | grep -q '"screens":' \
     && git cat-file -e origin/main:.claude/skills/stories-improve/SKILL.md && echo main-ok
   ```
   `main-ok`: `BASE=main`. Otherwise these tools exist only on a feature branch (today
   `feat/quality-skills`, which also carries unmerged app work such as the book): set `BASE` to that
   branch, make sure it is pushed (`git push -u origin $BASE`, never to main), and stack every PR on it
   (`--base $BASE`), saying so in each PR body.
   **The tooling must be committed on `BASE` before any fix branch exists.** Check:
   ```bash
   git status --porcelain -- .claude/skills e2e/scripts/screens.sh e2e/flows/screens.yaml e2e/flows/common package.json
   ```
   Any output means the skills or the screens tooling are uncommitted (at the time of writing
   `.claude/skills/`, `e2e/scripts/screens.sh` and `e2e/flows/screens.yaml` are untracked and
   `package.json`'s `screens` script and `e2e/flows/common/open_app.yaml` are modified). Every later
   `git checkout $BASE` would carry them along uncommitted, and the O6.5 `git reset --hard` would
   silently revert `package.json` and break `npm run screens`. Commit exactly those paths on `BASE`
   as one tooling commit (`git add .claude/skills e2e/scripts/screens.sh e2e/flows/screens.yaml
   e2e/flows/common/open_app.yaml package.json`; never `.claude/settings.local.json`) and push, or, if
   they are another session's work in progress, stop and ask the owner.
   Shell variables (`BASE`, `DATE`, `SCRATCH`) do not survive between tool calls: write them once to
   `$SCRATCH/run.env` (`printf 'BASE=%s\nDATE=%s\nSCRATCH=%s\n' …`) and `source` it at the top of
   every later command. Then:
   ```bash
   git checkout $BASE && git pull --ff-only
   DATE=$(date +%F); git checkout -b improve/$DATE-baseline; mkdir -p docs/audits
   ```
   Never commit on `main`. Each fix batch later gets its own branch (O6).
2. Run the baseline **in sequence** (never in parallel; local auth allows 30 sign-in code requests per
   5 minutes per IP, `tests/e2e/support/stack.ts:18`; `test:e2e` uses about 20, `npm run screens` 3), saving
   each log. Start the dev stack first if it is down (`npm run db:start`; `test:db` runs against it):
   ```bash
   set -o pipefail          # so tee does not hide a red exit; run this block as ONE shell command
   npm run check            2>&1 | tee $SCRATCH/base-check.log      # tsc + expo lint + jest
   npm run test:db          2>&1 | tee $SCRATCH/base-db.log         # pgTAP, supabase/tests/database/
   npm run e2e:db && npm run e2e:api 2>&1 | tee $SCRATCH/base-api.log   # e2e stack on :55321, tests/integration
   npm run test:e2e         2>&1 | tee $SCRATCH/base-e2e.log        # user-story suite, tests/e2e/*.e2e.ts
   ```
   Record pass/fail/todo counts per command in `$SCRATCH/baseline.json` (expect about 121 user-story
   e2e tests; take the real number from the log) and each exit code.
3. **Red baseline:** do not build on red. Classify each failure with the audit-functionality triage rules
   (REAL-BUG / TEST-ARTIFACT / GAP / SPEC-QUESTION; `.claude/skills/audit-functionality/SKILL.md` step 9). If the e2e stack is
   down, run `npm run e2e:db` once and re-run; further failures of the same kind are TEST-ARTIFACT, not
   product bugs. A REAL-BUG becomes the first fix batch; record the rest in the ledger.
4. Evidence pack, once (single simulator, about 10+ minutes):
   ```bash
   npm run screens 2>&1 | tee $SCRATCH/screens.log
   ls e2e/artifacts/screens/{default,large-text,dark} e2e/artifacts/screens/index.md
   rm -rf e2e/artifacts/screens-before && cp -R e2e/artifacts/screens e2e/artifacts/screens-before
   ```
   Record the pack's generation time (`stat -f %Sm e2e/artifacts/screens/index.md`) and `git rev-parse HEAD`.
   `e2e/artifacts/` is git-ignored; never commit PNGs from it (PR screenshots: see O6.5). **Never run
   `npm run e2e` or `npm run e2e:tour` during a run**: `e2e/scripts/run.sh` does `rm -rf e2e/artifacts`
   and would delete both packs. If that happens, regenerate `screens-before/` from `BASE`.
   Wait 5 minutes after `test:e2e` before `npm run screens` if they ran back to back (rate limit above).
   **If `npm run screens` fails** (Maestro missing at `~/.maestro/bin/maestro`, no booted simulator,
   Metro on :8082 busy), retry once after fixing the obvious cause, then continue at E0: tell every
   auditor the pack is absent, and mark every G2.2 (dark), G2.3 (large text) line **Unverified** in
   the ledger. Unverified G2 blocks any UI ship claim (O8).

## O2. Fan out the five audits (parallel subagents)

Launch five subagents **in one message**, one per skill: `audit-functionality`, `audit-fewest-taps`,
`audit-visual-clarity`, `audit-enjoyability`, `audit-activation-loop` (each at
`.claude/skills/<name>/SKILL.md`; if a skill file is missing, run that lens from the README routing
table and note it in the ledger). Use the auditor prompt in `checklist.md` §1 and give each:

- the evidence pack path and generation time, or "absent: E0 only";
- the baseline log paths and `$SCRATCH/baseline.json`;
- `.claude/skills/README.md` (routing table §1 and finding schema §4), the cap of 25 findings, `DATE`;
- "report only, no code edits, no git operations";
- resource rules: only audit-functionality may mutate a database, and only the e2e DB (ports 553xx,
  container `supabase_db_stories_e2e`); nobody regenerates the pack; nobody drives the simulator in this
  fan-out (the four UI lenses work from the pack, at E1). audit-functionality works at E0 plus test
  runs and psql probes and lists its simulator work (the offline drill in its step 6, the charters in
  step 8) under "Not assessed: no simulator slot";
- visual-clarity may fan out one sub-subagent per route; it merges its own report.
- If audit-fewest-taps returns before audit-activation-loop, send activation-loop its per-task table
  (`SendMessage`); otherwise activation-loop counts taps minimally itself.

Each audit writes `docs/audits/$DATE-<skill>.md` (suffix `-2` if taken). Wait for all five. An auditor
that fails or times out is re-run once; after that its lens is "Not assessed" in the ledger.

**Simulator slot (after all five have returned).** Give the slot to one fresh audit-functionality
subagent, "simulator charters only", writing `docs/audits/$DATE-audit-functionality-sim.md` and
continuing the FN- numbering from the first report. Before handing over, start the app against the
e2e stack the way `e2e/scripts/screens.sh` does, and stop it afterwards:
```bash
./e2e/scripts/db.sh && docker exec -i supabase_db_stories_e2e psql -U postgres -q -v ON_ERROR_STOP=1 < supabase/seed.sql
KEY=$(npx supabase status --workdir e2e -o json | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')
EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY="$KEY" \
  CI=1 npx expo start --port 8082 --clear > $SCRATCH/metro.log 2>&1 &     # run in background
xcrun simctl openurl booted exp://127.0.0.1:8082                          # Expo Go; codes via Mailpit :55324
# afterwards: pkill -f "expo start --port 8082"; xcrun simctl ui booted appearance light; xcrun simctl ui booted content_size large
```

## O3. Normalise and dedup

1. Extract and validate (drop rules from README §4, plus `quoted_text` must `grep -F` in a cited file,
   cited line must exist, no E2/E3):
   ```bash
   node .claude/skills/stories-improve/findings.mjs validate docs/audits/$DATE-audit-*.md \
     --out $SCRATCH/findings.json --dropped $SCRATCH/dropped.json
   ```
   Log every dropped finding and its reason in the ledger. Do not repair an auditor's finding yourself;
   if a dropped finding looks important, send it back to its auditor once to fix the evidence.
2. Merge duplicates by **root cause**: overlapping file:line ranges in the same file, the same
   component, or the same mechanism on the same route. Keep the owner from README §1 (owner follows the
   root cause, not the screen), keep the highest *justified* severity, union `scenario`, `user_story`
   and call sites, and set `extra.also_seen_by: [<other skill ids>]` and `extra.merged_from: [<ids>]`.
   A finding filed by a non-owner keeps its evidence but takes the owner's ID prefix (next free number)
   and the owner's `skill` value (the validator checks they agree); put the old ID in `extra.merged_from`.
3. Process every report's `Handoffs` section. If the owner did not already file that problem, file it
   in the owner's format with `extra.filed_by: "orchestrator"` and full evidence (same drop rules apply).
4. Write `$SCRATCH/merged.json` (a JSON array of findings) and re-run
   `findings.mjs validate $SCRATCH/merged.json --out $SCRATCH/merged.json` to check your merge. Counts
   raised / dropped / merged per lens go into the ledger.

## O4. Adversarial verification (fresh subagents)

1. Group merged findings into batches of about 5, grouped by cited file. Spawn one fresh verifier per
   batch (parallel is fine; at most one verifier may use the simulator at a time, and only for findings
   whose `verify.method` is `flow`). Use the verifier prompt in `checklist.md` §2. A verifier gets
   **only** the finding JSON and the repo: no audit report, no auditor reasoning, no ledger.
2. Required counter-evidence searches (README §7 plus): a server check elsewhere for FN client-only
   claims (`grep -rn <function> supabase/migrations/`, `supabase/tests/database/`); an existing
   alternative entry point for TAP and ACT (`grep -rn "router.push\|href=" src/app`); a decision in
   `docs/decisions.md` that permits the behaviour; `hitSlop` or a wrapper for VC target claims
   (`grep -n hitSlop src/ui/components.tsx`); a G1 or G3 line in `docs/ux-evaluation.md` §2 that
   forbids the proposed fix.
3. Save each verifier's JSON array as `$SCRATCH/verify-<n>.json` and apply all of them:
   ```bash
   node .claude/skills/stories-improve/findings.mjs verdicts $SCRATCH/merged.json $SCRATCH/verify-*.json
   ```
   This writes `verdict` and any severity change (max one level, with reason) into each finding and
   rejects a REFUTED without counter-evidence. Re-ask that verifier for any `SKIP` line.
4. Disagreement: if the auditor (re-asked once with the counter-evidence) still disagrees with a
   REFUTED verdict, run a second fresh verifier. If they disagree twice, set severity 0 ("reviewers
   disagree") and record it; it is not fixed.
5. PLAUSIBLE goes to the "needs people or a device (E2)" list. Not fixed. Exception: a PLAUSIBLE
   finding flagged needs-decision / owner_decision / SPEC-QUESTION is listed under Owner decisions
   (`findings.mjs score` does this), so the loop findings (invite, read before sign-up, respond) are
   never lost in the E2 list.
6. Log the refutation rate per lens (REFUTED / verified). A lens above 40% gets a note in the ledger
   and its next-round findings are verified by two verifiers each.

## O5. Prioritise

```bash
node .claude/skills/stories-improve/findings.mjs score $SCRATCH/merged.json --out $SCRATCH/priority.json
```
The script implements this order; check its output against it:

1. Gate failures first, all at severity 4, in gate order G1, G4, G2, G3.
2. Then `score = sev × weight × (1 + reach/5) / size`, where weight is D3 16, D1 14, D2 12, D6 12,
   D4 10, D5 10, D9 8, D7 6, D8 6, D10 6 (`docs/ux-evaluation.md` §2). Gate-only findings use the
   dimension the gate protects: G1→D4, G2→D9, G3→D6, G4→D7. `extra.class: TEST-ARTIFACT` uses 2.
   `reach` = number of T-scenarios + routes touched (+ call sites for component fixes,
   `extra.call_sites`). `size`: S=1, M=2, L=4.
3. Ties: more reach, then smaller size.

Move into **Owner decisions needed** (never implement): `privacy_impact: needs-decision`,
`SPEC-QUESTION`, and anything in the Hard limits list (set `extra.owner_decision: true` on those in
`merged.json` before scoring; the script then lists them under `owner_decisions`). For each, write a
one-paragraph brief, 2-3 options with their privacy and effort consequences, and your recommendation. Ask the owner in chat if
the session is interactive; otherwise leave them in the ledger.

## O6. Implement in small verified batches

1. **Batch by theme**: at most ~5 findings or ~300 changed lines. Examples: "G2 targets in
   components.tsx", "offer state bugs", "composer save and focus", "honest offer copy", "memorial
   state". Highest-priority batch first. One branch and one PR per theme:
   ```bash
   git checkout $BASE && git pull --ff-only && git checkout -b improve/$DATE-<theme>
   ```
   If a batch depends on an unmerged one, branch from that branch and open the PR with
   `--base improve/$DATE-<other>`; say so in the PR body. If `BASE` moved (a PR was merged), regenerate
   `screens-before/` from `BASE` before the next UI batch so its before/after pairs are honest.
2. **Per finding, test first** where testable, named with the canonical US-ID from
   `docs/user-stories.md` (not the provisional IDs in `tests/e2e/coverage.md`):
   - a rule or permission: pgTAP in `supabase/tests/database/` (see `permissions.test.sql`);
   - API behaviour: `tests/e2e/<area>.e2e.ts` (`it('US-XXX-NN …')`) or `tests/integration/api.itest.ts`;
   - component props (for example `minHeight >= 44`, accessibilityLabel, autofocus): jest/RNTL in
     `src/ui/__tests__/` (pattern: `StoryComposer.test.tsx`) or `src/domain/__tests__/`;
   - navigation or tap count: a Maestro flow in `e2e/flows/` using real `tapOn`, not `common/go.yaml`
     deep links.
   Run it and **confirm it fails** before the fix. Copy-only and visual fixes with no test seam use the
   finding's `verify.how` as the before/after proof instead; say so in the PR.
3. **Smallest fix at the lowest level**: theme (`src/ui/theme.ts`) > component (`src/ui/components.tsx`)
   > screen (`src/app/**`) > server (`supabase/migrations/`, new timestamped file; never edit an applied
   migration). Fix at the component, not per call site. Permission logic stays in SECURITY DEFINER
   `api.*` functions with RLS; a client check may be added for UX but never alone.
4. **Guardrails on the diff** (`checklist.md` §4 has the grep commands): every TAP fix keeps
   `protected_step_touched` in {none, faster} (no consent or confirmation step removed); every JOY fix
   passes G3; no new "forever" wording; no new count, streak or badge; no pre-ticked option that widens
   an audience; no real names. A fix that fails a guardrail is reworked or dropped.
5. **After each batch**, in sequence:
   ```bash
   npm run check                                     # always
   npm run test:db                                   # if supabase/migrations or SQL changed
   npm run e2e:db && npm run test:e2e                # if src/api or SQL changed
   VARIANTS="default large-text dark" npm run screens  # if UI changed
   ```
   Wait 5 minutes between `test:e2e` and `screens` (sign-in rate limit). Red: fix within the batch or
   `git reset --hard <batch-start-sha>` (only this batch's own commits; untracked `docs/audits/` survive;
   first check `git status --porcelain` shows no modified tracked file outside this batch, because
   `reset --hard` discards those too) and record the revert.
   A new Maestro guard flow cannot be run with `npm run e2e` (it deletes `e2e/artifacts/`, both packs).
   Start Metro against the seeded e2e stack as in O2 "Simulator slot", then run it directly:
   `~/.maestro/bin/maestro test e2e/flows/<guard>.yaml --test-output-dir $SCRATCH/maestro-<guard>`. Update
   `tests/e2e/coverage.md` for new e2e tests. Record nontrivial decisions in `docs/decisions.md`
   (dated entry). Write UI before/after pairs to `$SCRATCH/pr-<theme>/` from `screens-before/` and the
   new pack.
6. **Commit, push, PR**:
   ```bash
   git add <paths> && git commit -m "fix(<theme>): <summary> [VC-03, VC-07]" -m "<body>" \
     -m "Co-Authored-By: <the session's attribution line>"
   git push -u origin improve/$DATE-<theme>
   gh pr create --draft --base $BASE --title "…" --body-file $SCRATCH/pr-<theme>.md
   ```
   Commit only the batch's paths: never `docs/audits/` here (that goes with the ledger, O9), never
   `e2e/artifacts/`, `.env*` or `.claude/settings.local.json`.
   Use the attribution lines the session's system reminder gives for commits and PR bodies. PR body:
   findings fixed (ID, severity, one line), verify results before/after, commands run and outcomes,
   before/after screenshots for UI changes (attach via the PR web UI or describe them by pack path;
   do not commit `e2e/artifacts/`), deferred items. The PR stays a draft until O8 passes, then
   `gh pr ready`. **Merging:** only with the owner's permission (Inputs), only a ready PR whose
   `npm run check` is green and whose batch met the O8 ship rule, with `gh pr merge --merge`; record the
   permission source in the ledger. Without permission, leave PRs open for review. Never
   `git push origin main`.

## O7. Re-verify and regression guard

1. For each fixed finding, a **fresh** verifier (`checklist.md` §3) runs `verify.how` and must observe
   `verify.fixed_if`: verdict `RESOLVED` or `NOT-RESOLVED`. Save its JSON as `$SCRATCH/reverify-<n>.json`
   and apply it with `findings.mjs verdicts $SCRATCH/merged.json $SCRATCH/reverify-*.json` (sets
   `resolution`). Not resolved goes back to O6 once, then is deferred with the reason.
2. Re-run only the audit lenses whose findings were touched, scoped to the changed routes (pass the
   route list and "delta mode: report new findings and regressions only").
3. Diff the packs: for each `<variant>/<NN>-<screen>.png` in `screens-before/` and `screens/`, list
   changed, added and missing files (`cmp -s`); open every changed pair. Missing screens are a
   regression until explained.
4. Regression guard: no new severity ≥3 finding and no new gate failure in the touched scope. If one
   appears, fix it in the same batch or revert the batch.

## O8. Score before and after

For each touched flow, fill the `docs/ux-evaluation.md` §9 scorecard twice (before = round 1 audits,
after = re-verification): gates Pass / Fail / Unverified with the line relied on, dimension scores
0-3 (never 4 at E0/E1), evidence level, weighted score and coverage computed with the §2 formula
(show the sum). **Ship rule per batch** (`docs/ux-evaluation.md` §1 "Ship rule", applied to the batch's
scope): every gate Pass (Unverified is not Pass), no open severity-4 finding, no open severity-3 finding
in D1-D3, weighted score not lower (or the drop explained for the owner). A batch that meets it gets
`gh pr ready`; one that misses it stays a draft and its PR body says which clause failed.
Gate lines that agents can never verify (G2.4 reading order and anything else that needs a real
iPhone or a person) stay Unverified in every run. They block a **ship claim**, not PR readiness: a
batch whose gate lines are Pass or *unchanged* Unverified (Unverified before and after, not touched by
the diff) may be marked ready, with the PR body stating "Not shippable until <lines> are checked on a
real iPhone". A line that moves from Pass to Fail or Unverified keeps the PR a draft. Without this
rule no UI batch could ever leave draft.

## O9. Stop and report

Stop when any is true: no CONFIRMED severity ≥2 finding remains that is fixable without an owner
decision; 3 audit-fix-verify rounds done; the caller's run budget is reached. Each new round starts at
O2 with the fresh pack from O6.5 (no new preflight unless `BASE` moved). In round N ≥ 2, tell each
auditor to write `docs/audits/$DATE-<skill>-r<N>.md` and number findings `<PREFIX>R<N>-01` (for example
`FN-R2-01`; the prefix check still passes), and run O3 `validate` on that round's reports only
(`docs/audits/$DATE-audit-*-r<N>.md`), otherwise round-1 IDs collide and the validator drops the new
findings as duplicates. Carry still-open round-1 findings forward from `$SCRATCH/merged.json`.

Write `docs/audits/$DATE-stories-improve.md` from the template in `checklist.md` §5, then commit it
with the audit reports (`docs/audits/$DATE-*.md`) on its own branch, `git checkout $BASE && git checkout
-b improve/$DATE-ledger`, and open a PR (`--base $BASE`); and report the same summary to
the caller: metadata, counts per lens, priority list, fixed with PR links, deferred with reasons, owner
decisions, the E2 test list (hallway test with a person over 65; VoiceOver and largest Dynamic Type on
a real iPhone), commands before/after, and how to run on an iPhone (`npm run ios`, or Expo Go on the
same Wi-Fi, README.md "On your iPhone").

## Failure handling

| Situation | Action |
|---|---|
| `npm run screens` unavailable | Audits at E0; every G2.2/G2.3 line Unverified; no UI ship claim (O8). |
| e2e Supabase stack down | `npm run e2e:db` once; further failures are TEST-ARTIFACT. |
| Auth rate limit (429 / "too many") | Wait 5 minutes; never retry sign-up suites in a loop. |
| Auditor and verifier disagree twice | Severity 0, "reviewers disagree", recorded, not fixed. |
| Subagent edits code during an audit | Revert its edits (`git checkout -- <paths>`), discard its findings, re-run it once. |
| Two batches touch the same file | Serialise them; rebase the second after the first's PR. |
| A fix needs a decision mid-batch | Drop that finding from the batch into Owner decisions; ship the rest. |

## Done when

- [ ] `BASE` recorded; baseline counts and pack timestamp + SHA recorded; `screens-before/` exists (or E0 noted).
- [ ] Five audit reports in `docs/audits/$DATE-audit-*.md` (or a recorded reason a lens is missing).
- [ ] Every merged finding has a verdict; refutation rate per lens logged; dropped findings logged.
- [ ] Every CONFIRMED severity ≥2 finding is fixed with a PR, deferred with a reason, or in Owner
      decisions; nothing in the Hard limits list was implemented.
- [ ] Each fix has a failing-then-passing test named by US-ID, or its `verify.how` before/after.
- [ ] Every fixed finding RESOLVED by a fresh verifier; no new sev ≥3 or gate failure in scope.
- [ ] `npm run check` green on every PR branch; `test:db` / `test:e2e` / `screens` green where required.
- [ ] Scorecards before/after filled; `docs/audits/$DATE-stories-improve.md` and the audit reports committed via a PR.
- [ ] No commit on `main`, no merge without owner permission (source recorded), no real names, no "forever" wording added.

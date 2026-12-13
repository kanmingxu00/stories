---
name: audit-functionality
description: "Audit whether Stories actually works and whether the server, not the UI, enforces it: user-story traceability, the role-by-api permission matrix, state transitions (story, offer, request, ownership), boundaries, loading/empty/error/offline states, cache freshness after mutations, the book/export, and whether on-screen claims are true (G1.1-3, G1.5, G1.8, G4, D7, D10). Use before shipping, when asked whether features work, or as the FN- auditor under stories-improve. Report only; edits no app code."
---

# audit-functionality (prefix `FN-`)

**Purpose.** Prove or disprove that each Built behaviour works end to end and that the server enforces it. Every failure ends classified (REAL-BUG, TEST-ARTIFACT, GAP, SPEC-QUESTION), assigned a layer (db, api-client, ui, test) and reproducible by one command.

**Shared rules first.** Read `.claude/skills/README.md`. It defines ownership routing (section 1), evidence levels (2), severity (3), the finding JSON (4), output paths (5), shared resources (6) and the verifier procedure (7). This file does not repeat them. Use `docs/ux-evaluation.md` for gates (section 2), the D7 and D10 anchors and the severity scale (section 3), scenarios T1-T13 (section 4), the code-review checklist (section 6) and the scorecard (section 9). Do not invent a parallel scale, ID scheme or scenario list.

**Companion files in this folder.**
- `checklist.md`: known leads L1-L15 to confirm or refute, the permission-matrix template, cache table, boundary probes, screen-state table and claims sweep.
- `trace.sh`: builds the traceability matrix (step 2). Read-only.

## Scope

In scope: G1.1, G1.2, G1.3, G1.5, G1.8; all of G4; D7 (export and book work, durability claims are honest); D10 existence and behaviour (loading, empty, error, offline exist; no swallowed errors; no lost text); React Query invalidation; bug-versus-test-artifact triage; US-ID traceability across docs, tests and code.

Not in scope. Put these in `Handoffs`, one line each, naming the owner:
- tap counts, defaults, path length go to `audit-fewest-taps`;
- how a state looks, contrast, target size and Dynamic Type go to `audit-visual-clarity`. Exception: file large text here only when content becomes functionally ambiguous or a control becomes unreachable;
- tone, and whether a correct behaviour feels good, go to `audit-enjoyability`;
- whether an unbuilt loop feature should exist (invite links, read-before-sign-up, Add your memory) goes to `audit-activation-loop`. This skill tests what exists.

Also out of scope: fixing anything, and deciding irreversible privacy questions (file them as SPEC-QUESTION).

## Hard constraints

- **No app code edits.** Probes live in the session scratchpad only. To run a jest probe, copy it to `tests/e2e/zz-probe-<name>.e2e.ts`, run it, then delete it before you finish. Save `git status --porcelain > $SCRATCH/git-before.txt` before step 1; at the end `git status --porcelain` may differ from it only by the new report under `docs/audits/` (no new or changed paths under `src/`, `supabase/` or `tests/`). The tree may already be dirty when you start; that is not yours to clean.
- **Mutate only the e2e stack**: API 55321, DB 55322, container `supabase_db_stories_e2e`, workdir `e2e/`. Never write to the dev stack (543xx, `supabase/`): do not start, stop, reset or seed it, and never touch anything hosted. The one exception is reading it with `npm run test:db` (pgTAP, every test rolls back) when it is already running.
- **Auth budget.** The stack allows 30 code requests per 5 minutes (`tests/e2e/support/stack.ts:18-21`). The full `test:e2e` run uses about 20. Leave 5 minutes between sign-up-heavy runs and never run two in parallel. Probes reuse 2-3 accounts each.
- **One simulator.** Under `stories-improve`, drive it only when the orchestrator gives you the slot. Never run `npm run screens` yourself under the orchestrator.
- **Fictional data only.** Probes create their own fictional accounts with `signUp('Alex', '<area>')` etc. (emails get a per-run suffix). For simulator work use the Rivera seed, `supabase/seed.sql`: alex@example.com owns Dad (Walter), Grandma (June) and Uncle Ray; sam@example.com manages Dad. There is no stranger in the seed; make one ("Robin") with `signUp` in a probe.

## Inputs to read first

1. `docs/permissions.md`: the action-by-actor tables.
2. `docs/user-stories.md`: the `^#### US-` headings, section 5 (how to read a story), section 7 (where the code differs from the docs) and section 8 (feature-to-story table, `State` = Built).
3. `tests/e2e/coverage.md`.
4. `docs/ux-evaluation.md`: G1 and G4 (around lines 82-120), D7, D10, the severity scale, T1-T13 (T12 especially).
5. `docs/decisions.md`. A behaviour recorded here as decided is not a bug; it may still be a SPEC-QUESTION if the code disagrees.
6. `src/api/contract.ts` (`ApiErrorKind`: forbidden, invalid, not_found, unauthenticated, network, unknown), `src/api/hooks.ts` (query `keys`, `useInvalidating`, `storyKeys`, `profileKeys`), `src/api/supabase.ts` (error mapping).
7. The api functions: `grep -ohE "create (or replace )?function api\.[a-z_]+" supabase/migrations/*.sql | sed 's/.*api\.//' | sort -u`.
8. `tests/e2e/support/stack.ts`: `signUp`, `signIn`, `signedOut`, `kind`, `refusal`, `nobody`, `draft`, `tok`, `auditTrail`.

**ID note.** Test names in `tests/e2e/*.e2e.ts` use provisional IDs (US-ISO, US-SHARE, US-FEED, US-REM, US-STORY, US-OFFER and others) that are mostly not headings in `docs/user-stories.md`. This file cites them as "test IDs" so you can find the test. In a finding, `user_story` and `extra.canonical_us_id` must be catalogue IDs (`grep -n "^#### <ID>" docs/user-stories.md` returns a line); put the test ID in `extra.test_id`.

## Modes

- **Standalone**: all steps, simulator work included (you own the simulator for the run).
- **Under `stories-improve`, fan-out**: steps 1-7 and 9-10 at E0 plus test runs and psql probes. The step 6 offline drill and step 8 charters go under "Not assessed: no simulator slot".
- **Under `stories-improve`, "simulator charters only"**: the orchestrator has started Metro against the seeded e2e stack. Do only the step 6 offline drill and step 8 charters, write `docs/audits/<date>-audit-functionality-sim.md`, and continue the FN- numbering from the first report.

## Procedure

Keep every raw log in the scratchpad: first `export SCRATCH=<your session scratchpad dir>` (it is used as `$SCRATCH` throughout, including the hard constraints above), and run every command from the repo root. Record each command's exit code with `; echo "exit=$?"`.

### 1. Baseline (E1)

Run these in sequence, once:

```bash
npm run check   > $SCRATCH/check.log  2>&1; echo "check exit=$?";  tail -20 $SCRATCH/check.log
npm run test:db > $SCRATCH/testdb.log 2>&1; echo "test:db exit=$?"; tail -20 $SCRATCH/testdb.log   # pgTAP on the dev stack; tests roll back
npm run e2e:db  > $SCRATCH/e2edb.log  2>&1; echo "e2e:db exit=$?"
npm run e2e:api > $SCRATCH/api.log    2>&1; echo "e2e:api exit=$?"; tail -20 $SCRATCH/api.log
# wait >= 5 minutes after e2e:api (it signs up users) before:
npm run test:e2e -- --verbose > $SCRATCH/e2e.log 2>&1; echo "test:e2e exit=$?"; tail -40 $SCRATCH/e2e.log
```

Run the long suites with a timeout of at least 10 minutes. Redirecting to a file, not piping through `tee`, keeps `$?` correct in both zsh and bash.

- Record pass, fail and todo counts and the runtime per file.
- If `test:db` needs the dev stack and it is not running, record "not run: dev stack down". Do not start or reset the dev DB.
- Under `stories-improve`, reuse the orchestrator's baseline logs and do not re-run: `$SCRATCH/base-check.log`, `base-db.log`, `base-api.log`, `base-e2e.log` and `$SCRATCH/baseline.json` (paths given in your prompt).
- Triage every failure in step 9 before treating it as a product bug. Rerun a failing file alone once (`npx jest -c jest.e2e.config.js tests/e2e/<file>`) to measure flake.

### 2. Traceability matrix

```bash
.claude/skills/audit-functionality/trace.sh $SCRATCH/trace
```

The script writes `catalogue.tsv`, `tests.tsv`, `coverage.tsv` and `matrix.tsv`, and prints the summary (files missing from coverage.md, mark counts). Then:

- Restrict UNTESTED to stories that are Built in `docs/user-stories.md` section 8 (State column). Planned or New stories are not test gaps here.
- For every MATCH, compare the coverage.md behaviour with the catalogue heading. If they describe different behaviour, mark it COLLISION. Known example: US-AUTH-02, `tests/e2e/coverage.md:24` against the catalogue (L15).
- For every ORPHAN, find the catalogue story it actually tests (test-only prefixes on 2026-12-11, with the likely catalogue area: `US-STORY` to `US-COMPOSE`, `US-VER` to `US-VERSION`, `US-DEL`/`US-REM` to `US-DELETE`, `US-MGR` to `US-MANAGE`, `US-OWN`/`US-OFFER`/`US-REQ` to `US-CLAIM` or `US-SUCCESSION`, `US-ISO`/`US-AUDIT` to `US-PRIVACY`, `US-FEED` to `US-HOME`/`US-FEEDCTL`, `US-SHARE` to `US-AUD`, `US-TELLER` to `US-COMPOSE`/`US-MOD`; confirm each by behaviour, not by prefix) and record the canonical ID it should carry.
- Give each Built ID one coverage verdict: **covered-server** (a real test calls the api through `createSupabaseApi` and asserts a refusal or state), **covered-client-only** (only Maestro or unit tests), **todo**, or **untested**.
- Diff against `tests/e2e/coverage.md`: files missing from its table, rows with no test, and totals that do not match `grep -cE '^\s*it(\.todo)?\(' tests/e2e/*.e2e.ts`.
- File traceability problems as GAP (layer test, severity 1-2). File one finding per root cause: "handover.e2e.ts is not in coverage.md" is one finding, not ten.

### 3. Permission matrix

Use `checklist.md` section B.

- Rows are the 8 actors. Columns are every `api.*` function (28 on 2026-12-11).
- For each cell, first cite an existing test (file:line) that exercises it through the real client. Otherwise write a throwaway probe. Start the probe like this:

```ts
// $SCRATCH/probe-perm.e2e.ts -> copy to tests/e2e/zz-probe-perm.e2e.ts, run, delete
import { signUp, signedOut, kind, refusal, nobody, draft, tok } from './support/stack';
it('stranger cannot purge', async () => {
  const alex = await signUp('Alex', 'probe'); const robin = await signUp('Robin', 'probe');
  // ...set up, then:
  expect(await kind(robin.api.purgeStory(storyId))).toBe('not_found');
  expect((await alex.api.getStory(storyId)).id).toBe(storyId); // nothing changed
});
```

Run it with `npx jest -c jest.e2e.config.js tests/e2e/zz-probe-perm.e2e.ts; echo "exit=$?"`.

- The expected result for each cell is allow, or a specific `ApiErrorKind`. After a refusal, re-read the state as the owner and assert nothing changed. Check the audit row with `auditTrail`.
- Hidden must look the same as missing (test IDs US-ISO-03/04; canonical US-PRIVACY-*, see step 2). The refusal kind and message for a real hidden id must equal those for `nobody()`. Any difference fails G1.3 at severity 4.
- A rule enforced only in a `.tsx` file, meaning the API accepts what the UI hides, is severity 4, class REAL-BUG, layer db. Find UI-only guards with `grep -rnE "role [!=]==|can[A-Z][A-Za-z]+|isDeleted|disabled=" src/app src/ui` (on 2026-12-11: `canPurge`, `canShare`, `canOpen`, `isDeleted`, `role === 'owner'/'manager'`) and test each one at the API.
- Include a reader probe for edit, delete, restore, history, purge and share (US-SHARE-02). Include a removed-manager probe for mention and tell-as.

### 4. State machines

Draw each machine as mermaid `stateDiagram-v2` in the report appendix:

- **Story**: live, edited (new version), deleted (tombstone), restored, purged. Purge is allowed only at 2 involved profiles (`docs/permissions.md:29`); test 3+, including after people are edited out (L6).
- **Offer**: `app.profile_offers.status` is only `pending`, `accepted`, `declined` or `cancelled` (`supabase/migrations/20261126020000_offers_and_requests.sql:21`). "Expired" is not a status: it is `pending` with `expires_at <= now()`, filtered at read time. "Superseded" is `cancelled` by a newer `offer_profile` for the same profile (`:155`; at most one pending offer per profile, unique index `:27`). Include the case where the sender stops being owner (L1, L2).
- **Request**: pending, then approved, declined or withdrawn. Include the case where the requester already has access (L4).
- **Ownership**: A to B by `transfer_ownership` or by an accepted claim offer, with `keepSender` true and false.

For each machine, test every valid transition and at least one invalid transition per state:
- act on an expired offer;
- act after losing ownership;
- act twice;
- act from two sessions at once (`Promise.all` of two clients);
- edit a deleted story.

For each transition, assert four things:
1. the DB status, read with psql on the e2e container;
2. the `app.audit_events` row (`auditTrail`);
3. what each involved account sees in `waiting()`, `listProfiles` and `listStories`;
4. whether the UI refreshes without pull-to-refresh, judged by which keys the mutation hook invalidates (checklist section C).

Example psql call:

```bash
docker exec supabase_db_stories_e2e psql -U postgres -AtX -c "select status, expires_at from app.profile_offers where id = '<uuid>';"
```

### 5. Boundaries

Run every row of `checklist.md` section D:
- names of 80 and 81 characters;
- whitespace-only title and body;
- yesterday, today and tomorrow; ranges where end equals start or comes before it;
- pages of 49, 50 and 51 (US-FEED-06);
- offer expiry at 14 days plus and minus 1 second, using SQL time travel on port 55322 only;
- 1, 2 and 3+ involved people;
- copy for 0, 1 and 2 items;
- the book with an untitled story, a deleted story and more than `MAX_PAGES`.

For the book, use `src/domain/book.ts` directly in a jest probe where possible. That is E0 for the logic and E1 when it is run.

### 6. Screen-state sweep and offline drill

1. Fill `checklist.md` section E for every data screen from the code: loading, empty, error and populated, and mutation-error handling. Find swallowed errors with:
   ```bash
   grep -rnE "catch\(\(\) => \{\}\)|catch\(\(\) => null\)|onError: \(\) => \{\}" src/app src/ui
   ```
   On 2026-12-11 this hits `src/app/person/[id]/index.tsx:286` (L7) and `src/app/person/new.tsx:14`; for each hit, check whether the hook's `.error` is rendered elsewhere before calling it swallowed. Then list every mutation call site, `grep -rnE "\.mutate(Async)?\(" src/app src/ui`, and confirm each has a visible error path (`.error` rendered, `Alert`, or a `fail` handler).
2. Check a no-results search separately from an empty list (L8).
3. Offline drill, at E1, simulator slot required:
   - Start the app against the e2e stack (skip if the orchestrator already did, as in `stories-improve` O2 "Simulator slot"):
     ```bash
     ./e2e/scripts/db.sh && docker exec -i supabase_db_stories_e2e psql -U postgres -q -v ON_ERROR_STOP=1 < supabase/seed.sql
     KEY=$(npx supabase status --workdir e2e -o json | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')
     EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY="$KEY" \
       CI=1 npx expo start --port 8082 --clear > $SCRATCH/metro.log 2>&1 &   # background
     xcrun simctl openurl booted exp://127.0.0.1:8082
     ```
     Sign in as alex@example.com; read the 6-digit code from the e2e Mailpit at http://127.0.0.1:55324 (local, fictional).
   - With the app open and signed in, run `npx supabase stop --workdir e2e`.
   - On each screen, pull to refresh and try one mutation. Screenshot each with `xcrun simctl io booted screenshot $SCRATCH/offline-<screen>.png`.
   - In the composer, type a story, save, and check the text is still there after the failure (T12, US-OFFLINE-02). Lost text is severity 4.
   - Restart with `npm run e2e:db`, which resets the e2e DB to empty. Re-seed if later steps need data: `docker exec -i supabase_db_stories_e2e psql -U postgres -q -v ON_ERROR_STOP=1 < supabase/seed.sql`. Stop Metro when done: `pkill -f "expo start --port 8082"`.
4. A missing error branch is D10, class REAL-BUG, layer ui, severity 2. Raise it to 3 if it can cost text or show a false success.

### 7. Honest claims (G4 and G1.2)

1. Run the grep in `checklist.md` section F.
2. For each user-facing claim, find the mechanism that makes it true: an RLS rule or api function, a notification, an email template, an inbox entry (`api.waiting`). Cite file:line, or write "none".
3. Check for an outbound channel with:
   ```bash
   grep -rnE "pg_net|net\.http|functions\.invoke|sendEmail" supabase src; ls supabase/templates
   ```
4. Judge each claim:
   - A promise with no mechanism fails G4.2.
   - Permanence wording ("Delete forever", "forever", "never lost") fails G4.1 and CLAUDE.md.
   - An audience statement narrower than the real audience fails G1.2. That includes owners and managers of profiles in the story who are not themselves the people written about, such as Sam managing Dad (L12). Readers do not apply to L12: when there are readers the sentence is not shown (`src/app/story/[id]/index.tsx:164`). Prove the real audience with a probe: the extra viewer calls `getStory` and gets the story.
5. A claim that is false is severity 4. Leads L11-L13 must each end the audit as a finding or as refuted.

### 8. Exploratory charters (SBTM)

1. Run 2 to 4 charters of 20 minutes each on the riskiest untested transitions found in steps 2-5.
2. Drive the simulator by real taps (`mcp__Claude_Code_iOS_Simulator__control` tap, swipe and text), not `e2e/flows/common/go.yaml` deep links.
3. For each charter, record: the mission, the setup, the percentage of time spent on the charter, bugs found (each with a repro), issues and questions, and screenshots.

Suggested charters:
- Hand Grandma's profile over while Sam's manage request is pending.
- A reader leaves and is then shared the story again.
- Delete a story while a co-owner has it open in edit.
- Make a book that includes an untitled story and a deleted one.

Also list every route that is reached only through `go.yaml` `openLink` (L14). This is a test GAP, not a product bug.

### 9. Triage

Give every failure exactly one class, in `extra.class`:

- **REAL-BUG**: reproduces twice from a fresh `npm run e2e:db` and has a minimal repro.
- **TEST-ARTIFACT**: passes on an isolated rerun, or is explained by the auth rate limit, Metro or Expo Go startup, Maestro text timing, a run-suffix collision or test order. Name the cause. Severity 0-1. The fix goes in the test only.
- **GAP**: an `it.todo`, a Built story with no real test, or an untested permission cell.
- **SPEC-QUESTION**: the code and the docs or decisions disagree, or the case is an irreversible privacy choice. Escalate it; do not propose a code fix as settled.

Give every failure a layer, in `extra.layer`:
- a wrong API result is `db` (SQL and RLS) or `api-client` (`src/api/supabase.ts` mapping, or `hooks.ts` caching);
- a right API result shown wrongly is `ui`;
- a broken or misleading test is `test`.

Severity follows README section 3, with these notes:
- 4: any server permission hole, data loss or lost text, a story content leak, an existence leak, or a false G1 or G4 claim.
- 2-3: stale state after a mutation.
- 0-1: TEST-ARTIFACT.
- Raise by one when the affected person never agreed to be in the app, for example a ghost profile's subject. Record the raise in `severity_raise`.

### 10. Write the report

Write `docs/audits/<YYYY-MM-DD>-audit-functionality.md` (run `mkdir -p docs/audits` first), adding `-2` if the name exists. The header and body order follow README section 5.

Body sections, in order:

1. **Scorecard rows** (section 9 format) for G1 (lines 1, 2, 3, 5, 8 only), G4, D7 and D10. Each row has Pass, Fail or Unverified, a score of 3 or less, and the evidence level.
2. **Metrics** (see Measurements).
3. **Findings**: the table, then the fenced `json` array. Include at most 25 findings, most severe first; list the rest as one-line titles.
4. **Leads refuted**: each L-number not filed, with its counter-evidence at file:line.
5. **Not assessed, and why**: for example, no simulator slot, dev stack down, or a check that needs E2 or a real iPhone.
6. **Handoffs**: one line each, `<owner skill>: <problem> (<file:line>)`.
7. **Proposals**: E0, unscored, each with the US-ID it serves.
8. **Appendix A**: the traceability matrix. List only rows that are not MATCH, plus the totals.
9. **Appendix B**: the permission matrix.
10. **Appendix C**: the mermaid state diagrams, with transitions tested out of the total.
11. **Appendix D**: the screen-state table and the claims table.

Rules for each finding in the JSON:

- `skill` is `"audit-functionality"`. `id` is `FN-01` and up.
- `extra` is `{"class": "...", "layer": "...", "canonical_us_id": "US-...", "test_id": "<provisional test ID, if any>", "repro": "<scratchpad probe path or psql>"}`.
- `files` cites the root cause at file:line, for example the SQL function or the hook, not only the screen.
- `evidence.quoted_text` is exactly greppable with `grep -F` in a cited file.
- For a REAL-BUG, `verify.how` is **one command whose exit code proves it**. Pass the probe in the command itself, or name a scratchpad probe and include its full source in the finding's `extra.probe_source` so that a verifier can recreate it. Example:
  ```
  cp <probe> tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s
  ```
  `confirms_if` and `fixed_if` give the expected exit code and the assertion text. Write the probe so that it **fails while the bug exists** and passes once the bug is fixed.
- For a GAP, a grep or `trace.sh` command is enough.
- For a claim, give the grep for the string plus the grep that shows there is no mechanism.

## Measurements

Report every item below as a number, never as an adjective.

| Metric | How | Target |
|---|---|---|
| Built stories by coverage verdict | step 2, as % covered-server, covered-client-only, todo and untested | covered-server ≥ 80% |
| ID collisions and orphans | step 2 | 0 |
| Permission cells | total, tested server-side, failing, client-only | failing 0, client-only 0 |
| Existence-leak cells (hidden ≠ missing) | step 3 | 0 |
| State transitions tested | valid and invalid, out of the total, per machine | every state has at least 1 invalid transition tested |
| Suite health | pass, fail, todo and runtime per suite; flake rate = failures that pass on isolated rerun ÷ failures | fail 0, flake 0 |
| Data screens with all four states | out of 12 | 12 |
| Swallowed mutation errors | step 6 grep plus reading | 0 |
| Composer text kept after a failed save | step 6 drill | yes on every composer |
| Claims without a mechanism; audience statements narrower than the truth | step 7 | 0 and 0 |
| Findings by class × severity | the JSON | n/a |

## Done when

- [ ] The four baseline suites have been run or reused. Exit codes and counts are in the report, and every failure is triaged.
- [ ] `trace.sh` output has been reconciled. Every Built story has one coverage verdict, and collisions, orphans and coverage.md drift are counted.
- [ ] Every cell of the 8 × N permission matrix has a cited test, a probe result, or "?" with a SPEC-QUESTION.
- [ ] The four state machines are drawn, and each state has at least one invalid transition tested with the DB status, audit row and per-account views asserted.
- [ ] Every boundary row in checklist section D has a result.
- [ ] The screen-state table is complete. The offline drill has been run with screenshots, or is listed under Not assessed with the reason.
- [ ] Every claim found by the grep has a mechanism or a finding.
- [ ] Each lead L1-L15 is either a finding or listed under "Leads refuted" with counter-evidence.
- [ ] 2-4 charters have been recorded, or are listed under Not assessed because no simulator slot was available.
- [ ] Every finding has a `verify.how` that runs without the auditor's notes. Every REAL-BUG's `verify.how` exits non-zero while the bug exists.
- [ ] Probes have been removed from `tests/e2e/`. `git status --porcelain` differs from `$SCRATCH/git-before.txt` only by the new report under `docs/audits/`, the e2e stack has been restarted if it was stopped, and Metro on :8082 is stopped if you started it.

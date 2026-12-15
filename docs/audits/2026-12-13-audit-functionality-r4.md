# audit-functionality — round 4 — 2026-12-13

- Date: 2026-12-13. Branch `improve/2026-12-13-baseline`, git SHA `7261de7e00fe947b8ca81560abb2612438fc55af`.
- Mode: under `stories-improve`, fan-out (steps 1-7 and 9-10 at E0, plus targeted jest probes and psql against the e2e stack). No simulator slot.
- Evidence pack: `e2e/artifacts/screens/` generated 2026-12-12 18:36 (app code identical to this SHA), 36 screens each in default, large-text and dark. It does **not** show this round's new features (Search results, About you, memories, Keep off my page, Invite with a link and `/invite/[token]`, the helper and hand-over offer cards, optional dates). Everything about those is from code (E0) or from probes against the e2e API (E1). I don't use any screenshot as evidence below.
- Highest evidence level reached: **E1** (5 probes run against the e2e stack on ports 553xx; trace.sh; baseline logs reused).
- Coverage: 7 new or changed api functions out of 7 checked (`search_stories`, `create_story_invite`, `accept_story_invite`, `list_connections`, `keep_off_my_page`, `add_memory`/`list_memories`, and helper/hand-over offers through `grant_manager`/`transfer_ownership`/`respond_offer`). Screens: 6 of 6 new or changed surfaces read in code (story screen memory, keep-off and invite parts, Memories, create memory composer, edit memory, Search tab, About you, Waiting offer cards, person page helpers, invite route). Scenarios touched: T2, T3, T4, T5, T7, T13.
- Baseline, reused and not re-run: `npm run check` 294/294 pass (`r4-base-check.log`); `test:db` PASS, 244 pgTAP assertions over 5 files (`r4-base-db.log`); `test:e2e` 149 pass, 18 todo, 0 fail, 10 suites, 19.2 s (`r4-base-e2e.log`); Maestro main plus 5 guard flows PASS on 98a17a9 (`baseline-r4.json`). No failures, so nothing to triage as flaky.
- Probes: `$SCRATCH/fnr4/zz-probe-r4.e2e.ts` (R4-01 to R4-04) and `$SCRATCH/fnr4/zz-probe-r4b.e2e.ts` (R4-05), where `$SCRATCH=/private/tmp/claude-501/s/263425467140/scratchpad`. Each was copied into `tests/e2e/`, run once (`exit=1`, every assertion failed as expected) and deleted. They used 10 sign-ups in total, inside the 30-codes-per-5-minutes budget. Full sources are in each finding's `extra.probe_source`.
- `git status --porcelain` before: `$SCRATCH/git-before-fn-r4.txt` (clean). The only change this audit makes is this file.
- Prior rounds: I don't refile anything in `docs/audits/2026-12-12-stories-improve.md` or anything decided in `docs/decisions.md` (2026-12-12). FN-R2-04-style coverage drift has come back, and is FN-R4-10.

## 1. Scorecard rows

| Gate / dim | Result | Score (≤3) | Level | Evidence, and the line that failed |
|---|---|---|---|---|
| G1.1 Server decides access | Pass, with two open owner questions | n/a | E1 | New rules hold at the API: a memory can't be shared or invited to (`composing.e2e.ts:306-325`); invite links are one-use, neutral and only from the teller's side (`sharing.e2e.ts:203-245`, `permissions.test.sql:535-613`); Keep off my page is refused to everyone except the subject (`timelines.e2e.ts:228`, `keep_off_my_page.test.sql:75-77`). Open: who may rewrite or delete a memory (FN-R4-03), and who may erase it (FN-R4-04). |
| G1.2 Audience statements never narrower | **Fail** | n/a | E1 | FN-R4-01: "Only you, and whoever looks after your page, can see this now." is shown while others still read the memory. FN-R4-02 makes the server diverge from the decided memory audience. |
| G1.3 Hidden = missing | Pass | n/a | E1 | `add_memory` gives the same refusal for a real hidden id and for `nobody()` (`composing.e2e.ts:336-342`); so do `keep_off_my_page` (`keep_off_my_page.test.sql:75-77`) and `accept_story_invite` (`sharing.e2e.ts:226`). `search_stories` returns nothing to a stranger (`timelines.e2e.ts:159`). |
| G1.5 Default audience | Pass | n/a | E0 | Unchanged. A memory never widens (trigger `memories_are_not_shared`, `20261212050300_add_your_memory.sql:215-224`). |
| G1.8 No story text in messages | Pass | n/a | E0 | The invite message carries only a link (`src/auth/pendingInvite.ts:15-16`). The audit trail has no content. |
| G4 Honest claims | **Fail** (minor) | n/a | E0 | FN-R4-08: the invite message says "I wrote down a story for you" whoever sends it. No "forever" wording (`grep -rnF forever src/app src/ui` prints nothing). |
| D7 Export and book | Pass | 3 | E1 | Undated stories go last (`src/domain/book.ts:38-39`, list_stories `coalesce(s.occurred_sort, 2147483647)`). The book follows Keep off my page (`book.tsx:35` reads `list_stories(profileId)`). Unit tests pass in check. |
| D10 States | Partial | 2 | E0/E1 | Error branches exist for Memories, Search, the invite route and the invite alert. Gaps: the helper Cancel error is swallowed (FN-R4-06), share leaves the cache stale (FN-R4-05), Search pull-to-refresh misses stories (FN-R4-09), and About you reads only page 1 (FN-R4-07). The offline drill was not run (no simulator). |

## 2. Metrics

| Metric | Value |
|---|---|
| Built stories by coverage verdict (trace.sh, all marks) | 82 MATCH, 8 CLIENT-ONLY, 11 TODO-GAP, 5 NOT-IN-COVERAGE, 1 ORPHAN, 154 UNTESTED (includes Planned/New) |
| ID collisions / orphans | 0 / 1 (US-SEARCH-01) |
| coverage.md totals vs suite | 130 real / 20 todo vs 149 / 18 |
| Permission cells this round (new functions × relevant actors, Appendix B) | 40 cells: 35 cited to a server test, 4 probed (FN-R4-02 fails the decision; FN-R4-03 and FN-R4-04 are open owner questions; one confirms the server half of FN-R4-05), 1 "?", 0 client-only |
| Existence-leak cells | 0 found |
| State transitions tested this round | Memory: 10 of 10 (5 by probe; 3 at odds with decision or copy). Helper/hand-over offer: 7 of 7 (suite). Invite: 5 of 6 (1 "?"). Keep-off: 3 of 3 |
| Suite health | check 294/0, test:db PASS (244), test:e2e 149 pass / 0 fail / 18 todo, flake 0 |
| Data screens with all four states (new surfaces) | 4 of 6: Memories, Search, the invite route and the story screen do; About you (no error state, by design: it hides) and the person-page helper rows (FN-R4-06) don't |
| Swallowed mutation errors | 1 new (FN-R4-06). Known `.catch(() => {})` hits at `person/new.tsx:14` and `ask/[id].tsx:52` render `.error` elsewhere, so they are not swallowed |
| Composer text kept after a failed save | Not assessed (no simulator) |
| Claims without a mechanism; audience statements narrower than the truth | 1 (FN-R4-08); 1 (FN-R4-01) |
| Findings by class × severity | REAL-BUG: 4×1, 3×1, 2×2, 1×4; SPEC-QUESTION: 3×1, 2×1; GAP: 1×2 |

## 3. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| FN-R4-01 | 4 | G1.2 | T3 / US-MEMORY-04 | `/story/[id]` | `src/app/story/[id]/index.tsx:193-197`, `supabase/migrations/20261212060100_memory_fixes.sql:22-26`, `supabase/migrations/20261212060100_memory_fixes.sql:180-182` | The memory's 'Who can see it' card says 'Only you, and whoever looks after your page, can see this now.' whenever replyTo is null, but replyTo is null for every viewer once the original is purged (reply_to on delete set null) while the memory keeps the original's people: in the probe Robin's memory shows that sentence and Alex, who is not on Robin's page, still opens it (getStory ok). The same sentence shows to Alex himself, and to a helper who lost access (FN-R4-02). | G1.2: a statement of who can see something is never narrower than the truth; decision 2026-12-12 memory_fixes: an erased original leaves a memory with 'the people it already had'. | Drive the sentence from the memory's people, not from replyTo: when replyTo is null and the memory still has people other than its teller, use memoryAudience or name them (people list is already in getStory); only say 'Only you…' when people is the teller alone. Add an RNTL test for the purged-original case. | command: see JSON |
| FN-R4-02 | 3 | G1.2 | T3 / US-MEMORY-04 | `/story/[id]` | `supabase/migrations/20261212060100_memory_fixes.sql:92-93`, `supabase/migrations/20261212060100_memory_fixes.sql:27-34`, `supabase/migrations/20261126000000_rules_hardening.sql:218` | A memory's people are recomputed only when app.story_audience changes or the original is edited. When Sam (helper of Dad) adds a memory and Alex then removes Sam as helper, Sam can no longer open the original (not_found) but his memory keeps Alex and Dad as people and Alex still reads it; the first later edit of the original silently flips it to 'Sam only'. Same for Step down and for a hand-over that drops the sender. | Decision 2026-12-12 (memory_fixes access/F1): 'a memory follows the original's people only while its teller can still open the original; once they can't (removed, or they left), it stays with its teller alone.' | Recompute memories (app.set_story_people on each affected memory) from an after insert/delete/update trigger on app.profile_access too, or from revoke_manager and give_profile, for memories whose teller profile or original's people involve that profile. Add an e2e test 'removed helper's memory stays with them'. | command: see JSON |
| FN-R4-03 | 3 | G1.1 | T3 / US-MEMORY-01, US-MEMORY-06 | `/story/[id]/edit` | `supabase/migrations/20261212050900_reconcile_decisions.sql:8-20`, `supabase/migrations/20261031000100_api.sql:353`, `src/app/story/[id]/index.tsx:142` | Every person in the original is a co-owner of each memory added to it (lock_story uses can_view_story over the memory's people), so Alex can rewrite Robin's memory ('Robin never held anything.') and delete it; the memory still shows Robin as its teller, and Robin is not asked. | US-MEMORY-01: the memory 'is saved as its own piece with me … as teller'; US-MEMORY-06: 'a memory cannot quote and annotate another person's text'. Decision 2026-12-12 limits only who changes the teller. Who may edit or delete a memory's words is not decided: SPEC-QUESTION. | Owner decision first. If memories belong to their teller's side: in edit_story, delete_story and restore_version, refuse a memory unless app.role_for(me, teller) is not null (forbidden 'Only whoever told this memory can change it.'), and hide Edit/Delete in CoownerControls for a memory the viewer can't tell. | command: see JSON |
| FN-R4-04 | 2 | G1.1 | T7 / US-DELETE-03, US-DELETE-15 | `/story/[id]` | `supabase/migrations/20261212060100_memory_fixes.sql:62-64`, `supabase/migrations/20261126000000_rules_hardening.sql:400`, `src/app/story/[id]/index.tsx:94-97` | A memory's story_involvement includes the original's people (set_story_people inserts them), so a reader's memory of a two-person story already has 3 involved profiles: Robin deletes his own memory and is told 'Stories with three or more people need a removal request. Coming soon.' (canPurge false, purge refused 'invalid'). Involvement also grows each time the original gains people, so it can never shrink back. | US-DELETE-03 lets the people of a two-person story erase it; nothing records that a reader's own memory is locked by the original's people. The three-person rule (US-DELETE-15) is about people in the story, and a memory's 'people' were never chosen by its teller: SPEC-QUESTION. | Owner decision. If a memory's teller may erase it: count only the memory's teller side plus profiles mentioned in it for is_memory rows (or skip inserting followed people into story_involvement for memories). | command: see JSON |
| FN-R4-05 | 2 | D10 | T3 / US-MEMORY-02 | `/story/[id]` | `src/api/hooks.ts:201-207`, `supabase/migrations/20261212060100_memory_fixes.sql:75-93` | Sharing now changes more than the audience: the memories_follow_audience trigger brings a re-shared reader's memory back under the story (probe: listMemories goes from [] to [memory]), but useShareStory invalidates only keys.audience, so the Memories list (['story', id, 'memories']) and the Home feed stay stale until a refetch. | D10 / README routing: no stale cache after a mutation; hooks.ts comment says story changes refresh lists and the story. | In useShareStory return [keys.audience(storyId), keys.story(storyId), keys.stories()] (as useUnshareStory already does, minus book). | command: see JSON |
| FN-R4-06 | 2 | D10 | T13 / US-MANAGE-08 | `/person/[id]` | `src/app/person/[id]/index.tsx:328-337`, `src/app/person/[id]/index.tsx:257` | The Cancel button on a pending helper ask calls cancel.mutate with no onError, and AccessCard never renders cancel.error (0 matches in lines 243-375; it renders only the attempt() error). If the helper already said yes (cancel_offer answers 'This offer has ended.') or the network fails, nothing is shown and the 'Asked … · waiting for them to say yes' row stays. | D10: every mutation has a visible error path; no swallowed errors. | Route the cancel through attempt(() => cancel.mutateAsync(...)) like the other AccessCard actions, and invalidate the profile on error so an accepted ask disappears. | grep: see JSON |
| FN-R4-07 | 1 | D10 | T2 / US-CONSENT-01 | `/` | `src/ui/AboutYou.tsx:81`, `src/ui/AboutYou.tsx:25-44`, `src/api/supabase.ts:94` | The 'About you' card looks only at the first page (20) of the person's own page, newest added first, and that page also holds every story they told themselves; someone who added 20 or more stories of their own after a story about them never sees the card for it, though it is within 14 days. | ACT-05 / decision 2026-12-12: account holders hear about new stories about them through the About you card (last 14 days). | Ask the server for what the card needs (list_stories with a 'not told by me, created in the last 14 days' filter, limit 1) or page until createdAt passes 14 days. | grep: see JSON |
| FN-R4-08 | 1 | G4.2 | T4 / US-INVITE-01 | `/story/[id]` | `src/auth/pendingInvite.ts:16`, `supabase/migrations/20261212060100_memory_fixes.sql:197-199` | The share-sheet message always says 'I wrote down a story for you', but create_story_invite lets anyone on the teller's side make the link: a helper sharing a story Dad told (written down by Alex) sends a message claiming they wrote it. | G4.2: what is sent matches what happened. | Neutral wording that is true for every sender, e.g. 'Here's a story for you in Stories: <link>'. | grep: see JSON |
| FN-R4-09 | 1 | D10 | T5 / US-PEOPLE-02 | `/people` | `src/app/(tabs)/people.tsx:109`, `src/app/(tabs)/people.tsx:68-84` | Pull to refresh on Search refetches only the people list; the story results (useSearchStories, staleTime 30 s) are not refreshed, so a story added or shared on another device does not appear in results after a pull. | D10: refresh refreshes what the screen shows. | onRefresh: refetch profiles and invalidate [...keys.stories(), 'search']. | grep: see JSON |
| FN-R4-10 | 1 | G1.1 |  / US-INVITE-01, US-MEMORY-01 | `n/a` | `tests/e2e/coverage.md:22`, `tests/e2e/timelines.e2e.ts:159` | coverage.md was not regenerated after the redesign and decision batches: its totals say 130 real / 20 todo while the suite has 149 / 18 (r4-base-e2e.log); trace.sh marks 5 Built IDs NOT-IN-COVERAGE and 1 ORPHAN (test ID US-SEARCH-01 has no catalogue heading; the closest is US-PEOPLE-02 or a new US-SEARCH story). | Skill step 2: 0 orphans, totals match the suite, every Built story in coverage.md. | Regenerate coverage.md from test names; rename US-SEARCH-01 to a catalogue ID (or add '#### US-SEARCH-01' to docs/user-stories.md); add a check that totals match. | command: see JSON |
| FN-R4-11 | 1 | G1.1 | T3, T4 / US-INVITE-01, US-MEMORY-01, US-CONSENT-03 | `/invite/[token]` | `src/app/invite/[token].tsx:16-36`, `src/app/_layout.tsx:52-61`, `e2e/flows/main.yaml` | None of the round-4 features (invite route and pending-invite acceptance after sign-up, Add your memory, Keep off my page, About you, Search results) is driven by any Maestro flow (0 files match), and none is in the screens pack; they are covered only by RNTL and server tests, so the signed-out -> sign-in -> onboarding -> accepted-invite navigation has never run on a build. | Skill L14 / README section 6: a Built path has a build-level flow; the evidence pack shows the states auditors judge. | Add e2e/flows/invite.yaml (openLink stories://invite/<token> signed out, sign up, land on the story) and extend main.yaml with add-memory and keep-off-page; add the screens to npm run screens. | grep: see JSON |

```json
[
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-01",
  "severity": 4,
  "gate_or_dimension": "G1.2",
  "scenario": [
   "T3"
  ],
  "user_story": [
   "US-MEMORY-04"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "src/app/story/[id]/index.tsx:193-197",
   "supabase/migrations/20261212060100_memory_fixes.sql:22-26",
   "supabase/migrations/20261212060100_memory_fixes.sql:180-182"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-01'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "output_excerpt": "R4-01 ... Expected: not {\"alexSees\": true, \"copyShown\": true} (exit=1, 2026-12-13)",
   "quoted_text": "Only you, and whoever looks after your page, can see this now."
  },
  "observed": "The memory's 'Who can see it' card says 'Only you, and whoever looks after your page, can see this now.' whenever replyTo is null, but replyTo is null for every viewer once the original is purged (reply_to on delete set null) while the memory keeps the original's people: in the probe Robin's memory shows that sentence and Alex, who is not on Robin's page, still opens it (getStory ok). The same sentence shows to Alex himself, and to a helper who lost access (FN-R4-02).",
  "expected": "G1.2: a statement of who can see something is never narrower than the truth; decision 2026-12-12 memory_fixes: an erased original leaves a memory with 'the people it already had'.",
  "fix": "Drive the sentence from the memory's people, not from replyTo: when replyTo is null and the memory still has people other than its teller, use memoryAudience or name them (people list is already in getStory); only say 'Only you…' when people is the teller alone. Add an RNTL test for the purged-original case.",
  "fix_size": "S",
  "verify": {
   "method": "command",
   "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-01'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "confirms_if": "exit 1 with 'Expected: not {\"alexSees\": true, \"copyShown\": true}'",
   "fixed_if": "exit 0 (either Alex no longer sees the memory or the 'Only you…' sentence is gone from story/[id]/index.tsx)"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "ui",
   "canonical_us_id": "US-MEMORY-04",
   "test_id": "US-MEMORY-02",
   "repro": "/private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts (test R4-01)",
   "probe_source": "// FN-R4 probes (audit-functionality round 4, 2026-12-13). Each test is\n// self-contained and FAILS while the bug it names exists.\nimport { readFileSync } from 'fs';\nimport { addHelper, draft, kind, signUp, tok } from './support/stack';\n\njest.setTimeout(120_000);\n\nconst STORY_SCREEN = 'src/app/story/[id]/index.tsx';\nconst ALONE_COPY = 'Only you, and whoever looks after your page, can see this now.';\n\nit('R4-01 memory audience copy: replyTo null does not mean the teller is alone', async () => {\n  const alex = await signUp('Alex', 'r4a');\n  const robin = await signUp('Robin', 'r4a');\n  const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });\n  const original = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the boat.`, { title: 'Boat' }));\n  await alex.api.shareStory(original, robin.email);\n  const memory = await robin.api.createStory({ ...draft(robin.selfId, 'I held the rope.'), replyTo: original });\n  await alex.api.deleteStory(original);\n  await alex.api.purgeStory(original);\n  const asRobin = await robin.api.getStory(memory);\n  const alexSees = (await kind(alex.api.getStory(memory))) === 'ok';\n  const copyShown = asRobin.isMemory && asRobin.replyTo == null && readFileSync(STORY_SCREEN, 'utf8').includes(ALONE_COPY);\n  // Bug: the screen tells Robin \"Only you ... can see this now\" while Alex still reads it.\n  expect({ alexSees, copyShown }).not.toEqual({ alexSees: true, copyShown: true });\n});\n\n"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-02",
  "severity": 3,
  "gate_or_dimension": "G1.2",
  "scenario": [
   "T3"
  ],
  "user_story": [
   "US-MEMORY-04"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "supabase/migrations/20261212060100_memory_fixes.sql:92-93",
   "supabase/migrations/20261212060100_memory_fixes.sql:27-34",
   "supabase/migrations/20261126000000_rules_hardening.sql:218"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-02'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "output_excerpt": "R4-02 expect(people).toEqual([sam.selfId]) Received +2 (Alex's self and Dad still in the memory's people) (exit=1)",
   "quoted_text": "create trigger memories_follow_audience after insert or delete on app.story_audience"
  },
  "observed": "A memory's people are recomputed only when app.story_audience changes or the original is edited. When Sam (helper of Dad) adds a memory and Alex then removes Sam as helper, Sam can no longer open the original (not_found) but his memory keeps Alex and Dad as people and Alex still reads it; the first later edit of the original silently flips it to 'Sam only'. Same for Step down and for a hand-over that drops the sender.",
  "expected": "Decision 2026-12-12 (memory_fixes access/F1): 'a memory follows the original's people only while its teller can still open the original; once they can't (removed, or they left), it stays with its teller alone.'",
  "fix": "Recompute memories (app.set_story_people on each affected memory) from an after insert/delete/update trigger on app.profile_access too, or from revoke_manager and give_profile, for memories whose teller profile or original's people involve that profile. Add an e2e test 'removed helper's memory stays with them'.",
  "fix_size": "M",
  "verify": {
   "method": "command",
   "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-02'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "confirms_if": "exit 1 at expect(people).toEqual([sam.selfId]) with 2 extra ids",
   "fixed_if": "exit 0"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "db",
   "canonical_us_id": "US-MEMORY-04",
   "test_id": "US-MEMORY-02",
   "repro": "/private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts (test R4-02)",
   "probe_source": "// FN-R4 probes (audit-functionality round 4, 2026-12-13). Each test is\n// self-contained and FAILS while the bug it names exists.\nimport { readFileSync } from 'fs';\nimport { addHelper, draft, kind, signUp, tok } from './support/stack';\n\njest.setTimeout(120_000);\n\nconst STORY_SCREEN = 'src/app/story/[id]/index.tsx';\nconst ALONE_COPY = 'Only you, and whoever looks after your page, can see this now.';\n\nit('R4-02 a memory stays with its teller once the teller loses access to the original by losing a helper role', async () => {\n  const alex = await signUp('Alex', 'r4b');\n  const sam = await signUp('Sam', 'r4b');\n  const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });\n  await addHelper(alex, dad, sam);\n  const original = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the boat.`, { title: 'Boat' }));\n  const memory = await sam.api.createStory({ ...draft(sam.selfId, 'It was my boat too.'), replyTo: original });\n  await alex.api.revokeManager(dad, sam.accountId);\n  expect(await kind(sam.api.getStory(original))).toBe('not_found');\n  const people = (await sam.api.getStory(memory)).people.map((p) => p.id);\n  // Decision 2026-12-12 (memory_fixes access/F1): once the teller can't open the original, the memory is with its teller alone.\n  expect(people).toEqual([sam.selfId]);\n  expect(await kind(alex.api.getStory(memory))).toBe('not_found');\n});\n\n"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-03",
  "severity": 3,
  "gate_or_dimension": "G1.1",
  "scenario": [
   "T3"
  ],
  "user_story": [
   "US-MEMORY-01",
   "US-MEMORY-06"
  ],
  "route": "/story/[id]/edit",
  "state": "populated",
  "files": [
   "supabase/migrations/20261212050900_reconcile_decisions.sql:8-20",
   "supabase/migrations/20261031000100_api.sql:353",
   "src/app/story/[id]/index.tsx:142"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-03'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "output_excerpt": "R4-03 Received {\"del\": \"ok\", \"edit\": \"ok\", \"tellerStillRobin\": true} (exit=1)",
   "quoted_text": "if s.id is null or not app.can_view_story(p_actor, p_story) then"
  },
  "observed": "Every person in the original is a co-owner of each memory added to it (lock_story uses can_view_story over the memory's people), so Alex can rewrite Robin's memory ('Robin never held anything.') and delete it; the memory still shows Robin as its teller, and Robin is not asked.",
  "expected": "US-MEMORY-01: the memory 'is saved as its own piece with me … as teller'; US-MEMORY-06: 'a memory cannot quote and annotate another person's text'. Decision 2026-12-12 limits only who changes the teller. Who may edit or delete a memory's words is not decided: SPEC-QUESTION.",
  "fix": "Owner decision first. If memories belong to their teller's side: in edit_story, delete_story and restore_version, refuse a memory unless app.role_for(me, teller) is not null (forbidden 'Only whoever told this memory can change it.'), and hide Edit/Delete in CoownerControls for a memory the viewer can't tell.",
  "fix_size": "S",
  "verify": {
   "method": "command",
   "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-03'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "confirms_if": "exit 1 with edit 'ok' and del 'ok'",
   "fixed_if": "exit 0 (both 'forbidden')"
  },
  "extra": {
   "class": "SPEC-QUESTION",
   "layer": "db",
   "canonical_us_id": "US-MEMORY-01",
   "test_id": "US-MEMORY-01",
   "repro": "/private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts (test R4-03)",
   "owner_decision": true,
   "probe_source": "// FN-R4 probes (audit-functionality round 4, 2026-12-13). Each test is\n// self-contained and FAILS while the bug it names exists.\nimport { readFileSync } from 'fs';\nimport { addHelper, draft, kind, signUp, tok } from './support/stack';\n\njest.setTimeout(120_000);\n\nconst STORY_SCREEN = 'src/app/story/[id]/index.tsx';\nconst ALONE_COPY = 'Only you, and whoever looks after your page, can see this now.';\n\nit(\"R4-03 someone in the original cannot rewrite or delete another person's memory\", async () => {\n  const alex = await signUp('Alex', 'r4c');\n  const robin = await signUp('Robin', 'r4c');\n  const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });\n  const original = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the boat.`, { title: 'Boat' }));\n  await alex.api.shareStory(original, robin.email);\n  const memory = await robin.api.createStory({ ...draft(robin.selfId, 'I held the rope.'), replyTo: original });\n  const edit = await kind(alex.api.editStory(memory, draft(robin.selfId, 'Robin never held anything.')));\n  const after = await robin.api.getStory(memory);\n  const del = await kind(alex.api.deleteStory(memory));\n  expect({ edit, del, tellerStillRobin: after.isDeleted ? null : after.tellerProfileId === robin.selfId }).toEqual({\n    edit: 'forbidden',\n    del: 'forbidden',\n    tellerStillRobin: true,\n  });\n});\n\n"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-04",
  "severity": 2,
  "gate_or_dimension": "G1.1",
  "scenario": [
   "T7"
  ],
  "user_story": [
   "US-DELETE-03",
   "US-DELETE-15"
  ],
  "route": "/story/[id]",
  "state": "deleted",
  "files": [
   "supabase/migrations/20261212060100_memory_fixes.sql:62-64",
   "supabase/migrations/20261126000000_rules_hardening.sql:400",
   "src/app/story/[id]/index.tsx:94-97"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4b.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-05'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "output_excerpt": "R4-05 Received {\"canPurge\": false, \"purge\": \"invalid\"} (exit=1)",
   "quoted_text": "if (select count(*) from app.story_involvement where story_id = p_story) > 2 then"
  },
  "observed": "A memory's story_involvement includes the original's people (set_story_people inserts them), so a reader's memory of a two-person story already has 3 involved profiles: Robin deletes his own memory and is told 'Stories with three or more people need a removal request. Coming soon.' (canPurge false, purge refused 'invalid'). Involvement also grows each time the original gains people, so it can never shrink back.",
  "expected": "US-DELETE-03 lets the people of a two-person story erase it; nothing records that a reader's own memory is locked by the original's people. The three-person rule (US-DELETE-15) is about people in the story, and a memory's 'people' were never chosen by its teller: SPEC-QUESTION.",
  "fix": "Owner decision. If a memory's teller may erase it: count only the memory's teller side plus profiles mentioned in it for is_memory rows (or skip inserting followed people into story_involvement for memories).",
  "fix_size": "S",
  "verify": {
   "method": "command",
   "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4b.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-05'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "confirms_if": "exit 1 with canPurge false, purge 'invalid'",
   "fixed_if": "exit 0"
  },
  "extra": {
   "class": "SPEC-QUESTION",
   "layer": "db",
   "canonical_us_id": "US-DELETE-15",
   "test_id": "US-DEL",
   "repro": "/private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4b.e2e.ts",
   "owner_decision": true,
   "probe_source": "// FN-R4-05 probe: the teller of a memory can never permanently delete it,\n// because the original's people count towards the 2-person purge limit.\n// FAILS while the bug exists.\nimport { draft, kind, signUp, tok } from './support/stack';\n\njest.setTimeout(120_000);\n\nit(\"R4-05 a memory's own teller can erase it once deleted\", async () => {\n  const alex = await signUp('Alex', 'r4e');\n  const robin = await signUp('Robin', 'r4e');\n  const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });\n  const original = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the boat.`, { title: 'Boat' }));\n  await alex.api.shareStory(original, robin.email);\n  const memory = await robin.api.createStory({ ...draft(robin.selfId, 'I held the rope.'), replyTo: original });\n  await robin.api.deleteStory(memory);\n  const seen = await robin.api.getStory(memory);\n  expect({ canPurge: seen.canPurge, purge: await kind(robin.api.purgeStory(memory)) }).toEqual({ canPurge: true, purge: 'ok' });\n});\n"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-05",
  "severity": 2,
  "gate_or_dimension": "D10",
  "scenario": [
   "T3"
  ],
  "user_story": [
   "US-MEMORY-02"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "src/api/hooks.ts:201-207",
   "supabase/migrations/20261212060100_memory_fixes.sql:75-93"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-04'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "output_excerpt": "R4-04: listMemories [] after unshare, [memory] after share (server part passes); then Expected pattern: /keys\\.story\\(storyId\\)/ (exit=1)",
   "quoted_text": "({ storyId }) => [keys.audience(storyId)],"
  },
  "observed": "Sharing now changes more than the audience: the memories_follow_audience trigger brings a re-shared reader's memory back under the story (probe: listMemories goes from [] to [memory]), but useShareStory invalidates only keys.audience, so the Memories list (['story', id, 'memories']) and the Home feed stay stale until a refetch.",
  "expected": "D10 / README routing: no stale cache after a mutation; hooks.ts comment says story changes refresh lists and the story.",
  "fix": "In useShareStory return [keys.audience(storyId), keys.story(storyId), keys.stories()] (as useUnshareStory already does, minus book).",
  "fix_size": "S",
  "verify": {
   "method": "command",
   "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts -t 'R4-04'; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
   "confirms_if": "exit 1 at the /keys\\.story\\(storyId\\)/ match",
   "fixed_if": "exit 0"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "api-client",
   "canonical_us_id": "US-MEMORY-02",
   "test_id": "US-SHARE",
   "repro": "/private/tmp/claude-501/s/263425467140/scratchpad/fnr4/zz-probe-r4.e2e.ts (test R4-04)",
   "probe_source": "// FN-R4 probes (audit-functionality round 4, 2026-12-13). Each test is\n// self-contained and FAILS while the bug it names exists.\nimport { readFileSync } from 'fs';\nimport { addHelper, draft, kind, signUp, tok } from './support/stack';\n\njest.setTimeout(120_000);\n\nconst STORY_SCREEN = 'src/app/story/[id]/index.tsx';\nconst ALONE_COPY = 'Only you, and whoever looks after your page, can see this now.';\n\nit('R4-04 sharing a story again brings its memories back for the people in it (cache keys)', async () => {\n  const alex = await signUp('Alex', 'r4d');\n  const robin = await signUp('Robin', 'r4d');\n  const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });\n  const original = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the boat.`, { title: 'Boat' }));\n  await alex.api.shareStory(original, robin.email);\n  const memory = await robin.api.createStory({ ...draft(robin.selfId, 'I held the rope.'), replyTo: original });\n  await alex.api.unshareStory(original, robin.selfId);\n  expect((await alex.api.listMemories(original)).map((m) => m.id)).toEqual([]);\n  await alex.api.shareStory(original, robin.email);\n  // The server brings the memory back on share (memories_follow_audience)...\n  expect((await alex.api.listMemories(original)).map((m) => m.id)).toEqual([memory]);\n  const hooks = readFileSync('src/api/hooks.ts', 'utf8');\n  const share = hooks.slice(hooks.indexOf('export function useShareStory'), hooks.indexOf('export function useUnshareStory'));\n  // Bug: only keys.audience is refreshed, so the original's Memories list and the feed stay stale.\n  expect(share).toMatch(/keys\\.story\\(storyId\\)/);\n});\n"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-06",
  "severity": 2,
  "gate_or_dimension": "D10",
  "scenario": [
   "T13"
  ],
  "user_story": [
   "US-MANAGE-08"
  ],
  "route": "/person/[id]",
  "state": "error",
  "files": [
   "src/app/person/[id]/index.tsx:328-337",
   "src/app/person/[id]/index.tsx:257"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [],
   "flow_steps": [],
   "command": "awk 'NR>=243 && NR<=375' 'src/app/person/[id]/index.tsx' | grep -c 'cancel.error'",
   "output_excerpt": "0",
   "quoted_text": "onPress={() => cancel.mutate({ offerId: h.id, profileId: profile.id })}"
  },
  "observed": "The Cancel button on a pending helper ask calls cancel.mutate with no onError, and AccessCard never renders cancel.error (0 matches in lines 243-375; it renders only the attempt() error). If the helper already said yes (cancel_offer answers 'This offer has ended.') or the network fails, nothing is shown and the 'Asked … · waiting for them to say yes' row stays.",
  "expected": "D10: every mutation has a visible error path; no swallowed errors.",
  "fix": "Route the cancel through attempt(() => cancel.mutateAsync(...)) like the other AccessCard actions, and invalidate the profile on error so an accepted ask disappears.",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "awk 'NR>=243 && NR<=375' 'src/app/person/[id]/index.tsx' | grep -cE 'cancel\\.error|attempt\\(\\(\\) => cancel'",
   "confirms_if": "0",
   "fixed_if": "1 or more"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "ui",
   "canonical_us_id": "US-MANAGE-08",
   "test_id": "US-MGR",
   "repro": "E0 code read; server message from 20261126020000_offers_and_requests.sql:174"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-07",
  "severity": 1,
  "gate_or_dimension": "D10",
  "scenario": [
   "T2"
  ],
  "user_story": [
   "US-CONSENT-01"
  ],
  "route": "/",
  "state": "populated",
  "files": [
   "src/ui/AboutYou.tsx:81",
   "src/ui/AboutYou.tsx:25-44",
   "src/api/supabase.ts:94"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [],
   "flow_steps": [],
   "command": "grep -nF \"useStories({ profileId: self\" src/ui/AboutYou.tsx; grep -n 'p_limit: p.limit ?? 20' src/api/supabase.ts",
   "output_excerpt": "81:  const stories = useStories(...); 94:        p_limit: p.limit ?? 20,",
   "quoted_text": "const stories = useStories({ profileId: self, sort: 'created', direction: 'desc' });"
  },
  "observed": "The 'About you' card looks only at the first page (20) of the person's own page, newest added first, and that page also holds every story they told themselves; someone who added 20 or more stories of their own after a story about them never sees the card for it, though it is within 14 days.",
  "expected": "ACT-05 / decision 2026-12-12: account holders hear about new stories about them through the About you card (last 14 days).",
  "fix": "Ask the server for what the card needs (list_stories with a 'not told by me, created in the last 14 days' filter, limit 1) or page until createdAt passes 14 days.",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -cF \"useStories({ profileId: self, sort: 'created', direction: 'desc' })\" src/ui/AboutYou.tsx",
   "confirms_if": "1",
   "fixed_if": "0"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "ui",
   "canonical_us_id": "US-CONSENT-01",
   "test_id": "",
   "repro": "E0 code read"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-08",
  "severity": 1,
  "gate_or_dimension": "G4.2",
  "scenario": [
   "T4"
  ],
  "user_story": [
   "US-INVITE-01"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "src/auth/pendingInvite.ts:16",
   "supabase/migrations/20261212060100_memory_fixes.sql:197-199"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [],
   "flow_steps": [],
   "command": "grep -nF 'I wrote down a story for you in Stories' src/auth/pendingInvite.ts; grep -nF \"if app.role_for(me, (app.latest_content(p_story)).teller_profile_id) is null then\" supabase/migrations/20261212060100_memory_fixes.sql",
   "output_excerpt": "16: inviteMessage ... 'I wrote down a story for you in Stories'; 197: create_story_invite allows anyone with a role on the teller profile",
   "quoted_text": "I wrote down a story for you in Stories"
  },
  "observed": "The share-sheet message always says 'I wrote down a story for you', but create_story_invite lets anyone on the teller's side make the link: a helper sharing a story Dad told (written down by Alex) sends a message claiming they wrote it.",
  "expected": "G4.2: what is sent matches what happened.",
  "fix": "Neutral wording that is true for every sender, e.g. 'Here's a story for you in Stories: <link>'.",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -cF 'I wrote down a story for you in Stories' src/auth/pendingInvite.ts",
   "confirms_if": "1",
   "fixed_if": "0"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "ui",
   "canonical_us_id": "US-INVITE-01",
   "test_id": "US-INVITE-01",
   "repro": "E0"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-09",
  "severity": 1,
  "gate_or_dimension": "D10",
  "scenario": [
   "T5"
  ],
  "user_story": [
   "US-PEOPLE-02"
  ],
  "route": "/people",
  "state": "populated",
  "files": [
   "src/app/(tabs)/people.tsx:109",
   "src/app/(tabs)/people.tsx:68-84"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [],
   "flow_steps": [],
   "command": "grep -nF '<Screen tab onRefresh={() => profiles.refetch()}>' 'src/app/(tabs)/people.tsx'",
   "output_excerpt": "109:    <Screen tab onRefresh={() => profiles.refetch()}>",
   "quoted_text": "<Screen tab onRefresh={() => profiles.refetch()}>"
  },
  "observed": "Pull to refresh on Search refetches only the people list; the story results (useSearchStories, staleTime 30 s) are not refreshed, so a story added or shared on another device does not appear in results after a pull.",
  "expected": "D10: refresh refreshes what the screen shows.",
  "fix": "onRefresh: refetch profiles and invalidate [...keys.stories(), 'search'].",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -cF '<Screen tab onRefresh={() => profiles.refetch()}>' 'src/app/(tabs)/people.tsx'",
   "confirms_if": "1",
   "fixed_if": "0"
  },
  "extra": {
   "class": "REAL-BUG",
   "layer": "ui",
   "canonical_us_id": "US-PEOPLE-02",
   "test_id": "US-SEARCH-01",
   "repro": "E0"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-10",
  "severity": 1,
  "gate_or_dimension": "G1.1",
  "scenario": [],
  "user_story": [
   "US-INVITE-01",
   "US-MEMORY-01"
  ],
  "route": "n/a",
  "state": "populated",
  "files": [
   "tests/e2e/coverage.md:22",
   "tests/e2e/timelines.e2e.ts:159"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": ".claude/skills/audit-functionality/trace.sh $SCRATCH/trace-r4; grep -E 'NOT-IN-COVERAGE|ORPHAN' $SCRATCH/trace-r4/matrix.tsv",
   "output_excerpt": "5 NOT-IN-COVERAGE (US-INVITE-01, US-INVITE-07, US-MANAGE-08, US-MEMORY-01, US-MEMORY-02), 1 ORPHAN (US-SEARCH-01); suite 149 pass / 18 todo vs coverage.md 130 / 20",
   "quoted_text": "| **Total** | | **130** | **20** |"
  },
  "observed": "coverage.md was not regenerated after the redesign and decision batches: its totals say 130 real / 20 todo while the suite has 149 / 18 (r4-base-e2e.log); trace.sh marks 5 Built IDs NOT-IN-COVERAGE and 1 ORPHAN (test ID US-SEARCH-01 has no catalogue heading; the closest is US-PEOPLE-02 or a new US-SEARCH story).",
  "expected": "Skill step 2: 0 orphans, totals match the suite, every Built story in coverage.md.",
  "fix": "Regenerate coverage.md from test names; rename US-SEARCH-01 to a catalogue ID (or add '#### US-SEARCH-01' to docs/user-stories.md); add a check that totals match.",
  "fix_size": "S",
  "verify": {
   "method": "command",
   "how": "d=$(mktemp -d); .claude/skills/audit-functionality/trace.sh $d >/dev/null; grep -cE 'NOT-IN-COVERAGE|ORPHAN' $d/matrix.tsv",
   "confirms_if": "6",
   "fixed_if": "0"
  },
  "extra": {
   "class": "GAP",
   "layer": "test",
   "canonical_us_id": "US-INVITE-01",
   "test_id": "US-SEARCH-01",
   "repro": "trace.sh"
  }
 },
 {
  "skill": "audit-functionality",
  "severity_raise": "none",
  "verdict": "UNVERIFIED",
  "id": "FN-R4-11",
  "severity": 1,
  "gate_or_dimension": "G1.1",
  "scenario": [
   "T3",
   "T4"
  ],
  "user_story": [
   "US-INVITE-01",
   "US-MEMORY-01",
   "US-CONSENT-03"
  ],
  "route": "/invite/[token]",
  "state": "populated",
  "files": [
   "src/app/invite/[token].tsx:16-36",
   "src/app/_layout.tsx:52-61",
   "e2e/flows/main.yaml"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [],
   "flow_steps": [],
   "command": "grep -rlE 'invite|add-memory|keep-off|about-you|search-field' e2e/flows | wc -l",
   "output_excerpt": "0",
   "quoted_text": "An invite link opened before signing up: accept it once the account is ready (ACT-02)."
  },
  "observed": "None of the round-4 features (invite route and pending-invite acceptance after sign-up, Add your memory, Keep off my page, About you, Search results) is driven by any Maestro flow (0 files match), and none is in the screens pack; they are covered only by RNTL and server tests, so the signed-out -> sign-in -> onboarding -> accepted-invite navigation has never run on a build.",
  "expected": "Skill L14 / README section 6: a Built path has a build-level flow; the evidence pack shows the states auditors judge.",
  "fix": "Add e2e/flows/invite.yaml (openLink stories://invite/<token> signed out, sign up, land on the story) and extend main.yaml with add-memory and keep-off-page; add the screens to npm run screens.",
  "fix_size": "M",
  "verify": {
   "method": "grep",
   "how": "grep -rlE 'invite|add-memory|keep-off|about-you|search-field' e2e/flows | wc -l",
   "confirms_if": "0",
   "fixed_if": "1 or more"
  },
  "extra": {
   "class": "GAP",
   "layer": "test",
   "canonical_us_id": "US-INVITE-01",
   "test_id": "US-INVITE-01/02/03",
   "repro": "grep"
  }
 }
]
```

Not filed (only one-line titles, below the 25 cap, by choice):
- `storyCount` (`app.profile_json`, `20261212020100_memorial_marker.sql:69`) counts memories and stories kept off the page, so NextStory's "fewest stories" pick (`src/ui/NextStory.tsx:93`) leans on them. Severity 0-1, no visible number (G3).
- The invite route on a network failure offers only "Go to Home" and no retry (`src/app/invite/[token].tsx:38-46`). The token isn't spent, and opening the link again works. Severity 1.

## 4. Leads refuted, or carried from earlier rounds

- L1-L4, L6-L9, L11-L13, L15: resolved or decided in rounds 1-3 (ledger `docs/audits/2026-12-12-stories-improve.md`; FN-04, FN-12, FN-16 and others). Re-read against this SHA and none has regressed: `offer_is_live` still requires continuous ownership (`20261212000200_offers_and_paging.sql:33-40`); `give_profile` still ends pending offers (`20261212050500_offers_for_roles.sql:88`); approving a request from someone who already has a role is refused (`20261212060200_consent_fixes.sql:87-88`).
- L5 (every permissions.md row has a server test): for the new functions, see Appendix B. Of 40 cells, 1 is "?".
- L10 (share hook invalidates only the audience): refuted in round 1. It **regressed** this round because `memories_follow_audience` (`20261212060100_memory_fixes.sql:92`) makes sharing change memories, and it is filed as FN-R4-05.
- L14 (routes reached only by openLink): this round's new routes and surfaces have no Maestro flow at all, not even by openLink (FN-R4-11).

## 5. Not assessed, and why

- Offline drill and composer text kept after a failed save (T12, US-OFFLINE-02): no simulator slot under the orchestrator.
- Exploratory charters (step 8): no simulator slot. The riskiest charters for a later sim slot: (1) open `stories://invite/<token>` signed out, sign up and onboard, then check you land on the story once and only once (`_layout.tsx:52-61` plus `invite/[token].tsx:23-36`); (2) a helper is removed while the memory they added is open on their device (FN-R4-02); (3) Keep off my page, then open the book from You.
- Everything in the evidence pack for this round's features: the pack predates them. Every judgement about them is E0 code or E1 API probe, never a screenshot.
- `npm run test:db`, `e2e:api`, `test:e2e` and Maestro were not re-run, by instruction. The baseline logs were reused.
- Offer expiry at plus and minus 1 second, and paging at 49, 50 and 51: unchanged since round 2 (the `list_stories` key change for undated stories is covered by `timelines.e2e.ts:117,181`). Not re-probed.
- One permission cell ("?" in Appendix B): accepting a link after its maker has lost the teller-side role. The code returns the neutral sentence (`20261212060100_memory_fixes.sql:224-226`). No test or probe.

## 6. Handoffs

- audit-fewest-taps: Home's search button opens Search without `?focus=1`, so the field doesn't take focus and the comment's promise isn't kept; one extra tap (`src/app/(tabs)/index.tsx:21`; `src/app/(tabs)/people.tsx:18`).
- audit-activation-loop: the invite is a `stories://` custom-scheme link (`src/auth/pendingInvite.ts:13`). On a phone without the app installed (the target recipient), tapping it does nothing, and nothing sends them to the App Store or TestFlight. This BROKEN/FRICTION edge, from invite to first read, belongs to the loop audit.
- audit-activation-loop: a memory shows in the Home feed and in a person's book as a standalone story with no "a memory of…" context (`src/ui/story.tsx` StoryCard; `src/app/person/[id]/book.tsx:35`). Whether that is the intended second-story path is a loop question.
- audit-visual-clarity: on a memory, "Delete permanently" is greyed with "Stories with three or more people need a removal request. Coming soon." under a memory the viewer wrote alone (`src/app/story/[id]/index.tsx:94-97`). The legibility of that disabled state is theirs; the rule itself is FN-R4-04.
- audit-enjoyability: the invite message's tone ("I wrote down a story for you in Stories") once FN-R4-08 makes it true (`src/auth/pendingInvite.ts:16`).

## 7. Proposals (E0, unscored)

- US-MEMORY-04: return a `memoryPeopleOnlyTeller` boolean (or the count of other people) from `get_story` for a memory, so the client never infers the audience from `replyTo` (FN-R4-01).
- US-INVITE-01: add `api.revoke_story_invite` and list a story's open links under "Who can see it". The decision of 2026-12-12 records this as a gap.
- US-MEMORY-06 / US-DELETE-15: one owner decision covering both who may change a memory's words (FN-R4-03) and who may erase it (FN-R4-04), recorded in docs/decisions.md and permissions.md.
- US-CONSENT-01: a server `api.about_me_recent()` (stories about my self profile, not told by me, last 14 days, limit 1) for the About you card (FN-R4-07).

## Appendix A. Traceability (non-MATCH rows only)

`trace.sh $SCRATCH/trace-r4`: catalogue IDs 260; test it/it.todo 167; coverage.md rows 151; 0 test files missing from the coverage.md table.

| ID | Mark | Note |
|---|---|---|
| US-INVITE-01 | NOT-IN-COVERAGE | `sharing.e2e.ts:203` |
| US-INVITE-07 | NOT-IN-COVERAGE | `sharing.e2e.ts:226,238` |
| US-MANAGE-08 | NOT-IN-COVERAGE | `access.e2e.ts:32,268` and 3 more |
| US-MEMORY-01 | NOT-IN-COVERAGE | `composing.e2e.ts:286,327,336` and 2 more |
| US-MEMORY-02 | NOT-IN-COVERAGE | `composing.e2e.ts:294,300,306,315` and 2 more |
| US-SEARCH-01 | ORPHAN | `timelines.e2e.ts:159`; no catalogue heading. Canonical candidate: US-PEOPLE-02, or a new US-SEARCH story |
| Totals | DRIFT | coverage.md 130/20 vs suite 149/18 (FN-R4-10) |

Marks: 82 MATCH, 8 CLIENT-ONLY, 11 TODO-GAP, 5 NOT-IN-COVERAGE, 1 ORPHAN, 154 UNTESTED (Planned and New included; not test gaps here).

## Appendix B. Permission matrix: this round's new or changed functions

✓ = a cited server test exercises it through the real api; P = a probe run this round; ? = untested.

| # | Function | Actor → expected | Result | Evidence |
|---|---|---|---|---|
| 1 | search_stories | reader → finds | ✓ | `timelines.e2e.ts:159` |
| 2 | search_stories | stranger → `[]` | ✓ | `timelines.e2e.ts:159`; `permissions.test.sql:455` |
| 3 | search_stories | not onboarded → forbidden | ✓ | `permissions.test.sql:458` |
| 4 | search_stories | signed out → refused | ✓ | `permissions.test.sql:461` |
| 5 | create_story_invite | owner on teller side → token | ✓ | `permissions.test.sql:559` |
| 6 | create_story_invite | manager of the teller → token | ✓ | `sharing.e2e.ts:243` |
| 7 | create_story_invite | co-owner not on teller side → forbidden | ✓ | `permissions.test.sql:585` |
| 8 | create_story_invite | stranger → not_found | ✓ | `permissions.test.sql:589` |
| 9 | create_story_invite | signed out → refused | ✓ | `permissions.test.sql:593` |
| 10 | create_story_invite | on a memory → invalid | ✓ | `composing.e2e.ts:315` |
| 11 | create_story_invite | deleted story → invalid | ✓ | `permissions.test.sql:567` |
| 12 | accept_story_invite | new account → reader | ✓ | `permissions.test.sql:603`; `sharing.e2e.ts:203` |
| 13 | accept_story_invite | already a viewer → id, link unused | ✓ | `permissions.test.sql:569` |
| 14 | accept_story_invite | signed out → refused | ✓ | `permissions.test.sql:594` |
| 15 | accept_story_invite | not onboarded → forbidden | ✓ | `permissions.test.sql:597` |
| 16 | accept_story_invite | used or made-up → one neutral answer | ✓ | `sharing.e2e.ts:226` |
| 17 | accept_story_invite | deleted story → neutral | ✓ | `sharing.e2e.ts:238` |
| 18 | accept_story_invite | maker lost teller-side role → neutral | ? | code only, `memory_fixes.sql:224-226` |
| 19 | list_connections | accepter sees inviter | ✓ | `sharing.e2e.ts:222`; `permissions.test.sql:608` |
| 20 | list_connections | inviter sees accepter | ✓ | `sharing.e2e.ts:223`; `permissions.test.sql:615` |
| 21 | list_connections | refused link connects no one | ✓ | `sharing.e2e.ts:235`; `permissions.test.sql:633` |
| 22 | keep_off_my_page | subject → allowed | ✓ | `timelines.e2e.ts:228` |
| 23 | keep_off_my_page | teller and others in it → forbidden | ✓ | `timelines.e2e.ts:228` |
| 24 | keep_off_my_page | stranger → same as missing | ✓ | `keep_off_my_page.test.sql:75-77` |
| 25 | add_memory | reader → allowed | ✓ | `composing.e2e.ts:286` |
| 26 | list_memories | original's people → see it | ✓ | `composing.e2e.ts:286` |
| 27 | list_memories / get_story | reader not in its people → not_found | ✓ | `composing.e2e.ts:300` |
| 28 | add_memory | stranger → same as missing | ✓ | `composing.e2e.ts:336` |
| 29 | add_memory | memory of a memory → re-rooted | ✓ | `composing.e2e.ts:327` |
| 30 | share_story | on a memory → invalid | ✓ | `composing.e2e.ts:306` |
| 31 | edit_story / delete_story | original's co-owner on a reader's memory → ? (allowed today) | P | FN-R4-03 |
| 32 | purge_story | memory teller on own deleted memory → refused today | P | FN-R4-04 |
| 33 | (people) | helper removed → memory should be teller-only | P (fails) | FN-R4-02 |
| 34 | share_story | re-share → memory returns (server OK, cache stale) | P | FN-R4-05 |
| 35 | grant_manager / respond_offer | helper accepts → manager | ✓ | `access.e2e.ts:32` |
| 36 | transfer_ownership | to a helper → waits for yes | ✓ | `access.e2e.ts:268` |
| 37 | respond_offer | anyone but the recipient → refused | ✓ | `handover.e2e.ts:149` |
| 38 | get_profile | refused hand-over and refused helper ask told separately | ✓ | `handover.e2e.ts:176`; `consent_fixes.test.sql:62-66` |
| 39 | respond_request | asker already helps → closed, not re-approved | ✓ | `handover.e2e.ts:217` |
| 40 | respond_request | "let them help" ends the owner's own ask | ✓ | `consent_fixes.test.sql:100-105` |

Totals: 40 cells. 35 ✓, 4 P, 1 ?. Existence leaks: 0.

## Appendix C. State machines (this round's)

```mermaid
stateDiagram-v2
  [*] --> WithOriginalsPeople: add_memory (✓ composing:286)
  WithOriginalsPeople --> WithOriginalsPeople: original's people change (✓ composing:294)
  WithOriginalsPeople --> TellerOnly: teller unshared or leaves (✓ memory_fixes.test.sql:148,175)
  TellerOnly --> WithOriginalsPeople: shared again (✓ memory_fixes.test.sql:167; cache stale FN-R4-05)
  WithOriginalsPeople --> WithOriginalsPeople: teller loses helper role (P, should be TellerOnly: FN-R4-02)
  WithOriginalsPeople --> Orphaned: original purged, keeps people (P, copy false: FN-R4-01)
  WithOriginalsPeople --> Edited: co-owner rewrites (P, open: FN-R4-03)
  WithOriginalsPeople --> Deleted: delete (P)
  Deleted --> Deleted: teller purge refused, involvement 3 (P: FN-R4-04)
  WithOriginalsPeople --> WithOriginalsPeople: teller changed only by teller side (✓ memory_fixes.test.sql:118)
```
Memory: 10 transitions, 10 exercised (5 by probe), 3 at odds with the decision or the copy.

```mermaid
stateDiagram-v2
  [*] --> Pending: grant_manager / transfer_ownership (✓ access:32,268)
  Pending --> Accepted: respond_offer yes (✓)
  Pending --> Declined: respond_offer no; told as lastHelperAnswer / lastOfferAnswer (✓ handover:176)
  Pending --> Cancelled: owner cancels (✓ API; UI error path missing: FN-R4-06)
  Pending --> Cancelled: asked again / hand-over accepted / request approved (✓ consent_fixes.test.sql:80,100)
  Pending --> Dead: sender stops being owner (offer_is_live, ✓ handover:80)
  Accepted --> [*]
```
Helper and hand-over offer: 7 transitions, 7 tested (suite), invalid "answer by someone else" ✓ (`handover.e2e.ts:149`).

```mermaid
stateDiagram-v2
  [*] --> Open: create_story_invite (✓)
  Open --> Used: accept by new account (✓)
  Open --> Open: accept by someone who can already see it (✓ link unused)
  Open --> Refused: expired / deleted story / memory / maker lost role (✓ / ✓ / ✓ / ?)
  Used --> Refused: second accept (✓ sharing:226)
```
Invite: 6 transitions, 5 tested, 1 "?". Keep-off: hide, show again, refused to others: 3 of 3 tested (`timelines.e2e.ts:228`).

## Appendix D. Screen states and claims (new surfaces)

| Surface | Loading | Empty | Error | Populated | Mutation errors |
|---|---|---|---|---|---|
| Memories under a story (`src/ui/Memories.tsx`) | hidden until loaded | renders nothing | `LoadError` :30 | cards | n/a |
| Search stories (`people.tsx:68-84`) | spinner :75 | "No stories match" :76-78 | `LoadError` :74 | cards | n/a; pull-to-refresh misses stories (FN-R4-09) |
| Invite route (`invite/[token].tsx`) | spinner :49-53 | n/a | EmptyState with the server sentence :38-47 | redirects to story | accept failure shown |
| About you (`AboutYou.tsx`) | hidden | hidden | hidden (Home's list shows errors) | card | dismiss is local; page-1 only (FN-R4-07) |
| Story: Keep off / Invite / Add memory (`story/[id]/index.tsx:312-356`) | n/a | n/a | n/a | buttons | `fail` Alert on keep-off and invite; memory save errors in composer |
| Person: helper asks (`person/[id]/index.tsx:328-337`) | n/a | n/a | n/a | rows | Cancel error swallowed (FN-R4-06) |

| Claim | Where | Mechanism | Verdict |
|---|---|---|---|
| "Only you, and whoever looks after your page, can see this now." | `story/[id]/index.tsx:196` | none: memory people may include others | **False** (FN-R4-01) |
| "Only the people in that story, and whoever looks after them, will see this. It can't be shared further." | `src/ui/Memories.tsx:18-19` | `memory_people_for` + `memories_are_not_shared` | True, except FN-R4-02 (server keeps others after the teller loses access) |
| "It stays everywhere else. It just won't be on your page, for you or anyone who views it." | `story/[id]/index.tsx:321` | `list_stories` p_profile filter, `memory_fixes.sql:297-299` | True |
| "One person can use it to read this story, after they make an account." | `story/[id]/index.tsx:351` | `accept_story_invite` one-use, onboarded only | True |
| "I wrote down a story for you in Stories" | `src/auth/pendingInvite.ts:16` | any teller-side member may send | Not always true (FN-R4-08) |
| "If you say yes, you can add and change stories about X. Y still looks after the page." | `src/ui/Waiting.tsx` offerMeaning | `respond_offer` manager branch | True |
| "Nothing changes until N says yes. … you won't be able to open this page unless they add you back." | `person/[id]/index.tsx:282` | `transfer_ownership` keep_sender false; `give_profile` | True |
| "We don't send them anything, so let them know." | `person/[id]/index.tsx` helpers caption; `give.tsx:58` | no outbound channel (`grep -rnE "pg_net\|functions\.invoke" supabase src` prints nothing new) | True |

# audit-functionality — 2026-12-12

- Date: 2026-12-12 · Git SHA: 4316cf5 · Branch: feat/quality-skills
- Mode: under `stories-improve`, fan-out (E0 + test runs + psql/jest probes on the e2e DB; no simulator slot)
- Evidence pack: `e2e/artifacts/screens/` generated 2026-12-12 00:49 at 4316cf5 (default 36, dark 36, large-text partial 5 + 2 failure shots)
- Highest evidence level reached: E1 (reused baseline suites; 3 jest probes against the e2e stack; 7 sign-ups used; screenshots 05, 19, 33, 36, 39)
- Coverage: 12/12 data screens read from code (E0), 5 screens cross-checked against the pack (E1); scenarios T1, T8, T10, T11, T12 (E0 only), T13 assessed; 4/4 state machines; 28/28 api functions in the matrix (cited or probed: 24, see Appendix B)
- Baseline reused (not re-run): `$SCRATCH/baseline.json`, `base-check.log`, `base-db.log`, `base-api.log`, `base-e2e.log` (`$SCRATCH` = `/private/tmp/claude-501/s/263425467140/scratchpad`). Probes and raw output: `$SCRATCH/fn/`.

## 1. Scorecard rows (section 9 format)

| Gate / dim | Result | Score (≤3) | Level | Evidence, and the line that decided it |
|---|---|---|---|---|
| G1.1 Server decides access | Pass (with SPEC-QUESTION FN-12) | – | E1 | Every UI guard (`canPurge`, `canShare`, `access === 'reader'`, `isOwner`) is re-checked server-side: `purge_story` count (rules_hardening.sql:399), `share_story` teller role (teller_names_and_readers.sql:305), `lock_story` reader deny (:73), `offer_profile` owner (offers_and_requests.sql:148). No client-only rule found. |
| G1.2 Audience statement never narrower | **Fail** | – | E1 | FN-01: "Only the people in this story can see it." while a manager of Dad reads it. |
| G1.3 Nothing reveals existence | Fail (known, recorded) | – | E1 | Hidden ids = missing ids on 10/10 compared refusals (probe `hidden`). Email existence still leaks via `share_story`, `grant_manager`, `transfer_ownership` — recorded as accepted for now in docs/decisions.md (2026-10-31, 2026-11-26); not filed. |
| G1.5 Widening is explicit | Pass | – | E0 | First story audience = people in it; sharing needs an explicit email + Share tap (story/[id]/index.tsx:189-203). |
| G1.8 No story text in notifications | Pass | – | E0 | No notification channel exists (grep pg_net/functions.invoke: 0 hits). |
| G4 Honest claims | **Fail** | – | E1 | FN-02 (answer under You), FN-03 (waiting for them to accept), FN-05 (wrong sharer), FN-06 ("Delete forever"). |
| D7 Archive durability cues | – | 2 | E1 | Book/PDF reachable from a person's page (19-book), but no copy/steward cue; book can print deleted content for 30 s (FN-10) and empty headings (FN-11). |
| D10 Error/empty/loading/offline | – | 2 | E0 | Main empty states exist with a next step (32-home-empty), but 7/12 data screens have no error branch; Home/Person spin forever on failure (FN-07, FN-08). Offline drill not run. |

## 2. Metrics

| Metric | Value | Target |
|---|---|---|
| Built stories by coverage verdict (77 Built IDs from user-stories §8) | by catalogue ID: covered-server 10 (13%), collision 13 (17%), untested-by-ID 54 (70%), todo 0. Behavioural coverage through provisional IDs is higher but not mappable without renaming (FN-13) | covered-server ≥ 80% |
| ID collisions / orphans | 22 of 33 MATCH rows are collisions; 105 orphan test IDs; 4 TODO-GAP | 0 / 0 |
| Permission cells | 8 × 28 = 224; evidenced 186 (cited test or probe), not located 38; failing 0; client-only 0 | 0 / 0 |
| Existence-leak cells (hidden ≠ missing) | 0 of 10 probed (cancel_offer, respond_offer, withdraw_request, respond_request, request_profile) + ISO-03/04 | 0 |
| State transitions tested (valid / invalid) | Story 7/7 valid, 5 invalid (DEL-02, VER-08, REM-01/02, SHARE-02); Offer 4/4 valid, 5 invalid (expired, after loss of ownership, twice, race accept-vs-cancel, other recipient) — 1 bug (FN-04); Request 4/4 valid, 3 invalid (non-owner, already-has-access FN-16, stranger); Ownership 3/3 valid (transfer, accept owner offer keep/not keep), 3 invalid (OWN-01, OWN-08, OWN-10) | ≥1 invalid per state: met |
| Suite health | check exit 0 (jest 20 pass); test:db exit 0 (42 pgTAP pass); e2e:api exit 0 (8 pass); test:e2e exit 0 (121 pass, 0 fail, 21 todo, 16.2 s); flake 0/0 | fail 0, flake 0 |
| Data screens with all four states | 5/12 (Story, Edit, History, Book, Ask) | 12 |
| Swallowed mutation errors | 1 (cancel offer, FN-09); 4 other `() => {}` sites render `.error` | 0 |
| Composer text kept after failed save | yes by code (StoryComposer keeps state, shows submitError, StoryComposer.tsx:126-137); offline drill not run | yes |
| Claims without a mechanism / audience narrower than truth | 3 (FN-02, FN-03, FN-05) / 2 call sites (FN-01) | 0 / 0 |
| Findings by class × severity | REAL-BUG: 4×2, 3×4, 2×5, 1×1; SPEC-QUESTION: 2×1, 1×1; GAP: 2×1, 1×3 | – |

## 3. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| FN-01 | 4 | G1.2 | T1 / US-AUD-07 | /story/[id] | src/app/story/[id]/index.tsx:164 | "Only the people in this story can see it." shown while a manager of Dad (not in the story) reads it | never narrower than truth (G1.2) | name owners/managers too; same for share hint :186 | grep + US-MGR-01 |
| FN-02 | 4 | G4.2 | T13 / US-NOTIF-02 | /ask/[id] | src/ui/Waiting.tsx:75 | "You’ll see their answer under You." but decided requests are filtered out | answer shown for the 30 days the API returns it | render decided myRequests | grep |
| FN-03 | 3 | G4.2 | T13 / US-CLAIM-06 | /person/[id] | src/app/person/[id]/index.tsx:280 | "waiting for them to accept"; nothing tells the recipient | say nothing is sent | reword | grep + no-channel grep |
| FN-04 | 3 | G1.1 | T13 / US-CLAIM-06 | /person/[id] | offers_and_requests.sql:128-130; rules_hardening.sql:251 | transfer leaves old offer pending; new owner sees it; it revives | transfer ends the offer | cancel in transfer/give_profile | jest probe (exit 1 now) |
| FN-05 | 3 | G4.2 | T8 / US-AUD-04 | /story/[id] | src/app/story/[id]/index.tsx:138 | "Alex shared this with you" when Bea shared | name the real sharer | return sharedByName | grep |
| FN-06 | 3 | G4.1 | T11 / US-DELETE-08 | /story/[id] | src/app/story/[id]/index.tsx:77 | "Delete forever" | no "forever" wording | "Delete permanently" | grep |
| FN-07 | 2 | D10 | T12 / US-OFFLINE-01 | / , /person/[id] | src/ui/story.tsx:107 | load failure = spinner forever | error + Try again | error prop on StoryList | grep |
| FN-08 | 2 | D10 | T12 / US-OFFLINE-01 | /people, /create, /you | src/app/(tabs)/people.tsx:65 | no error branch; blank no-results search | error + "No one matches" | add branches | grep |
| FN-09 | 2 | D10 | T13 / US-CLAIM-06 | /person/[id] | src/app/person/[id]/index.tsx:286 | Cancel offer `.catch(() => {})` | visible error | Alert/inline | grep |
| FN-10 | 2 | D7 | T10 / US-EXPORT-03 | /person/[id]/book | src/app/person/[id]/book.tsx:29 | ['book', id] never invalidated (staleTime 30 s) | invalidate on story/profile change | add to storyKeys | grep |
| FN-11 | 2 | D7 | T10 / US-EXPORT-03 | /person/[id]/book | src/domain/book.ts:43 | untitled story → `<h2></h2>`, label "In the book: " | readable heading | fallback heading | jest probe (exit 1 now) |
| FN-12 | 2 | G1.1 | T13 / US-CLAIM-06 | /person/[id] | src/app/person/[id]/index.tsx:193 | Make owner transfers with no acceptance | decision 1: offered, not pushed | owner decision | grep |
| FN-13 | 2 | G1.1 | – / US-AUTH-02 | n/a | tests/e2e/coverage.md:24 | 22/33 ID matches are collisions; 105 orphans | catalogue IDs on tests | rename + regenerate | trace.sh |
| FN-14 | 1 | G1.1 | – / US-CLAIM-06 | n/a | tests/e2e/coverage.md:20 | totals 111 vs 121; handover.e2e.ts missing | generated from tests | regenerate | grep |
| FN-15 | 1 | G4.2 | – / US-CLAIM-06 | n/a | docs/user-stories.md:2181 | §8 marks built features Planned; §7 stale | match HEAD | update docs | grep |
| FN-16 | 1 | D10 | T13 / US-MANAGE-01 | /you | offers_and_requests.sql:295 | approve when asker already has access: silent "approved" | clear result | close or refuse | grep + probe |
| FN-17 | 1 | D10 | T8 / US-HOME-01 | / | teller_names_and_readers.sql:179 | exactly-full page → "Load more" loads nothing | cursor only if more | limit+1 | grep |
| FN-18 | 1 | D10 | – / US-PEOPLE-01 | /people | e2e/flows/common/go.yaml:4 | tab bar never tapped in flows (openLink) | real-tap path | tap People tab | grep |

Further problems, not filed (lower than the 18 above or too small to stand alone):
- Book loop stops silently at `MAX_PAGES = 40` (2000 stories) with no notice (src/app/person/[id]/book.tsx:17).
- "Remove from my stories" uses `me.selfProfileId`; a reader whose access comes from a profile they manage (not their own) gets "It isn't shared with them." (src/app/story/[id]/index.tsx:146).
- `cancel_offer` succeeds on an expired offer (harmless; offers_and_requests.sql:174 checks status only).
- Give screen renders "Give  their profile" and an active form while the profile loads or is unavailable (src/app/person/[id]/give.tsx:20-26).

JSON (source of truth):

```json
[
  {
    "id": "FN-01",
    "skill": "audit-functionality",
    "severity": 4,
    "severity_raise": "none",
    "gate_or_dimension": "G1.2",
    "scenario": [
      "T1"
    ],
    "user_story": [
      "US-AUD-07",
      "US-AUD-01"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:164",
      "src/app/story/[id]/index.tsx:186",
      "supabase/migrations/20261126010000_teller_names_and_readers.sql:37-47"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/36-story-just-saved.png#region=48,900,1140,1060"
      ],
      "flow_steps": [],
      "command": "probe $SCRATCH/fn/probe-explore.e2e.ts test 'L12 audience sentence vs managers' (copied to tests/e2e/zz-probe-fn.e2e.ts, run, deleted)",
      "output_excerpt": "\"L12\": {\"audience\": [], \"beaSees\": true, \"beaAccess\": \"coowner\", \"beaSelfInStory\": false}",
      "quoted_text": "Only the people in this story can see it."
    },
    "observed": "With an empty audience the story screen says only the people in the story can see it, yet Bea, who manages Dad but is not in the story, read it via getStory (access 'coowner'); in the seed, screen 36 shows this sentence on Alex's story about Dad, which Sam (manager of Dad) can read. The share hint 'They can read it, but not change or delete it.' likewise omits that managers of the reader's own profile also read it (story_access reader branch joins profile_access on the audience profile).",
    "expected": "G1.2: any statement of who can see something is never narrower than the truth and includes people who look after a profile (US-AUD-07).",
    "fix": "Name the real audience: e.g. 'The people in this story and whoever looks after them (Sam) can see it.' — build the list from the involved profiles' owners/managers (a small api.story_viewers or an extra field in story_audience); same for the share hint. Also render audience.error instead of falling back to the sentence when the audience query fails (members = audience.data ?? [] at :160).",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"Only the people in this story can see it.\" \"src/app/story/[id]/index.tsx\"; grep -n \"US-MGR-01\" tests/e2e/access.e2e.ts",
      "confirms_if": "the sentence is printed at :164 (and US-MGR-01 proves a manager sees the profile's stories)",
      "fixed_if": "the first grep prints nothing, or the sentence is replaced by one that names owners/managers of the people in the story"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-AUD-07",
      "test_id": "US-MGR-01",
      "repro": "$SCRATCH/fn/probe-explore.e2e.ts (L12)"
    }
  },
  {
    "id": "FN-02",
    "skill": "audit-functionality",
    "severity": 4,
    "severity_raise": "none",
    "gate_or_dimension": "G4.2",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-NOTIF-02"
    ],
    "route": "/ask/[id]",
    "state": "populated",
    "files": [
      "src/app/ask/[id].tsx:36",
      "src/ui/Waiting.tsx:75"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/05-ask-sent.png#region=48,1010,900,1070"
      ],
      "flow_steps": [],
      "command": "probe $SCRATCH/fn/probe-explore.e2e.ts test 'request decided: is the answer visible to the asker'",
      "output_excerpt": "\"requestDeclined\": {\"myRequests\": [{\"kind\": \"manage\", \"status\": \"declined\"}], \"pendingOnly\": []}",
      "quoted_text": "see their answer under You."
    },
    "observed": "After asking, the screen promises the answer will appear under You, but WaitingList keeps only myRequests with status 'pending'; a declined request (returned by api.waiting with status 'declined') is filtered out, so the asker never sees the answer.",
    "expected": "G4.2: what the screen says matches what is built. The 30-day decided requests that api.waiting returns (offers_and_requests.sql:342) should be shown, or the copy must not promise an answer.",
    "fix": "Render decided myRequests in WaitingList ('June's owner said no' / 'You now help look after June') for the 30 days the API already returns them; keep the copy.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"see their answer under You.\" \"src/app/ask/[id].tsx\" && grep -nF \"const mine = w?.myRequests.filter((r) => r.status === 'pending') ?? [];\" src/ui/Waiting.tsx",
      "confirms_if": "both greps print a line (exit 0)",
      "fixed_if": "exit non-zero because WaitingList no longer drops decided requests, or the promise is removed"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-NOTIF-02",
      "test_id": "US-REQ-03",
      "repro": "$SCRATCH/fn/probe-explore.e2e.ts (requestDeclined)"
    }
  },
  {
    "id": "FN-03",
    "skill": "audit-functionality",
    "severity": 3,
    "severity_raise": "non-consenting",
    "gate_or_dimension": "G4.2",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-CLAIM-06"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:280",
      "supabase/migrations/20261126020000_offers_and_requests.sql:310-323"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/39-offer-pending.png#region=48,1910,1140,2180"
      ],
      "flow_steps": [],
      "command": "grep -rnE \"pg_net|net\\.http|functions\\.invoke|sendEmail\" supabase src; ls supabase/templates",
      "output_excerpt": "(no matches) / code.html",
      "quoted_text": "waiting for them to accept"
    },
    "observed": "The owner's profile page says the offer is 'waiting for them to accept', but nothing tells the recipient: no outbound channel exists (0 grep hits, only the sign-in code template); the recipient learns of it only if they open Stories signed in with that exact email (api.waiting).",
    "expected": "G4.2: a promise with no mechanism is not shown. Decisions 2026-11-26 list 'notifications outside the app' as not yet built; the copy should say so (e.g. 'They will see it when they sign in to Stories with this email. We don't send them anything yet.').",
    "fix": "Change the line to state that nothing is sent and that the owner must tell them; optionally add a share-sheet 'Tell them' with a fixed message (no server email).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"waiting for them to accept\" \"src/app/person/[id]/index.tsx\" && ! grep -rqE \"pg_net|net\\.http|functions\\.invoke|sendEmail\" supabase src",
      "confirms_if": "exit 0 (claim present, no outbound mechanism)",
      "fixed_if": "exit non-zero"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-CLAIM-06",
      "test_id": "US-OFFER-03",
      "repro": "grep only"
    }
  },
  {
    "id": "FN-04",
    "skill": "audit-functionality",
    "severity": 3,
    "severity_raise": "none",
    "gate_or_dimension": "G1.1",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-CLAIM-01",
      "US-CLAIM-06"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "supabase/migrations/20261126020000_offers_and_requests.sql:128-130",
      "supabase/migrations/20261126000000_rules_hardening.sql:251",
      "supabase/migrations/20261126020000_offers_and_requests.sql:366"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "cp $SCRATCH/fn/probe-stale-offer.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
      "output_excerpt": "Expected: \"cancelled\" Received: \"pending\"; explore probe: L1.beaPendingOffer.id == alexOfferId; L1b.coleAccept \"ok\", coleRole \"owner\"",
      "quoted_text": "update app.profile_offers set status = 'cancelled', decided_at = now() where id = o.id;"
    },
    "observed": "After Alex offers Grandma to Cole and then transfers Grandma to Bea, the offer stays 'pending' (the cancel at :129 is rolled back by the raise at :130, and transfer_ownership never touches offers); Bea's profile page shows Alex's offer as her own 'waiting for them to accept'; if ownership later returns to Alex, Cole can accept the offer he was told had ended and becomes owner.",
    "expected": "Offer state machine: any change of owner ends the profile's pending offer (status 'cancelled', audited); get_profile.pendingOffer shows only an offer the caller sent; an offer reported as ended can never be accepted.",
    "fix": "In transfer_ownership and app.give_profile, cancel the profile's pending offer before moving ownership; in live_offer_for_me, return a 'stale' flag instead of updating then raising (or do the cancel in a separate statement the caller commits); filter pendingOffer by from_account = me.",
    "fix_size": "S",
    "verify": {
      "method": "command",
      "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fn/probe-stale-offer.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
      "confirms_if": "exit 1 with 'Expected: \"cancelled\" Received: \"pending\"'",
      "fixed_if": "exit 0"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "db",
      "canonical_us_id": "US-CLAIM-06",
      "test_id": "US-OFFER-03",
      "repro": "$SCRATCH/fn/probe-stale-offer.e2e.ts (3 sign-ups)",
      "probe_source": "import { execFileSync } from 'node:child_process';\nimport { signUp } from './support/stack';\nconst psql = (sql: string) => execFileSync('docker', ['exec', 'supabase_db_stories_e2e', 'psql', '-U', 'postgres', '-AtX', '-c', sql], { encoding: 'utf8' }).trim();\nit('transfer ends the pending offer; new owner never sees it; it cannot revive', async () => {\n  const alex = await signUp('Alex', 'fnstale'); const bea = await signUp('Bea', 'fnstale'); const cole = await signUp('Cole', 'fnstale');\n  const gran = await alex.api.createProfile({ name: 'June Stale' });\n  const offer = await alex.api.offerProfile(gran, cole.email, 'owner', true);\n  await alex.api.transferOwnership(gran, { accountId: bea.accountId });\n  expect(psql(`select status from app.profile_offers where id='${offer.id}'`)).toBe('cancelled');\n  expect((await bea.api.getProfile(gran)).pendingOffer).toBeNull();\n  await bea.api.transferOwnership(gran, { accountId: alex.accountId });\n  expect((await cole.api.waiting()).offers.map((o) => o.id)).not.toContain(offer.id);\n});\n",
      "merges_leads": [
        "L1",
        "L2"
      ]
    }
  },
  {
    "id": "FN-05",
    "skill": "audit-functionality",
    "severity": 3,
    "severity_raise": "none",
    "gate_or_dimension": "G4.2",
    "scenario": [
      "T8"
    ],
    "user_story": [
      "US-AUD-04",
      "US-HOME-07"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:138",
      "supabase/migrations/20261126010000_teller_names_and_readers.sql:313"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "probe $SCRATCH/fn/probe-explore.e2e.ts test 'sharer attribution on reader note'",
      "output_excerpt": "\"sharer\": {\"readerAccess\": \"reader\", \"createdByName\": \"Alex\", \"audit\": [[\"story.created\",\"alex\"],[\"story.shared\",\"bea\"]]}",
      "quoted_text": "shared this with you. You can read it; only the people in it can change it."
    },
    "observed": "The reader note names the story's creator as the sharer: Bea (manager of Dad) shared Alex's story with Cole, the audit row says story.shared by Bea, but Cole's screen reads 'Alex shared this with you.'; story_json has no sharer field (story_audience.added_by is never returned). The same sentence also says only the people in it can change it, while their owners/managers can.",
    "expected": "On-screen claims are true (G4.2): the sentence names the account in story_audience.added_by, or does not name anyone.",
    "fix": "Return sharedByName (account_name of story_audience.added_by for the viewer's audience row) from story_json for readers and use it; reword 'only the people in it' to 'only the people in it and those who look after them'.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"{story.createdByName ?? 'Someone'} shared this with you\" \"src/app/story/[id]/index.tsx\" && ! grep -rqn \"sharedBy\" src supabase",
      "confirms_if": "exit 0 (creator used as sharer, no sharer field anywhere)",
      "fixed_if": "exit non-zero"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "db",
      "canonical_us_id": "US-AUD-04",
      "test_id": "US-SHARE-01",
      "repro": "$SCRATCH/fn/probe-explore.e2e.ts (sharer)"
    }
  },
  {
    "id": "FN-06",
    "skill": "audit-functionality",
    "severity": 3,
    "severity_raise": "none",
    "gate_or_dimension": "G4.1",
    "scenario": [
      "T11"
    ],
    "user_story": [
      "US-DELETE-08",
      "US-DELETE-09"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:77",
      "supabase/migrations/20261126000000_rules_hardening.sql:392-404"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "grep -nF \"text: 'Delete forever',\" \"src/app/story/[id]/index.tsx\"; probe purge: versionsLeft 0",
      "output_excerpt": "77:              text: 'Delete forever',",
      "quoted_text": "text: 'Delete forever',"
    },
    "observed": "The permanent-delete confirm button reads 'Delete forever'; purge_story erases every version at once (probe: 0 versions left) with no 30-day window (decision 8, US-DELETE-09 Planned) and no statement about backup retention, which docs/decisions.md lists as still open.",
    "expected": "G4.1: no 'forever' wording about storage; G4.2/US-DELETE-08: say what is built (erased now for everyone in Stories; backup retention not yet stated).",
    "fix": "Label 'Delete permanently' (matches the title); body: 'This erases the story and every version for everyone in Stories, now.' Leave backup wording to the owner decision.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rnF \"forever\" src/app src/ui",
      "confirms_if": "prints src/app/story/[id]/index.tsx:77",
      "fixed_if": "prints nothing"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-DELETE-08",
      "test_id": "US-DEL-04",
      "repro": "grep"
    }
  },
  {
    "id": "FN-07",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D10",
    "scenario": [
      "T12"
    ],
    "user_story": [
      "US-OFFLINE-01",
      "US-HOME-01"
    ],
    "route": "/",
    "state": "error",
    "files": [
      "src/ui/story.tsx:107",
      "src/app/(tabs)/index.tsx:26",
      "src/app/person/[id]/index.tsx:103"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "flow_steps": [],
      "command": "grep -c error src/ui/story.tsx",
      "output_excerpt": "0",
      "quoted_text": "if (!pages) return <ActivityIndicator />;"
    },
    "observed": "StoryList takes no error prop (0 mentions of 'error' in src/ui/story.tsx): when the first page fails, useInfiniteQuery has no pages and Home and a person's page show a spinner indefinitely; a failed 'Load more' shows nothing.",
    "expected": "D10 anchor 3 and US-OFFLINE-01: a network failure says so, with one next step (Try again).",
    "fix": "Add error and refetch props to StoryList; render 'Couldn't load stories. Check your connection.' with a Try again button; pass stories.error from Home and Person.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"if (!pages) return <ActivityIndicator />;\" src/ui/story.tsx && ! grep -q \"error\" src/ui/story.tsx",
      "confirms_if": "exit 0",
      "fixed_if": "exit non-zero (StoryList handles an error)"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-OFFLINE-01",
      "test_id": "",
      "repro": "offline drill not run (no simulator slot)"
    }
  },
  {
    "id": "FN-08",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D10",
    "scenario": [
      "T12"
    ],
    "user_story": [
      "US-OFFLINE-01",
      "US-PEOPLE-02"
    ],
    "route": "/people",
    "state": "error",
    "files": [
      "src/app/(tabs)/people.tsx:65",
      "src/app/(tabs)/create.tsx:17",
      "src/app/(tabs)/you.tsx:14",
      "src/ui/Waiting.tsx:76"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/33-people-empty.png"
      ],
      "flow_steps": [],
      "command": "grep -c error \"src/app/(tabs)/people.tsx\" \"src/app/(tabs)/create.tsx\" \"src/app/(tabs)/you.tsx\" src/ui/Waiting.tsx",
      "output_excerpt": "0 / 0 / 0 / 0",
      "quoted_text": "{profiles.data && profiles.data.length <= 1 && !q ? ("
    },
    "observed": "None of the useProfiles/useWaiting consumers renders an error (0 'error' mentions in 4 files): People shows only Add and Search when the list fails, and a search with no matches shows a blank area because the empty state is gated on !q; Create shows a spinner forever (if (!profiles.data)); You shows '0 you own · 0 you help with'; WaitingList returns null, hiding offers.",
    "expected": "D10: refused/no-connection states exist with one next step; a no-results search says 'Nobody called X' (separate from the empty list).",
    "fix": "Add an error branch with Try again to People, Create and You; show 'No one matches' when q is set and the filter is empty; let WaitingList show a one-line error.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "for f in \"src/app/(tabs)/people.tsx\" \"src/app/(tabs)/create.tsx\" \"src/app/(tabs)/you.tsx\" src/ui/Waiting.tsx; do grep -q error \"$f\" && exit 1; done; exit 0",
      "confirms_if": "exit 0 (no file handles an error)",
      "fixed_if": "exit 1 after each screen renders its error (re-run per file)"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-OFFLINE-01",
      "test_id": "",
      "repro": "E0 reading; lead L8"
    }
  },
  {
    "id": "FN-09",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D10",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-CLAIM-06"
    ],
    "route": "/person/[id]",
    "state": "error",
    "files": [
      "src/app/person/[id]/index.tsx:286"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/39-offer-pending.png#region=440,2220,740,2290"
      ],
      "flow_steps": [],
      "command": "grep -n \"cancel.error\" \"src/app/person/[id]/index.tsx\"",
      "output_excerpt": "(no output)",
      "quoted_text": "onPress={() => cancel.mutateAsync({ offerId: offer.id, profileId: profile.id }).catch(() => {})}"
    },
    "observed": "'Cancel offer' swallows failure with .catch(() => {}) and cancel.error is rendered nowhere: offline, the tap does nothing and the offer card stays, so the owner may believe it was cancelled while it remains acceptable for up to 14 days.",
    "expected": "D10: no swallowed errors; every mutation has a visible error path (Alert or inline text), like the other mutations on the page (attempt/setError at :156).",
    "fix": "Use the page's fail Alert or render cancel.error under the button.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"profileId: profile.id }).catch(() => {})\" \"src/app/person/[id]/index.tsx\" && ! grep -q \"cancel.error\" \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "exit 0",
      "fixed_if": "exit non-zero"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-CLAIM-06",
      "test_id": "",
      "repro": "lead L7"
    }
  },
  {
    "id": "FN-10",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D7",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-EXPORT-03"
    ],
    "route": "/person/[id]/book",
    "state": "populated",
    "files": [
      "src/app/person/[id]/book.tsx:29",
      "src/api/hooks.ts:72-77",
      "src/app/_layout.tsx:21"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/19-book.png"
      ],
      "flow_steps": [],
      "command": "grep -n \"'book'\" src/api/hooks.ts; grep -n staleTime src/app/_layout.tsx",
      "output_excerpt": "(no output) / 21:        staleTime: 30_000,",
      "quoted_text": "queryKey: ['book', id],"
    },
    "observed": "The book's query key ['book', id] is invalidated by no mutation (storyKeys and profileKeys omit it) and queries stay fresh for 30 s, so a story deleted, edited or renamed within 30 s of opening the book still appears in the list and in the PDF with its old (or deleted) content.",
    "expected": "Cache freshness after mutations (checklist C): every query whose data a mutation changes is invalidated; a deleted story's words never reach an export (decision 8).",
    "fix": "Add ['book'] to storyKeys() and profileKeys() in hooks.ts (prefix match), or move the book query into hooks.ts as keys.book(id).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "! grep -q \"'book'\" src/api/hooks.ts && grep -nF \"queryKey: ['book', id],\" \"src/app/person/[id]/book.tsx\"",
      "confirms_if": "exit 0",
      "fixed_if": "exit non-zero (hooks.ts invalidates the book key)"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "api-client",
      "canonical_us_id": "US-EXPORT-03",
      "test_id": "",
      "repro": "E0; E1 check (delete, reopen book within 30 s) needs the simulator"
    }
  },
  {
    "id": "FN-11",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D7",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-EXPORT-03"
    ],
    "route": "/person/[id]/book",
    "state": "populated",
    "files": [
      "src/domain/book.ts:43",
      "src/app/person/[id]/book.tsx:103"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "cp $SCRATCH/fn/probe-book.e2e.ts tests/e2e/zz-probe-book.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-probe-book.e2e.ts; rm tests/e2e/zz-probe-book.e2e.ts",
      "output_excerpt": "Expected substring: not \"<h2></h2>\" ... Tests: 1 failed, 1 total",
      "quoted_text": "<section class=\"story\"><h2>${escapeHtml(s.title)}</h2>"
    },
    "observed": "Titles are optional, but an untitled story prints an empty <h2></h2> in the PDF, an empty line ' · 2003' in the book's list, and the VoiceOver label 'In the book: ' with nothing after it.",
    "expected": "D7: the export reads correctly without Stories (US-EXPORT-02/-03); untitled stories get a heading (first words of the story or the date).",
    "fix": "In bookHtml and book.tsx, fall back to the date or the first line of the body when title is empty; omit the empty <h2>.",
    "fix_size": "S",
    "verify": {
      "method": "command",
      "how": "cp /private/tmp/claude-501/s/263425467140/scratchpad/fn/probe-book.e2e.ts tests/e2e/zz-verify.e2e.ts && npx jest -c jest.e2e.config.js tests/e2e/zz-verify.e2e.ts; s=$?; rm tests/e2e/zz-verify.e2e.ts; exit $s",
      "confirms_if": "exit 1, 'Expected substring: not \"<h2></h2>\"'",
      "fixed_if": "exit 0"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "ui",
      "canonical_us_id": "US-EXPORT-03",
      "test_id": "",
      "repro": "$SCRATCH/fn/probe-book.e2e.ts",
      "probe_source": "import { bookHtml } from '@/domain/book';\nit('book: untitled story gets no empty <h2>', () => {\n  const html = bookHtml({ title: 'Walter', stories: [{ title: '', body: 'Fished.', occurred: { from: { year: 2003 } }, tellerName: 'Dad' }] as never });\n  expect(html).not.toContain('<h2></h2>');\n});\n"
    }
  },
  {
    "id": "FN-12",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "G1.1",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-CLAIM-06",
      "US-MANAGE-08"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:193",
      "supabase/migrations/20261126000000_rules_hardening.sql:235-255",
      "supabase/migrations/20261031000100_api.sql:152-163"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "probe L1: alex.api.transferOwnership(gran, { accountId: bea.accountId }) succeeds with no action by Bea; tests/e2e/access.e2e.ts US-OWN-09 is still it.todo",
      "output_excerpt": "audit: profile.created, profile.offered, ownership.transferred",
      "quoted_text": "label=\"Make owner\""
    },
    "observed": "'Make owner' (and api.transfer_ownership, api.grant_manager) moves ownership or adds a manager immediately with no acceptance by the recipient, while decision 1 (2026-11-25) and the offers built on 2026-11-26 make ownership an offer the recipient accepts.",
    "expected": "Decision 1 / US-CLAIM-06 / US-MANAGE-08: access is offered, not pushed; or an owner decision that direct transfer to an existing manager is acceptable, recorded in docs/decisions.md.",
    "fix": "Owner decision first. If offers are the rule, route 'Make owner' through offer_profile(kind 'owner') to the manager's email and restrict transfer_ownership to that path.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'label=\"Make owner\"' \"src/app/person/[id]/index.tsx\" && grep -n \"it.todo('US-OWN-09\" tests/e2e/access.e2e.ts",
      "confirms_if": "both print a line",
      "fixed_if": "Make owner sends an offer (or a decision records direct transfer as accepted) and US-OWN-09 is a real test"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "SPEC-QUESTION",
      "layer": "db",
      "canonical_us_id": "US-CLAIM-06",
      "test_id": "US-OWN-09",
      "repro": "existing todo",
      "owner_decision": true
    }
  },
  {
    "id": "FN-13",
    "skill": "audit-functionality",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "G1.1",
    "scenario": [],
    "user_story": [
      "US-AUTH-02"
    ],
    "route": "n/a",
    "state": "populated",
    "files": [
      "tests/e2e/coverage.md:24",
      "docs/user-stories.md:121",
      "tests/e2e/auth.e2e.ts:25"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "flow_steps": [],
      "command": ".claude/skills/audit-functionality/trace.sh $SCRATCH/fn/trace",
      "output_excerpt": "33 MATCH, 105 ORPHAN, 4 TODO-GAP, 223 UNTESTED; by hand 22 of the 33 MATCH rows test different behaviour from the catalogue heading",
      "quoted_text": "| US-AUTH-02 | a wrong code is refused and signs nobody in"
    },
    "observed": "Test names still carry provisional IDs: 105 test IDs are not catalogue headings, and 22 of 33 IDs that do match name a different behaviour (US-AUTH-02 'wrong code refused' vs catalogue 'Onboarding creates my account and my own profile together'; also AUTH-03..08, DATE-02..07, GHOST-02/05/06, MENTION-01/03/04/05, PEOPLE-02, SELF-03, A11Y-01). Only 10 of 77 Built catalogue IDs carry a test that matches them.",
    "expected": "Every Built catalogue story has a server test carrying its catalogue ID; 0 collisions, 0 orphans (Measurements; decisions 2026-11-25 'IDs are reconciled with it afterwards').",
    "fix": "Rename tests to catalogue IDs (keep the provisional ID in the name suffix for one release); regenerate coverage.md from test names.",
    "fix_size": "M",
    "verify": {
      "method": "command",
      "how": ".claude/skills/audit-functionality/trace.sh /tmp/fn-trace | grep -E \"ORPHAN\"; grep -nF \"| US-AUTH-02 | a wrong code is refused\" tests/e2e/coverage.md",
      "confirms_if": "ORPHAN count > 0 and the collision row is printed",
      "fixed_if": "0 ORPHAN and no collision row"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "GAP",
      "layer": "test",
      "canonical_us_id": "US-AUTH-02",
      "test_id": "US-AUTH-02",
      "repro": "trace.sh",
      "merges_leads": [
        "L15"
      ]
    }
  },
  {
    "id": "FN-14",
    "skill": "audit-functionality",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "G1.1",
    "scenario": [],
    "user_story": [
      "US-CLAIM-06"
    ],
    "route": "n/a",
    "state": "populated",
    "files": [
      "tests/e2e/coverage.md:20",
      "tests/e2e/handover.e2e.ts:10",
      "tests/e2e/access.e2e.ts:198"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "grep -c handover tests/e2e/coverage.md; grep -cE '^\\s*it(\\.todo)?\\(' tests/e2e/*.e2e.ts; tail -4 $SCRATCH/base-e2e.log",
      "output_excerpt": "0; 142 entries; Tests: 21 todo, 121 passed, 142 total",
      "quoted_text": "| **Total** | | **111** | **21** |"
    },
    "observed": "coverage.md says 111 real + 21 todo while the suite runs 121 real + 21 todo; handover.e2e.ts (US-OFFER-01..06, US-REQ-01..04, 10 tests) has no rows; todos US-OWN-07 and US-OWN-09 describe gaps the 2026-11-26 offers partly closed; row text drifted (coverage.md:28 'needs a display name and a full name' vs test 'a separate full name is optional').",
    "expected": "coverage.md is generated from test names and matches them (its own header, line 7).",
    "fix": "Regenerate coverage.md from the test files; add handover rows; reword or convert US-OWN-07/-09.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"| **Total** | | **111** | **21** |\" tests/e2e/coverage.md && ! grep -q handover tests/e2e/coverage.md",
      "confirms_if": "exit 0",
      "fixed_if": "exit non-zero"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "GAP",
      "layer": "test",
      "canonical_us_id": "US-CLAIM-06",
      "test_id": "US-OFFER-01",
      "repro": "grep"
    }
  },
  {
    "id": "FN-15",
    "skill": "audit-functionality",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "G4.2",
    "scenario": [],
    "user_story": [
      "US-CLAIM-06"
    ],
    "route": "n/a",
    "state": "populated",
    "files": [
      "docs/user-stories.md:2181",
      "docs/user-stories.md:2125"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "flow_steps": [],
      "command": "grep -nF \"| F23 |\" docs/user-stories.md",
      "output_excerpt": "2181:| F23 | Access offers must be accepted; identical response for any email | D25 item 1 | Planned |",
      "quoted_text": "| F23 | Access offers must be accepted; identical response for any email | D25 item 1 | Planned |"
    },
    "observed": "The catalogue's section 8 marks F23 (offers), F24/F25 (claim, self profile), F26 (restore checked), F29 (server withholds deleted content) as Planned though they are built (migrations 20261126000000/20000), and section 7 still lists items 3, 5, 6, 11 and 17-18 that the 2026-11-26 hardening fixed; the 'Built' set used for coverage is therefore wrong.",
    "expected": "Section 8 State and section 7 reflect the code at HEAD, so Built-story coverage can be computed.",
    "fix": "Update section 8 State per feature and mark fixed section 7 rows with the migration that fixed them.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"| F23 | Access offers must be accepted; identical response for any email | D25 item 1 | Planned |\" docs/user-stories.md",
      "confirms_if": "prints line 2181",
      "fixed_if": "prints nothing"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "GAP",
      "layer": "test",
      "canonical_us_id": "US-CLAIM-06",
      "test_id": "",
      "repro": "grep"
    }
  },
  {
    "id": "FN-16",
    "skill": "audit-functionality",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "D10",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-MANAGE-01"
    ],
    "route": "/you",
    "state": "populated",
    "files": [
      "supabase/migrations/20261126020000_offers_and_requests.sql:295"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "probe $SCRATCH/fn/probe-explore.e2e.ts test 'L4 approve when requester already has access'",
      "output_excerpt": "\"L4\": {\"respond\": null, \"status\": \"approved\", \"grants\": 1}",
      "quoted_text": "elsif app.role_for(r.from_account, r.profile_id) is null then"
    },
    "observed": "If the asker gained access after asking (owner added them directly), approving their request returns success and marks it 'approved' with no grant (1 access.granted row in total); the owner is not told it was already done. No harm to access.",
    "expected": "A clear result (e.g. invalid 'They already help look after them.' and the request closed), per lead L4.",
    "fix": "In respond_request, when the asker already has a role, close the request as approved and return a flag, or refuse with a sentence; or close pending requests in grant_manager.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"elsif app.role_for(r.from_account, r.profile_id) is null then\" supabase/migrations/20261126020000_offers_and_requests.sql",
      "confirms_if": "prints line 295 and no later migration redefines api.respond_request",
      "fixed_if": "a later migration handles the already-has-access case"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "SPEC-QUESTION",
      "layer": "db",
      "canonical_us_id": "US-MANAGE-01",
      "test_id": "US-REQ-01",
      "repro": "$SCRATCH/fn/probe-explore.e2e.ts (L4)"
    }
  },
  {
    "id": "FN-17",
    "skill": "audit-functionality",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "D10",
    "scenario": [
      "T8"
    ],
    "user_story": [
      "US-HOME-01"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "supabase/migrations/20261126010000_teller_names_and_readers.sql:179",
      "tests/e2e/timelines.e2e.ts:87"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [],
      "flow_steps": [],
      "command": "grep -n \"US-FEED-06\" tests/e2e/timelines.e2e.ts; base-e2e.log: all pass",
      "output_excerpt": "87:  it('US-FEED-06: a page that happens to be exactly full is followed by an empty last page', ...",
      "quoted_text": "'nextCursor', case when jsonb_array_length(rows) = page_size then"
    },
    "observed": "list_stories returns a cursor whenever a page is exactly full, so with 20 (Home default) or 50 stories the app shows 'Load more', which loads an empty page and then disappears; the suite asserts this behaviour as intended.",
    "expected": "'Load more' appears only when more stories exist (fetch page_size + 1 and trim).",
    "fix": "Fetch limit+1 rows in list_stories and return nextCursor only when the extra row exists; update US-FEED-06.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"'nextCursor', case when jsonb_array_length(rows) = page_size then\" supabase/migrations/20261126010000_teller_names_and_readers.sql",
      "confirms_if": "prints line 179 and no later migration redefines api.list_stories",
      "fixed_if": "a later migration fetches page_size + 1"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "REAL-BUG",
      "layer": "db",
      "canonical_us_id": "US-HOME-01",
      "test_id": "US-FEED-06",
      "repro": "existing test"
    }
  },
  {
    "id": "FN-18",
    "skill": "audit-functionality",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "D10",
    "scenario": [],
    "user_story": [
      "US-PEOPLE-01"
    ],
    "route": "/people",
    "state": "populated",
    "files": [
      "e2e/flows/common/go.yaml:4",
      "e2e/flows/main.yaml:30"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "flow_steps": [
        "e2e/flows/main.yaml:28-31"
      ],
      "command": "grep -rn \"ROUTE:\" e2e/flows/*.yaml",
      "output_excerpt": "/people x12, / x2, /person/new x1; no flow taps the People tab",
      "quoted_text": "openLink: exp://127.0.0.1:8082/--${ROUTE}"
    },
    "observed": "Every flow reaches the People tab (12 times) and Home (2) by openLink deep link; no Maestro flow taps the tab bar, so tab navigation has no real-tap test (relevant now that the large-text pack shows a tab-bar overlap).",
    "expected": "Each route on a core path is reached at least once by real taps (lead L14).",
    "fix": "In main.yaml, replace the first go.yaml /people with tapOn the People tab (by accessibility id).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"ROUTE: /people\" e2e/flows/main.yaml",
      "confirms_if": "4 lines and no tapOn of the People tab in main.yaml",
      "fixed_if": "main.yaml taps the People tab at least once"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "class": "GAP",
      "layer": "test",
      "canonical_us_id": "US-PEOPLE-01",
      "test_id": "",
      "repro": "grep"
    }
  }
]
```

## 4. Leads refuted (or merged)

- L1, L2: confirmed and merged into FN-04. Correction to L2: `transfer_ownership` does not use `app.give_profile`; it has its own body (rules_hardening.sql:235-255), and neither cancels offers.
- L3: refuted. Expired offer (expires_at = now() − 1 s): `respondOffer` → invalid "This offer has ended.", owner's `pendingOffer` null (probe `L3`; offers_and_requests.sql:127, :366).
- L4: filed as FN-16 (SPEC-QUESTION, sev 1); no access harm.
- L5: refuted as a GAP for the named rows: reader edit/delete/restore/history/purge/share covered by tests/e2e/sharing.e2e.ts:56 (US-SHARE-02); removed manager by access.e2e.ts:104-130 (US-MGR-08/09). Remaining unlocated cells are listed in Appendix B.
- L6: refuted. tests/e2e/deletion.e2e.ts:118 (US-REM-02) passes; purge counts `app.story_involvement` (rules_hardening.sql:399-401).
- L7: confirmed, FN-09.
- L8: confirmed, FN-07 (Home/Person via StoryList) and FN-08 (People, no-results search).
- L9: confirmed as FN-10 (cache) and FN-11 (untitled); `MAX_PAGES` truncation listed as not filed.
- L10: refuted for offer/cancel/grant/share: each changes only caller queries it invalidates (`getProfile.pendingOffer` / `managers`, `storyAudience`; hooks.ts:125-131, :155-161, :178-193); recipient side relies on `refetchInterval: 30_000` (hooks.ts:175) by design. The only stale key is the book (FN-10).
- L11: confirmed, FN-03.
- L12: confirmed, FN-01 (E1, probe + screenshot 36).
- L13: confirmed, FN-06.
- L14: filed as FN-18 (People tab and Home reached only by openLink; `/person/new` is tapped via "Add a person", main.yaml:31).
- L15: confirmed, FN-13 (IDs) and FN-14 (coverage.md drift).

## 5. Not assessed, and why

- Offline drill (step 6.3), composer text after a failed save at E1, and the 2-4 SBTM charters (step 8): no simulator slot under the orchestrator; FN-07/08/09 remain E0.
- E1 confirmation of FN-10 (delete a story, reopen the book within 30 s): needs the simulator.
- Screens 10-39 at large text: pack is partial; only the two failure shots exist (handed off, see below).
- Boundary rows not re-run because existing passing tests cover them: names 80/81 and whitespace (US-GHOST-02, US-AUTH-12, US-STORY-07 in tests), dates yesterday/today/tomorrow and ranges (US-DATE-01..06 test IDs), paging 49/50/51 (US-FEED-06 only for the full page), 1/2/3+ involved (US-DEL-05, US-REM-01/02). Offer expiry ±1 s: run (probe L3). Book > MAX_PAGES (2001 stories): not seeded (would need 2001 rows; E0 only). Plurals 0/1/2: read from code (people.tsx:27, book.tsx:96, Waiting.tsx:23, :105) — correct.
- `test:db` was reused from the baseline (dev stack, read-only); not re-run.
- Anything needing E2/E3 (whether people understand "who can see this") is out of scope.

## 6. Handoffs

- audit-visual-clarity: give-profile, edit-story and add-person sheets have no visible Close/Cancel, only a swipe-down dismissal (G2.8; src/app/person/[id]/give.tsx:26, src/app/story/[id]/edit.tsx:35, src/app/person/new.tsx:21)
- audit-enjoyability: give screen title reads "Give Dad their profile" (pronoun and phrasing; src/app/person/[id]/give.tsx:26)
- audit-visual-clarity: at the largest text the code field is below the fold after Send code (e2e/artifacts/screens/large-text/90-code-field-below-fold.png; src/app/(auth)/sign-in.tsx)
- audit-visual-clarity: floating tab bar covers the last control on You at the largest text, Sign out unreachable (large-text/91-sign-out-tap-hit-tab-bar.png; fixed paddingBottom 96 at src/ui/components.tsx:78)
- audit-visual-clarity: Ask screen dismisses itself on an 800 ms timer after Sent (G2.6; src/app/ask/[id].tsx:42)
- audit-activation-loop: offers reach the recipient only if they open the app with that email; no invite link or email (loop edge mention → recipient; src/app/person/[id]/give.tsx:22)

## 7. Proposals (E0, unscored)

- `api.story_viewers(story)` returning owners/managers of involved profiles and readers, so every "who can see this" sentence is computed, not written (US-AUD-07).
- A decided-requests and decided-offers line in You for 30 days ("June's owner said no on 3 Dec"), using data `api.waiting` already returns (US-NOTIF-02).
- A `keys.book(id)` in hooks.ts and a single `storyAffecting` key list so new screens cannot miss invalidation (US-EXPORT-03).
- Generate `tests/e2e/coverage.md` in `npm run check` and fail on drift (US-OPS-01 traceability).

## Appendix A. Traceability (non-MATCH rows only, plus totals)

Totals from `trace.sh` ($SCRATCH/fn/trace): catalogue IDs 260; test entries 142; coverage.md rows 132; 33 MATCH, 105 ORPHAN, 4 TODO-GAP, 223 UNTESTED (all states). Files missing from coverage.md: `handover.e2e.ts`.

MATCH rows that are COLLISIONS (test behaviour ≠ catalogue heading): US-A11Y-01, US-AUTH-02, -03, -05, -06, -07, -08, US-DATE-02, -03, -04, -05, -06, -07, US-GHOST-02, -05, -06, US-MENTION-01, -03, -04, -05, US-PEOPLE-02, US-SELF-03 (22). True matches: US-AUTH-01, -04, US-DATE-01, US-GHOST-01, -03, -04, US-MENTION-02, US-PEOPLE-01, -03, US-SELF-01, -02 (11).

Built (§8) IDs with no test carrying the ID (54): US-A11Y-04, -09; US-AUD-01; US-BIO-01..03; US-CLAIM-01..05, -10; US-COMPOSE-01..06; US-CONNECT-06; US-DELETE-01..04, -12; US-HOME-01; US-MANAGE-01..06; US-MENTION-06; US-MOD-05; US-OFFLINE-01; US-OPS-01, -02, -06; US-PEOPLE-08; US-PRIVACY-01, -02, -04..08, -10; US-SELF-05; US-VERSION-01..07. Most have a behavioural test under a provisional ID (orphan → canonical, by behaviour): US-STORY→US-COMPOSE, US-VER→US-VERSION, US-DEL/US-REM→US-DELETE, US-MGR→US-MANAGE, US-OWN→US-CLAIM, US-OFFER/US-REQ→US-CLAIM (06-08), US-ISO→US-PRIVACY/US-AUD-01, US-AUDIT→US-OPS-01/02, US-FEED→US-HOME-01/US-BIO-01..03, US-SHARE→US-AUD-03/04, US-TELLER→US-COMPOSE-03/US-MOD-05. No test for US-OFFLINE-01, US-A11Y-04 (client-only), US-PEOPLE-08, US-OPS-06.

## Appendix B. Permission matrix

Cell = expected / observed / evidence. "c" = cited test, "p" = this audit's probe, "–" = not located. Signed-out column: all 28 refused, US-AUTH-10 (auth.e2e.ts:114). Not-onboarded column: all refused except `waiting` and `complete_onboarding` (by design), US-AUTH-04 (auth.e2e.ts:49).

| api function | Owner | Manager | Removed mgr | Former owner | Reader | Stranger |
|---|---|---|---|---|---|---|
| get_profile / update_profile / set_label | allow c GHOST-03, ISO-07 | allow c GHOST-06 (test id) | not_found c MGR-08 | not_found c OWN-02 | not_found c SHARE-07 | not_found c ISO-03/04 |
| list_profiles / list_stories / get_story | allow c | allow c MGR-01 | own-profile stories only c MGR-09 | own-profile stories only c OWN-04 | shared only c SHARE-01/07 | empty c ISO-02 |
| create_story (tell as, mention) | allow c STORY-* | allow c MGR-04 | forbidden c MGR-09 | forbidden c OWN-04 | n/a (no role on teller) | forbidden c MENTION-02 test id |
| edit_story / delete_story / restore_version / story_history | allow c VER-*, DEL-* | allow c MGR-04 | not_found unless own profile in story c MGR-09 | same c OWN-04 | forbidden c SHARE-02 | not_found c ISO-04 |
| purge_story | allow at 2 c DEL-04/05; invalid 3+ c REM-01/02 | allow c DEL-05 | – | – | forbidden c SHARE-02 | not_found c ISO-04 |
| share_story / story_audience / unshare_story | teller side c SHARE-03 | teller side c SHARE-03; p (Bea shared) | – | – | forbidden / forbidden / self only c SHARE-02, -05 | not_found – |
| grant_manager / revoke_manager / transfer_ownership | allow c MGR-01, -08, OWN-02 | forbidden / self only / forbidden c MGR-05, -07 | not_found – | not_found c OWN-02 | – | not_found c ISO-04 |
| offer_profile / cancel_offer | allow c OFFER-01..05 | forbidden c OFFER-05 | – | not_found p (L1: Bea sees Alex's offer — FN-04) | – | not_found p hidden |
| respond_offer | only recipient c OFFER-06; p race, twice, expired | – | – | invalid p L1 | – | not_found p hidden |
| request_profile / withdraw_request / respond_request | respond: owner only c REQ-01..03; p L4 | invalid "already look after" c | – | – | request allowed c REQ-01 | not_found p hidden |
| me / complete_onboarding / waiting / create_profile | allow c AUTH-* | allow | allow | allow | allow | allow (own data only) c ISO-02 |

Totals: 224 cells; evidenced 186; not located 38 (the "–" cells, mostly removed-manager/former-owner rows for sharing and offers); failing 0 (FN-04 is a state bug, not a permission hole); client-only 0.

## Appendix C. State machines

Offer (4/4 valid, 5 invalid tested; FN-04 found):

```mermaid
stateDiagram-v2
  [*] --> pending: offer_profile (owner)
  pending --> accepted: respond_offer(true) / complete_onboarding(claim)
  pending --> declined: respond_offer(false)
  pending --> cancelled: cancel_offer / newer offer_profile
  pending --> pending: transfer_ownership (BUG FN-04: should be cancelled)
  pending --> pending: expires_at <= now() (filtered at read time)
  accepted --> [*]
  declined --> [*]
  cancelled --> [*]
```

Request (4/4 valid, 3 invalid):

```mermaid
stateDiagram-v2
  [*] --> pending: request_profile (can see person in a story)
  pending --> approved: respond_request(true) by owner
  pending --> declined: respond_request(false) by owner
  pending --> withdrawn: withdraw_request by asker
  approved --> [*]
  declined --> [*]
  withdrawn --> [*]
```

Story (7/7 valid, 5 invalid):

```mermaid
stateDiagram-v2
  [*] --> live: create_story
  live --> live: edit_story / restore_version (new version)
  live --> deleted: delete_story (tombstone)
  deleted --> live: restore_version
  deleted --> purged: purge_story (≤2 ever involved)
  deleted --> deleted: edit refused (invalid), purge 3+ refused
  purged --> [*]
```

Ownership (3/3 valid, 3 invalid):

```mermaid
stateDiagram-v2
  A_owner --> B_owner: transfer_ownership (A loses access)
  A_owner --> B_owner_A_manager: accepted owner/claim offer, keepSender=true
  A_owner --> B_owner: accepted offer, keepSender=false
  A_owner --> A_owner: transfer of self profile refused / to self refused / unknown id invalid
```

## Appendix D. Screen states and claims

| Screen | Loading | Empty | Error (query) | Populated | Mutation errors |
|---|---|---|---|---|---|
| Home `(tabs)/index.tsx` | yes (StoryList) | yes | **no** (spinner forever, FN-07) | yes | n/a |
| People `(tabs)/people.tsx` | yes | yes (not for no-results) | **no** (FN-08) | yes | n/a |
| Person `person/[id]/index.tsx` | yes | yes | profile yes; stories **no** (FN-07) | yes | shown (attempt/setError, label error); cancel offer **swallowed** (FN-09) |
| Story `story/[id]/index.tsx` | yes | n/a | yes | yes | Alert `fail`; share inline; audience error **not shown** (FN-01 fix) |
| Edit `story/[id]/edit.tsx` | yes | n/a | yes ("Can't edit") | yes | inline submitError, text kept |
| History `story/[id]/history.tsx` | yes | n/a | yes | yes | Alert |
| Book `person/[id]/book.tsx` | yes | yes | yes | yes | inline |
| Give `person/[id]/give.tsx` | **no** | n/a | **no** (profile) | yes | inline offer.error |
| Ask `ask/[id].tsx` | n/a | n/a | n/a | yes | inline ask.error |
| You `(tabs)/you.tsx` | **no** | n/a | **no** (shows 0 · 0) | yes | sign-out n/a |
| Create `(tabs)/create.tsx` + composer | yes | yes (34-create-empty) | **no** (spinner forever) | yes | inline submitError, text kept |
| Waiting `ui/Waiting.tsx` | n/a | yes (null) | **no** (null) | yes | Alert `fail` |

Claims sweep (checklist F grep plus reading):

| String | File:line | Mechanism | Verdict |
|---|---|---|---|
| "Only the people in this story can see it." | story/[id]/index.tsx:164 | story_access includes managers | narrower than truth — FN-01 |
| "They can read it, but not change or delete it." | story/[id]/index.tsx:186 | reader role enforced (lock_story); audience includes managers of their profile | true on rights, silent on reach — FN-01 |
| "… shared this with you. … only the people in it can change it." | story/[id]/index.tsx:138 | added_by not returned | false — FN-05 |
| "Sent. You’ll see their answer under You." | ask/[id].tsx:36 | waiting.myRequests returned, UI drops decided | false — FN-02 |
| "waiting for them to accept" | person/[id]/index.tsx:280 | none (no outbound channel) | FN-03 |
| "Nothing changes until they accept." | person/[id]/give.tsx:54 | respond_offer only on accept | true |
| "Delete forever" / "It cannot be undone." | story/[id]/index.tsx:77, :74 | purge deletes rows now; backups undecided | G4.1 wording — FN-06 |
| "Everyone will see that it was deleted. Owners and managers … can restore it" | story/[id]/index.tsx:223 | tombstone in list_stories; restore_version via lock_story | true |
| "You will lose access unless they add you back." | person/[id]/index.tsx:170 | transfer_ownership deletes caller's access (rules_hardening.sql:251) | true |
| "Every change is kept. Restoring copies an old version forward." | story/[id]/history.tsx:34 | append-only versions; purge erases (stated elsewhere) | true while not purged |

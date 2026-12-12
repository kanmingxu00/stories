# Audit: activation loop (D1, D3, D5), round 2 delta — 2026-12-12

- Date: 2026-12-12 · SHA: `78d5e90` · Branch: `improve/2026-12-12-wave3` · Working tree at start: only `docs/audits/` untracked
- Mode: ROUND 2 DELTA (stories-improve O7.2 / O9). Base for the delta: `feat/quality-skills` (round 1 at `4316cf5`); waves PR #14, #15, #16 merged.
- Evidence pack: `e2e/artifacts/screens/` (index.md generated 2026-12-12 10:31 on this branch). default/ and dark/ 36 screens each; large-text/ 22 screens, stops in the composer (`large-text/26-create-mention-picker.png`).
- Test status (from the orchestrator, not re-run here): `npm run check` 145 jest pass; test:db 64 pgTAP pass; e2e:api pass; test:e2e 128 pass; Maestro main, modal-cancel, person-actions, claim-arrival, people-you, after-save pass.
- Highest evidence level: **E1**. Coverage: scenarios 6/6 (T1, T2, T3, T5, T9, T11; T2, T3 and T9 still mostly E0 because their states are not built); loop edges 10/10 re-probed.
- Owner decisions still open (marked OWNER-DECISION, not re-raised): ACT-01, ACT-02, ACT-03, ACT-04, ACT-05, ACT-10, ACT-12.

## 1. Round 1 findings: status

| ID | Status | Evidence (verify.how re-run on `78d5e90`) |
|---|---|---|
| ACT-01 | OWNER-DECISION | `20261126010000_teller_names_and_readers.sql:310` still raises "No Stories account uses that email yet."; `ls supabase/functions` → no such directory; no pg_net/create_invite. Field still "Share with (their Stories email)" (`src/app/story/[id]/index.tsx:199`, `36-story-just-saved.png`) |
| ACT-02 | OWNER-DECISION | `grep -rliE 'token\|invite' src/app` → nothing; no invite route in `src/app` |
| ACT-03 | OWNER-DECISION | `grep -rniE 'off my timeline\|hide from\|removal request' src/ \| grep -v 'Coming soon'` → nothing; reader still only "Remove from my stories" (`src/app/story/[id]/index.tsx:142`) |
| ACT-04 | OWNER-DECISION | `grep -rniE 'add your memory\|I remember this' src/` → nothing |
| ACT-05 | OWNER-DECISION | `grep -rniE 'notif\|about you\|new since' src/app src/ui` → one test comment only (`src/ui/__tests__/Waiting.test.tsx:70`) |
| ACT-06 | **PARTIAL** | Story screen after save now leads with "Saved to Dad's stories." and a primary "Write another story about Dad" (`src/ui/NextStory.tsx:24-40`, `src/app/story/[id]/index.tsx:103`, `36-story-just-saved.png#region=49,390,1160,715`). fixed_if also asks for Home (`src/app/(tabs)/index.tsx`): Home with stories still has no named entry (`index.tsx:15-35`; StarterQuestion renders only as `empty`) |
| ACT-07 | **RESOLVED** | `grep -nF 'No stories yet' 'src/app/(tabs)/index.tsx'` → 0; StarterQuestion at `src/ui/NextStory.tsx:49-64`, shown in `32-home-empty.png#region=49,660,1160,1400` ("What is one thing you remember about a parent or grandparent?"). Residual continuity gap filed as ACT-R2-02 |
| ACT-08 | **RESOLVED** | Claim card now uses `offerMeaning(offer)` (`src/app/(auth)/welcome.tsx:73`, `src/ui/Waiting.tsx:30-35`): "If it is, this page becomes yours to look after. Alex stays on to help." (`31-claim-card.png#region=49,390,1160,895`). `grep -c keepSender welcome.tsx` → 1 |
| ACT-09 | **RESOLVED** | After a claim at sign-up, `arriveWhenReady` (`welcome.tsx:41-48`) → root takes it (`src/app/_layout.tsx:41-48`) → `arrive()` pushes `/person/[id]` and says "This is your page now, Walter" + "Alex stays on to help." (`src/ui/arrival.ts:11-22`); same from the You offer card (`Waiting.tsx:73-84`). Maestro claim-arrival passes. Per-story choices (leave / add memory / object) remain with ACT-03/ACT-04 |
| ACT-10 | OWNER-DECISION | `grep -rniE 'connect\|connection' src/app src/api/contract.ts` → nothing |
| ACT-11 | **RESOLVED** | `grep -rnF -e 'Just you so far' -e 'No account yet' src/app` → 0. People empty state is "Who would you like to write about?" (`src/app/(tabs)/people.tsx:66`) |
| ACT-12 | OWNER-DECISION | `20261126020000_offers_and_requests.sql:75` still refuses with "Joining two profiles into one isn't possible yet."; "That's me" still shown (`Waiting.tsx:96`) |
| ACT-13 | **RESOLVED** | `grep -nF 'router.push(\`/person/${id}\`);' src/app/person/new.tsx` → 0; replaced by `router.push({ pathname: '/create', params: { about: id } })` (`src/app/person/new.tsx:19`), test `src/ui/__tests__/PeopleYou.test.tsx:105` |

Totals: RESOLVED 5 (ACT-07, -08, -09, -11, -13), PARTIAL 1 (ACT-06), OPEN 0, REGRESSED 0, OWNER-DECISION 7.

## 2. Scorecard rows (before → after)

### Gates

| Gate | R1 | R2 | Evidence |
|---|---|---|---|
| G1.4 Person written about can respond from the story | Fail | **Fail** (owner decision ACT-03) | Reader: "Remove from my stories" only (`src/app/story/[id]/index.tsx:129-150`); co-owner subject: Edit / History / Delete (`:225-251`); "Coming soon" at `:89` |
| G1.6 No address-book or bulk invites | Pass | **Pass** | No contacts or bulk code; every share / offer field takes one email (`story/[id]/index.tsx:197-210`, `person/[id]/give.tsx`) |
| G1.7 Only the one story visible before sign-up | Pass (vacuous) | **Pass (vacuous)** | Still no pre-sign-up view; edge (f) UNBUILT (ACT-02) |

### Dimensions

| # | Dimension | Weight | R1 score | R2 score | Level | R2 points | Clause that stops the next anchor |
|---|---|---|---|---|---|---|---|
| D1 | First-run value, zero network | 14 | 2 | **2** (high) | E1 | 7.0 | Deficit labels are gone from Home and People and a starter question exists, but for a brand-new account it names no person and is dropped on tap: "Write a story" opens a blank composer (ACT-R2-02, `32-home-empty.png`, `NextStory.tsx:56-59`). Anchor 3's "a question about a named person" is met only once a person already exists. "No stories yet." remains on an empty person page (`person/[id]/index.tsx:132`), off the main first-run path |
| D3 | Invitation and "a story about you" loop | 16 | 1 | **1** | E1 | 4.0 | Arriving end improved (claim card says what yes means, claim lands on the page), but nothing still reaches a person without an account (ACT-01), no link or landing (ACT-02), no notification (ACT-05). The sender is also not told when an offer is refused (ACT-R2-01). Anchor 2 needs an invitation that actually goes to a named person |
| D5 | Second story and reply loop | 10 | 1 | **2** | E1 | 5.0 | A specific, filled-in next step now sits on the first screenful after a save ("Write another story about Dad" opens the composer with @Dad and focus in the body). Anchor 3 stopped by: no named step on Home once stories exist (ACT-06 PARTIAL), and no "Add your memory" (ACT-04, owner decision) |

Points: D1 14x2/4 = 7.0; D3 16x1/4 = 4.0; D5 10x2/4 = 5.0. Total **16.0** (R1 13.5) of 40; ceiling 30 at E1.

Ship rule: still **blocked** by G1.4 Fail and the open severity-4 and severity-3 owner-decision findings (ACT-01..05, -10). No severity-3 finding in D1-D3 outside owner decisions remains open in this lens.

## 3. Metrics

| Metric | R1 | R2 | Budget / anchor |
|---|---|---|---|
| Loop edges BUILT / FRICTION / BROKEN / UNBUILT | 3 / 3 / 1 / 3 | **4 / 2 / 1 / 3** (BUILT a, b, c, d; FRICTION h, j; BROKEN e; UNBUILT f, g, i) | D3 anchor 3 needs e, f, g BUILT: 0 of 3 |
| Required inputs / screens to first saved story | email, code, name, text, one person; 5 screens; debt 0 | Same inputs, debt **0**; 5 screens. Code field auto-focused and signs in on the 6th digit (`src/app/(auth)/sign-in.tsx`), Save rides on the keyboard bar (`StoryComposer.tsx` InputAccessoryView) | D2 anchor 3 inputs met |
| Can a person without an account be reached? | No | **No** | yes/no |
| Person-named next step on the first screenful after the first story? | No | **Yes** (`36-story-just-saved.png#region=49,390,1160,715`) | D5 anchor 3 (one clause) |
| PURE T1 sum (Walter / Alex), 3s | 14 / 10, 0 / 0 | **12 / 10**, 0 / 0 | lower is better |
| PURE T2 sum (Walter / Alex), 3s | 21 / 21, 7 / 7 | **21 / 21**, 7 / 7 | unchanged: every step UNBUILT/BROKEN |
| D1 / D3 / D5 | 2 / 1 / 1 (13.5 pts) | **2 / 1 / 2 (16.0 pts)** | ceiling 3 |
| Findings with privacy_impact = needs-decision | 7 | 7 carried (all OWNER-DECISION), **0 new** | count |
| Untested loop US-IDs | all 39 INVITE/CLAIM/PROMPT/MEMORY/CONSENT IDs | Now carried by tests: US-CLAIM-01..08, -11, US-CONSENT-05, US-PROMPT-02, US-HOME-05, US-COMPOSE-06, US-INVITE-05. Still none: US-INVITE-01..04, -06, -07; US-CLAIM-09, -10; US-PROMPT-01, -03..09; all US-MEMORY; US-CONSENT-01..04, -06, -07 (unbuilt, mostly owner decisions) | handed to FN |

## 4. Loop graph (R2)

Live SQL unchanged for edges a-g, i (no wave redefined share_story, create_story, create_profile, complete_onboarding). `api.respond_offer` live definition is now `20261212010000_decline_offer_before_onboarding.sql:13`; `api.waiting` and `api.get_profile` live at `20261212000200_offers_and_paging.sql:160` and `:197`.

| Edge | Route | api.* (live) | R1 | R2 | Evidence |
|---|---|---|---|---|---|
| (a) Install, code | `src/app/(auth)/sign-in.tsx` | GoTrue OTP | BUILT | **BUILT** | `01-sign-in.png`, `30-code.png`; code focus + auto-submit (TAP-03/04) |
| (b) Welcome, name | `src/app/(auth)/welcome.tsx:101-122` | `api.complete_onboarding` `20261126020000…:199` | BUILT | **BUILT** | `31-welcome.png` |
| (c) First person | inline `StoryComposer.tsx:182-184`; `src/app/person/new.tsx:13-20` | `api.create_profile` `20261126000000…:171` | FRICTION | **BUILT** | People > Add a person now lands in the composer about that person (`person/new.tsx:19`); ACT-13 resolved |
| (d) First story saved | `src/app/(tabs)/create.tsx:64-68` | `api.create_story` `20261126010000…:212` | BUILT | **BUILT** | `36-story-just-saved.png`; Maestro main + after-save |
| (e) Story reaches mentioned person | `story/[id]/index.tsx:152-223`; `person/[id]/give.tsx` | `api.share_story` `20261126010000…:297`; `api.offer_profile` `20261126020000…:141` | BROKEN | **BROKEN** (OD) | "No Stories account uses that email yet."; GiveCard says honestly "We don't send them anything." (`person/[id]/index.tsx:310`) |
| (f) Read before sign-up | none | none | UNBUILT | **UNBUILT** (OD) | no invite route |
| (g) Respond from story | `story/[id]/index.tsx:129-150`, `:225-251` | `api.unshare_story` only | UNBUILT | **UNBUILT** (OD) | ACT-03, ACT-04 |
| (h) Claim / be given profile | `welcome.tsx:65-99`; `Waiting.tsx:71-108`; `src/ui/arrival.ts` | `api.respond_offer` `20261212010000…:13`; `api.complete_onboarding` | FRICTION | **FRICTION** | Card now says what yes means and claim lands on the page (ACT-08, -09 resolved); "Not me" is a real server decline. Remaining: existing accounts with stories refused (ACT-12, OD); the sender is never told of a refusal (ACT-R2-01) |
| (i) Newcomer mentions someone new | `StoryComposer.tsx` | none | UNBUILT | **UNBUILT** (OD) | ACT-10 |
| (j) Second story, named start | `src/ui/NextStory.tsx:24-64`; `person/[id]/index.tsx:72` | `api.create_story` | FRICTION | **FRICTION** | Named start right after a save and on an empty Home with a person; none on Home with stories (ACT-06 PARTIAL) |

```mermaid
flowchart LR
  A[a. Install + code] -->|BUILT| B[b. Welcome + name]
  B -->|BUILT| C[c. First person]
  C -->|BUILT| D[d. First story saved]
  D -.->|BROKEN| E[e. Story reaches mentioned person]
  E -.->|UNBUILT| F[f. Read before sign-up]
  F -.->|UNBUILT| G[g. Respond from story]
  F -->|FRICTION| H[h. Claim profile]
  H -.->|UNBUILT| I[i. Newcomer mentions someone]
  D -->|FRICTION| J[j. Second story, named start]
  J --> D
  I -.-> D
```

## 5. Walkthroughs (delta)

### T1 (Alex, alone)

| # | Screen | Action | Q1 | Q2 | Q3 | Q4 | Evidence | Change since R1 |
|---|---|---|---|---|---|---|---|---|
| 1 | /sign-in | email, "Email me a code" | Y | Y | Y | Y | `01-sign-in.png` | email field focused |
| 2 | /sign-in (code) | 6 digits | Y | Y | Y | Y | `30-code.png` | signs in on the 6th digit |
| 3 | /welcome | name, Start | Y | Y | Y | Y | `31-welcome.png` | — |
| 4 | / (empty) | read the question, "Write a story" | Y | Y | **N** | Y | `32-home-empty.png#region=49,660,1160,1400` | Question replaces "No stories yet". Q3: the question does not travel into the composer, which opens blank (ACT-R2-02) |
| 5 | /create | type the memory, @ | Y | Y | Y | Y | `34-create-empty.png`; `NextStory.tsx:57` "Every story here is about another person." | Q3 now Y: the rule is stated before the composer |
| 6 | /create picker | "+ Add “Dad” as a new person" | Y | Y | Y | Y | `26-create-mention-picker.png` | — |
| 7 | /create | Save story | Y | Y | Y | Y | `StoryComposer.tsx` keyboard bar `composer-keyboard-bar` | Q2 now Y: Save on the keyboard bar |
| 8 | /story/[id] (END) | read it; see next step | Y | Y | Y | Y | `36-story-just-saved.png` | "Saved to Dad's stories." + "Write another story about Dad" |

### T11 (second story)

Entries that name a person (`grep -rn "params: { about" src/app src/ui`): `src/ui/NextStory.tsx:15` (used by SavedNote after a save and by StarterQuestion on an empty Home), `src/app/person/[id]/index.tsx:72`, `src/app/person/new.tsx:19`. Home with stories: none (`src/app/(tabs)/index.tsx:15-35`; `10-home.png`). Step 1 on a populated Home: Q2 still N (ACT-06 PARTIAL).

### T2, T3, T9: unchanged (owner decisions)

- T2 blocks at edge (e): `20261126010000…:310`; nothing sent (ACT-01); no landing (ACT-02).
- T3 blocks at `story/[id]/index.tsx:129-150` / `:225-251` (ACT-04).
- T9 blocks at edge (g), "Stories with three or more people need a removal request. Coming soon." (`story/[id]/index.tsx:89`) (ACT-03); Dev's claimed profile still cannot be mentioned (ACT-10).

### T5 (Walter claims)

Working path: sign up with the offered email → `31-claim-card.png` "Alex has been keeping stories about Walter Rivera" / "Is that you?" / "If it is, this page becomes yours to look after. Alex stays on to help." → "That's me" (name pre-filled "Walter") → Start → his page opens with "This is your page now, Walter" / "Alex stays on to help." (`arrival.ts`). He can now say what Alex can still do (T5 criterion met). A1 14-day undo: still not built and not claimed (honest absence).

New gap from the sender's side: if Walter taps "Not me" (`welcome.tsx:85-95`) or "No thanks" under You, the decline is stored (`20261212010000…:24-27`) and Alex's GiveCard silently turns back into "Hand over Dad's page" (`person/[id]/index.tsx:295-305`, pending offer only via `app.offer_is_live`, `20261212000200…:212-216`); `api.waiting` returns no answers to offers I sent (`:160-194`). ACT-R2-01.

### Large-text composer (assessment asked for by the orchestrator)

`large-text/26-create-mention-picker.png`: at the largest size the picker card and the body field (minHeight 200, grows with text, `StoryComposer.tsx:194-219`) fill the viewport. The Maestro swipe started inside the focused multiline TextInput, which iOS treats as a caret/selection drag, so the run could not scroll up to the title. For a real person: the loop is **not blocked** — the title is optional, the mention picker and "+ Add … as a new person" are on screen, and Save rides on the keyboard bar (visible in the shot). A real user can also scroll by dragging on the page margin or by dismissing the keyboard first, but at this size the margins are about 16 pt wide, so reaching the teller chips, title and date is real effort for Walter-like users. This is layout at Dynamic Type, owned by VC/TAP: see Handoffs. Not filed here because it does not stop a loop step.

## 6. PURE

| Scenario | # | Step | Walter | Alex | Why (R2) |
|---|---|---|---|---|---|
| T1 | 1 | Email, request code | 2 | 1 | Focused field; app switch to mail at 71 |
| T1 | 2 | Code | 2 | 1 | Auto-submit on 6th digit; still an app switch |
| T1 | 3 | Name | 1 | 1 | One field |
| T1 | 4 | Start from empty Home | 1 | 1 | A question and one button (`32-home-empty.png`) |
| T1 | 5 | Write, mention with @ | 2 | 2 | @ is still an unfamiliar convention; the rule is now stated on Home |
| T1 | 6 | Create Dad inline | 2 | 2 | Picker above the field |
| T1 | 7 | Save | **1** | 1 | Save on the keyboard bar (was 2 for Walter) |
| T1 | 8 | See it saved, who sees it | **1** | 1 | "Saved to Dad's stories." and a plain audience sentence (was 2 for Walter) |
| T2 | 1-7 | send, arrive, open, code, read only it, see sender, act | 3 each | 3 each | Unchanged: BROKEN (e) / UNBUILT (f, g); owner decisions ACT-01, -02, -04 |

| Scenario | Persona | R1 sum | R2 sum | 3s | Worst step |
|---|---|---|---|---|---|
| T1 | Walter | 14 | **12** | 0 | 1, 2, 5, 6 (2) |
| T1 | Alex | 10 | **10** | 0 | 5, 6 (2) |
| T2 | Walter | 21 | 21 | 7 | 1 |
| T2 | Alex | 21 | 21 | 7 | 1 |

## 7. New findings (round 2)

edge / status / privacy: ACT-R2-01 h/FRICTION/none; ACT-R2-02 none/FRICTION/none

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Fix | Verify |
|---|---|---|---|---|---|---|---|---|
| ACT-R2-01 | 2 | D3 | T5 / US-CLAIM-06, US-CLAIM-07, US-NOTIF-02 | /person/[id] | `src/app/person/[id]/index.tsx:295` | Since wave 2 "Not me" / "No thanks" is a real server decline, but the sender is never told: Alex's offer card simply turns back into "Hand over Dad's page", and `api.waiting` returns answers only to requests, not to offers I sent. Alex, who told Dad "it's waiting for you", cannot tell a refusal (or a mis-tap by a 71-year-old) from never having offered | S, no privacy impact: have `api.get_profile` (or `api.waiting`) return the owner's most recent offer decided in the last 30 days, and show one line on Dad's page, e.g. "Walter said no thanks on 12 Dec." with "Offer again" (re-uses `api.offer_profile`) | `grep -n "offer_is_live" supabase/migrations/20261212000200_offers_and_paging.sql` (pendingOffer only live) and `grep -rnF "said no thanks" src/app/person` → 0 |
| ACT-R2-02 | 2 | D1 | T1 / US-PROMPT-01, US-PROMPT-02, US-HOME-05 | / → /create | `src/ui/NextStory.tsx:56` | The new starter question is not carried into the composer. For a brand-new account (no people yet) it asks "What is one thing you remember about a parent or grandparent?" and its button, "Write a story", opens a blank composer ("Write down a memory about someone.", placeholder "Type @ to mention someone"); the question Alex was answering is gone. With a person, "What did Dad teach you?" opens the composer with @Dad but again without the question. So the D1 anchor-3 "question about a named person" is met only after a person exists, and never visible while writing | S, no privacy impact: pass the question as a `prompt` param to /create and show it above the body (or as the body placeholder); for a new account offer "Who is it about?" with the inline "+ Add … as a new person" ready | `grep -rn "prompt" 'src/app/(tabs)/create.tsx' src/ui/StoryComposer.tsx` → no output; fixed_if: create.tsx reads a prompt param and the composer shows it |

```json
[
 {
  "id": "ACT-R2-01",
  "skill": "audit-activation-loop",
  "severity": 2,
  "severity_raise": null,
  "gate_or_dimension": "D3",
  "scenario": ["T5"],
  "user_story": ["US-CLAIM-06", "US-CLAIM-07", "US-NOTIF-02"],
  "route": "/person/[id]",
  "state": "populated",
  "files": [
   "src/app/person/[id]/index.tsx:295",
   "supabase/migrations/20261212000200_offers_and_paging.sql:212",
   "supabase/migrations/20261212000200_offers_and_paging.sql:160",
   "supabase/migrations/20261212010000_decline_offer_before_onboarding.sql:24",
   "src/app/(auth)/welcome.tsx:93"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": ["e2e/artifacts/screens/default/39-offer-pending.png"],
   "flow_steps": [],
   "command": "grep -n \"offer_is_live\" supabase/migrations/20261212000200_offers_and_paging.sql; grep -rnF \"said no thanks\" src/app/person",
   "output_excerpt": "pendingOffer selects only offers where app.offer_is_live(o); api.waiting has offers (to me), requests, myRequests, no answers to offers I sent; 0 matches in src/app/person",
   "quoted_text": "Got it. We won't ask you about this again."
  },
  "observed": "Since wave 2 (JOY-01) 'Not me' on the welcome claim card and 'No thanks' under You are real server declines (respond_offer sets status 'declined'). The sender is never told: get_profile's pendingOffer returns only live offers, so Alex's card on Dad's page silently reverts to 'Hand over Dad's page', and api.waiting returns answers only to requests, not to offers I sent. Alex cannot tell a refusal, or a mis-tap by Walter at 71, from never having offered; Walter has no way back except Alex offering again.",
  "expected": "D3 anchor 2: the sender can see what is pending and what happened to it; the asker side already gets answers for 30 days (FN-02 fix, Waiting.tsx answerText).",
  "fix": "S, no privacy impact: return the owner's most recent decided offer (last 30 days) from api.get_profile and show one line on the person page, e.g. 'Walter said no thanks on 12 Dec.' with 'Offer again' (api.offer_profile already supersedes). Wording to be checked by enjoyability (no guilt).",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -n 'offer_is_live' supabase/migrations/20261212000200_offers_and_paging.sql; grep -rnF 'said no thanks' src/app/person",
   "confirms_if": "pendingOffer is the only offer field in get_profile and the second grep prints nothing",
   "fixed_if": "a decided offer is returned to the owner and the person page shows the answer (second grep or an equivalent string matches)"
  },
  "verdict": "UNVERIFIED",
  "extra": { "loop_edge": "h", "edge_status": "FRICTION", "privacy_impact": "none", "regression_of": "ACT-09/JOY-01 claim-arrival wave (new decided state with no sender view)" }
 },
 {
  "id": "ACT-R2-02",
  "skill": "audit-activation-loop",
  "severity": 2,
  "severity_raise": null,
  "gate_or_dimension": "D1",
  "scenario": ["T1"],
  "user_story": ["US-PROMPT-01", "US-PROMPT-02", "US-HOME-05"],
  "route": "/",
  "state": "new-user",
  "files": [
   "src/ui/NextStory.tsx:56",
   "src/ui/NextStory.tsx:59",
   "src/app/(tabs)/create.tsx:56",
   "src/ui/StoryComposer.tsx:207"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/32-home-empty.png#region=49,660,1160,1400",
    "e2e/artifacts/screens/default/34-create-empty.png"
   ],
   "flow_steps": [],
   "command": "grep -nF 'What is one thing you remember about a parent or grandparent?' src/ui/NextStory.tsx; grep -rn 'prompt' 'src/app/(tabs)/create.tsx' src/ui/StoryComposer.tsx",
   "output_excerpt": "NextStory.tsx:56 matches; second grep prints nothing",
   "quoted_text": "What is one thing you remember about a parent or grandparent?"
  },
  "observed": "The starter question that resolved ACT-07 is not carried into the composer. On a brand-new account it names no person and its button 'Write a story' calls writeAbout(undefined), opening a blank composer ('Write down a memory about someone.', placeholder 'Type @ to mention someone'); the question Alex was answering disappears. With a person, 'What did Dad teach you?' opens the composer with @Dad but again without the question.",
  "expected": "D1 anchor 3: a question about a named person that Alex can answer alone; R1 ACT-07 fix text: 'answering opens the composer with the question kept as the prompt and the inline + Add ready'.",
  "fix": "S, no privacy impact: pass the question as a prompt param to /create and show it above the story field (or as its placeholder); on a brand-new account, prompt 'Who is it about?' with the '+ Add ... as a new person' path ready.",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -rn 'prompt' 'src/app/(tabs)/create.tsx' src/ui/StoryComposer.tsx",
   "confirms_if": "no output",
   "fixed_if": "create.tsx reads a prompt param and StoryComposer renders it"
  },
  "verdict": "UNVERIFIED",
  "extra": { "loop_edge": "none", "edge_status": "FRICTION", "privacy_impact": "none" }
 }
]
```

No regressions found in this lens. Checked specifically: composer seeding from `about` survives the param clear (`create.tsx:16-31`); SavedNote appears only for the creator right after a save (`story/[id]/index.tsx:103`); the claim arrival fires once (`arrival.ts:29-38`); remembered profiles are no longer offered to claim, which is correct (`person/[id]/index.tsx:82`).

## 8. Owner decisions needed (unchanged from R1)

- Invite mechanism for B1/B2 (share-sheet single-story link / Stories-sent email / in-person code): ACT-01, ACT-02.
- Email provider, if any (may be paid; CLAUDE.md approval): ACT-01, ACT-05.
- Scope of reading before sign-up (what is shown, link lifetime, revoke): ACT-02.
- Whether "keep off my timeline" (B4) is a new server concept: ACT-03.
- Whether the reply is "Add your memory" (B7) and who sees it: ACT-04.
- Notification channel for "a story about you": ACT-05.
- Connections trigger (B3): ACT-10.
- Claiming when the claimant already has stories (merge, A1/A2): ACT-12.

## 9. Not assessed, and why

- Large-text claim card, arrival alert and post-save screen: the large-text run stops at `26-create-mention-picker`; no large-text shots for 27-39 (Walter, 71, is the persona most likely to use large text).
- The arrival screen after a claim (person page + "This is your page now" alert) is not in the screens pack; assessed from code and the passing Maestro claim-arrival flow.
- Reader view of a shared story: not in the pack (E0 from code).
- Anything needing E2 (real people writing a second story in week one).

## 10. Handoffs

- -> audit-visual-clarity: at the largest Dynamic Type the composer's picker plus growing body field fill the viewport and the title/teller/date can only be reached by a margin drag or keyboard dismissal, `src/ui/StoryComposer.tsx:194-219`, `large-text/26-create-mention-picker.png`.
- -> audit-fewest-taps: the same large-text composer costs extra scroll/dismiss steps to reach title and date, `src/ui/StoryComposer.tsx:166`.
- -> audit-enjoyability: wording of any refused-offer line for the sender (ACT-R2-01) must carry no guilt; "No stories yet." on an empty person page, `src/app/person/[id]/index.tsx:132`.
- -> audit-visual-clarity: Home's sort control renders above the starter question when there are no stories (`src/app/(tabs)/index.tsx:17-25`, `32-home-empty.png`), a control with nothing to act on.

## 11. Proposals (E0, unscored)

- Home with stories: one quiet line naming the person in the latest story, "Write another story about Dad", same `writeAbout` (US-HOME-05; closes ACT-06).
- Carry the starter question into the composer as its prompt (US-PROMPT-02; ACT-R2-02).
- Owner's person page: "Walter said no thanks" with "Offer again" (US-CLAIM-06; ACT-R2-01).

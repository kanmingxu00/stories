# Audit: activation loop (D1, D3, D5) — 2026-12-12

- Date: 2026-12-12 · SHA: `4316cf5` · Branch: `feat/quality-skills` · Working tree clean at start
- Evidence pack: `e2e/artifacts/screens/` (index.md generated 2026-12-12 00:49 at 4316cf5). default/ and dark/ 36 screens each; large-text/ partial (01-05 plus 90/91 failure shots)
- Baseline (not re-run): check, test:db 42, e2e:api 8, test:e2e 121 passed + 21 todo (`base-e2e.log:43`)
- Highest evidence level reached: **E1** (screens pack + baseline test runs). No E2/E3.
- Coverage: scenarios walked 6/6 (T1, T2, T3, T5, T9, T11; T2, T3, T9 largely E0 because their states are not built or not captured); loop edges probed 10/10
- Personas: Alex Rivera (34), Walter Rivera ("Dad", 71, ghost), Sam Rivera (sibling, account), Dev Okafor (26, not in seed; walked from code)

## 1. Scorecard rows owned by this audit

### Gates

| Gate | Result (Pass / Fail / Unverified) | Evidence, and the line that failed |
|---|---|---|
| G1.4 Person written about can respond from the story | **Fail** | Reader sees only "Remove from my stories" (`src/app/story/[id]/index.tsx:144`); a subject who is co-owner sees only Edit / History / Delete (`:210-234`); no hide or removal request (`:86` "Coming soon"). ACT-03 |
| G1.6 No address-book or bulk invites | **Pass** | `grep -rniE "expo-contacts\|Contacts\.\|selectAll\|bulk" src package.json` → no hits; every share/offer field takes one email (`story/[id]/index.tsx:178-187`, `person/[id]/give.tsx:36-45`, `person/[id]/index.tsx:211-219`) |
| G1.7 Only the one story is visible before sign-up | **Pass (vacuous)** | No pre-sign-up view exists at all: only `(auth)/sign-in.tsx` and `(auth)/welcome.tsx` are reachable signed out. Edge (f) is UNBUILT (ACT-02); the loss is scored in D3. Signed-in readers see only stories shared with them (`US-SHARE-07`, `tests/e2e/sharing.e2e.ts:100`, part of the green baseline) |

### Dimensions

| # | Dimension | Weight | Score | Level | Points | The clause that decided it |
|---|---|---|---|---|---|---|
| D1 | First-run value, zero network | 14 | **2** | E1 | 7.0 | Anchor 2 met: "Write a story" is a concrete thing that needs nobody (`32-home-empty.png`), Home lists Alex's own stories as a notebook (`10-home.png`). Anchor 3 stopped by: no question about a named person (ACT-07) and deficit labels "No stories yet", "Just you so far", "No account yet" (ACT-07, ACT-11) |
| D3 | Invitation and "a story about you" loop | 16 | **1** | E1 | 4.0 | Sender end: a share tied to one named story exists and says what the reader can do ("They can read it, but not change or delete it.", `story/[id]/index.tsx:186`). Arriving end: nothing reaches a person without an account (ACT-01), no link or landing (ACT-02), no notification (ACT-05). Anchor 2 needs an *invitation* tied to a person or story; what exists is sharing among existing accounts, so 1. (Not 0, because a specific existing account can be brought to a specific story.) |
| D5 | Second story and reply loop | 10 | **1** | E1 | 2.5 | A next step exists only in general form on the post-story surfaces (Create tab, empty-state "Write a story"); the specific filled-in step "Tell a story about Dad" exists but only on the person page, off Home and off the T1 END (ACT-06). No reply action at all (ACT-04). |

Points = weight x score / 4: D1 = 14 x 2 / 4 = **7.0**; D3 = 16 x 1 / 4 = **4.0**; D5 = 10 x 1 / 4 = **2.5**. Total 13.5 of 40 possible for these three dimensions (ceiling 30 at E1).

Ship rule: **blocked.** G1.4 Fail; three open severity 4 (ACT-01, ACT-02, ACT-03); severity 3 in D1/D3 (ACT-04, ACT-05, ACT-07, ACT-08, ACT-09, ACT-10).

## 2. Metrics

| Metric | Value | Budget or anchor |
|---|---|---|
| Loop edges BUILT / FRICTION / BROKEN / UNBUILT | **3 / 3 / 1 / 3** (BUILT a, b, d; FRICTION c, h, j; BROKEN e; UNBUILT f, g, i) | D3 anchor 3 needs e, f, g BUILT: **0 of 3** |
| Required inputs and screens, install to first saved story | Inputs: email, code, name, story text, one person (created inline). **Onboarding debt: 0** extra inputs. Screens: sign-in (email), sign-in (code), welcome, Home, composer = 5. Title optional; date pre-filled with today. Tap counts: not taken (no TAP report for 2026-12-12 at time of writing) | D2 anchor 3 input list met; T1 budget 5 min not measurable at E1 |
| Can a person without an account be reached at all? | **No** (ACT-01) | yes/no |
| Person-named next step on the first screenful after the first story? | **No** (`36-story-just-saved.png`: Shared with / Edit / History / Delete; ACT-06) | D5 anchor 3 |
| PURE T1 (Walter / Alex), count of 3s | **14 / 10**, 3s: 0 / 0 | first report, no comparison |
| PURE T2 (Walter / Alex), count of 3s | **21 / 21**, 3s: 7 / 7 (every step UNBUILT or BROKEN) | first report, no comparison |
| D1, D3, D5 | 2 / 1 / 1, E1, points 7.0 / 4.0 / 2.5 | ceiling 3 |
| Findings with privacy_impact = needs-decision | **7**: ACT-01, ACT-02, ACT-03, ACT-04, ACT-05, ACT-10, ACT-12 | count |
| Untested loop US-IDs | All 39 INVITE / CLAIM / PROMPT / MEMORY / CONSENT IDs have no test carrying that ID. Built and untested by catalogue ID: US-CLAIM-01..05, -10 (behaviour covered under provisional IDs US-OWN-*, US-OFFER-*). Planned/New/Open with no code: every INVITE, PROMPT, MEMORY, CONSENT ID; US-CLAIM-09, -11 | handed to FN |

## 3. Loop graph

Live SQL definitions were taken from `grep -n "function api\.<name>" supabase/migrations/*.sql` (highest timestamp wins).

| Edge | US-IDs | Decision | Route | api.* | SQL file:line (live) | Status | Evidence |
|---|---|---|---|---|---|---|---|
| (a) Install, sign-in code | US-AUTH-01, -02 | 2026-10-31 auth | `src/app/(auth)/sign-in.tsx:31-38` | supabase auth OTP (`src/api/supabase.ts:125-130`) | n/a (GoTrue); template `supabase/templates/code.html` | **BUILT** | `01-sign-in.png`, `30-code.png`; US-AUTH-01 green. Large text: code field below the fold (`large-text/90-code-field-below-fold.png`) → VC |
| (b) Welcome and name | US-AUTH-05, -06 | 2026-11-26 lighter sign-up | `src/app/(auth)/welcome.tsx:77-91` | `api.complete_onboarding` | `20261126020000_offers_and_requests.sql:199` | **BUILT** | `31-welcome.png`; one field "Your name" |
| (c) First person added | US-GHOST-01, -05 | T1 criterion | `src/ui/StoryComposer.tsx:176` (inline); `src/app/person/new.tsx:13-18` | `api.create_profile` | `20261126000000_rules_hardening.sql:171` | **FRICTION** | Inline "+ Add “…” as a new person" works inside the composer (meets T1). People path lands on the person page, not the composer (ACT-13) |
| (d) First story saved | US-COMPOSE-01, -02, -05 | — | `src/app/(tabs)/create.tsx:47-52` | `api.create_story` | `20261126010000_teller_names_and_readers.sql:212` | **BUILT** | `27-create-ready.png`, `36-story-just-saved.png`; main.yaml:54-87. Rule text shows as soon as text is typed, before save (`StoryComposer.tsx:222-225`) |
| (e) Story reaches the mentioned person | US-INVITE-01..07, US-CONSENT-01 | B1, B4, C1 | `src/app/story/[id]/index.tsx:176-204`; `src/app/person/[id]/give.tsx` | `api.share_story`, `api.offer_profile`, `api.grant_manager`, `api.transfer_ownership` | share `20261126010000…:310`; grant `20261031000100_api.sql:160`; transfer `20261126000000…:243`; offer `20261126020000…:141` | **BROKEN** | "No Stories account uses that email yet."; no `supabase/functions`, no pg_net, templates hold only `code.html` (ACT-01). No notification of any kind (ACT-05). Offer to a non-user is stored, never delivered |
| (f) Read before sign-up, only that story | US-INVITE-03, US-CONSENT-05 | B2, G1.7 | none (only `(auth)/sign-in.tsx`, `(auth)/welcome.tsx` signed out) | none | none | **UNBUILT** | `app.json:8` scheme `stories` exists; no token route, no linking code (ACT-02) |
| (g) Respond from the story | US-MEMORY-01, US-CONSENT-01, -03 | B4, B7, G1.4 | `src/app/story/[id]/index.tsx:131-152`, `:210-234` | `api.unshare_story` (leave) only | `20261126010000…:318` | **UNBUILT** | Reader: "Remove from my stories"; co-owner subject: Edit/History/Delete; "Coming soon" at `:86` (ACT-03, ACT-04) |
| (h) Claim or be given the profile | US-CLAIM-06, -07, -08, -11 | 2, A1 | `src/app/(auth)/welcome.tsx:51-75`; `src/ui/Waiting.tsx:16-45` | `api.complete_onboarding` (claim), `api.respond_offer` | `20261126020000…:199`, `:180` | **FRICTION** | Works: US-OFFER-02 (`tests/e2e/handover.e2e.ts:39`) green; `31-claim-card.png`, `39-offer-pending.png`. Gaps: no keepSender/control line on the sign-up card (ACT-08), no arrival review (ACT-09), existing accounts with stories refused (ACT-12), A1 undo not built (honestly absent) |
| (i) Newcomer mentions someone new | US-CONNECT-* | B3 | `src/ui/StoryComposer.tsx:43`, `:84` | none for connections | none | **UNBUILT** | Can create own ghosts; cannot mention another account's claimed profile; `docs/decisions.md:44` (ACT-10) |
| (j) Second story from a named start | US-PROMPT-02, US-COMPOSE-06, US-HOME-05 | — | `src/app/person/[id]/index.tsx:70`; `src/app/(tabs)/index.tsx:35` | `api.create_story` | `20261126010000…:212` | **FRICTION** | Named start only on the person page; Home and the T1 END have none (ACT-06) |

```mermaid
flowchart LR
  A[a. Install + code] -->|BUILT| B[b. Welcome + name]
  B -->|BUILT| C[c. First person]
  C -->|FRICTION| D[d. First story saved]
  D -.->|BROKEN| E[e. Story reaches mentioned person]
  E -.->|UNBUILT| F[f. Read before sign-up]
  F -.->|UNBUILT| G[g. Respond from story]
  F -->|FRICTION| H[h. Claim profile]
  H -.->|UNBUILT| I[i. Newcomer mentions someone]
  D -->|FRICTION| J[j. Second story, named start]
  J --> D
  I -.-> D
```

(Arrow labels carry the status of the edge they lead into; BROKEN and UNBUILT are dashed.)

## 4. Walkthroughs

### T1 (Alex, alone) — four questions

| # | Screen (route) | Action | Q1 | Q2 | Q3 | Q4 | Evidence | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | /sign-in | Type email, "Email me a code" | Y | Y | Y | Y | `01-sign-in.png`; `sign-in.tsx:41-57` | Subtitle "Keep the stories of the people you love." says what the app is for |
| 2 | /sign-in (code) | Type or autofill 6-digit code | Y | Y | Y | Y | `30-code.png`; `sign-in.tsx:61-72` | Large text: field below the fold (`large-text/90-…png`) → VC handoff |
| 3 | /welcome | "Your name", Start | Y | Y | Y | Y | `31-welcome.png`; `welcome.tsx:79-89` | Nothing here says what the app is for; acceptable after step 1 |
| 4 | / (empty) | "Write a story" | Y | Y | Y | Y | `32-home-empty.png#region=49,860,1160,1440` | Generic; no named person, deficit title (ACT-07) |
| 5 | /create | Type the memory | Y | Y | N | Y | `34-create-empty.png`; `StoryComposer.tsx:196`, `:222-225` | Q3: placeholder "Type @ to mention someone" does not connect @ with "who is this about"; the rule appears in red once text exists. D2/effort → TAP handoff |
| 6 | /create picker | "+ Add “Dad” as a new person" | Y | Y | Y | Y | `26-create-mention-picker.png`; `StoryComposer.tsx:175-177` | T1 criterion met: never leaves the composer |
| 7 | /create | Find and tap "Save story" | Y | N | Y | Y | `34-create-empty.png#region=0,2380,1206,2622` | Q2: Save sits under the floating tab bar on the first screenful; needs keyboard dismissal and a scroll (main.yaml:75-80) → VC/TAP handoff |
| 8 | /story/[id] (T1 END) | Read the saved story | Y | Y | Y | Y | `36-story-just-saved.png` | Progress shown; "Only the people in this story can see it." No named next step (ACT-06) |

### T11 (Alex, second story)

| # | Screen | Action | Q1 | Q2 | Q3 | Q4 | Evidence | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | / (populated) | Look for a way to add something about the family | Y | N | — | — | `10-home.png` | No named start on Home; Create tab opens blank (ACT-06) |
| 2 | /people → /person/[id] | "Tell a story about Dad" | Y | N | Y | Y | `15-person.png#region=49,808,1160,953`; `person/[id]/index.tsx:70` | Works and pre-fills `@Dad` (`create.tsx:28-35`) but must be found two screens from Home |

Entry points into the composer (`grep -rn "'/create'" src/`, `grep -rn "about:" src/app`): `(tabs)/index.tsx:35` (blank, empty state only), Create tab (blank), `person/[id]/index.tsx:70` (`about`, named), `person/[id]/index.tsx:76` (`teller`, named teller). None named on Home.

### T2 (Sam, then Walter): invited read

- Alex can share only to an existing account's email (`story/[id]/index.tsx:180`). For Walter (ghost) or Sam without an account the server answers "No Stories account uses that email yet." (`20261126010000…:310`). Nothing is sent: no delivery code exists. **Blocks at edge (e)** (ACT-01).
- Even with a link, there is no route to land on (ACT-02). What the person would see instead: the generic sign-in, "Email me a code" (`01-sign-in.png`).
- For an existing account (Sam), a shared story appears in his feed marked "Shared with you" (`src/ui/story.tsx:75`), but he is not told (ACT-05). Reader view not in the pack (E0).

### T3 (Sam): add your memory

- Not reachable from any story: no "Add your memory" (ACT-04). Blocking file: `src/app/story/[id]/index.tsx:131-152` (reader) and `:210-234` (co-owner). Sam as co-owner (`03-story-coowner-sam.png`) can only Edit the original.

### T5 (Walter): claim

- Working path: Alex → "Give Dad their profile" → email → Walter signs up with that exact email → claim card "Alex added you as Walter Rivera / 6 stories so far. Is that you?" → "That's me" → name → Home (`31-claim-card.png`; US-OFFER-02 green).
- Walter cannot tell what Alex can still do on this card (the in-app OfferCard can: `Waiting.tsx:24`) and is not told claiming gives him control (ACT-08). No arrival review of the stories about him (ACT-09). A1 undo not built and not claimed: honest absence.
- If Walter already had an account with a story, "That's me" fails (ACT-12). Ghost Walter is never reached unless he happens to sign up with the offered email (ACT-01).
- "Not me" only hides the card locally (`welcome.tsx:71`); the offer stays pending and reappears as "1 thing is waiting for you" (`32-home-empty.png#region=49,478,1160,642`) → FN handoff.

### T9 (Dev): object to being mentioned

- Dev is not in the seed; walked from code. Priya cannot mention Dev's claimed profile at all (ACT-10), so T9 can only occur if Priya made a ghost Dev and Dev claimed it; Dev is then an owner/co-owner of the story and sees Edit / History / Delete only. No "keep this off my timeline", no removal request ("Stories with three or more people need a removal request. Coming soon.", `story/[id]/index.tsx:86`). **Blocks at edge (g)** (ACT-03).

## 5. PURE (1 easy, 2 some effort, 3 hard or fails)

| Scenario | # | Step | Walter | Alex | Why (one line, evidence) |
|---|---|---|---|---|---|
| T1 | 1 | Enter email, request code | 2 | 1 | Single field, clear button (`01-sign-in.png`); switching to mail is effort at 71 |
| T1 | 2 | Enter code | 2 | 1 | One-time-code autofill set (`sign-in.tsx:67-68`); app switch; large-text fold issue → VC |
| T1 | 3 | Name | 1 | 1 | One field (`31-welcome.png`) |
| T1 | 4 | Start writing from empty Home | 1 | 1 | One primary button (`32-home-empty.png`) |
| T1 | 5 | Write and mention with @ | 2 | 2 | @-mention is an unfamiliar convention; red rule text appears before save (`StoryComposer.tsx:222-225`) |
| T1 | 6 | Create Dad inline | 2 | 2 | Picker row appears above the field (`26-create-mention-picker.png`) |
| T1 | 7 | Save | 2 | 1 | Save under the tab bar; dismiss keyboard + scroll (`34-create-empty.png`) |
| T1 | 8 | See it saved and who sees it | 2 | 1 | "Only the people in this story can see it." (`36-story-just-saved.png`) |
| T2 | 1 | Alex sends the story to the person | 3 | 3 | BROKEN: "No Stories account uses that email yet." (ACT-01) |
| T2 | 2 | A message arrives | 3 | 3 | UNBUILT: no delivery (ACT-01) |
| T2 | 3 | Open the link | 3 | 3 | UNBUILT: no route (ACT-02) |
| T2 | 4 | Confirm email with a code | 3 | 3 | Sign-in exists but is not tied to an invite (ACT-02) |
| T2 | 5 | Read only that story | 3 | 3 | UNBUILT (ACT-02) |
| T2 | 6 | Say who sent it and what else is visible | 3 | 3 | UNBUILT (ACT-02) |
| T2 | 7 | Act: add memory or claim | 3 | 3 | Memory UNBUILT (ACT-04); claim only via a separate offer |

| Scenario | Persona | Sum | Steps rated 3 | Worst step |
|---|---|---|---|---|
| T1 | Walter | 14 | 0 | 5-8 (2 each) |
| T1 | Alex | 10 | 0 | 5, 6 (2) |
| T2 | Walter | 21 | 7 | 1 (send fails; everything after is unbuilt) |
| T2 | Alex | 21 | 7 | 1 |

Previous report: none (`ls docs/audits/*activation-loop*` empty before this run).

## 6. First-run value (D1) checklist

| Item | Answer | Evidence |
|---|---|---|
| Starter question naming a person | No | `grep -rniE "prompt\|question" src/app src/ui` → one code comment only (`welcome.tsx:12`) |
| Empty Home suggests a specific first memory | No, generic "Write a story" | `(tabs)/index.tsx:32-36`; `32-home-empty.png` |
| Welcome says what the app is for | Sign-in subtitle does ("Keep the stories of the people you love."); welcome does not | `sign-in.tsx:41`; `welcome.tsx:78` |
| First-run path needs others / empty social modules | No invite or find-friends step; no empty social modules | `35-you-new.png`, `33-people-empty.png` |
| Deficit labels | Yes: "No stories yet", "Just you so far", "No account yet" | `(tabs)/index.tsx:33`, `(tabs)/people.tsx:66`, `person/[id]/index.tsx:61` |
| Notebook view of own stories | Yes: Home feed with two sorts; person page per person | `10-home.png`, `15-person.png` |

## 7. Findings (most severe first)

edge / status / privacy: ACT-01 e/BROKEN/needs-decision; ACT-02 f/UNBUILT/needs-decision; ACT-03 g/UNBUILT/needs-decision; ACT-04 g/UNBUILT/needs-decision; ACT-05 e/UNBUILT/needs-decision; ACT-06 j/FRICTION/none; ACT-07 none/UNBUILT/none; ACT-08 h/FRICTION/none; ACT-09 h/FRICTION/none; ACT-10 i/UNBUILT/needs-decision; ACT-11 none/FRICTION/none; ACT-12 h/BROKEN/needs-decision; ACT-13 c/FRICTION/none

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| ACT-01 | 4 (raise: non-consenting) | D3 | T2 / US-INVITE-01, US-INVITE-02, US-INVITE-07 | /story/[id] | `supabase/migrations/20261126010000_teller_names_and_readers.sql:310` | The only way to send a story to a person (share_story, live definition 20261126010000:297) refuses any email without an account with 'No Stories account uses that email yet.', the UI field is labelled 'Share with (their Stories email)', and no outbound channel exists at all (0 edge functions, 0 pg_net calls, the only email template is the sign-in code), so a story about Walter or Sam can never reach them unless they already have an account and Alex knows its email; api.offer_profile accepts any email but sends nothing either. | Decision B1: 'the writer can attach an email or share a link, and that person receives "a story about you" with one tap to read it'; D3 anchor 3 'From a story, one tap offers to send that story to a person who is in it'; T2 start state is a person with no account. | L: Owner decision needed (B1/B2 mechanism). Options: (A) single-story invite link sent through the iOS share sheet by Alex: expo-sharing is already a dependency (src/app/person/[id]/book.tsx:76), needs a server-side invite token table + api.create_invite/redeem_invite, no provider, Alex chooses the channel; trade-off: link can be forwarded, needs expiry and revoke. (B) Stories sends an email to the address: needs an email provider (approval per CLAUDE.md, possibly paid) and pg_net or an edge function; trade-off: Stories becomes a sender to non-users, deliverability and consent wording. (C) A short code Alex shows or reads to Walter in person, redeemed at sign-in; no provider, no link forwarding, but only works face to face. Smallest is A. | `grep -nF 'No Stories account uses that email yet.' supabase/migrations/20261126010000_teller_names_and_readers.sql; ls supabase/functions 2>&1; grep -rlE 'pg_net\|net\.http\|create_invite' supabase/migrations/` |
| ACT-02 | 4 (raise: non-consenting) | D3 | T2 / US-INVITE-03, US-CONSENT-05 | /sign-in | `app.json:8` | The app registers the 'stories' URL scheme but no route accepts an invite token and there is no signed-out story view: the only signed-out screens are /sign-in and /welcome, so an invited person (if one could be invited) would land on a generic 'Email me a code' screen that names no sender and no story. | Decision B2: 'An invited person opens the one story they were sent after confirming their email with a code, with no profile setup'; G1.7; D3 anchor 3; US-INVITE-03 (land on the story with 'Add your memory'). | L: Owner decision needed (pre-sign-up scope). Options: (A) /invite/[token] route that shows sender name + story title + 'confirm your email to read', then after the code renders only that story with no onboarding; read access granted by a server-side single-story grant tied to the token; trade-off: new grant type to test against G1.7. (B) Skip the pre-code preview: the token only pre-selects the story after sign-in and onboarding (name still asked); simpler, but violates B2's 'no profile setup'. (C) Show nothing before the code but the sender's name; minimal leak, weaker motivation. All need ACT-01's token. | `grep -rliE 'token\|invite' src/app; ls src/app` |
| ACT-03 | 4 (raise: non-consenting) | G1.4 | T9, T5 / US-CONSENT-01, US-CONSENT-03, US-DELETE-05 | /story/[id] | `src/app/story/[id]/index.tsx:144` | A person written about has no response that starts from the story: a reader sees only 'Remove from my stories' (ReaderNote, :131-152), which ends a share and does not hide a story about oneself; a subject who is a co-owner (Walter after claiming, Dev after claiming) sees only the sharing card, Edit, History and a red Delete (CoownerControls, :210-234), so the only way to object takes the story away from everyone; 'keep this off my timeline' and the removal request are absent (0 grep hits apart from the 'Coming soon' line at :86). | G1.4: 'A person who is written about can see the story and has a way to respond that starts from the story: hide it from their timeline, or the removal flow'; decision B4; T9 success criteria. | M: Owner decision needed (B4 semantics). Options: (A) 'Keep off my timeline' as a per-profile hide row (new server concept app.story_hidden, filtered in list_stories for that profile's page only; story stays for others), plus a neutral note to the author; (B) start with the removal request only (decisions 2026-10-30 3+ rule) and treat Delete as the 2-person case; heavier and slower to ship; (C) interim: a 'This is about me and I'd rather it wasn't here' request routed to the teller's side through the existing requests table (api.request_profile pattern), no new visibility concept. A is the smallest that satisfies G1.4. | `grep -rniE 'off my timeline\|hide from\|removal request' src/ \| grep -v 'Coming soon'` |
| ACT-04 | 3 | D3 | T3, T2 / US-MEMORY-01, US-MEMORY-02, US-INVITE-03 | /story/[id] | `src/app/story/[id]/index.tsx:131` | No story screen offers 'Add your memory' or 'I remember this' (0 grep hits in src/); Sam, reading a story he was part of, can only Edit the original (as co-owner) or 'Remove from my stories' (as reader), so the reply half of the loop does not exist; the reader view is also not in the evidence pack, so this is E0 from code. | Decision B7 ('the reply to a story is a memory'); D3 anchor 3 and D5 anchor 3 ('Add your memory' one tap from the card); T3 success criteria. | L: Owner decision needed (B7 visibility). Options: (A) a memory is a new story with teller = the replier and a link to the original, audience copied from the original at save time (B7 literal), shown under the original; (B) audience = the original's people only (narrower, simpler to explain); (C) a memory is a new version-like annotation on the original (no new story; weaker ownership, conflicts with 'its own piece'). A follows B7. | `grep -rniE 'add your memory\|I remember this' src/` |
| ACT-05 | 3 | D3 | T2, T9, T10 / US-CONSENT-01, US-NOTIF-01 | / | `docs/decisions.md:138` | A person who has an account and is mentioned in a new story (Sam as manager of Dad, Walter after claiming) is never told: there are no notifications outside the app (decisions.md:138 'Not yet'), and inside the app Home's only attention surface is the WaitingBanner, which counts offers and requests only, so a new story about you is just another card in the feed. | Decision B4 ('The mentioned person is notified') and C1 (event notification for 'a story about you / your people'); US-CONSENT-01 (MVP). | M: Owner decision needed (channel). Options: (A) in-app only: an 'About you' line on Home listing stories that mention your own profile since your last visit (no provider, no lock-screen text, ends); (B) push notification with no story text (G1.8): needs Expo push setup and an Apple Developer account; (C) email digest: needs a provider (approval). A is size M with no provider. | `grep -rniE 'notif\|about you\|new since' src/app src/ui` |
| ACT-06 | 3 | D5 | T1, T11 / US-COMPOSE-06, US-HOME-05, US-PROMPT-02 | /story/[id] | `src/app/(tabs)/create.tsx:51` | After saving a first story Alex lands on the story screen (create.tsx:51) whose first screenful offers sharing by Stories email, Edit, History and Delete and no person-named next step; Home with stories shows only the waiting banner, a sort control and the feed; the only entry that pre-fills a person ('Tell a story about Dad', person/[id]/index.tsx:70) is two screens away under People, and the Create tab and the empty-state 'Write a story' open a blank composer. | D5 anchor 3: 'The first screenful has a specific, filled-in next step'; T11 success criterion (second story from a starting point that already names a person); docs/product.md Validation names second-story creation. | S: S, no privacy impact: on the story screen for the creator, add a primary 'Tell another story about <first mentioned person>' that pushes { pathname: '/create', params: { about } }; on Home, add one card naming the person in the latest story with the same action (dismissible, G3.6). | `grep -rn 'params: { about' src/app` |
| ACT-07 | 3 | D1 | T1 / US-HOME-05, US-PROMPT-01, US-PROMPT-02 | / | `src/app/(tabs)/index.tsx:33` | A new account's Home is a deficit-labelled empty state ('No stories yet') with a generic 'Write a story' that opens a blank composer; there is no starter question naming a person anywhere in src/ (the only 'question' hit is a code comment), so Alex alone is never asked about Dad or anyone else. | D1 anchor 3: 'a question about a named person that Alex can answer without that person joining ... no deficit labels'; US-HOME-05; T1 task wording ('Write down one thing you remember about your father'). | M: M, no privacy impact: replace the empty state with one starter question from a small local list ('What is one thing you remember about your father?'); answering opens the composer with the question kept as the prompt and the inline '+ Add ... as a new person' ready; once a person exists, name them ('What did Dad teach you?'). Drop the 'No stories yet' title. | `grep -nF 'No stories yet' 'src/app/(tabs)/index.tsx'; grep -rniE 'prompt\|question' src/app src/ui \| grep -v '^.*\* '` |
| ACT-08 | 3 (raise: non-consenting) | D3 | T5 / US-CLAIM-07, US-CONSENT-05, US-CLAIM-06 | /welcome | `src/app/(auth)/welcome.tsx:59` | The sign-up claim card shows only 'Alex added you as Walter Rivera' and '6 stories so far. Is that you?': it does not say that claiming gives Walter control, nor what Alex can still do (keepSender), although the in-app OfferCard for an existing account does say '<from> stays on to help' (Waiting.tsx:24); the 14-day undo (A1) is not built and is honestly not mentioned. | T5 success: 'He can say what Alex can still do'; US-CONSENT-05: an invitation tied to a profile 'states that a profile and a number of stories about him exist and that claiming it gives him control'. | S: S, no privacy impact: in welcome.tsx:58-60 add the same detail line as OfferCard (offer.keepSender ? '<from> stays on to help' : '<from> steps back') and one sentence 'If you say yes, this profile is yours to look after.' | `grep -c 'keepSender' 'src/app/(auth)/welcome.tsx'` |
| ACT-09 | 3 (raise: non-consenting) | D3 | T5 / US-CLAIM-11 | /welcome | `src/app/(auth)/welcome.tsx:32` | After 'That's me' and a name, completeOnboarding sets the session and the router drops Walter on the general Home feed sorted by 'Recently added'; nothing walks him through the stories about him, says who wrote each and who can see it, or offers leave / add memory / object per story (the post-claim screen is not in the evidence pack). | US-CLAIM-11 and T5 success: 'He finds the stories about him and the three choices on each: leave it, add his memory, object.' | M: M, no privacy impact on its own: after a claim, route to the claimed profile page (/person/<id>) with a one-time header 'These stories are about you' sorted oldest first; the per-story choices arrive with ACT-03 and ACT-04. | `grep -n 'router' 'src/app/(auth)/welcome.tsx'` |
| ACT-10 | 3 | D3 | T9, T3 / US-CONNECT-01 | /create | `src/ui/StoryComposer.tsx:43` | The mention picker lists only profiles the writer owns or manages (StoryComposer.tsx:43, filtered at :84), and connections (B3) do not exist (0 grep hits), so once Walter or Sam joins, neither can mention Alex's own profile or another account's claimed profile; the loop's next turn (the newcomer writes about the person who invited them) either stalls or makes a duplicate ghost '+ Add “Alex” as a new person'. | Decision B3: two accounts connect by mutual acceptance; a connection allows mentioning each other's claimed profile. Known gap recorded at docs/decisions.md:44. | L: Owner decision needed (connection trigger). Options: (A) accepting an invite (ACT-01) creates the connection automatically; (B) an explicit 'Connect' request between accounts, accepted in Waiting; (C) a mention of an unconnected account becomes a pending connection request. A rides on the invite and adds no new UI. | `grep -rniE 'connect\|connection' src/app src/api/contract.ts` |
| ACT-11 | 2 | D1 | T1 / US-HOME-05, US-GHOST-01 | /people | `src/app/(tabs)/people.tsx:66` | The first-run path carries two labels that count what is missing: People's empty state 'Just you so far' and every ghost's subtitle 'No account yet' (People rows and the person page), which frame being alone and writing about non-users as temporary. | D1 anchor 3: 'no deficit labels'; anchor 2 names 'labels that count what is missing ("No stories", "no account yet")' as what holds D1 at 2. | S: S, no privacy impact: drop 'No account yet' from the subtitle (keep it only inside the Give card where it matters) and retitle the People empty state around adding the first person (for example 'Who do you want to remember?'). | `grep -rnF -e 'Just you so far' -e 'No account yet' src/app` |
| ACT-12 | 2 | D3 | T5 / US-CLAIM-08, US-REQ-04 | /you | `supabase/migrations/20261126020000_offers_and_requests.sql:75` | An existing account whose own profile already has a story (Sam, or Walter if he signed up before Alex's offer) is shown 'That's me' on the OfferCard (Waiting.tsx:38) but accepting fails with 'Your own profile already has stories. Joining two profiles into one isn't possible yet.' (adopt_self), so the claim edge dead-ends for exactly the people most engaged; the baseline e2e run, which includes US-REQ-04 in tests/e2e/handover.e2e.ts:172, passed 121 of 121 real tests (base-e2e.log:43), so the refusal is current behaviour. | Decision 2 ('Claiming is complete ... previous self profile is merged') with A1/A2; T5 'Walter ends with one profile that is him'. | S: Owner decision needed (merge is hard to undo, decision 2). Options: (A) build merge with the A2 confirmation and the A1 14-day undo; (B) until merge exists, hide 'That's me' for such accounts and say plainly that joining two profiles is not built (honest absence, G4); (C) let the owner make the recipient a manager instead as an interim. B is size S. | `npm run test:e2e -- tests/e2e/handover.e2e.ts -t 'US-REQ-04'` |
| ACT-13 | 2 | D1 | T1 / US-GHOST-01, US-GHOST-05 | /person/new | `src/app/person/new.tsx:17` | A person who starts with People > Add a person ('I added Dad to write about him') lands on Dad's page, not in a composer about Dad; the next step 'Tell a story about Dad' is the page's primary button, so the journey recovers with one extra screen, but the intent is not carried. | T1 success criterion and D2 anchor 2 ('the person can be added without leaving the composer'); edge (c) journey continuity. | S: S, no privacy impact: when /person/new was opened from People with no other intent, replace to { pathname: '/create', params: { about: id } } after save (or offer both: 'Write about Dad now' / 'Later'). | `grep -nF 'router.push(`/person/${id}`);' src/app/person/new.tsx` |

```json
[
 {
  "id": "ACT-01",
  "skill": "audit-activation-loop",
  "severity": 4,
  "severity_raise": "non-consenting",
  "gate_or_dimension": "D3",
  "scenario": [
   "T2"
  ],
  "user_story": [
   "US-INVITE-01",
   "US-INVITE-02",
   "US-INVITE-07"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "supabase/migrations/20261126010000_teller_names_and_readers.sql:310",
   "src/app/story/[id]/index.tsx:180",
   "supabase/migrations/20261031000100_api.sql:160",
   "supabase/migrations/20261126000000_rules_hardening.sql:243",
   "supabase/migrations/20261126020000_offers_and_requests.sql:141"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/36-story-just-saved.png#region=49,872,1160,1550",
    "e2e/artifacts/screens/default/03-story-coowner-sam.png#region=49,1280,1160,1960"
   ],
   "flow_steps": [],
   "command": "grep -rnF 'No Stories account uses that email yet.' supabase/migrations/; ls supabase/functions; grep -rln 'pg_net\\|net\\.http' supabase/migrations/; ls supabase/templates/",
   "output_excerpt": "20261126010000_teller_names_and_readers.sql:310:  if target_self is null then perform app.invalid('No Stories account uses that email yet.'); end if; | ls: supabase/functions: No such file or directory | (no pg_net) | code.html",
   "quoted_text": "No Stories account uses that email yet."
  },
  "observed": "The only way to send a story to a person (share_story, live definition 20261126010000:297) refuses any email without an account with 'No Stories account uses that email yet.', the UI field is labelled 'Share with (their Stories email)', and no outbound channel exists at all (0 edge functions, 0 pg_net calls, the only email template is the sign-in code), so a story about Walter or Sam can never reach them unless they already have an account and Alex knows its email; api.offer_profile accepts any email but sends nothing either.",
  "expected": "Decision B1: 'the writer can attach an email or share a link, and that person receives \"a story about you\" with one tap to read it'; D3 anchor 3 'From a story, one tap offers to send that story to a person who is in it'; T2 start state is a person with no account.",
  "fix": "Owner decision needed (B1/B2 mechanism). Options: (A) single-story invite link sent through the iOS share sheet by Alex: expo-sharing is already a dependency (src/app/person/[id]/book.tsx:76), needs a server-side invite token table + api.create_invite/redeem_invite, no provider, Alex chooses the channel; trade-off: link can be forwarded, needs expiry and revoke. (B) Stories sends an email to the address: needs an email provider (approval per CLAUDE.md, possibly paid) and pg_net or an edge function; trade-off: Stories becomes a sender to non-users, deliverability and consent wording. (C) A short code Alex shows or reads to Walter in person, redeemed at sign-in; no provider, no link forwarding, but only works face to face. Smallest is A.",
  "fix_size": "L",
  "verify": {
   "method": "grep",
   "how": "grep -nF 'No Stories account uses that email yet.' supabase/migrations/20261126010000_teller_names_and_readers.sql; ls supabase/functions 2>&1; grep -rlE 'pg_net|net\\.http|create_invite' supabase/migrations/",
   "confirms_if": "1 match at line 310, 'No such file or directory', and no file listed by the last grep",
   "fixed_if": "share_story (or a new invite function) no longer raises for unknown emails and a migration defines an invite/delivery mechanism"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "e",
   "edge_status": "BROKEN",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-02",
  "skill": "audit-activation-loop",
  "severity": 4,
  "severity_raise": "non-consenting",
  "gate_or_dimension": "D3",
  "scenario": [
   "T2"
  ],
  "user_story": [
   "US-INVITE-03",
   "US-CONSENT-05"
  ],
  "route": "/sign-in",
  "state": "new-user",
  "files": [
   "app.json:8",
   "src/app/(auth)/sign-in.tsx:41",
   "src/app/_layout.tsx:1"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/01-sign-in.png"
   ],
   "flow_steps": [],
   "command": "grep -nF '\"scheme\": \"stories\"' app.json; grep -rliE 'token|invite' src/app; grep -rn 'useLinking\\|Linking\\.\\|getInitialURL' src/; ls src/app src/app/'(auth)'",
   "output_excerpt": "8:    \"scheme\": \"stories\", | (no route mentions token or invite) | (no linking code) | (auth): sign-in.tsx welcome.tsx",
   "quoted_text": "\"scheme\": \"stories\","
  },
  "observed": "The app registers the 'stories' URL scheme but no route accepts an invite token and there is no signed-out story view: the only signed-out screens are /sign-in and /welcome, so an invited person (if one could be invited) would land on a generic 'Email me a code' screen that names no sender and no story.",
  "expected": "Decision B2: 'An invited person opens the one story they were sent after confirming their email with a code, with no profile setup'; G1.7; D3 anchor 3; US-INVITE-03 (land on the story with 'Add your memory').",
  "fix": "Owner decision needed (pre-sign-up scope). Options: (A) /invite/[token] route that shows sender name + story title + 'confirm your email to read', then after the code renders only that story with no onboarding; read access granted by a server-side single-story grant tied to the token; trade-off: new grant type to test against G1.7. (B) Skip the pre-code preview: the token only pre-selects the story after sign-in and onboarding (name still asked); simpler, but violates B2's 'no profile setup'. (C) Show nothing before the code but the sender's name; minimal leak, weaker motivation. All need ACT-01's token.",
  "fix_size": "L",
  "verify": {
   "method": "grep",
   "how": "grep -rliE 'token|invite' src/app; ls src/app",
   "confirms_if": "first command prints nothing and src/app has no invite route",
   "fixed_if": "a route file such as src/app/invite/[token].tsx appears and the grep lists it"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "f",
   "edge_status": "UNBUILT",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-03",
  "skill": "audit-activation-loop",
  "severity": 4,
  "severity_raise": "non-consenting",
  "gate_or_dimension": "G1.4",
  "scenario": [
   "T9",
   "T5"
  ],
  "user_story": [
   "US-CONSENT-01",
   "US-CONSENT-03",
   "US-DELETE-05"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "src/app/story/[id]/index.tsx:144",
   "src/app/story/[id]/index.tsx:210",
   "src/app/story/[id]/index.tsx:86",
   "docs/decisions.md:92"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/03-story-coowner-sam.png#region=49,1280,1160,2490"
   ],
   "flow_steps": [],
   "command": "grep -rniE 'add your memory|I remember this|off my timeline|hide from|removal request' src/; sed -n 131,152p 'src/app/story/[id]/index.tsx'",
   "output_excerpt": "src/app/story/[id]/index.tsx:86:          Stories with three or more people need a removal request. Coming soon.",
   "quoted_text": "Remove from my stories"
  },
  "observed": "A person written about has no response that starts from the story: a reader sees only 'Remove from my stories' (ReaderNote, :131-152), which ends a share and does not hide a story about oneself; a subject who is a co-owner (Walter after claiming, Dev after claiming) sees only the sharing card, Edit, History and a red Delete (CoownerControls, :210-234), so the only way to object takes the story away from everyone; 'keep this off my timeline' and the removal request are absent (0 grep hits apart from the 'Coming soon' line at :86).",
  "expected": "G1.4: 'A person who is written about can see the story and has a way to respond that starts from the story: hide it from their timeline, or the removal flow'; decision B4; T9 success criteria.",
  "fix": "Owner decision needed (B4 semantics). Options: (A) 'Keep off my timeline' as a per-profile hide row (new server concept app.story_hidden, filtered in list_stories for that profile's page only; story stays for others), plus a neutral note to the author; (B) start with the removal request only (decisions 2026-10-30 3+ rule) and treat Delete as the 2-person case; heavier and slower to ship; (C) interim: a 'This is about me and I'd rather it wasn't here' request routed to the teller's side through the existing requests table (api.request_profile pattern), no new visibility concept. A is the smallest that satisfies G1.4.",
  "fix_size": "M",
  "verify": {
   "method": "grep",
   "how": "grep -rniE 'off my timeline|hide from|removal request' src/ | grep -v 'Coming soon'",
   "confirms_if": "no output",
   "fixed_if": "a control for hiding from one's timeline or requesting removal is found in src/app/story/[id]/index.tsx"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "g",
   "edge_status": "UNBUILT",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-04",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "none",
  "gate_or_dimension": "D3",
  "scenario": [
   "T3",
   "T2"
  ],
  "user_story": [
   "US-MEMORY-01",
   "US-MEMORY-02",
   "US-INVITE-03"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "src/app/story/[id]/index.tsx:131",
   "docs/decisions.md:119",
   "docs/decisions.md:95"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [
    "e2e/artifacts/screens/default/03-story-coowner-sam.png#region=49,1280,1160,2490"
   ],
   "flow_steps": [],
   "command": "grep -rniE 'add your memory|I remember this' src/",
   "output_excerpt": "(no output)",
   "quoted_text": "added memories for readers (B5, B7) are not built yet"
  },
  "observed": "No story screen offers 'Add your memory' or 'I remember this' (0 grep hits in src/); Sam, reading a story he was part of, can only Edit the original (as co-owner) or 'Remove from my stories' (as reader), so the reply half of the loop does not exist; the reader view is also not in the evidence pack, so this is E0 from code.",
  "expected": "Decision B7 ('the reply to a story is a memory'); D3 anchor 3 and D5 anchor 3 ('Add your memory' one tap from the card); T3 success criteria.",
  "fix": "Owner decision needed (B7 visibility). Options: (A) a memory is a new story with teller = the replier and a link to the original, audience copied from the original at save time (B7 literal), shown under the original; (B) audience = the original's people only (narrower, simpler to explain); (C) a memory is a new version-like annotation on the original (no new story; weaker ownership, conflicts with 'its own piece'). A follows B7.",
  "fix_size": "L",
  "verify": {
   "method": "grep",
   "how": "grep -rniE 'add your memory|I remember this' src/",
   "confirms_if": "no output",
   "fixed_if": "a match in src/app/story/[id]/index.tsx or src/ui/story.tsx"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "g",
   "edge_status": "UNBUILT",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-05",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "none",
  "gate_or_dimension": "D3",
  "scenario": [
   "T2",
   "T9",
   "T10"
  ],
  "user_story": [
   "US-CONSENT-01",
   "US-NOTIF-01"
  ],
  "route": "/",
  "state": "populated",
  "files": [
   "docs/decisions.md:138",
   "src/app/(tabs)/index.tsx:16",
   "src/ui/Waiting.tsx:99"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/02-home-sam.png",
    "e2e/artifacts/screens/default/10-home.png#region=49,478,1160,642"
   ],
   "flow_steps": [],
   "command": "grep -rniE 'notif|about you|new since' src/app src/ui",
   "output_excerpt": "(no output)",
   "quoted_text": "notifications outside the app"
  },
  "observed": "A person who has an account and is mentioned in a new story (Sam as manager of Dad, Walter after claiming) is never told: there are no notifications outside the app (decisions.md:138 'Not yet'), and inside the app Home's only attention surface is the WaitingBanner, which counts offers and requests only, so a new story about you is just another card in the feed.",
  "expected": "Decision B4 ('The mentioned person is notified') and C1 (event notification for 'a story about you / your people'); US-CONSENT-01 (MVP).",
  "fix": "Owner decision needed (channel). Options: (A) in-app only: an 'About you' line on Home listing stories that mention your own profile since your last visit (no provider, no lock-screen text, ends); (B) push notification with no story text (G1.8): needs Expo push setup and an Apple Developer account; (C) email digest: needs a provider (approval). A is size M with no provider.",
  "fix_size": "M",
  "verify": {
   "method": "grep",
   "how": "grep -rniE 'notif|about you|new since' src/app src/ui",
   "confirms_if": "no output",
   "fixed_if": "a Home or You component lists new stories mentioning the signed-in person's profile"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "e",
   "edge_status": "UNBUILT",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-06",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "none",
  "gate_or_dimension": "D5",
  "scenario": [
   "T1",
   "T11"
  ],
  "user_story": [
   "US-COMPOSE-06",
   "US-HOME-05",
   "US-PROMPT-02"
  ],
  "route": "/story/[id]",
  "state": "populated",
  "files": [
   "src/app/(tabs)/create.tsx:51",
   "src/app/story/[id]/index.tsx:126",
   "src/app/(tabs)/index.tsx:35",
   "src/app/person/[id]/index.tsx:70"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/36-story-just-saved.png#region=0,1580,1206,2622",
    "e2e/artifacts/screens/default/10-home.png#region=0,450,1206,2330"
   ],
   "flow_steps": [
    "e2e/flows/main.yaml:79-87"
   ],
   "command": "grep -rn \"'/create'\" src/; grep -rn 'about:' src/app",
   "output_excerpt": "src/app/(tabs)/index.tsx:35: ...router.push('/create')... | src/app/person/[id]/index.tsx:70: ...params: { about: id }...",
   "quoted_text": "router.push(`/story/${id}`);"
  },
  "observed": "After saving a first story Alex lands on the story screen (create.tsx:51) whose first screenful offers sharing by Stories email, Edit, History and Delete and no person-named next step; Home with stories shows only the waiting banner, a sort control and the feed; the only entry that pre-fills a person ('Tell a story about Dad', person/[id]/index.tsx:70) is two screens away under People, and the Create tab and the empty-state 'Write a story' open a blank composer.",
  "expected": "D5 anchor 3: 'The first screenful has a specific, filled-in next step'; T11 success criterion (second story from a starting point that already names a person); docs/product.md Validation names second-story creation.",
  "fix": "S, no privacy impact: on the story screen for the creator, add a primary 'Tell another story about <first mentioned person>' that pushes { pathname: '/create', params: { about } }; on Home, add one card naming the person in the latest story with the same action (dismissible, G3.6).",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -rn 'params: { about' src/app",
   "confirms_if": "exactly 1 match, at src/app/person/[id]/index.tsx:70",
   "fixed_if": "matches in src/app/story/[id]/index.tsx and src/app/(tabs)/index.tsx"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "j",
   "edge_status": "FRICTION",
   "privacy_impact": "none"
  }
 },
 {
  "id": "ACT-07",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "none",
  "gate_or_dimension": "D1",
  "scenario": [
   "T1"
  ],
  "user_story": [
   "US-HOME-05",
   "US-PROMPT-01",
   "US-PROMPT-02"
  ],
  "route": "/",
  "state": "empty",
  "files": [
   "src/app/(tabs)/index.tsx:33",
   "src/app/(tabs)/index.tsx:35"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/32-home-empty.png#region=49,860,1160,1440"
   ],
   "flow_steps": [
    "e2e/flows/main.yaml:21-24"
   ],
   "command": "grep -rniE 'prompt|question' src/app src/ui",
   "output_excerpt": "src/app/(auth)/welcome.tsx:12: * First sign-in. One question: your name. ...",
   "quoted_text": "No stories yet"
  },
  "observed": "A new account's Home is a deficit-labelled empty state ('No stories yet') with a generic 'Write a story' that opens a blank composer; there is no starter question naming a person anywhere in src/ (the only 'question' hit is a code comment), so Alex alone is never asked about Dad or anyone else.",
  "expected": "D1 anchor 3: 'a question about a named person that Alex can answer without that person joining ... no deficit labels'; US-HOME-05; T1 task wording ('Write down one thing you remember about your father').",
  "fix": "M, no privacy impact: replace the empty state with one starter question from a small local list ('What is one thing you remember about your father?'); answering opens the composer with the question kept as the prompt and the inline '+ Add ... as a new person' ready; once a person exists, name them ('What did Dad teach you?'). Drop the 'No stories yet' title.",
  "fix_size": "M",
  "verify": {
   "method": "grep",
   "how": "grep -nF 'No stories yet' 'src/app/(tabs)/index.tsx'; grep -rniE 'prompt|question' src/app src/ui | grep -v '^.*\\* '",
   "confirms_if": "1 match for the first command and no output for the second",
   "fixed_if": "0 matches for 'No stories yet' and a starter-question component appears in src/"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "none",
   "edge_status": "UNBUILT",
   "privacy_impact": "none"
  }
 },
 {
  "id": "ACT-08",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "non-consenting",
  "gate_or_dimension": "D3",
  "scenario": [
   "T5"
  ],
  "user_story": [
   "US-CLAIM-07",
   "US-CONSENT-05",
   "US-CLAIM-06"
  ],
  "route": "/welcome",
  "state": "new-user",
  "files": [
   "src/app/(auth)/welcome.tsx:59",
   "src/ui/Waiting.tsx:24"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/31-claim-card.png#region=49,398,1160,672"
   ],
   "flow_steps": [],
   "command": "grep -rn 'keep_sender\\|keepSender\\|keepMe' src/app src/ui; grep -rniE '14 days|undo' 'src/app/(auth)/welcome.tsx' src/ui/Waiting.tsx",
   "output_excerpt": "src/ui/Waiting.tsx:24:    offer.keepSender ? `${offer.fromName} stays on to help` : null, | (no keepSender in welcome.tsx; no undo)",
   "quoted_text": "so far. Is that you?"
  },
  "observed": "The sign-up claim card shows only 'Alex added you as Walter Rivera' and '6 stories so far. Is that you?': it does not say that claiming gives Walter control, nor what Alex can still do (keepSender), although the in-app OfferCard for an existing account does say '<from> stays on to help' (Waiting.tsx:24); the 14-day undo (A1) is not built and is honestly not mentioned.",
  "expected": "T5 success: 'He can say what Alex can still do'; US-CONSENT-05: an invitation tied to a profile 'states that a profile and a number of stories about him exist and that claiming it gives him control'.",
  "fix": "S, no privacy impact: in welcome.tsx:58-60 add the same detail line as OfferCard (offer.keepSender ? '<from> stays on to help' : '<from> steps back') and one sentence 'If you say yes, this profile is yours to look after.'",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -c 'keepSender' 'src/app/(auth)/welcome.tsx'",
   "confirms_if": "0",
   "fixed_if": "1 or more"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "h",
   "edge_status": "FRICTION",
   "privacy_impact": "none"
  }
 },
 {
  "id": "ACT-09",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "non-consenting",
  "gate_or_dimension": "D3",
  "scenario": [
   "T5"
  ],
  "user_story": [
   "US-CLAIM-11"
  ],
  "route": "/welcome",
  "state": "new-user",
  "files": [
   "src/app/(auth)/welcome.tsx:32",
   "docs/user-stories.md:1343"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [],
   "flow_steps": [],
   "command": "sed -n 28,41p 'src/app/(auth)/welcome.tsx'",
   "output_excerpt": "const me = await api.completeOnboarding(name, undefined, claim?.id); ... client.setQueryData(keys.me, me);",
   "quoted_text": "Review what was written about me when I arrive"
  },
  "observed": "After 'That's me' and a name, completeOnboarding sets the session and the router drops Walter on the general Home feed sorted by 'Recently added'; nothing walks him through the stories about him, says who wrote each and who can see it, or offers leave / add memory / object per story (the post-claim screen is not in the evidence pack).",
  "expected": "US-CLAIM-11 and T5 success: 'He finds the stories about him and the three choices on each: leave it, add his memory, object.'",
  "fix": "M, no privacy impact on its own: after a claim, route to the claimed profile page (/person/<id>) with a one-time header 'These stories are about you' sorted oldest first; the per-story choices arrive with ACT-03 and ACT-04.",
  "fix_size": "M",
  "verify": {
   "method": "grep",
   "how": "grep -n 'router' 'src/app/(auth)/welcome.tsx'",
   "confirms_if": "no output (welcome never routes after a claim)",
   "fixed_if": "a router.replace/push to the claimed profile or a review screen after completeOnboarding with a claim"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "h",
   "edge_status": "FRICTION",
   "privacy_impact": "none"
  }
 },
 {
  "id": "ACT-10",
  "skill": "audit-activation-loop",
  "severity": 3,
  "severity_raise": "none",
  "gate_or_dimension": "D3",
  "scenario": [
   "T9",
   "T3"
  ],
  "user_story": [
   "US-CONNECT-01"
  ],
  "route": "/create",
  "state": "populated",
  "files": [
   "src/ui/StoryComposer.tsx:43",
   "src/ui/StoryComposer.tsx:84",
   "docs/decisions.md:44"
  ],
  "evidence": {
   "level": "E0",
   "screenshots": [
    "e2e/artifacts/screens/default/26-create-mention-picker.png"
   ],
   "flow_steps": [],
   "command": "grep -rniE 'connect|connection' src/app src/api/contract.ts",
   "output_excerpt": "(no output)",
   "quoted_text": "People the signed-in account owns or manages."
  },
  "observed": "The mention picker lists only profiles the writer owns or manages (StoryComposer.tsx:43, filtered at :84), and connections (B3) do not exist (0 grep hits), so once Walter or Sam joins, neither can mention Alex's own profile or another account's claimed profile; the loop's next turn (the newcomer writes about the person who invited them) either stalls or makes a duplicate ghost '+ Add “Alex” as a new person'.",
  "expected": "Decision B3: two accounts connect by mutual acceptance; a connection allows mentioning each other's claimed profile. Known gap recorded at docs/decisions.md:44.",
  "fix": "Owner decision needed (connection trigger). Options: (A) accepting an invite (ACT-01) creates the connection automatically; (B) an explicit 'Connect' request between accounts, accepted in Waiting; (C) a mention of an unconnected account becomes a pending connection request. A rides on the invite and adds no new UI.",
  "fix_size": "L",
  "verify": {
   "method": "grep",
   "how": "grep -rniE 'connect|connection' src/app src/api/contract.ts",
   "confirms_if": "no output",
   "fixed_if": "contract.ts declares a connection API and the composer offers connected profiles"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "i",
   "edge_status": "UNBUILT",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-11",
  "skill": "audit-activation-loop",
  "severity": 2,
  "severity_raise": "none",
  "gate_or_dimension": "D1",
  "scenario": [
   "T1"
  ],
  "user_story": [
   "US-HOME-05",
   "US-GHOST-01"
  ],
  "route": "/people",
  "state": "empty",
  "files": [
   "src/app/(tabs)/people.tsx:66",
   "src/app/person/[id]/index.tsx:61",
   "src/app/(tabs)/people.tsx:12"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/33-people-empty.png",
    "e2e/artifacts/screens/default/15-person.png#region=49,520,760,580"
   ],
   "flow_steps": [],
   "command": "grep -rnF 'Just you so far' src/app; grep -rnF 'No account yet' src/app",
   "output_excerpt": "src/app/(tabs)/people.tsx:66: ... title=\"Just you so far\" ... | people.tsx:12 and person/[id]/index.tsx:61: 'No account yet'",
   "quoted_text": "Just you so far"
  },
  "observed": "The first-run path carries two labels that count what is missing: People's empty state 'Just you so far' and every ghost's subtitle 'No account yet' (People rows and the person page), which frame being alone and writing about non-users as temporary.",
  "expected": "D1 anchor 3: 'no deficit labels'; anchor 2 names 'labels that count what is missing (\"No stories\", \"no account yet\")' as what holds D1 at 2.",
  "fix": "S, no privacy impact: drop 'No account yet' from the subtitle (keep it only inside the Give card where it matters) and retitle the People empty state around adding the first person (for example 'Who do you want to remember?').",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -rnF -e 'Just you so far' -e 'No account yet' src/app",
   "confirms_if": "3 matches",
   "fixed_if": "0 matches outside the Give card"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "none",
   "edge_status": "FRICTION",
   "privacy_impact": "none"
  }
 },
 {
  "id": "ACT-12",
  "skill": "audit-activation-loop",
  "severity": 2,
  "severity_raise": "none",
  "gate_or_dimension": "D3",
  "scenario": [
   "T5"
  ],
  "user_story": [
   "US-CLAIM-08",
   "US-REQ-04"
  ],
  "route": "/you",
  "state": "populated",
  "files": [
   "supabase/migrations/20261126020000_offers_and_requests.sql:75",
   "src/ui/Waiting.tsx:38"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [],
   "flow_steps": [],
   "command": "grep -nF 'Your own profile already has stories.' supabase/migrations/20261126020000_offers_and_requests.sql; grep -n 'it(.US-REQ-04' tests/e2e/handover.e2e.ts",
   "output_excerpt": "75:    perform app.invalid('Your own profile already has stories. Joining two profiles into one isn''t possible yet.'); | 172: it('US-REQ-04: ... (merging is not built)'",
   "quoted_text": "Your own profile already has stories."
  },
  "observed": "An existing account whose own profile already has a story (Sam, or Walter if he signed up before Alex's offer) is shown 'That's me' on the OfferCard (Waiting.tsx:38) but accepting fails with 'Your own profile already has stories. Joining two profiles into one isn't possible yet.' (adopt_self), so the claim edge dead-ends for exactly the people most engaged; the baseline e2e run, which includes US-REQ-04 in tests/e2e/handover.e2e.ts:172, passed 121 of 121 real tests (base-e2e.log:43), so the refusal is current behaviour.",
  "expected": "Decision 2 ('Claiming is complete ... previous self profile is merged') with A1/A2; T5 'Walter ends with one profile that is him'.",
  "fix": "Owner decision needed (merge is hard to undo, decision 2). Options: (A) build merge with the A2 confirmation and the A1 14-day undo; (B) until merge exists, hide 'That's me' for such accounts and say plainly that joining two profiles is not built (honest absence, G4); (C) let the owner make the recipient a manager instead as an interim. B is size S.",
  "fix_size": "S",
  "verify": {
   "method": "command",
   "how": "npm run test:e2e -- tests/e2e/handover.e2e.ts -t 'US-REQ-04'",
   "confirms_if": "the test passes (refusal is current behaviour)",
   "fixed_if": "the test is replaced by a merge test, or Waiting.tsx hides 'That's me' when the caller's own profile has stories"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "h",
   "edge_status": "BROKEN",
   "privacy_impact": "needs-decision"
  }
 },
 {
  "id": "ACT-13",
  "skill": "audit-activation-loop",
  "severity": 2,
  "severity_raise": "none",
  "gate_or_dimension": "D1",
  "scenario": [
   "T1"
  ],
  "user_story": [
   "US-GHOST-01",
   "US-GHOST-05"
  ],
  "route": "/person/new",
  "state": "populated",
  "files": [
   "src/app/person/new.tsx:17"
  ],
  "evidence": {
   "level": "E1",
   "screenshots": [
    "e2e/artifacts/screens/default/29-person-new.png",
    "e2e/artifacts/screens/default/15-person.png#region=49,808,1160,953"
   ],
   "flow_steps": [
    "e2e/flows/main.yaml:31-54"
   ],
   "command": "sed -n 13,18p src/app/person/new.tsx",
   "output_excerpt": "router.dismiss(); router.push(`/person/${id}`);",
   "quoted_text": "router.push(`/person/${id}`);"
  },
  "observed": "A person who starts with People > Add a person ('I added Dad to write about him') lands on Dad's page, not in a composer about Dad; the next step 'Tell a story about Dad' is the page's primary button, so the journey recovers with one extra screen, but the intent is not carried.",
  "expected": "T1 success criterion and D2 anchor 2 ('the person can be added without leaving the composer'); edge (c) journey continuity.",
  "fix": "S, no privacy impact: when /person/new was opened from People with no other intent, replace to { pathname: '/create', params: { about: id } } after save (or offer both: 'Write about Dad now' / 'Later').",
  "fix_size": "S",
  "verify": {
   "method": "grep",
   "how": "grep -nF 'router.push(`/person/${id}`);' src/app/person/new.tsx",
   "confirms_if": "1 match",
   "fixed_if": "0 matches, replaced by a push to /create with about"
  },
  "verdict": "UNVERIFIED",
  "extra": {
   "loop_edge": "c",
   "edge_status": "FRICTION",
   "privacy_impact": "none"
  }
 }
]
```

## 8. Owner decisions needed

1. **Invite mechanism (B1/B2)** — ACT-01, ACT-02. Options: (A) single-story link through the iOS share sheet (expo-sharing already used by the book, `src/app/person/[id]/book.tsx:76`; no provider; link can be forwarded, so it needs expiry and revoke); (B) an email sent by Stories (needs a provider, approval per CLAUDE.md, consent wording for non-users); (C) a code shown or read in person (no provider, no forwarding, face to face only). Depends on B1, B2.
2. **Email provider, if any** — ACT-01, ACT-05. Only needed for option 1B or an email digest. May be paid; CLAUDE.md requires explicit approval. Today the only email is the sign-in code (`supabase/templates/code.html`).
3. **Scope of reading before sign-up** — ACT-02. What the person sees before the code (sender name only, or sender + story title); link lifetime (decision B2 says expiring; 14 days would match offers); revoke from the story's "Shared with" card; whether onboarding (name) is skipped until they act. Depends on B2, G1.7, US-CONSENT-05.
4. **Hiding a story from your own timeline (B4)** — ACT-03. Needs a new server concept (per-profile hide), or start with the removal request, or an interim request to the teller's side. Depends on B4 and the 2026-10-30 deletion rules.
5. **The reply (B7)** — ACT-04. "Add your memory" as its own story linked to the original, with the original's audience (B7 literal) or the original's people only; or an annotation on the original. Who sees the memory is the privacy question.
6. **Notification channel** — ACT-05. In-app "About you" list only (no provider), push without story text (needs Apple Developer account), or email digest (provider).
7. **Connection trigger (B3)** — ACT-10. Automatic on accepted invite, explicit connect request, or a mention that becomes a request.
8. **Claim by an account that already has stories** — ACT-12. Build merge (decision 2, A1, A2) or hide "That's me" and say merging is not built.

## 9. Not assessed, and why

- Everything at E2/E3: whether Walter (71) actually completes T1/T5, SEQ, timings against the 5-minute T1 budget, whether invitees can name the sender and limits. Needs hallway tests.
- The reader's view of a shared story ("Shared with you") and the reader tombstone: not in the evidence pack; E0 from `story/[id]/index.tsx:48-54`, `:131-152`.
- The screen right after a claim (Walter's first Home): not in the pack; E0 (ACT-09).
- An incoming offer card for an existing account on You: not in the pack (12-you-waiting shows a request, not an offer); E0 from `src/ui/Waiting.tsx:16-45`.
- Large text for screens 10-39 (the whole T1 path after sign-in, the claim card, the T1 END): pack is partial. Only edge (a) has large-text evidence (90-code-field-below-fold), handed to VC.
- Real iPhone behaviour of code autofill from Mail, and of deep links into the `stories` scheme.
- T9 with Dev: Dev is not in the seed and a claimed Dev cannot be mentioned; walked from code only.

## 10. Handoffs

- -> audit-functionality: give screen promises "Nothing changes until they accept." and the person page "waiting for them to accept" while nothing is ever delivered to the recipient (promise with no mechanism; this audit records the delivery as UNBUILT in ACT-01), `src/app/person/[id]/give.tsx:54`, `src/app/person/[id]/index.tsx:280`
- -> audit-functionality: "Not me" on the sign-up claim card only hides it on this device; the offer stays pending, reappears as "1 thing is waiting for you", and Alex keeps seeing "waiting for them to accept" (state transition), `src/app/(auth)/welcome.tsx:71`
- -> audit-functionality: claim card count "6 stories so far" comes from `app.story_people` and may include deleted stories (cf. US-PEOPLE-06 todo), `supabase/migrations/20261126020000_offers_and_requests.sql:115`
- -> audit-functionality: catalogue drift — US-CLAIM-06 and US-CLAIM-07 are marked Planned in `docs/user-stories.md:1295`, `:1307` but offers and sign-up claims are built and tested under provisional IDs US-OFFER-01..06; no INVITE/CLAIM/PROMPT/MEMORY/CONSENT ID appears in any test; `tests/e2e/coverage.md` summary table omits `handover.e2e.ts`, `tests/e2e/coverage.md:10-21`
- -> audit-functionality: sharing by email and adding a manager reveal whether an email has an account (decision 1 not yet built for these), `supabase/migrations/20261126010000_teller_names_and_readers.sql:310`, `supabase/migrations/20261031000100_api.sql:160`
- -> audit-visual-clarity: at the largest text size the code field is below the fold after "Email me a code" (G2.7/G2.3), `src/app/(auth)/sign-in.tsx:59-72`, `e2e/artifacts/screens/large-text/90-code-field-below-fold.png`
- -> audit-visual-clarity: the floating tab bar covers the last control at large text (Sign out on You) and covers "Save story" on the composer's first screenful at default size, `src/app/(tabs)/you.tsx:36`, `e2e/artifacts/screens/large-text/91-sign-out-tap-hit-tab-bar.png`, `e2e/artifacts/screens/default/34-create-empty.png`
- -> audit-visual-clarity: the give sheet, edit sheet and add-person sheet have no visible close or cancel control, only a swipe (G2.8 one-tap alternative), `src/app/person/[id]/give.tsx:26`, `src/app/story/[id]/edit.tsx:35`, `src/app/person/new.tsx:21`
- -> audit-visual-clarity: give screen title and options use the private nickname ("Give Dad their profile", "Dad themselves") for a flow about the real person (same act labelled by nickname vs name), `src/app/person/[id]/give.tsx:26`, `:32`
- -> audit-visual-clarity: on the T1 END a disabled "Share" and a red "Delete" are the heaviest elements, `src/app/story/[id]/index.tsx:189-229`
- -> audit-fewest-taps: "about someone else" rule first met as red text after typing; date defaults to today; Save needs keyboard dismissal and scroll (D2), `src/ui/StoryComposer.tsx:222-225`, `src/app/(tabs)/create.tsx:36`
- -> audit-enjoyability: the T1 END has no acknowledgement of what was saved; "No account yet" is also shown for Grandma, who died in 1999 (treatment of the dead), `src/app/story/[id]/index.tsx:98-128`, `src/app/person/[id]/index.tsx:61`

## 11. Proposals (E0, unscored)

- After a first story, offer "Send this to someone in it" naming the mentioned person, wired to whichever invite mechanism the owner picks (US-INVITE-01).
- After a claim, open "These stories are about you", oldest first, each with leave / add my memory / keep off my timeline (US-CLAIM-11, US-CONSENT-03).
- A small local list of starter questions, one shown at a time on Home, naming the person from the latest story ("What did Dad cook on Sundays?"), with "Write his answer" opening the composer told as Dad (US-PROMPT-02, US-HOME-05).
- On the person page for a living ghost, a single "Invite Walter to read the stories about him" that states the story count first (US-CONSENT-05, US-INVITE-01).
- Show pending invites and offers with a Cancel on the story's "Shared with" card, so the sender can see and cancel what is pending (D3 anchor 3, US-INVITE-05).

# Audit: activation loop (D1, D3, D5), round 4 — 2026-12-13

- Date: 2026-12-13 · SHA: `7261de7` · Branch: `improve/2026-12-13-baseline` · Working tree at start: clean
- Mode: ROUND 4 (stories-improve). Rounds 1-3 and waves (ledger `docs/audits/2026-12-12-stories-improve.md`) and the owner decisions of 2026-12-12 (`docs/decisions.md`, "Home is a feed, search and profiles…") are taken as settled. Nothing they fixed or decided is refiled; this round looks at the new loop features and how they interact: invite link and `/invite/[token]`, "Add your memory", "Keep off my page", the "About you" card, offers for help/hand-over, optional dates, Search.
- Evidence pack: `e2e/artifacts/screens/` (index.md generated 2026-12-12 18:36; app code identical to `7261de7`). default/, large-text/, dark/ 36 screens each. It shows "Add your memory" and the invite caption on `36-story-just-saved.png`, and the Home next step on `10-home.png`. It does **not** show: the invite route, sign-in reached from an invite, a reader's story view, the memory composer, Memories list, Keep off my page, About you, offer cards for help/hand-over. Those are E0 from code.
- Baseline (not re-run): `npm run check` 294 jest pass; test:db PASS; test:e2e 149 pass / 18 todo; Maestro main + 5 guard flows pass (`/private/tmp/claude-501/s/263425467140/scratchpad/baseline-r4.json`).
- Highest evidence level: **E1** (screens pack, baseline test logs). New-feature journeys are E0.
- Coverage: scenarios 6/6 (T1, T2, T3, T5, T9, T11; T2, T3, T5-via-invite and T9 at E0); loop edges 10/10 probed.

## 1. Scorecard rows

| Row | R2/R3 | R4 | Evidence |
|---|---|---|---|
| G1.4 Person written about can respond from the story | Fail | **Pass** (E1 server, E0 UI) | "Add your memory" (`src/app/story/[id]/index.tsx:134-140`) for anyone who can read; "Keep off my page" for a subject who is not the teller (`:143`, `:312-333`); e2e `timelines.e2e.ts:228` (US-CONSENT-03), `composing.e2e.ts:300-327` (US-MEMORY). Removal request is decided "later" |
| G1.6 No address-book or bulk invites | Pass | **Pass** | `grep -rniE "expo-contacts\|Contacts\.\|selectAll\|bulk" src package.json` → nothing. The invite is one link per tap, sent by the writer through the share sheet; every email field takes one address |
| G1.7 Only the one story visible before sign-up | Pass (vacuous) | **Pass** (E1) | Nothing shows before sign-up (`src/app/invite/[token].tsx:23-36` shows only a spinner); after sign-up only that story opens (`sharing.e2e.ts:203` US-INVITE-01/02/03 "reads that story and nothing else") |

| Dim | Weight | R2/R3 | R4 | Level | Points | Clause that stopped the next anchor |
|---|---|---|---|---|---|---|
| D1 First-run value, zero network | 14 | 2 | **2** | E1 | 7.0 | Alone: the starter question still names no person on a brand-new account (`32-home-empty.png#region=49,700,1140,1380`); "No stories yet." on an empty person page (`person/[id]/index.tsx:196`). Arrived by invite: no starter at all (ACT-R4-07) |
| D3 Invitation and "a story about you" loop | 16 | 1 | **2** | E0/E1 | 8.0 | Anchor 2 met: an invite tied to one story that says what the recipient will see (`story/[id]/index.tsx:351`). Anchor 3 not met: the link is a custom `stories://` link a person without the app cannot open (ACT-R4-01); it is not "Send this to Dad" and competes with the email field (ACT-R4-04); the sender cannot see or cancel pending links (decided gap); the arriving person is never told a story is waiting (ACT-R4-03) |
| D5 Second story and reply loop | 10 | 2 | **2** | E1 | 5.0 | A named next step is on the first screenful after a save (`36-story-just-saved.png#region=49,390,1140,715`) and on a populated Home (`10-home.png#region=260,880,930,960`). Anchor 3 stopped by: "Add your memory" is not one tap from a feed card (handoff TAP), and the Write tab can open as "Add your memory" (what opens is not what the label says, ACT-R4-05) |

Points: D1 7.0 + D3 8.0 + D5 5.0 = **20.0** of 40 (R2/R3 16.0); ceiling 30 at E1.

Ship rule: G1.4 now passes. Open severity-4 in D3: ACT-R4-01 (owner decision). Open severity-3 in D3: ACT-R4-02 (owner decision), ACT-R4-03 (fixable, S).

## 2. Metrics

| Metric | Value | Budget / anchor |
|---|---|---|
| Loop edges BUILT / FRICTION / BROKEN / UNBUILT | **5 / 3 / 1 / 1** (BUILT a, b, c, d, g; FRICTION f, h, j; BROKEN e; UNBUILT i). R2: 4 / 2 / 1 / 3 | D3 anchor 3 needs e, f, g BUILT: 1 of 3 (g) |
| Required inputs and screens to first saved story | Unchanged: email, code, name, story text, one person (inline). 5 inputs, 4 screens (sign-in, code, welcome, composer). Date is now optional (no longer a default to fight) | D2 anchor 3 (no debt) |
| Can a person without an account be reached? | **Yes in principle, no in practice for someone without the app**: the link is `stories://invite/<token>` with no install path (ACT-R4-01). Claim offers still reach a non-user only by signing in with the exact email typed | yes/no |
| Person-named next step on first screenful after first story? | **Yes** (`36-story-just-saved.png#region=49,390,1140,715`) | D5 anchor 3 clause |
| PURE T1 (Walter / Alex), 3s | **12 / 10**, 0 / 0 (unchanged) | R2 12 / 10 |
| PURE T2 (Walter / Alex), 3s | **17 / 14**, 3 / 3 over 8 steps (7-step comparable: 14 / 11, 2 / 2). R2: 21 / 21, 7 / 7 | lower is better |
| D1 / D3 / D5 | 2 / 2 / 2 (20.0 pts) | ceiling 3 |
| Findings with privacy_impact = needs-decision | 2: ACT-R4-01, ACT-R4-02 | count |
| Untested loop US-IDs (no ID match in tests/ or e2e/flows/) | US-INVITE-02 (built, behaviour is tested under US-INVITE-01/02/03 combined name), -04, -06; US-CLAIM-09, -10; US-PROMPT-01, -03..09; US-MEMORY-03..07; US-CONSENT-01 (Built, no test), -02, -04, -06, -07 | handed to FN |

## 3. Loop graph (R4)

Live SQL: `api.create_story_invite` / `api.accept_story_invite` `20261212050100_story_invites.sql:55`, `:76`; `api.add_memory` `20261212050300_add_your_memory.sql:92`; `api.keep_off_my_page` `20261212050200_keep_off_my_page.sql:34`; `app.offer_json` (selfHasStories) `20261212050500_offers_for_roles.sql:213`; `api.respond_offer` `20261212050500_offers_for_roles.sql:181`; `api.waiting` `20261212050700_closed_requests.sql:70`.

| Edge | US | Decision | Route | api.* (live) | Status | Evidence |
|---|---|---|---|---|---|---|
| (a) Install, code | US-AUTH-01, -02 | — | `src/app/(auth)/sign-in.tsx` | GoTrue OTP | BUILT | `01-sign-in.png`, `30-code.png` |
| (b) Welcome, name | US-AUTH-05, US-CLAIM-* | — | `src/app/(auth)/welcome.tsx:103-124` | `api.complete_onboarding` `20261212000200…:124` | BUILT | `31-welcome.png`, `31-claim-card.png` |
| (c) First person | US-GHOST-01, -05 | — | `StoryComposer.tsx:226`; `person/new.tsx:13-20` | `api.create_profile` | BUILT | `26-create-mention-picker.png` |
| (d) First story saved | US-COMPOSE-01, -02, -05 | — | `(tabs)/create.tsx:106-110` | `api.create_story` `20261126010000…:212` | BUILT | `36-story-just-saved.png` |
| (e) Story reaches the mentioned person | US-INVITE-01..07, US-CONSENT-01 | B1 (2026-12-12) | `story/[id]/index.tsx:219-245`, `:341-356`; `src/ui/AboutYou.tsx` | `api.create_story_invite` `…story_invites.sql:55`; `api.share_story` | **BROKEN** for a person without the app (ACT-R4-01); BUILT for account holders (email share, About you) | `src/auth/pendingInvite.ts:13` `stories://invite/`; `app.json` has `"scheme": "stories"` and no associated domain |
| (f) Read after sign-up, only that story | US-INVITE-03, G1.7 | B2 (2026-12-12) | `src/app/invite/[token].tsx`; `src/app/_layout.tsx:52-61` | `api.accept_story_invite` `…story_invites.sql:76` | **FRICTION** | Works (`sharing.e2e.ts:203`), but sign-in and welcome never say a story is waiting (ACT-R4-03) and the token lives only in memory (ACT-R4-08) |
| (g) Respond from the story | US-MEMORY-01, US-CONSENT-03 | B4, B7 | `story/[id]/index.tsx:134-143` | `api.add_memory`; `api.keep_off_my_page` | **BUILT** | e2e `composing.e2e.ts:300-327`, `timelines.e2e.ts:228`; `36-story-just-saved.png#region=49,1280,1140,1420` |
| (h) Claim / be given the page | US-CLAIM-06..11, US-INVITE-04 | decision 2, A1 | `welcome.tsx:65-101`; `Waiting.tsx:115-160` | `api.respond_offer` `…offers_for_roles.sql:181` | **FRICTION** (BROKEN on the invite path) | Email offer path works (`handover.e2e.ts`). An invite does not connect to the person's page, and a memory written after arriving hides "That's me" for good (ACT-R4-02) |
| (i) Newcomer mentions someone new | US-CONNECT-* | B3 | composer | `api.list_connections` exists, `useConnections` unused (`src/api/hooks.ts:318`) | UNBUILT (UI; recorded gap) | decisions.md 2026-12-12 "the composer doesn't list connected people yet"; arrived invitee also has no starter (ACT-R4-07) |
| (j) Second story, named start | US-PROMPT-02, US-COMPOSE-06, US-HOME-05 | — | `src/ui/NextStory.tsx:39-109` | `api.create_story` | **FRICTION** | Named start after save and on Home (`10-home.png`); Write tab can stay in memory mode (ACT-R4-05); "Add your memory" on your own fresh story competes (ACT-R4-06) |

```mermaid
flowchart LR
  A[a. Install + code] -->|BUILT| B[b. Welcome + name]
  B -->|BUILT| C[c. First person]
  C -->|BUILT| D[d. First story saved]
  D -.->|BROKEN| E[e. Story reaches mentioned person]
  E -->|FRICTION| F[f. Read after sign-up]
  F -->|BUILT| G[g. Respond from story]
  F -->|FRICTION| H[h. Claim profile]
  H -.->|UNBUILT| I[i. Newcomer mentions someone]
  D -->|FRICTION| J[j. Second story, named start]
  J --> D
  I -.-> D
```

## 4. Walkthroughs

### T1 (Alex, alone) — unchanged except the END screen

| # | Screen | Action | Q1 | Q2 | Q3 | Q4 | Evidence | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | /sign-in | email | Y | Y | Y | Y | `01-sign-in.png` | — |
| 2 | /sign-in code | 6 digits | Y | Y | Y | Y | `30-code.png` | — |
| 3 | /welcome | name, Start | Y | Y | Y | Y | `31-welcome.png` | — |
| 4 | / empty | starter question, "Write a story" | Y | Y | Y | Y | `32-home-empty.png` | question carried into composer (R3) |
| 5 | /create | type, @ | Y | Y | Y | Y | `34-create-empty.png` | date now optional ("Add when it happened") |
| 6 | /create picker | "+ Add … as a new person" | Y | Y | Y | Y | `26-create-mention-picker.png` | — |
| 7 | /create | Save story | Y | Y | Y | Y | keyboard bar | — |
| 8 | /story/[id] END | next step | Y | **N** | Y | Y | `36-story-just-saved.png` | Q2: two filled buttons, "Write another story about Dad" and "Add your memory" (on Alex's own story) (ACT-R4-06) |

### T11 (second story)

Named entries: `NextStory.tsx:47-53` (after save), `:105-106` (Home NextStep), `:75-76` (empty Home), `person/[id]/index.tsx:119`, `person/new.tsx:19`. Home with stories now has one (`10-home.png#region=260,880,930,960`). The Write tab opens blank, or, after an unfinished "Add your memory", as the memory composer (ACT-R4-05).

### T2 (Sam, then Walter, by invite link) — E0

1. Alex: story screen, scroll past "Share with (their Stories email)" and the disabled Share to "Invite with a link" (`story/[id]/index.tsx:243`, below the fold on `36-story-just-saved.png#region=49,2470,1140,2576`). Share sheet with "I wrote down a story for you in Stories: stories://invite/<64 hex>" (`pendingInvite.ts:16`).
2. Walter (no app): the text has a `stories://` address and nothing else. With no app installed it opens nothing and says nowhere how to get Stories (ACT-R4-01). **Blocks here.**
3. With the app: `/invite/[token]` keeps the token and replaces to `/sign-in` (`invite/[token].tsx:25-28`). Sign-in reads "Keep the stories of the people you love." with no word that a story is waiting (ACT-R4-03).
4. Code, then welcome (name). If Alex also offered the page by email, the claim card shows first; otherwise nothing ties Walter to "Walter Rivera" (ACT-R4-02).
5. Ready: `_layout.tsx:52-61` accepts and pushes `/story/<id>`. Only that story (G1.7 Pass).
6. "Shared with you. Alex shared this with you to read…" (`readerNote`). 
7. Acts: "Add your memory" (primary). As the subject he has no "Keep off my page" because the story mentions Alex's ghost profile, not his own.
8. Claim: if Alex later offers the page, "That's me" is hidden: "Joining two pages isn't built yet…" because his memory made his own page non-empty (ACT-R4-02).

### T3 (Sam adds a memory) — E0

Reachable: "Add your memory" on any readable story (`story/[id]/index.tsx:134-140`) → Write tab in memory mode (`create.tsx:57-77`) → "Add memory" → back to the original with a Memories list (`src/ui/Memories.tsx`). Audience line before saving (`memoryAudience`). Working path. Friction: leaving without saving leaves the Write tab in memory mode (ACT-R4-05).

### T5 (Walter claims) — E1 for the email path, E0 via invite

Email path unchanged and working (`31-claim-card.png`, arrival on his page). Via invite: see T2 steps 4 and 8 (ACT-R4-02). A1 14-day undo: still not built and not claimed (honest absence).

### T9 (Dev objects) — E0

Dev's claimed profile still cannot be mentioned by Priya (B3 UI gap, recorded). Where Dev is in a story (his page looked after by the writer, or after a claim), "Keep off my page" sits under the story (`story/[id]/index.tsx:143`); for a co-owner subject it renders below the red "Delete" link (handoff VC). Removal request: decided "later".

## 5. PURE

| Scenario | # | Step | Walter | Alex | Why (one line, evidence) |
|---|---|---|---|---|---|
| T1 | 1-8 | as R2 | 2,2,1,1,2,2,1,1 | 1,1,1,1,2,2,1,1 | Unchanged; date optional removes no rated step |
| T2 | 1 | Sender makes and sends the link | 2 | 1 | Below the fold, under an email field (`36-story-just-saved.png`) |
| T2 | 2 | Receive a usable link | **3** | **3** | `stories://` link, no install path (ACT-R4-01) |
| T2 | 3 | Open it / get the app | **3** | **3** | Without the app nothing opens (ACT-R4-01) |
| T2 | 4 | Code (knowing why) | 2 | 1 | Sign-in never says a story is waiting (ACT-R4-03) |
| T2 | 5 | Read only that story | 1 | 1 | Lands on the story (`_layout.tsx:58`); G1.7 Pass |
| T2 | 6 | See who sent it | 1 | 1 | `readerNote` names the sharer |
| T2 | 7 | Respond | 2 | 1 | "Add your memory" primary; no keep-off as reader of a ghost's story |
| T2 | 8 | Claim the page it is about | **3** | **3** | Not reachable from the invite; hidden after a memory (ACT-R4-02) |

| Scenario | Persona | R2 sum | R4 sum | 3s | Worst step |
|---|---|---|---|---|---|
| T1 | Walter | 12 | 12 | 0 | 1, 2, 5, 6 |
| T1 | Alex | 10 | 10 | 0 | 5, 6 |
| T2 | Walter | 21 (7 steps) | 17 (8 steps; 14 on steps 1-7) | 3 | 2-3 |
| T2 | Alex | 21 (7 steps) | 14 (8 steps; 11 on steps 1-7) | 3 | 2-3 |

## 6. Findings

edge / status / privacy: R4-01 e/BROKEN/needs-decision; R4-02 h/BROKEN/needs-decision; R4-03 f/FRICTION/none; R4-04 e/FRICTION/none; R4-05 j/FRICTION/none; R4-06 j/FRICTION/none; R4-07 i/FRICTION/none; R4-08 f/FRICTION/none.

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| ACT-R4-01 | 4 | D3 | T2 / US-INVITE-01, -03 | /story/[id] → share sheet | `src/auth/pendingInvite.ts:13` | The invite is `stories://invite/<token>`; a recipient without the app gets an address that opens nothing and no way to get Stories | An invited read reaches a person without an account (B1, D3 anchor 2-3; ux-evaluation.md:737) | Options (owner decision): universal link on a domain; message adds how to get the app plus an in-app code; keep the scheme and tell the sender to install it with them | `grep -nF 'stories://invite/' src/auth/pendingInvite.ts` → 1; `grep -c associatedDomains app.json` → 0 |
| ACT-R4-02 | 3 | D3 | T2, T5 / US-CLAIM-06, US-INVITE-04 | /invite → /story → /welcome | `supabase/migrations/20261212050100_story_invites.sql:101` | Accepting an invite adds the new account's own profile as a reader; nothing links it to the ghost page the story is about. Adding a memory (the primary button) then makes `selfHasStories` true, so "That's me" is hidden for good | The person a story is about can arrive from it and claim their page (decision 2, US-CLAIM-06) | Options (owner decision): an invite made from a ghost's story also carries a "this is you" offer; ask "Is this you?" after accepting; let memories not count toward selfHasStories until merge exists | `sed -n 76,109p supabase/migrations/20261212050100_story_invites.sql \| grep -c profile_offers` → 0, and `grep -nF "'selfHasStories', o.kind = 'claim' and exists (" supabase/migrations/20261212050500_offers_for_roles.sql` → 1 |
| ACT-R4-03 | 3 | D3 | T2 / US-INVITE-03 | /sign-in, /welcome | `src/auth/pendingInvite.ts:24` | `peekPendingInvite` is never used by a screen; sign-in and welcome show nothing about the waiting story | The arriving person knows why they are signing up (D3 anchor 3, Appendix A Q1) | S: when a token waits, one line on sign-in and welcome, "Someone shared a story with you. Sign in to read it." No story details | `grep -rn "peekPendingInvite" src --include=*.tsx \| grep -v __tests__` → no output |
| ACT-R4-04 | 2 | D3 | T2 / US-INVITE-01 | /story/[id] | `src/app/story/[id]/index.tsx:243` | "Invite with a link" sits under the email field and disabled Share, below the fold after a save, and names no one | One tap offers to send this story, one entry point (D3 anchor 2-3) | S: one "Send this story" action at the top of "Who can see it" that opens a choice of email or link | `grep -nF '<InviteLink storyId={story.id} />' 'src/app/story/[id]/index.tsx'` → 243, after the Field at 221; `36-story-just-saved.png#region=49,2470,1140,2576` |
| ACT-R4-05 | 2 | D5 | T3, T11 / US-MEMORY-01, US-COMPOSE-06 | /create | `src/app/(tabs)/create.tsx:57` | After "Add your memory", leaving without saving keeps `seed.replyTo`; tapping the Write tab later opens "Add your memory" | The Write tab opens a new story (D5 anchor 3: label matches what opens) | S: clear `replyTo` when the tab loses focus, or open the memory composer as a modal over the story | `grep -c "useFocusEffect\|blur" 'src/app/(tabs)/create.tsx'` → 0 |
| ACT-R4-06 | 2 | D5 | T1 END / US-MEMORY-01 | /story/[id] | `src/app/story/[id]/index.tsx:107` | "Add your memory" shows on every story, including the teller's own just-saved story, as a second filled button under the next step | Memories are others' response (B7); one next step after a save | S: hide when `story.createdByMe` or self is teller | `grep -nF 'const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;' 'src/app/story/[id]/index.tsx'` → 1; `36-story-just-saved.png#region=49,1280,1140,1420` |
| ACT-R4-07 | 2 | D1 | T2 after arrival / US-PROMPT-02, US-HOME-05 | / | `src/ui/NextStory.tsx:102` | An account that arrived by invite has a feed of one shared story and no people: NextStep returns null and the starter only shows on an empty feed | The arrived person is offered a first story of their own (D1 anchor 2-3) | S: show the starter question when the viewer has no people, even if the feed has shared stories | `grep -nF 'if (!person) return null;' src/ui/NextStory.tsx` and `grep -nF '<NextStep /> : null}' 'src/app/(tabs)/index.tsx'` → 1 each |
| ACT-R4-08 | 2 | D3 | T2 / US-INVITE-03 | /invite → /sign-in | `src/auth/pendingInvite.ts:10` | The waiting token is a module variable; if iOS closes the app while the person fetches their code, they finish sign-up on an empty Home with no story and no hint | The invite survives the email round trip | S: keep the token in AsyncStorage (already used, `src/ui/AboutYou.tsx:1`) until accepted or 30 days | `grep -nF 'let pending: string \| null = null;' src/auth/pendingInvite.ts` → 1; `grep -c AsyncStorage src/auth/pendingInvite.ts` → 0 |

```json
[
  {
    "id": "ACT-R4-01", "skill": "audit-activation-loop", "severity": 4, "severity_raise": "non-consenting",
    "gate_or_dimension": "D3", "scenario": ["T2"], "user_story": ["US-INVITE-01", "US-INVITE-03"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/auth/pendingInvite.ts:13", "src/auth/pendingInvite.ts:16", "src/app/story/[id]/index.tsx:346", "app.json:8"],
    "evidence": {"level": "E0", "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=49,2470,1140,2576"], "flow_steps": [],
      "command": "grep -nF 'stories://invite/' src/auth/pendingInvite.ts; grep -c associatedDomains app.json",
      "output_excerpt": "13:export const inviteUrl = (token: string) => `stories://invite/${token}`;\n0",
      "quoted_text": "export const inviteUrl = (token: string) => `stories://invite/${token}`;"},
    "observed": "The only invite is a custom-scheme stories://invite/<64-hex> address sent with 'I wrote down a story for you in Stories:'; app.json has no associated domain, so a recipient without the app (the stated target, 'No Stories account yet?') gets text that opens nothing and no way to get Stories.",
    "expected": "Decision B1 (2026-12-12): a story reaches someone without an account through the link; D3 anchor 2-3; ux-evaluation.md:737 (the person written about should need almost nothing).",
    "fix": "Owner decision, options: (a) universal link on a Stories domain that opens the app or a page saying how to get it (needs public hosting, CLAUDE.md approval); (b) keep the link and add one plain line on how to get the app (TestFlight/App Store link once one exists) plus a short code to type in the app; (c) keep as is and tell the sender in the caption to send it only to someone who has the app. Smallest is (c)/(b) copy.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -nF 'stories://invite/' src/auth/pendingInvite.ts; grep -c associatedDomains app.json",
      "confirms_if": "1 match, and 0 associatedDomains", "fixed_if": "an https universal link or install line in inviteMessage, or associatedDomains present"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "e", "edge_status": "BROKEN", "privacy_impact": "needs-decision"}
  },
  {
    "id": "ACT-R4-02", "skill": "audit-activation-loop", "severity": 3, "severity_raise": "none",
    "gate_or_dimension": "D3", "scenario": ["T2", "T5"], "user_story": ["US-CLAIM-06", "US-INVITE-04"],
    "route": "/invite/[token] -> /story/[id] -> /welcome", "state": "new-user",
    "files": ["supabase/migrations/20261212050100_story_invites.sql:101", "supabase/migrations/20261212050300_add_your_memory.sql:116", "supabase/migrations/20261212050500_offers_for_roles.sql:224", "src/ui/Waiting.tsx:73", "src/app/(auth)/welcome.tsx:76"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [],
      "command": "sed -n 76,109p supabase/migrations/20261212050100_story_invites.sql | grep -c profile_offers; grep -nF \"'selfHasStories', o.kind = 'claim' and exists (\" supabase/migrations/20261212050500_offers_for_roles.sql",
      "output_excerpt": "0\n224:    'selfHasStories', o.kind = 'claim' and exists (",
      "quoted_text": "insert into app.story_audience (story_id, profile_id, added_by) values (s.id, my_self, inv.created_by);"},
    "observed": "Walter, invited to a story about Alex's ghost 'Walter Rivera', becomes a reader under a new self profile; the invite never offers 'Is this you?'. If he taps the primary 'Add your memory', app.set_story_people records his self profile in story_involvement, so any later 'this is you' offer has selfHasStories=true and shows 'Joining two pages isn't built yet…' with no 'That's me'.",
    "expected": "The person a story is about can go from that story to their page (decision 2, US-CLAIM-06, D3 'bring them in'); the 2026-12-12 decision did not weigh that its two mechanisms (invite link, emailed offer) never meet.",
    "fix": "Owner decision, options: (a) when the link is made from a story about a ghost page Alex owns, ask Alex 'Is this for Walter?' and attach a 'this is you' offer to the token (consent and identity claim tied to a link); (b) after accepting, show 'Is this you?' for ghost pages in that story only if the maker also offered it; (c) do not count memories toward selfHasStories / adopt_self until merging exists, so the order of acts does not lock the claim. (c) is smallest (S, server).",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "sed -n 76,109p supabase/migrations/20261212050100_story_invites.sql | grep -c profile_offers; grep -nF \"perform app.set_story_people(sid, p_teller, '{}');\" supabase/migrations/20261212050300_add_your_memory.sql",
      "confirms_if": "0, and 1 match (memory teller written to involvement via set_story_people)", "fixed_if": "accept_story_invite or offer_json handles claim/memory, or a later migration redefines them"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "h", "edge_status": "BROKEN", "privacy_impact": "needs-decision"}
  },
  {
    "id": "ACT-R4-03", "skill": "audit-activation-loop", "severity": 3, "severity_raise": "none",
    "gate_or_dimension": "D3", "scenario": ["T2"], "user_story": ["US-INVITE-03"],
    "route": "/sign-in", "state": "new-user",
    "files": ["src/auth/pendingInvite.ts:24", "src/app/(auth)/sign-in.tsx:50", "src/app/(auth)/welcome.tsx:104"],
    "evidence": {"level": "E0", "screenshots": ["e2e/artifacts/screens/default/01-sign-in.png"], "flow_steps": [],
      "command": "grep -rn \"peekPendingInvite\" src --include=*.tsx | grep -v __tests__",
      "output_excerpt": "(no output)",
      "quoted_text": "subtitle={step === 'email' ? 'Keep the stories of the people you love.' : undefined}"},
    "observed": "A person who taps an invite is sent to the generic sign-in ('Keep the stories of the people you love.') and then the name screen; peekPendingInvite exists but no screen calls it, so nothing says a story is waiting for them.",
    "expected": "D3 anchor 3 (the screen says what the recipient will see); Appendix A Q1/Q4; decision B2 allows saying a story waits without showing it.",
    "fix": "S: if peekPendingInvite() is set, one line on sign-in and welcome: 'Someone shared a story with you. Sign in to read it.' No name, title or text.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -rn \"peekPendingInvite\" src --include=*.tsx | grep -v __tests__",
      "confirms_if": "no output", "fixed_if": "sign-in.tsx or welcome.tsx reads it"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "f", "edge_status": "FRICTION", "privacy_impact": "none"}
  },
  {
    "id": "ACT-R4-04", "skill": "audit-activation-loop", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D3", "scenario": ["T2"], "user_story": ["US-INVITE-01"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:243", "src/app/story/[id]/index.tsx:221", "src/app/story/[id]/index.tsx:351"],
    "evidence": {"level": "E1", "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=49,1980,1140,2576"], "flow_steps": [],
      "command": "grep -nF '<InviteLink storyId={story.id} />' 'src/app/story/[id]/index.tsx'",
      "output_excerpt": "243:          <InviteLink storyId={story.id} />",
      "quoted_text": "No Stories account yet? Send a link. One person can use it to read this story, after they make an account."},
    "observed": "Two ways to send the story compete in one card: 'Share with (their Stories email)' + Share, then below the fold 'Invite with a link'; neither names the person in the story.",
    "expected": "D3 anchor 2 clause 'two different entry points compete on one screen'; anchor 3 'From a story, one tap offers to send that story'.",
    "fix": "S: one 'Send this story' button at the top of 'Who can see it' that asks 'Do they have Stories?' and leads to email or link. No change to who can see what.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -nF '<InviteLink storyId={story.id} />' 'src/app/story/[id]/index.tsx'; grep -nF 'Share with (their Stories email)' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "InviteLink line number greater than the email Field line", "fixed_if": "one send entry precedes both"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "e", "edge_status": "FRICTION", "privacy_impact": "none"}
  },
  {
    "id": "ACT-R4-05", "skill": "audit-activation-loop", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D5", "scenario": ["T3", "T11"], "user_story": ["US-MEMORY-01", "US-COMPOSE-06"],
    "route": "/create", "state": "populated",
    "files": ["src/app/(tabs)/create.tsx:57", "src/app/(tabs)/create.tsx:73", "src/app/story/[id]/index.tsx:138"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [],
      "command": "grep -c \"useFocusEffect\\|blur\" 'src/app/(tabs)/create.tsx'",
      "output_excerpt": "0",
      "quoted_text": "if (seed.replyTo) {"},
    "observed": "'Add your memory' opens the Write tab with seed.replyTo; it is cleared only on save or 'Write a new story instead', so after leaving by another tab the Write tab keeps opening as 'Add your memory' for that old story.",
    "expected": "D5 anchor 3: the label matches what opens (Write opens a new story).",
    "fix": "S: clear replyTo when the Create tab blurs (keeping typed text as a draft), or present the memory composer as a modal over the story.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -c \"useFocusEffect\\|blur\" 'src/app/(tabs)/create.tsx'",
      "confirms_if": "0", "fixed_if": ">0 and replyTo cleared on blur, or memory composer is its own route"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "j", "edge_status": "FRICTION", "privacy_impact": "none"}
  },
  {
    "id": "ACT-R4-06", "skill": "audit-activation-loop", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D5", "scenario": ["T1"], "user_story": ["US-MEMORY-01", "US-COMPOSE-06"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:107", "src/app/story/[id]/index.tsx:134"],
    "evidence": {"level": "E1", "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=49,1280,1140,1420"], "flow_steps": [],
      "command": "grep -nF 'const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;' 'src/app/story/[id]/index.tsx'",
      "output_excerpt": "107:  const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;",
      "quoted_text": "const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;"},
    "observed": "Right after Alex saves his first story, the screen shows a second full-width filled button, 'Add your memory', on his own story, under 'Write another story about Dad'.",
    "expected": "B7: 'Add your memory' is how others respond to a story; one named next step after a save (D5 anchor 3).",
    "fix": "S: show 'Add your memory' only when !story.createdByMe and the viewer is not its teller; the teller uses Edit.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -nF 'const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "1 match and no createdByMe condition near line 134", "fixed_if": "memoryRoot or the button is gated on createdByMe/teller"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "j", "edge_status": "FRICTION", "privacy_impact": "none"}
  },
  {
    "id": "ACT-R4-07", "skill": "audit-activation-loop", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D1", "scenario": ["T2", "T11"], "user_story": ["US-PROMPT-02", "US-HOME-05"],
    "route": "/", "state": "new-user",
    "files": ["src/ui/NextStory.tsx:102", "src/app/(tabs)/index.tsx:49", "src/app/(tabs)/index.tsx:58"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [],
      "command": "grep -nF 'if (!person) return null;' src/ui/NextStory.tsx; grep -nF '<NextStep /> : null}' 'src/app/(tabs)/index.tsx'",
      "output_excerpt": "102:  if (!person) return null;\n49:      {stories.data?.pages.some((p) => p.items.length > 0) ? <NextStep /> : null}",
      "quoted_text": "if (!person) return null;"},
    "observed": "A new account that arrived by invite has one shared story in its feed and no people of its own: NextStep renders nothing and StarterQuestion only renders for an empty feed, so its Home offers no way to a first story of its own.",
    "expected": "D1 anchor 2-3 and the D3/D5 loop: the arrived person becomes a teller.",
    "fix": "S: render StarterQuestion (or its button) whenever the viewer has no people, even when the feed has shared stories.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -nF 'if (!person) return null;' src/ui/NextStory.tsx; grep -nF 'empty={<StarterQuestion />}' 'src/app/(tabs)/index.tsx'",
      "confirms_if": "1 match each", "fixed_if": "Home shows a starter when the viewer has no non-self profiles"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "i", "edge_status": "FRICTION", "privacy_impact": "none"}
  },
  {
    "id": "ACT-R4-08", "skill": "audit-activation-loop", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D3", "scenario": ["T2"], "user_story": ["US-INVITE-03"],
    "route": "/invite/[token] -> /sign-in", "state": "new-user",
    "files": ["src/auth/pendingInvite.ts:10", "src/app/invite/[token].tsx:27"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [],
      "command": "grep -c AsyncStorage src/auth/pendingInvite.ts",
      "output_excerpt": "0",
      "quoted_text": "let pending: string | null = null;"},
    "observed": "The waiting invite token is a module variable; if iOS ends the app while the person is in Mail fetching their code, they finish sign-up on a Home without the story and nothing tells them to tap the link again.",
    "expected": "The invite survives the email-code round trip (US-INVITE-03).",
    "fix": "S: keep the token in AsyncStorage (already a dependency, src/ui/AboutYou.tsx:1) until accepted, refused or 30 days old.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -nF 'let pending: string | null = null;' src/auth/pendingInvite.ts; grep -c AsyncStorage src/auth/pendingInvite.ts",
      "confirms_if": "1 match and 0", "fixed_if": "token persisted"},
    "verdict": "UNVERIFIED",
    "extra": {"loop_edge": "f", "edge_status": "FRICTION", "privacy_impact": "none"}
  }
]
```

## 7. Owner decisions needed

1. **Invite link format (ACT-R4-01, B1/B2).** (a) Universal link on a Stories domain: opens the app, or a page that says how to get it; needs public hosting (approval). (b) Keep the app link, add an install line and a code typed in the app. (c) Keep as is and say in the caption that the person needs the app. Depends on the 2026-12-12 B1/B2 decision and on how the app is distributed (TestFlight or App Store).
2. **Email provider.** Still none; the share sheet stays the delivery. No change asked; recorded so the options above do not assume one.
3. **Reading before sign-up.** Decided: nothing before sign-up, 30 days, single use; revoke still missing (US-INVITE-06). ACT-R4-03 stays inside that decision (no story details).
4. **Invite and claim meet (ACT-R4-02, decision 2).** (a) A link made from a ghost's story can carry a "this is you" offer; (b) "Is this you?" after accepting, only when the maker offered; (c) memories don't block a claim until merging exists. (c) keeps today's consent model; (a)/(b) tie an identity claim to a link.
5. **Hiding (B4)** and **memory audience (B7)**: decided 2026-12-12, built; no new decision.

## 8. Not assessed, and why

- Whether iOS Messages makes a `stories://` address tappable, and what happens with no app installed: needs a real iPhone (E2). ACT-R4-01 holds either way (no install path).
- The invite route, sign-in reached from an invite, reader view, memory composer, Memories, Keep off my page, About you and help/hand-over offer cards: not in the pack; E0 only.
- Whether iOS ends the app during the code fetch (ACT-R4-08): device behaviour.
- Hallway test of T2/T5 with a person over 65 (E2).

## 9. Handoffs

- -> audit-functionality: each "Invite with a link" tap mints a new 30-day token even when the share sheet is dismissed, and there is no list or revoke (US-INVITE-06), `src/app/story/[id]/index.tsx:343-347`, `supabase/migrations/20261212050100_story_invites.sql:55-71`.
- -> audit-functionality: US-CONSENT-01 is marked Built but its scenario (Priya mentions Dev's claimed profile) cannot happen: the composer mentions only owned/managed profiles and `useConnections` is unused, `src/api/hooks.ts:318`, `docs/user-stories.md` US-CONSENT-01.
- -> audit-functionality: US-INVITE-03 is "New" though landing on the story after sign-up is built, and US-INVITE-02, US-MEMORY-04, US-CONSENT-01 have no test named by their ID, `src/app/_layout.tsx:52-61`, `tests/e2e/sharing.e2e.ts:203`.
- -> audit-functionality: a failed pending invite after sign-up shows a system Alert over an empty Home with no next step, `src/app/_layout.tsx:59`.
- -> audit-fewest-taps: Home's search button navigates to `/people` without `focus=1`, so the field is not focused although `people.tsx:97` expects it, `src/app/(tabs)/index.tsx:21`.
- -> audit-fewest-taps: "Add your memory" is two taps from a feed card (only on the story screen), D5 anchor 3 wants one, `src/app/story/[id]/index.tsx:134-140`, `src/ui/story.tsx`.
- -> audit-visual-clarity: for a co-owner subject, "Keep off my page" renders below the red Delete link, `src/app/story/[id]/index.tsx:142-143`.
- -> audit-enjoyability: the invite message "I wrote down a story for you in Stories:" is the only text an invited 71-year-old gets and says "for you" even to a cousin, `src/auth/pendingInvite.ts:16`.

## 10. Proposals (E0, unscored)

- After a claim, show stories about you that others shared to your old self profile in one "About you" pass (US-CONSENT-01).
- On the T1 END, if the person in the story has no account, a quiet "Send this to Dad" that opens the invite flow (US-INVITE-01), once ACT-R4-01/-02 are decided.
- In the composer, list connected people from `api.list_connections` (US-CONNECT-*, recorded gap).

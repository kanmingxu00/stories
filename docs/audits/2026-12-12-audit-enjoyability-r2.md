# Audit: enjoyability (JOY), round 2 delta — 2026-12-12

- **Date:** 2026-12-12 · **SHA:** 78d5e90 · **Branch:** improve/2026-12-12-wave3 (waves 1-3 merged, PRs #14, #15, #16; diff vs round-1 base `git diff feat/quality-skills..HEAD`).
- **Mode:** round 2 delta (stories-improve O7.2 / O9). Re-checks the 12 round-1 JOY findings, then looks for new findings and regressions in the changed routes and components only.
- **Evidence pack (E1):** `e2e/artifacts/screens/` (`index.md` generated 2026-12-12 10:31 on this branch). default 36, dark 36, large-text 22 (stops in the composer at the largest size; see Not assessed).
- **Highest evidence level reached:** E1 (pack PNGs; test status from the orchestrator: 145 jest, 64 pgTAP, e2e:api, 128 test:e2e, Maestro main + modal-cancel, person-actions, claim-arrival, people-you, after-save all pass). Nothing claims E2 or E3.
- **Coverage:** PNGs opened this round: default 10, 11, 12, 14, 31-claim-card, 32, 36; dark 36; large-text 26. The rest were walked from source. Scenarios 7 of 7 (T1, T11, T3 not built, T2 E0, T5, T6, T10).
- Report only. No app code, tests, migrations or other docs were edited; no database or simulator was touched.

## 1. Round-1 findings, re-checked

| ID | Status | Evidence (one line) |
|---|---|---|
| JOY-01 | RESOLVED | `src/app/(auth)/welcome.tsx:86-93` "Not me" now calls `respond.mutateAsync({ offerId, accept: false })` and says "Got it. We won't ask you about this again."; `default/32-home-empty.png` shows no waiting banner after the flow taps claim-no. |
| JOY-02 | RESOLVED | `src/ui/Waiting.tsx:95,102,122,129` both halves of each privacy pair are `kind="secondary"` ("Let them help" / "No thanks"); unshare "Remove" is `kind="secondary"` at `src/app/story/[id]/index.tsx:188-190`; `default/12-you-waiting.png#region=97,715,858,845` shows equal weight. |
| JOY-03 | RESOLVED | Owner-only marker built: `src/ui/Remembered.tsx:16-19` (line "Remembered · passed away in …"), used at `src/app/(tabs)/people.tsx:15-16`, `src/app/person/[id]/index.tsx:66,82`, `src/app/ask/[id].tsx:16-21` (no "This is me" for a remembered person); pgTAP `supabase/tests/database/permissions.test.sql:185-192`; "No account yet" no longer in `people.tsx`. Remembered state is E0 only: the seed does not mark June, so the pack still draws her unmarked (`default/14-people.png`). |
| JOY-04 | OWNER-DECISION | Account closure still absent (`grep -rniE 'delete.?account|close.?account' src supabase/migrations` → nothing); "Yes, sign out" at `src/app/(tabs)/you.tsx:59`. |
| JOY-05 | RESOLVED | `src/app/(tabs)/create.tsx:67` pushes `saved: '1'`; `src/ui/NextStory.tsx:30` "Saved to … stories."; `default/36-story-just-saved.png#region=49,400,1160,730` and `dark/36-story-just-saved.png` show "Saved to Dad's stories." above the story. |
| JOY-08 | RESOLVED | `src/ui/story.tsx:171-175` renders "That's every story for now." when `hasNextPage` is false; RNTL `src/ui/__tests__/ErrorStates.test.tsx:127`. The pack's 11-home-scrolled does not scroll to the list end, so the rendered line is E0 in the pack. The weekly reason half of D6 is still missing (scored below, not re-filed). |
| JOY-11 | RESOLVED | `grep -nF "storyCount" 'src/app/(tabs)/people.tsx'` → nothing; `default/14-people.png` shows names only. |
| JOY-12 | RESOLVED | `grep -nF 'things are waiting for you' src/ui/Waiting.tsx` → nothing; `waitingSummary` (`src/ui/Waiting.tsx:49-56`) names the person; `default/10-home.png#region=49,470,1160,640` "Sam asks to help look after Grandma". |
| JOY-13 | RESOLVED | `src/app/(tabs)/you.tsx:33-50` lists names and hides the card when empty; `default/12-you-waiting.png#region=49,1395,1160,2015` "Dad / Grandma / Uncle Ray". |
| JOY-14 | OWNER-DECISION | Role vocabulary unchanged by decision: "Owner:" `src/app/person/[id]/index.tsx:215`, "Manager:" `:219`, "Profiles you own" `src/app/(tabs)/people.tsx:53`. |
| JOY-15 | RESOLVED | `grep -rnF 'Not available' src/app src/ui` → nothing; shared `CantOpen` ("We can't open this" + Back, `src/ui/ErrorState.tsx:24-38`) used at story, person, history and book. |
| JOY-17 | RESOLVED | `grep -nF 'Everyone will see that it was deleted.'` → nothing; `src/domain/audience.ts:31-32` names the reach without role words and ends "can bring it back from History." (It does not name Dad, as the round-1 fix suggested; acceptable.) |

Round-1 JOY findings merged into other owners (JOY-06→ACT-08, JOY-07→FN-05, JOY-09→ACT-09, JOY-10→ACT-11, JOY-16→VC-21, JOY-18→FN-03) are statused by those owners; from this lens they read as fixed: claim card copy (`default/31-claim-card.png`), reader note `src/domain/audience.ts:20-23`, arrival line `src/ui/arrival.ts:11-17`, no "No account yet" identity line, "Hand over Dad's page" (`src/app/person/[id]/give.tsx:26`), "Offered to Dad" (`src/app/person/[id]/index.tsx:308`).

## 2. Scorecard rows (section 9 format)

| Gate | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| G3 No dark patterns | Fail (7 Pass, 3 Fail) | **Fail (9 Pass, 1 Fail, 0 Unverified)** | Only line 7 fails, and it is owner decision JOY-04 (account closure). Lines 6 and 9 now pass. |

| # | Dimension | Weight | Round 1 | Round 2 | Evidence level | The clause that decided it |
|---|---|---|---|---|---|---|
| D6 | Weekly reason to return that ends | 12 | 1 | **1** | E1 (10-home, 11-home-scrolled) + E0 (end line) | Anchor 2 still needs "one reason dated to this week (a question, a resurfaced story) or a list of what is new". The marked end now exists (`src/ui/story.tsx:173`); the starter question is undated and only shows on an empty Home. |
| D8 | Emotional tone | 6 | 1 | **2** | E1 (10, 12, 14, 31, 32, 36) + E0 (remembered state) | Anchor 2: warm and plain overall, with at least one place where copy reads as system text: the same audience disclaimer under every memory (JOY-R2-01), and Owner/Manager words (owner decision). Missing for 3: "throughout", and remembered people seen marked in the running app (seed leaves June unmarked). |

UX-Lite, Single Ease Question and one-word descriptions: **Not assessed (needs E2 hallway sessions).**

## 3. Metrics

- **Peak / END (-2..+2), round 1 → round 2:** T1 +1/0 → **+1/+1**. T11 +1/0 → **+1/+1**. T3 not built (ACT-04, owner decision). T2 (E0) +1/-1 → **+1/0**. T5 0/0 → **+1/+1** (END E0 visually; claim-arrival flow passes). T6 -1/-2 → **+1/+1** (E0: the remembered state is not in the pack; Sam's ask END for an unmarked June is still 0). T10 +1/0 → **+1/+1** (end line E0 in pack). **Budget: 5 of 6 scored ENDs at +1 or more; T2 at 0 is owner decision ACT-03.**
- **Negative emotion words** (unsure, anxious, guilty, jarred, pushed): T1 0, T11 0, T2 1 (E0, only control is leaving; ACT-03), T5 0, T6 0 (E0), T10 1 (repeated disclaimer, JOY-R2-01). Budget 0 on T1, T2, T5, T6: missed only on T2 (owner decision).
- **Strings outside the tone band: 6** (round 1: 18). `src/ui/story.tsx:63` (card disclaimer on every card), `src/ui/Waiting.tsx:66-67` ("They said no thanks … them"), `src/ui/Remembered.tsx:46,50` ("marker"), `src/app/person/[id]/index.tsx:215,219` (Owner/Manager, owner decision).
- **Places where a person who has died is treated as active: 0 in code** (round 1: 5) once the owner marks them. In the pack (June unmarked by the seed) Sam is still offered "This is me" for her (`default/04-ask.png`): that is correct behaviour for an unmarked profile.
- **Numbers where a name would do: 1** (round 1: 7): "History (1)" (`src/app/story/[id]/index.tsx:235`), not filed.
- **G3:** 9 Pass, 1 Fail (owner decision), 0 Unverified.
- **Fixes rejected by the G3 counter-check:** 1 (section 9).
- **D8 = 2 (E1), D6 = 1 (E1).**

## 4. Walkthrough tables (changed steps only)

PNG paths relative to `e2e/artifacts/screens/`; regions in PNG pixels (1206 x 2622).

| Scenario · step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman | Next step clear? |
|---|---|---|---|---|---|---|---|
| T1 · empty Home | Alex | / | default/32-home-empty.png#region=49,670,1160,1400 | "What is one thing you remember about a parent or grandparent?" (`src/ui/NextStory.tsx:56`) | warm | reflective | yes: "Write a story" |
| T1/T11 · END | Alex | /story/[id] | default/36-story-just-saved.png#region=49,400,1160,730 | "Saved to Dad's stories." (`src/ui/NextStory.tsx:30`); "Write another story about Dad" (`:35`) | proud | reflective | yes |
| T10 · Home cards | Alex | / | default/10-home.png#region=49,1470,1160,1600 | "Visible to the people in it, anyone it's shared with, and whoever looks after them." (`src/ui/story.tsx:63`) on every card | jarred | visceral | yes, but each memory ends in a disclaimer (JOY-R2-01) |
| T10 · banner | Alex | / | default/10-home.png#region=49,470,1160,640 | "asks to help look after" (`src/ui/Waiting.tsx:40`) | curious | behavioral | yes |
| T10 · end | Alex | / | E0 | "That's every story for now." (`src/ui/story.tsx:173`) | neutral | reflective | yes, stop |
| T5 · claim card | Walter | /welcome | default/31-claim-card.png#region=49,390,1160,900 | "has been keeping stories about" (`src/ui/Waiting.tsx:23`); "Is that you?" | warm | reflective | yes; equal "That's me" / "Not me" |
| T5 · END | Walter | /person/[id] | E0 (claim-arrival flow) | "This is your page now" (`src/ui/arrival.ts:12`) in a system alert (`:21`) | warm | reflective | yes; the register is a system dialog (JOY-R2-04) |
| T6 · marking | Alex | /person/[id] | E0 | "Their stories stay, and you can keep adding to them. You can undo this." (`src/ui/Remembered.tsx:76`) | sad-in-a-good-way | reflective | yes |
| T6 · undo | Alex | /person/[id] | E0 | "Remove the passed-away marker" (`src/ui/Remembered.tsx:46`) | jarred | behavioral | yes (JOY-R2-03) |
| T6 · Sam's answer | Sam | /you | E0 | "They said no thanks to you helping look after" (`src/ui/Waiting.tsx:67`) + "them" when Sam cannot open the profile | unsure | reflective | no: who said no, about whom (JOY-R2-02) |
| T2 · reader note | Walter | /story/[id] | E0 | "shared this with you to read." (`src/domain/audience.ts:21`) | neutral | reflective | partly; responses are ACT-03 |

## 5. Person-written-about (delta)

| Check | Result |
|---|---|
| Walter's claim card is warm, no count | **Pass** (E1, 31-claim-card). |
| Walter lands on his page after "That's me" | **Pass** (E0 + claim-arrival flow); delivered as a system alert (JOY-R2-04). |
| Grandma can be marked remembered; shown differently | **Pass** in code (E0); not visible in the pack because the seed leaves her unmarked. |
| Remembered Grandma not offered Give or "This is me" | **Pass** (`person/[id]/index.tsx:82`, `ask/[id].tsx:21`; RNTL `MemorialMarker.test.tsx`). |
| Undo wording for the marker | **Weak**: "marker" (JOY-R2-03). |

## 6. Return pull (D6, delta)

Home now has a named banner and a marked end. Still no reason dated to this week and no "new since" grouping, so D6 stays 1. Weekly question remains Proposal P1 (US-PROMPT-01). Nothing counts absence.

## 7. G3 table

| Line | R1 | R2 | Evidence |
|---|---|---|---|
| 1 No streaks | Pass | Pass | `grep -rniE "streak|in a row|you missed|last seen|since you" src` → nothing outside tests. |
| 2 No popularity numbers | Pass | Pass | Cards carry no counts (`src/ui/story.tsx:90-128`). |
| 3 Every list ends | Pass | Pass | Manual "Load more"; end line `src/ui/story.tsx:171-175`. |
| 4 Notifications per C1 | Pass | Pass | No notifications package or calls. |
| 5 Nothing pre-ticked | Pass (watch) | Pass (watch) | `keepMe` true at `src/app/person/[id]/give.tsx:18` (decision, keeps existing access). |
| 6 Dismissals stay dismissed | Fail | **Pass** | `src/app/(auth)/welcome.tsx:90-93` sends the decline; 32-home-empty has no banner. |
| 7 Leaving no harder than joining | Fail | Fail (OWNER-DECISION JOY-04) | No closure path. |
| 8 No guilt or urgency | Pass | Pass | Urgency grep empty; no exclamation marks. |
| 9 Private option not weaker | Fail | **Pass** | Equal `secondary` pairs (`Waiting.tsx:95,102,122,129`); 12-you-waiting. |
| 10 No paywall | Pass | Pass | Paywall grep empty. |

## 8. New findings (round 2)

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| JOY-R2-01 | 2 | D8 | T10, T11 / US-HOME-03, US-AUD-07 | /, /person/[id] | `src/ui/story.tsx:63`, `src/ui/story.tsx:124` | Every story card a co-owner sees ends with the same 2-line sentence "Visible to the people in it, anyone it's shared with, and whoever looks after them." (3 of 3 visible cards in 10-home, 3 in 11-home-scrolled); a list of memories reads as a list of permission notices. Regression from the VC-12 fix, which asked for a per-card line that differs by card. | D8 anchor 3: warm, plain and specific throughout; checklist A (system-speak). | Say it once, not per card: render `cardAudience` as one muted line above the list (Home and person page) and keep it in each card's VoiceOver label; per-card lines only when a card differs (e.g. "Shared with you"). Legibility of the audience stays with VC. (S) | `grep -nF '{cardAudience}' 'src/ui/story.tsx'`; 10-home region 49,1470,1160,1600 |
| JOY-R2-02 | 2 | D8 | T6 / US-REQ-03, US-NOTIF-02 | /you | `src/ui/Waiting.tsx:58`, `src/ui/Waiting.tsx:66`, `src/ui/Waiting.tsx:67`, `src/ui/Waiting.tsx:147` | A declined request is shown to the asker on every visit to You for 30 days as "They said no thanks to you helping look after them": `MyRequest` carries no names, and the profile name comes from the asker's own profile list, which never contains a profile they were refused, so neither who answered nor whom it is about is named. Introduced by the FN-02 fix. | D8 anchor 3 (specific; names, not pronouns); a refusal is said once, plainly, and named. | Return `profileName` (and the answerer's name) with `myRequests` from the waiting RPC and use them: "Alex said no thanks to you helping look after Grandma." (M) | `grep -nF 'They said no thanks to you helping look after' src/ui/Waiting.tsx` |
| JOY-R2-03 | 1 | D8 | T6 / US-MEMORIAL-01 | /person/[id] | `src/ui/Remembered.tsx:46`, `src/ui/Remembered.tsx:50` | Undoing Grandma's remembered state is labelled "Remove the passed-away marker" with an alert button "Remove marker": a system noun at the most tender control, beside the warm "Remember Grandma" card. | Tone band (no system-speak); D8 anchor 3 (remembered people spoken of differently and gently). | Copy only: button "Stop showing Grandma as remembered", alert title the same with "?", action "Stop showing". Label drift across the three verbs goes to VC. (S) | `grep -nF 'Remove the passed-away marker' src/ui/Remembered.tsx` |
| JOY-R2-04 | 1 | D8 | T5 / US-CLAIM-11 | /person/[id] | `src/ui/arrival.ts:21` | Walter's END ("This is your page now, Walter" / "Alex stays on to help.") arrives as an iOS system alert with a single OK, the register iOS uses for warnings and errors; once dismissed it cannot be read again. | Peak-end (checklist C): the acknowledgement sits in the page's own voice, like "Saved to Dad's stories." (`src/ui/NextStory.tsx:30`). | Push with `arrived: '1'` and render the two lines as a card at the top of the person page (reuse the SavedNote pattern); no timer, no count. (S) | `grep -nF 'Alert.alert(arrivalTitle(a), arrivalBody(a));' src/ui/arrival.ts` |

```json
[
  {
    "id": "JOY-R2-01",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": ["T10", "T11"],
    "user_story": ["US-HOME-03", "US-AUD-07"],
    "route": "/; /person/[id]",
    "state": "populated",
    "files": ["src/ui/story.tsx:63", "src/ui/story.tsx:124"],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=49,1470,1160,1600",
        "e2e/artifacts/screens/default/10-home.png#region=49,2200,1160,2330",
        "e2e/artifacts/screens/default/11-home-scrolled.png#region=49,1110,1160,1240"
      ],
      "command": "grep -nF '{cardAudience}' 'src/ui/story.tsx'",
      "output_excerpt": "124:          {cardAudience}",
      "quoted_text": "Visible to the people in it, anyone it's shared with, and whoever looks after them."
    },
    "observed": "Every story card a co-owner sees ends with the same two-line sentence \"Visible to the people in it, anyone it's shared with, and whoever looks after them.\" (all 3 cards visible in 10-home and in 11-home-scrolled), so a list of memories reads as a list of permission notices. Regression from the VC-12 fix, which asked for a per-card line that differs by card.",
    "expected": "D8 anchor 3: warm, plain and specific throughout; checklist A flags repeated system-speak.",
    "fix": "Say it once: render cardAudience as one muted line above the story list on Home and the person page, keep it inside each card's VoiceOver label (storyCardLabel), and show a per-card line only when the card differs (\"Shared with you\"). Audience legibility stays with VC.",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": "grep -nF '{cardAudience}' 'src/ui/story.tsx'; open e2e/artifacts/screens/default/10-home.png region 49,1470,1160,1600",
      "confirms_if": "line 124 prints inside StoryCard and every card in 10-home ends with the same sentence",
      "fixed_if": "no {cardAudience} render inside StoryCard, and a regenerated 10-home.png shows the sentence at most once on the screen"
    },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "other", "persona": "Alex", "emotion_word": "jarred", "fix_g3_check": "pass", "regression_of": "VC-12" }
  },
  {
    "id": "JOY-R2-02",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": ["T6"],
    "user_story": ["US-REQ-03", "US-NOTIF-02"],
    "route": "/you",
    "state": "populated",
    "files": ["src/ui/Waiting.tsx:58", "src/ui/Waiting.tsx:66", "src/ui/Waiting.tsx:67", "src/ui/Waiting.tsx:147", "src/api/contract.ts:71"],
    "evidence": {
      "level": "E0",
      "command": "grep -nF 'They said no thanks to you helping look after' src/ui/Waiting.tsx; grep -n -A6 'export type MyRequest' src/api/contract.ts",
      "output_excerpt": "67:      : `They said no thanks to you helping look after ${who}`;",
      "quoted_text": "They said no thanks to you helping look after"
    },
    "observed": "A declined request is shown to the asker on every visit to You for the 30 days the server returns it (Waiting.tsx:58) as \"They said no thanks to you helping look after them\": MyRequest (contract.ts:71-77) carries no names, and nameOf (Waiting.tsx:146) looks the profile up in the asker's own profile list, which never holds a profile they were refused, so neither who answered nor whom it is about is named. Introduced by the FN-02 fix.",
    "expected": "D8 anchor 3: specific, names not pronouns; a refusal is said plainly and names the people.",
    "fix": "Return profileName and the answerer's display name with myRequests from the waiting RPC and use them: \"Alex said no thanks to you helping look after Grandma.\" No count, no reminder.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'They said no thanks to you helping look after' src/ui/Waiting.tsx; grep -n -A6 'export type MyRequest' src/api/contract.ts",
      "confirms_if": "line 67 prints and MyRequest has no profileName field",
      "fixed_if": "MyRequest carries profileName and the answer text no longer starts with \"They\""
    },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "end", "persona": "Sam", "emotion_word": "unsure", "fix_g3_check": "pass", "regression_of": "FN-02" }
  },
  {
    "id": "JOY-R2-03",
    "skill": "audit-enjoyability",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": ["T6"],
    "user_story": ["US-MEMORIAL-01", "US-MEMORIAL-03"],
    "route": "/person/[id]",
    "state": "populated",
    "files": ["src/ui/Remembered.tsx:46", "src/ui/Remembered.tsx:50", "src/ui/Remembered.tsx:74"],
    "evidence": {
      "level": "E0",
      "command": "grep -nF 'Remove the passed-away marker' src/ui/Remembered.tsx",
      "output_excerpt": "46:          label=\"Remove the passed-away marker\"",
      "quoted_text": "Remove the passed-away marker"
    },
    "observed": "Undoing Grandma's remembered state is labelled \"Remove the passed-away marker\" with an alert action \"Remove marker\": a system noun at the most tender control, beside the warm \"Remember Grandma\" card (Remembered.tsx:74).",
    "expected": "Tone band (no system-speak); D8 anchor 3: remembered people are spoken of differently and gently.",
    "fix": "Copy only: button \"Stop showing Grandma as remembered\", alert title the same with a question mark, action \"Stop showing\". Verb drift across the three memorial labels goes to VC.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'Remove the passed-away marker' src/ui/Remembered.tsx; grep -nF 'Remove marker' src/ui/Remembered.tsx",
      "confirms_if": "lines 46 and 50 print",
      "fixed_if": "no line prints"
    },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "other", "persona": "Alex", "emotion_word": "jarred", "fix_g3_check": "pass", "regression_of": "JOY-03" }
  },
  {
    "id": "JOY-R2-04",
    "skill": "audit-enjoyability",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": ["T5"],
    "user_story": ["US-CLAIM-11"],
    "route": "/person/[id]",
    "state": "new-user",
    "files": ["src/ui/arrival.ts:21", "src/ui/arrival.ts:12"],
    "evidence": {
      "level": "E0",
      "flow_steps": ["e2e/flows/claim-arrival.yaml"],
      "command": "grep -nF 'Alert.alert(arrivalTitle(a), arrivalBody(a));' src/ui/arrival.ts",
      "output_excerpt": "21:  Alert.alert(arrivalTitle(a), arrivalBody(a));",
      "quoted_text": "Alert.alert(arrivalTitle(a), arrivalBody(a));"
    },
    "observed": "Walter's END after \"That's me\" (\"This is your page now, Walter\" / \"Alex stays on to help.\") arrives as an iOS system alert with a single OK, the register iOS uses for warnings and errors; once dismissed it cannot be read again.",
    "expected": "Peak-end (checklist C): the acknowledgement sits in the page's own voice, as \"Saved to Dad's stories.\" does on the T1 END (src/ui/NextStory.tsx:30).",
    "fix": "Push the person page with an arrived flag and render the two lines as a card at the top of the page (the SavedNote pattern); no timer, no count.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'Alert.alert(arrivalTitle(a), arrivalBody(a));' src/ui/arrival.ts",
      "confirms_if": "line 21 prints",
      "fixed_if": "no line prints and the person page renders arrivalTitle in a card"
    },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "end", "persona": "Walter", "emotion_word": "neutral", "fix_g3_check": "pass", "regression_of": "ACT-09" }
  }
]
```

## 9. Rejected fixes (G3 counter-check)

| Idea | Rejected because |
|---|---|
| For JOY-R2-02, keep the declined line visible until the asker taps it, with a dot on the You tab | A badge for a refusal is attention pressure (G3.8 spirit); the named one-line answer is enough. |

## 10. Kano (delta)

- Must-be now present: acknowledgement after Save (T1), stays-dismissed "Not me" (T5), remembered marker (T6), list end (T10).
- Must-be still missing (owner decisions): account closure (JOY-04), a subject's response (ACT-03).
- Performance: named waiting banner, names on You.
- Attractive (Proposals): weekly question naming a person.

## 11. Not assessed, and why

- **Remembered state at E1:** the seed does not mark June; no PNG shows "Remembered · passed away in 1999" or the remember card. Adding a seed or screens step that marks June would make T6 E1.
- **Reader view (T2), claim arrival (T5 END), deleted-story reader view, answers on You (JOY-R2-02):** not in the pack; E0.
- **Home end line:** 11-home-scrolled stops before the end of the list.
- **Large text, composer (step 26 onwards):** the run stops at 26-create-mention-picker. Judgement: a real-user problem, but a moderate one. The title field sits above the story body (`src/ui/StoryComposer.tsx:166`) so it can be filled first, and Save rides the keyboard bar (`:257-277`), so a story can always be saved. What a large-text writer cannot easily reach while the body fills the screen is the "when it happened" picker and the audience line below the body (`:241-243`); the likely result is a 1962 memory saved under today's date, which is the TAP-02 owner decision made worse at large sizes. Measured facts handed to VC.
- **UX-Lite, SEQ, one-word descriptions:** need E2.

## 12. Handoffs

- audit-visual-clarity: at the largest text size the story body fills the viewport and swallows the scroll, so the date picker and audience line under it can't be reached (`src/ui/StoryComposer.tsx:194-243`; `large-text/26-create-mention-picker.png`). Cap the body height at large font scales.
- audit-visual-clarity: the three memorial verbs ("Mark as passed away", "Remember Grandma", "Mark as remembered") (`src/ui/Remembered.tsx:60,74,92`).
- audit-visual-clarity: whether the audience is still legible if JOY-R2-01 moves the card line to a list header (`src/ui/story.tsx:63`).
- audit-functionality: the reader's deleted-story view has no Back action and says "someone in it has deleted it", which may not be true: the deleter may be someone who looks after a person in it (`src/app/story/[id]/index.tsx:54`).
- audit-functionality: "Stories with three or more people need a removal request. Coming soon." (`src/app/story/[id]/index.tsx:89`), a promise of a feature.
- audit-fewest-taps: date defaulting to today, made worse at large text (owner decision TAP-02).

## 13. Proposals (E0, unscored)

- P1 (US-PROMPT-01): one dated weekly question on Home naming a person ("This week: what did Grandma cook?"), answerable or skippable with "Not this one", above the "That's every story for now." end. It is the missing clause for D6 = 2.
- P2 (US-MEMORIAL-03): on a remembered person's page, a quiet "In memory" heading on their book cover.

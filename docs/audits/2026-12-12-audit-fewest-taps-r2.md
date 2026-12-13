# audit-fewest-taps, round 2 (delta): 2026-12-12

| | |
|---|---|
| Date | 2026-12-12 |
| Git SHA | 78d5e90 |
| Branch | improve/2026-12-12-wave3 (waves 1-3, PRs #14, #15, #16; diff vs round 1: `git diff feat/quality-skills..HEAD`) |
| Evidence pack | `e2e/artifacts/screens/` (index.md), E1 from this branch: default 36 (09:40), dark 36 (not used), large-text 22 (10:31; stops in the composer, see §9) |
| Round 1 report | `docs/audits/2026-12-12-audit-fewest-taps.md` (SHA 4316cf5) |
| Highest evidence level reached | E1 (default and large-text PNGs, Maestro debug screenshot `e2e/artifacts/screens/maestro-large-text/2026-12-12_101947/Stories screens/screenshots/step-196-scrollUntilVisible-story-title.png`, flow segments via `flow-ops.mjs`). Large-text screens 27-39 and 30-35 are not in the pack: E0 there |
| Coverage | Round-1 TAP findings re-verified: 11 of 11 still open in merged.json (TAP-09 was merged into VC-01). Tasks recounted: 12 of 13 (IC-9 still `blocked`, owner decision ACT-04). PNGs used: 18 default, 8 large-text |

Report only. No app code, flows, tests or the evidence pack were changed. Every budget marked
"provisional" is a **provisional budget, replace after 5 hallway sessions**.

## 1. Round 1 findings: status

| ID | Status | Evidence (one line) |
|---|---|---|
| TAP-01 Save below the fold / behind keyboard | RESOLVED | `src/ui/StoryComposer.tsx:199` body has `inputAccessoryViewID`; `:257-277` `InputAccessoryView` holds `submit-story-keyboard`. Keyboard-down Save is above the tab bar on `default/27-create-ready.png#region=40,2180,1130,150`; keyboard-up Save is on the bar at the largest text (`step-196-…png#region=250,2210,890,240`) |
| TAP-02 date defaults to today | OWNER-DECISION | `src/app/(tabs)/create.tsx:52` still `occurredFromTimestamp(new Date()…)`; `OccurredPicker.tsx:35` "defaults to today"; `36-story-just-saved` reads "Dec 12, 2026". Unchanged by design |
| TAP-03 sign-in fields not focused | RESOLVED | `src/app/(auth)/sign-in.tsx:56` and `:74` `autoFocus`; `default/30-code.png` opens with the number pad up; the code step drops the tagline (`:50`) |
| TAP-04 6-digit code does not submit | RESOLVED | `sign-in.tsx:42-46` `onCodeChange` calls `verify(next)` at 6 digits; `common/sign_in.yaml:26` and `screens.yaml:315` no longer tap `verify-code` |
| TAP-05 book / give / who-looks-after below the list | PARTIAL | Make a book (`person/[id]/index.tsx:81`) and Hand over (`:83`, `GiveCard` `:299`) now precede `<StoryList` (`:124`): `default/15-person.png#region=40,1120,1130,320`. The owner/manager line proposed for IC-13 was not added: `AccessCard` is still at `:137`, after the list, 2 S down on `default/17-person-scrolled-more.png#region=40,1680,1130,800` |
| TAP-06 no book from You | RESOLVED | `src/app/(tabs)/you.tsx:68-81` `BookRow` pushes `/person/${id}/book`; `default/12-you-waiting.png#region=40,1400,1130,620` shows a Make a book per person. IC-7 from You = 2 T |
| TAP-07 body not focused with ?about= | PARTIAL | `create.tsx:62` `focusBody={!!about}` → `StoryComposer.tsx:198` `autoFocus`. The tell-as entry ("Write down a story Dad told", `person/[id]/index.tsx:78`, `?teller=`) still opens with nothing focused (+1 T +1 M on IC-10), which the round-1 fix named ("or a teller other than self") |
| TAP-08 date block always expanded | RESOLVED | `src/ui/OccurredPicker.tsx:51-59` one line "When: … · Change" until opened; Hick n before the first keystroke 20 → 7 (`default/27-create-ready.png#region=40,1800,1130,100`) |
| TAP-10 Return does nothing in share / manager email | RESOLVED | `story/[id]/index.tsx:206-207` and `person/[id]/index.tsx:249-250` `returnKeyType="send"` + `onSubmitEditing`; both have `autoComplete="email"` |
| TAP-11 give email not focused | RESOLVED | `person/[id]/give.tsx:38` `autoFocus`; `default/20-give.png` opens with the keyboard up and Send visible above it |
| TAP-12 two segmented controls before the first story | RESOLVED | Person page: both `Segmented` render only when `showOptions` (`person/[id]/index.tsx:100-123`) behind one "Sort and filter" (`:91-97`); Hick n before the first story 6 → 5 (4 buttons + Sort and filter), segments 4 → 0. The Home sort control (`(tabs)/index.tsx:17`) is unchanged, which was outside the round-1 fix and `fixed_if` |

## 2. Scorecard row (ux-eval §9, D2 only)

| Dim | Name | Weight | Before (R1) | After (R2) | Evidence | Anchor met | Anchor missed |
|---|---|---|---|---|---|---|---|
| D2 | Time and effort to first story | 12 | 2 | **2** | E1 | Anchor 2 fully, and most of anchor 3: Saving needs text and one person only; the date is one line; Save rides on the keyboard; every "Write a story about X" entry (person page, after-save "Write another story about Dad", Add a person → composer, starter question when a person exists) opens the composer with that person set and focused. | Anchor 3's first clause: a brand-new account has no people, so the first screen after sign-up asks a generic question ("What is one thing you remember about a parent or grandparent?", `src/ui/NextStory.tsx:56`) and the composer opens with nobody named (`34-create-empty`). That clause is the D1/activation edge (ACT), not a tap count. Never 4 at E1. |

Effort itself moved a lot even though the anchor score did not: IC-1 after sign-in went from
`4T 1S 1H` to `4T 0S 0H`, sign-in from `5T` to `2T`, and default-text tasks over budget went from 5 to 0.

## 3. Per-task table (round 2)

KLM order `T K S H M | screens, backs`; `+text` is the person's own words, never a cost.

| Task | Scenario / US | Flow-observed (R2) | Human R1 | Human R2 (default) | Large text (R2) | Budget | Delta R2 | Status R1 → R2 |
|---|---|---|---|---|---|---|---|---|
| IC-1 First story | T1; US-AUTH-01, US-COMPOSE-05 | `screens.yaml:296-336` (no Sign in tap, `:315`) | `10T 31K 1S 1H 7M +text \| 6 screens` | `7T 31K 0S 0H 6M +text \| 6 screens` (Send code T, iOS code T, name Return T, "Write a story" T, body T, "+ Add" T, keyboard-bar Save T) | E0: Save on the keyboard bar, 0 S | after sign-in ≤4 T, 0 S (provisional); ≤5 min (T1) | after sign-in 4 T (=), 0 S, 0 H | over → **within** |
| IC-2 About Dad from People | T11; US-COMPOSE-06 | `after-save.yaml:18-47` 7T 5S 56K 1H (harness dismiss + scroll to in-form Save) | `4T 0K 1S 1H 4M +text` | `4T 0K 0S 0H 3M +text \| 3 screens` (Dad T, Write a story about Dad T (focused), keyboard Save T; + People tab T) | ≤1 S to "Write a story about Dad" (`large-text/16-person-scrolled`); Save on the keyboard bar (`step-196`) | ≤4 T incl. Save (provisional) | 0 | over → **within** |
| IC-3 Share with a cousin | T4; US-AUD-03 | `tour.yaml:237-252` | `3T 22K 0S 1H 3M` | `3T 22K 0S 0H 3M \| 1 screen` (story T, field T, Return=send T) | field ≥2 S down (`large-text/21-story`) | ≤3 T (provisional) | 0 | within → within |
| IC-4 Give Dad his page | T5; US-CLAIM-06 | `person-actions.yaml:30`, `main.yaml:280-292` | `3T 22K 2S 0H 3M` | `2T 22K 0S 0H 2M \| 2 screens` (Hand over T, email focused, Send T visible above keyboard, `20-give`) | `+1H +≥1S`: Send under the keyboard and Return does nothing (`large-text/20-give.png`) → **TAP-R2-01** | ≤4 T plus the email (provisional) | 0 (default); +1 H +1 S (large) | over → within (default) / over (large) |
| IC-5 Ask for a profile | US-CLAIM-07, US-MANAGE-01 | `tour.yaml:367-379` | `2T 0K 0S 0H 3M` | `3T 0K 0S 0H 3M \| 2 screens` (chip T, Send request T, **Done T**) | ≥1 S to the chip (`large-text/03`) | ≤3 T (provisional) | 0 | within → within (+1 T accepted, see §8) |
| IC-6 Read what is new | T10; US-HOME-03 | `screens.yaml:64-74` | `0T 1S` | `0T 1S`; the list now ends with "That's every story for now." (`story.tsx`) | not counted | 0 extra taps (provisional) | 0 | within → within |
| IC-7 Make a book | T7; US-EXPORT-03 | `people-you.yaml`, `person-actions.yaml:28,43` | You `4T 2S 5M`; page `2T 2S` | You `2T 0S 2M \| 2 screens`; page `2T 0S 2M` | page: 1 S (`large-text/16-person-scrolled`); You: ≥2 S to the rows (`large-text/13-you-scrolled`) | ≤3 T from You (T7); ≤3 T, no scroll past stories (provisional) | 0 | over → **within** |
| IC-8 Answer what is waiting | T5; US-MANAGE-08 | `screens.yaml:67-77` | `2T 2M` | `2T 2M` (banner names Sam; "Let them help") | "No thanks" pushed off-screen (handoff VC) | ≤2 T (provisional) | 0 | within → within |
| IC-9 Add your memory | T3; US-MEMORY-01 | none | — | — | — | ≤2 min (T3) | — | blocked (OWNER-DECISION ACT-04) |
| IC-10 Dad's own story (tell-as) | T11; US-COMPOSE-03 | `main.yaml:90-124` | `5T 4K 1S 1H 5M` | `5T 4K 0S 0H 5M +text \| 3 screens` (Dad T, Write down T, **body T**, mention pick T, keyboard Save T) | E0 | ≤4 T incl. Save plus one mention (provisional) | 0 (mention pick allowed); body T is TAP-07 (PARTIAL) | over → within |
| IC-11 Restore a version | US-VERSION-03 | `tour.yaml:224-228` | `2T 0S` | `2T 0S` (`21-story`) | **≥2 S** to History (`large-text/21-story`, `22-story-scrolled`) → **TAP-R2-02** | ≤3 T, no scroll (provisional) | 0 (default); +2 S (large) | within → within (default) / over (large) |
| IC-12 Delete, then undo | US-DELETE-01, -02; G3.7 | `main.yaml:244-252` | delete 2T, undo 1T | same | delete ≥2 S (same cause as IC-11) | delete ≤3 T; undo ≤ delete | 0 | within → within |
| IC-13 Who looks after Grandma | T13; US-MANAGE-06 | `main.yaml:178` | `2T 2S` | `2T 2S` (`17-person-scrolled-more`) | ≥3 S (E0) | ≤3 T (provisional) | 0 T, +2 S | within (T) → within (T); S is TAP-05 PARTIAL |

## 4. Decisions table (changed rows only)

| Task | Step | Screen (PNG) | Hick n R1 → R2 | Default pre-selected? |
|---|---|---|---|---|
| IC-1/2/10 | before first keystroke | `25-create`, `27-create-ready` | 20 → 7 (teller chips 4, title, body, Change) | Me; today (one line) |
| IC-1 | enter email | `01-sign-in` | 2, field focused | — |
| IC-1 | enter code | `30-code` | 3 → 2 effective (Sign in fires itself) | field focused |
| IC-2/4/7 | person page before first story | `15-person` | 6 → 5 (4 buttons + Sort and filter) | All; When it happened (hidden) |
| IC-4 | hand over | `20-give` | 5 | recipient = Dad; keep me on (protected, unchanged) |
| IC-5 | ask | `04-ask` | 4 (2 kinds, note, Send request) then Done | Let me help |
| IC-7 | book from You | `12-you-waiting` | 4 → 6 (3 Make a book, Your profile, waiting card ×2, Sign out) | — |

## 5. Fold table (round 2)

| Primary action | Default | Large text | PNGs |
|---|---|---|---|
| Save story (composer) | 0 S keyboard down (above the tab bar); on the keyboard bar while typing | on the keyboard bar, enabled once a mention is picked (0 S); in-form Save ≥3 S with the keyboard down (E0) | `27-create-ready`, `step-196-…png`, `large-text/26-create-mention-picker` |
| Sign in (code) | 0 (auto) | not in pack (`large-text/30` absent) | `30-code` |
| Make a book / Hand over (person page) | 0 S | 1 S | `15-person`, `large-text/16-person-scrolled` |
| Who looks after this profile | 2 S | ≥3 S (E0) | `17-person-scrolled-more` |
| Share / Edit / History / Delete (story) | 0 S (`21-story`) | ≥2 S, buttons stack below the sharing card | `large-text/21-story`, `large-text/22-story-scrolled` |
| Send (give) | 0, above the keyboard | under the keyboard; Return does nothing | `20-give`, `large-text/20-give` |
| Make a book (You) | 0 | ≥2 S | `12-you-waiting`, `large-text/13-you-scrolled` |
| Write another story about Dad (after save) | 0 | not in pack | `36-story-just-saved` |

## 6. Pre-fill table (changed rows)

| Entry point | Pre-filled | Must fill | Autofocus? |
|---|---|---|---|
| Write a story about X / Write another story about X / Add a person → composer | `@X `, mention, teller Me, today | text | **yes** (`create.tsx:62`) |
| Write down a story X told (`?teller=`) | teller X, today | text with a mention | **no** (TAP-07 PARTIAL) |
| Starter question, Home empty with a person | `about` = first person (`NextStory.tsx:59`) | text | yes |
| Sign-in email / code | — | email / code | yes / yes; code auto-submits |
| Hand over (give) | recipient = the person, keep me = on | email | yes; Return does nothing (TAP-R2-01) |
| Share / Add as manager | — | email | no (fine: not the screen's only field); Return sends |
| Title (composer) | — | optional | no; no Save on its keyboard (TAP-R2-03) |

## 7. Protected steps per task

| Task | Protected steps R1 | R2 (after waves) | After R2 proposals |
|---|---|---|---|
| IC-1 | 2 (emailed code; mention rule) | 2 (code still required; auto-submit only saves the tap) | 2 |
| IC-2, IC-10 | 1 (mention rule) | 1 (keyboard-bar Save is `disabled={!valid}`, `StoryComposer.tsx:274`) | 1 |
| IC-3 | 1 (one named person, one story) | 1 (Return sends the same single share) | 1 |
| IC-4 | 2 (explicit recipient; "Nothing changes until they accept") | 2 (`give.tsx:27-35`, `:55`; hand-over Alert `person/[id]/index.tsx:195`) | 2 (TAP-R2-01 is `faster`) |
| IC-5 | 1 | 1 | 1 |
| IC-8 | 1 | 1 | 1 |
| IC-12 | 1 (Delete Alert `story/[id]/index.tsx:242`) | 1 | 1 (TAP-R2-02 moves no Alert) |
| Sign out | 1 (`you.tsx:57`) | 1 | 1 |

No wave removed or merged a protected step.

## 8. Findings (new in round 2)

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| TAP-R2-01 | 1 | D2 | T5; US-CLAIM-06 | /person/[id]/give | src/app/person/[id]/give.tsx:36 | Email now autofocused, but Return does nothing; at large text Send sits under the keyboard, so handing over costs +1 H +≥1 S | IC-4 ≤4 T plus the email, no dismissal (provisional); same pattern as the share and manager fields fixed by TAP-10 | `returnKeyType="send"` + `onSubmitEditing={send}` when the email is non-empty; recipient choice, switch and caption unchanged | `grep -n "onSubmitEditing\|returnKeyType" "src/app/person/[id]/give.tsx"` → none |
| TAP-R2-02 | 1 | D2 | US-VERSION-03, US-DELETE-01 | /story/[id] | src/app/story/[id]/index.tsx:228 | Edit / History / Delete render after the sharing card, which grew in wave 1 (audience sentence, longer hint); at the largest text they are ≥2 screenfuls down | IC-11 ≤3 T, no scroll to find History (provisional) | Put the Edit + History row directly after the "Added … by" line, before `<SharingCard>`; leave Delete last | `grep -n "<SharingCard\|testID=\"edit-story\"" "src/app/story/[id]/index.tsx"` |
| TAP-R2-03 | 1 | D2 | T1, T11; US-COMPOSE-05 | /create, /story/[id]/edit | src/ui/StoryComposer.tsx:166 | Only the body carries the keyboard bar; a writer who adds the optional title last has no Save on that keyboard and must press Return, then reach the in-form Save (≥3 S at large text, E0) | Save reachable from any composer field without a dismissal (TAP-01 intent) | pass `inputAccessoryViewID={keyboardBarId}` to the title Field too | `grep -n "story-title" src/ui/StoryComposer.tsx` line has no inputAccessoryViewID |

```json
[
  {
    "id": "TAP-R2-01", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T5"], "user_story": ["US-CLAIM-06"],
    "route": "/person/[id]/give", "state": "large-text",
    "files": ["src/app/person/[id]/give.tsx:36", "src/app/person/[id]/give.tsx:53"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/large-text/20-give.png#region=0,1200,1206,1422", "e2e/artifacts/screens/default/20-give.png#region=40,1200,1130,160"],
      "flow_steps": ["e2e/flows/main.yaml:280-292", "e2e/flows/person-actions.yaml:54"],
      "command": "grep -n \"onSubmitEditing\\|returnKeyType\\|autoFocus\" \"src/app/person/[id]/give.tsx\"",
      "output_excerpt": "38:        autoFocus",
      "quoted_text": "testID=\"send-offer\""
    },
    "observed": "Since TAP-11 the give email opens focused, but the field has no onSubmitEditing (give.tsx:36-46), so Return only closes the keyboard; on large-text/20-give the keyboard covers everything below the email, including Send (:53), so handing over costs Give T, type, dismiss H, at least 1 S, Send T.",
    "expected": "IC-4: at most 4 T plus the email (provisional budget, replace after 5 hallway sessions), no keyboard dismissal; the sibling share-email and access-email fields already send on Return (TAP-10, story/[id]/index.tsx:206-207, person/[id]/index.tsx:249-250).",
    "fix": "Add returnKeyType=\"send\" and onSubmitEditing that calls the same send() when email.trim() is non-empty. The recipient segment (default the person), the keep-me switch and the 'Nothing changes until they ... accept' caption stay as they are, and the hand-over is still one explicit action.",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -n \"onSubmitEditing\\|returnKeyType\" \"src/app/person/[id]/give.tsx\"",
                "confirms_if": "no output", "fixed_if": "returnKeyType=\"send\" and onSubmitEditing lines inside the give-email Field" },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-4",
      "klm_before": "large text: 2T 22K 1S 1H 3M | 2 screens, 0 backs",
      "klm_after": "large text: 2T 22K 0S 0H 2M | 2 screens, 0 backs (Return replaces the Send tap)",
      "budget": "≤4 T plus the email (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "faster",
      "protected_steps_before_after": "2 → 2 (explicit recipient; 'Nothing changes until they accept')",
      "hick_n": {"before": 5, "after": 5},
      "call_sites": ["src/app/person/[id]/give.tsx:36"],
      "guard": "US-CLAIM-06: Maestro give flow inputText then pressKey Enter reaches the pending-offer card with no tapOn send-offer",
      "regression_of": "none (made reachable by TAP-11 autofocus; same gap TAP-10 closed for two sibling fields)",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-R2-02", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T4"], "user_story": ["US-VERSION-03", "US-DELETE-01"],
    "route": "/story/[id]", "state": "large-text",
    "files": ["src/app/story/[id]/index.tsx:228", "src/app/story/[id]/index.tsx:232", "src/app/story/[id]/index.tsx:235"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/large-text/21-story.png#region=0,340,1206,2282", "e2e/artifacts/screens/large-text/22-story-scrolled.png#region=40,1350,1130,1000", "e2e/artifacts/screens/default/21-story.png#region=40,1250,1130,1180"],
      "flow_steps": ["e2e/flows/screens.yaml:157-164", "e2e/flows/tour.yaml:224-228"],
      "command": "grep -n \"<SharingCard\\|testID=\\\"edit-story\\\"\\|History (\" \"src/app/story/[id]/index.tsx\"",
      "output_excerpt": "228:      <SharingCard story={story} />\n232: ... testID=\"edit-story\" ...\n235: ... label={`History (${story.versionCount})`}",
      "quoted_text": "<SharingCard story={story} />"
    },
    "observed": "Edit and History (:232, :235) and Delete render after the sharing card (:228), which wave 1 made taller (audience sentence naming who looks after, longer read-only hint); at the largest text the scroll indicator on large-text/21-story sits at the bottom of a page about three screenfuls long and History wraps to three lines, so reaching History or Delete costs at least 2 S; at default text they are still on the first screen.",
    "expected": "IC-11: at most 3 T from the story, no scroll to find History (provisional budget, replace after 5 hallway sessions); IC-12 delete at most 3 T.",
    "fix": "In CoownerControls render the Edit + History row first (right after the 'Added ... by' caption) and the SharingCard after it; keep Delete as the last, quiet control and keep its Alert. No audience wording changes.",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -n \"<SharingCard\\|testID=\\\"edit-story\\\"\" \"src/app/story/[id]/index.tsx\"",
                "confirms_if": "the <SharingCard line number is smaller than the edit-story line number", "fixed_if": "the edit-story line number is smaller than the <SharingCard line number" },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-11",
      "klm_before": "large text: 2T 0K 2S 0H 2M | 2 screens, 0 backs",
      "klm_after": "large text: 2T 0K 1S 0H 2M | 2 screens, 0 backs (E0 estimate from layout order)",
      "budget": "≤3 T from the story, no scroll to find History (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "IC-12 1 → 1 (Delete Alert unchanged); IC-3 1 → 1",
      "hick_n": {"before": 7, "after": 7},
      "call_sites": ["src/app/story/[id]/index.tsx:228"],
      "also_affects": ["IC-12"],
      "regression_of": "worsened by wave 1 story-screen-truth (FN-01, VC-15): the sharing card above the actions grew",
      "guard": "US-VERSION-03: Maestro at default text assertVisible 'History.*' on the story with no scroll step",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-R2-03", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T11"], "user_story": ["US-COMPOSE-05"],
    "route": "/create", "state": "populated",
    "files": ["src/ui/StoryComposer.tsx:166", "src/ui/StoryComposer.tsx:199", "src/ui/StoryComposer.tsx:257"],
    "evidence": {
      "level": "E0",
      "screenshots": ["e2e/artifacts/screens/default/27-create-ready.png#region=40,640,1130,240"],
      "flow_steps": ["e2e/flows/after-save.yaml:30-34", "e2e/flows/common/dismiss_composer_keyboard.yaml:5-16"],
      "command": "grep -n \"story-title\\|inputAccessoryViewID\" src/ui/StoryComposer.tsx",
      "output_excerpt": "166:      <Field testID=\"story-title\" label=\"Title (optional)\" ...\n199:          inputAccessoryViewID={keyboardBarId}",
      "quoted_text": "<Field testID=\"story-title\" label=\"Title (optional)\""
    },
    "observed": "Only the story body (:199) is attached to the keyboard bar that holds Save (:257); the optional Title field (:166) is not, so a writer who adds a title after the story types it with no Save on screen and must press Return, then find the in-form Save (estimated from layout order: about 0 S at default, 3 or more S at the largest text).",
    "expected": "Save reachable without a keyboard dismissal from any composer field (the intent of TAP-01; US-COMPOSE-05 'type, pick one person with @, save').",
    "fix": "Pass inputAccessoryViewID={keyboardBarId} to the title Field (Field spreads its props onto the TextInput, components.tsx:248). One component change; create.tsx and story/[id]/edit.tsx both benefit.",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -c \"inputAccessoryViewID\" src/ui/StoryComposer.tsx",
                "confirms_if": "1", "fixed_if": "2 (title Field and body TextInput)" },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "title typed last: 4T 0K 0S 1H 4M +text (default); +≥3 S at large text (E0)",
      "klm_after": "title typed last: 4T 0K 0S 0H 3M +text",
      "budget": "after sign-in ≤4 T, 0 S (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1 (Save stays disabled until a person is mentioned)",
      "hick_n": {"before": 7, "after": 7},
      "call_sites": ["src/app/(tabs)/create.tsx:57", "src/app/story/[id]/edit.tsx"],
      "also_affects": ["IC-2", "IC-10", "editing a story"],
      "guard": "US-COMPOSE-05: jest RNTL story-title has inputAccessoryViewID equal to the body's",
      "owner_decision": false
    }
  }
]
```

Accepted cost, not filed: IC-5 gained one tap (Done, `ask/[id].tsx` `ask-done`) when the 800 ms
auto-dismiss was replaced (VC-02, G2.6). A timer must not dismiss the confirmation, so the tap is the
price of G2.6; the task stays within its 3 T budget.

## 9. The large-text run stopping in the composer: is it a real-user problem?

The pack's large-text run stops at `common/dismiss_composer_keyboard.yaml:5` (scroll UP to
`story-title`). What the evidence shows:

- The swipes the driver sent started at (201, 437) pt (`xctest_runner_2026-12-12_101948.log`,
  "Swipe (v2) from (201.0, 437.0)"), which on the last screenshot
  (`step-196-scrollUntilVisible-story-title.png`) is the "About: Dad" / "When" area, **not** inside the
  story TextInput. The run then failed with an XCTest snapshot timeout ("main thread busy for
  30.0s"), not an element-not-found. So the evidence does not support "the body swallows the scroll";
  it is either a slow accessibility snapshot of a very large-type tree with the keyboard and its
  accessory up, or a real stall. That question belongs to audit-functionality (handoff below).
- For effort: a real person at the largest text **does not need the title to save**. With the keyboard
  up, Save is on the keyboard bar and enabled once the mention is picked (`step-196`, bottom). The
  Screen ScrollView uses `keyboardDismissMode="interactive"` (`src/ui/components.tsx:75`), so a drag
  outside the field both scrolls and lowers the keyboard. The title is optional and sits above the body.
- Remaining real cost: at the largest text the body (minHeight 200, large serif) fills the screen
  width, so the only places to start a drag are the ~16 pt side margins and the labels; a person who
  wants the title or "Change" for the date after writing must find them. That is the cost TAP-R2-03
  partly removes (Save on the title keyboard) and is otherwise a VC target/layout question.

Verdict: not a TAP finding at E1. The harness should scroll from outside the body (or skip the title
step at large text) so the pack can reach 27-39; then IC-1/IC-2 large-text counts can move to E1.

## 10. Rejected proposals

| Proposal | Protected step it would remove |
|---|---|
| Send the give offer as soon as a valid email is typed (no Send/Return) | The explicit hand-over action (decision 2026-11-25 item 1; US-CLAIM-06) |
| Auto-accept "Let them help" from the Home banner | The explicit consent tap on a request (US-MANAGE-08) |
| Drop the Done tap on ask by closing on success | G2.6: a timed or automatic dismissal of a confirmation (owned by VC; IC-5 is within budget anyway) |

## 11. Not assessed, and why

- Large-text composer after the mention (27, 28, 36-39) and the whole new-account block (30-35): not in the pack (run stopped). Counts there are E0.
- The iOS one-time-code keyboard suggestion: the simulator gets no mail/SMS suggestion; the `1 T` on the suggestion stays an assumption from `textContentType="oneTimeCode"` (`sign-in.tsx:78`).
- Real keyboard behaviour of the keyboard bar on a device (height, suggestion strip overlap at large text): E2.
- Timings (seconds) for T1/T11 budgets: E2.
- No Maestro flow taps `submit-story-keyboard`; every flow still dismisses and scrolls to the in-form Save (`after-save.yaml:40-47`). The keyboard bar is guarded by jest only (`src/ui/__tests__/StoryComposer.test.tsx:95-106`), so the human path's Save tap is E0 for the bar and E1 for its picture.

## 12. Handoffs

- audit-functionality: `src/ui/StoryComposer.tsx` + `e2e/flows/common/dismiss_composer_keyboard.yaml:5`: large-text run ends with "main thread busy for 30.0s" after a drag on the composer with the keyboard bar up; check on a simulator by hand whether the app stalls (E1 inconclusive).
- audit-visual-clarity: `src/ui/Waiting.tsx:118`: the request card's `<Row>` has no `flexWrap`; at the largest text "Let them help" fills the width and "No thanks" is pushed off the right edge (`large-text/13-you-scrolled.png#region=1100,820,106,240`), so the refusal is not visible beside the accept (also `:91` for offers).
- audit-visual-clarity: `src/app/story/[id]/index.tsx:231-236`: at the largest text "History (2)" breaks mid-word ("Hist / ory / (2)", `large-text/22-story-scrolled.png#region=600,1350,540,700`).
- audit-activation-loop: `src/ui/NextStory.tsx:56`: a brand-new account sees a generic starter question and an empty composer; the named-person first screen (D2 anchor 3 first clause) depends on D1.

## 13. Proposals (E0, unscored)

- US-COMPOSE-03: autofocus the body on the tell-as entry too (`create.tsx:62` `focusBody={!!about || teller !== self}`); this is the open half of TAP-07.
- US-MANAGE-06: one line "Owner: You · Manager: Sam" under the name on the person page; this is the open half of TAP-05 (IC-13 0 S).
- US-COMPOSE-05: a Maestro guard that saves from `submit-story-keyboard` with no dismissal or scroll, so the TAP-01 win cannot silently regress.

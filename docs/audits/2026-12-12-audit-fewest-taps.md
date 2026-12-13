# audit-fewest-taps: 2026-12-12

| | |
|---|---|
| Date | 2026-12-12 |
| Git SHA | 4316cf5 |
| Branch | feat/quality-skills |
| Evidence pack | `e2e/artifacts/screens/` (index.md), generated 2026-12-12 00:49 at 4316cf5. default 36, dark 36 (not used by this skill), large-text partial: 01-05 plus `90-code-field-below-fold`, `91-sign-out-tap-hit-tab-bar` |
| Baseline | all green at 4316cf5 (jest 20, pgTAP 42, e2e api 8, e2e 121 passed + 21 todo); logs reused, not re-run |
| Highest evidence level reached | E1 (default PNGs, the large-text PNGs that exist, Maestro segments through `flow-ops.mjs`). Large-text counts for screens 10-39 are E0 from layout order |
| Coverage | Tasks: 12 of 13 counted, 1 `blocked` (IC-9). Screens: 30 PNGs used (27 default, 3 large-text) of 36 default screens on task paths; 0 of 31 large-text screens beyond 01-05 exist |

Report only. No app code, flows, tests or the evidence pack were changed. Every budget marked
"provisional" is a **provisional budget, replace after 5 hallway sessions**.

## 1. Scorecard row (ux-eval §9, D2 only)

| Dim | Name | Weight | Score | Evidence | Anchor met | Anchor missed |
|---|---|---|---|---|---|---|
| D2 | Time and effort to first story | 12 | **2** | E1 | Anchor 2: after sign-up, Home's empty state has one clear "Write a story" (`32-home-empty`); the person is added inside the composer with "+ Add … as a new person" (`StoryComposer.tsx:176`); the "about someone else" rule is stated before it can be broken (Home empty body, composer subtitle and placeholder `34-create-empty`). Saving needs text and one person only. | Anchor 3: the first composer opens with nobody named and nothing focused (`34-create-empty`); Save sits below the date block, under the tab bar, so every save costs a keyboard dismissal and a scroll (TAP-01). Today's date is set (anchor 3 counts this as good, but see TAP-02). Never 4 at E1. |

## 2. Per-task table

KLM order: `T K S H M | screens, backs`. `+text` = the person's own story text, never a cost.
Flow-observed totals are `flow-ops.mjs` output excluding harness rows; `scrollUntilVisible` used as a wait inflates S there, so S in the human path comes from the PNGs.

| Task | Scenario / US | Flow-observed | Human (today, default text) | Optimal today | Budget | Delta | Status |
|---|---|---|---|---|---|---|---|
| IC-1 First story, fresh install | T1; US-AUTH-01, -02, US-COMPOSE-05, US-GHOST-01 | `screens.yaml:287-335` 6T 27K 7S 1H + composer `screens.yaml:184-226` 5T 33K 9S 1H 1B | `10T 31K 1S 1H 7M +text \| 6 screens, 0 backs` (email T, Send T, code field T, iOS code T, Sign in T, name Return, Write a story T, body T, "+ Add" T, Save T) | same (Return on email replaces the Send tap, same count) | ≤5 min incl. code (ux-eval §4 T1, E2); after sign-in ≤4 T, 0 S, no screen change to add a person (provisional) | after sign-in: 4 T (=), **+1 S, +1 H** | over |
| IC-2 Story about Dad from People | T11; US-COMPOSE-06 | `main.yaml:54-87` 6T 86K 5S 1H | `4T 0K 1S 1H 4M +text \| 3 screens, 0 backs` | same | ≤4 T incl. Save (provisional); ≤2 min (ux-eval §4 T11) | 0 T, **+1 S, +1 H** | over |
| IC-3 Share with a cousin | T4; US-AUD-03 | `tour.yaml:237-252` 4T 22K 2S 1H 1B | from Home `3T 22K 0S 1H 3M \| 1 screen` (story T, field T, dismiss H, Share T) | same | ≤3 T, no free typing when the recipient is already known (provisional) | 0 T; typing unavoidable (the app knows no cousin) | within |
| IC-4 Give Dad his profile | T5; US-CLAIM-01, -06 | `main.yaml:280-292` 4T 22K 2S 1H | from Dad's page `3T 22K 2S 0H 3M \| 2 screens, 0 backs` (2 S, Give T, email T, Send T) | same | ≤4 T plus the email (provisional) | 0 T, **+2 S** | over |
| IC-5 Ask for a profile in a story | US-CLAIM-07, US-MANAGE-01, US-SUCCESSION-05 | `tour.yaml:367-379` 3T 13K 1S 1H | `2T 0K 0S 0H 3M \| 2 screens` (+1 M: the name chip does not say "Ask"); at large text ≥1 S (`large-text/03`) | same | ≤3 T through a visible label (provisional) | 0 T; label not visible (hand-off VC) | within (T) |
| IC-6 Read what is new and stop | T10; US-HOME-03 | `screens.yaml:64-66` | `0T 0K 1S 0H 0M` to the last of 5 cards (`10-home` → `11-home-scrolled`); page size 20 (`src/api/supabase.ts:91`), so "Load more" never shows with the seed | same | 0 extra taps (provisional) | 0 | within |
| IC-7 Make a book | T7; US-EXPORT-03 | `main.yaml:259-270` 3T 2S 1B | from You `4T 0K 2S 0H 5M \| 4 screens, 0 backs`; from Dad's page `2T 0K 2S 0H 2M \| 2 screens` | same | ≤3 T from You (ux-eval §4 T7); ≤3 T from the person page, no scroll past the stories (provisional) | You: **+1 T, +2 S**; page: **+2 S** | over |
| IC-8 Answer what is waiting | T5; US-CLAIM-06, US-MANAGE-08, US-SUCCESSION-05 | offer `main.yaml:305` + `common/accept_waiting.yaml:7-11` 2T; ask `screens.yaml:67-77` | ask: `2T 0K 0S 0H 2M \| 2 screens` (`10-home` banner → `12-you-waiting` "Let them help"); offer: same at E0 | same | ≤2 T from Home (provisional) | 0 | within |
| IC-9 Add your memory | T3; US-MEMORY-01 | none | — | — | ≤2 min (ux-eval §4 T3) | — | **blocked** (`grep -rn -i "add your memory\|addMemory" src` → none; hand-off ACT) |
| IC-10 Dad's own story (tell-as) | T11; US-COMPOSE-03, -06 | `main.yaml:90-124` 10T 63K 9S 2H (includes a decade date) | `5T 4K 1S 1H 5M +text \| 3 screens` (Dad T, "Write down a story Dad told" T, body T, mention pick T, Save T) | same | ≤4 T incl. Save plus one mention (provisional) | 0 T, **+1 S, +1 H** | over |
| IC-11 Restore an earlier version | US-VERSION-03, -04 | `tour.yaml:224-228` 2T | `2T 0K 0S 0H 2M \| 2 screens` ("History (2)" visible on `21-story`; "Restore this version" visible on `23-history`) | same | ≤3 T, no scroll (provisional) | 0 | within |
| IC-12 Delete, then undo | US-DELETE-01, -02; G3.7 | `main.yaml:244-252` 3T 1S | delete `2T` (Delete + protected Alert, `37-delete-confirm`); undo `1T` (Restore on `38-story-deleted`) | same | delete ≤3 T; undo ≤ delete (G3.7) | 0; undo 1 ≤ 2 | within |
| IC-13 Who looks after Grandma | T13; US-MANAGE-06, US-SELF-05 | `main.yaml:178` (assert only) | `2T 0K 2S 0H 2M \| 2 screens` (People T, person T, 2 S to "Who looks after this profile", measured on Dad's page `15`→`17`; Grandma has 2 stories, so ≥1 S estimated) | same | ≤3 T to read owner and managers (provisional) | 0 T; +1-2 S | within (T); S covered by TAP-05 |

## 3. Decisions table (Hick n = visible tappable choices before the next action)

| Task | Step | Screen (PNG) | Hick n | Default pre-selected? |
|---|---|---|---|---|
| IC-1 | enter email | `01-sign-in` | 2 (field, disabled button) | none; field not focused |
| IC-1 | enter code | `30-code` | 3 (field, Sign in, Use a different email) | none; field not focused |
| IC-1 | name | `31-welcome` | 3 (field, Start, Sign out) | field focused (`welcome.tsx:85`) |
| IC-1 | start writing | `32-home-empty` | 4 (waiting banner, 2 sort, Write a story) + 4 tabs | Recently added |
| IC-1 | before first keystroke | `34-create-empty` | 17 (1 teller, title, body, 4 precision, year, day, 7 month chips, Around then) | Me; Exact day; today |
| IC-2/10 | before first keystroke | `25-create` | 20 (4 teller chips + the 16 above) | Me (or Dad for tell-as); Exact day; today |
| IC-2 | choose action | `15-person` | 6 (2 write buttons, All/With you, When it happened/When added) before the first story | All; When it happened |
| IC-3 | share | `21-story` | 7 (2 name chips, field, Share, Edit, History, Delete) | none |
| IC-4 | give | `20-give` | 5 (2 who-for, email, keep-me switch, Send) | "Dad themselves"; keep me on (protected, unchanged) |
| IC-5 | ask | `04-ask` | 4 (2 kinds, note, Ask) | Let me help |
| IC-7 | book | `19-book` | 1 (Save or share as PDF) | — |
| IC-8 | answer | `12-you-waiting` | 4 (Let them help, Decline, Your profile, Sign out) | none (consent stays explicit) |
| IC-11 | restore | `23-history` | 1 | — |
| — | add a person | `29-person-new` | 4 (name, what you call them, note, Add person) | name focused |

## 4. Fold table

| Primary action | Screenfuls to reach, default | At large text | PNGs |
|---|---|---|---|
| Save story (composer) | 1 S with the keyboard down (under the tab bar on `27-create-ready`; visible only on `28-create-scrolled`); hidden by the keyboard while typing | Not assessed at E1; E0 estimate ≥3 S from layout order | `27-create-ready`, `28-create-scrolled`, `25-create` |
| Sign in (code field) | 0 | ≥1 S: the code field is below the fold after Send code and nothing scrolls it into view | `30-code`, `large-text/90-code-field-below-fold` |
| Make a book (person page) | 2 S with 5 stories; grows with every story | Not assessed | `15-person`, `16-person-scrolled`, `17-person-scrolled-more` |
| Give Dad their profile | 2 S | Not assessed | `17-person-scrolled-more` |
| Who looks after this profile | 2 S | Not assessed | `17-person-scrolled-more`, `18-person-bottom` |
| Share / Edit / History / Delete (story) | 0 (short story) | Not assessed; a long story pushes all four down | `21-story`, `22-story-scrolled` |
| Send (give), Ask, Restore (deleted), Save or share as PDF | 0 | Ask: ≥1 S to reach the name chip (`large-text/03`) | `20-give`, `04-ask`, `38-story-deleted`, `19-book` |
| Sign out (You) | 0 | covered by the floating tab bar (hand-off VC) | `12-you-waiting`, `large-text/91` |

## 5. Pre-fill table

| Entry point | Fields pre-filled | Fields the person must fill | Autofocus? |
|---|---|---|---|
| Create tab, Home "Write a story" | teller = Me, date = today at day precision (`create.tsx:27`, `:36`) | body with one @mention | no |
| "Tell a story about Dad" (`?about=`) | body `@Dad `, mention, teller Me, today (`create.tsx:34-35`) | body text | no (TAP-07) |
| "Write down a story Dad told" (`?teller=`) | teller Dad, today | body with a mention of someone else | no |
| Edit story | everything | changes | no |
| Sign-in email | none (`autoComplete="email"`) | email | no (TAP-03) |
| Sign-in code | none (`textContentType="oneTimeCode"`) | code (iOS suggestion) | no (TAP-03); no auto-submit (TAP-04) |
| Welcome | name from the claim when "That's me" (`welcome.tsx:68`) | name | yes |
| Add a person | none | name (label, note optional) | yes (`new.tsx:22`) |
| Give profile | who-for = Dad themselves, keep me = on | email | no (TAP-11) |
| Ask | kind = Let me help | nothing (note optional) | no (fine: nothing required) |
| Share with / Add as manager | none | email | no; Return does nothing (TAP-10) |

## 6. Protected steps per task

| Task | Protected steps today | After proposals |
|---|---|---|
| IC-1 | 2 (emailed code `sign-in.tsx:61-72`; mention rule `StoryComposer.tsx:222-226`) | 2 (TAP-04 makes the code faster; code still required) |
| IC-2, IC-10 | 1 (mention rule) | 1 |
| IC-3 | 1 (per-person, per-story share) | 1 (TAP-10 makes it faster; still one named person, one story) |
| IC-4 | 2 (explicit recipient choice; "Nothing changes until they accept") | 2 |
| IC-5 | 1 (the Ask itself) | 1 |
| IC-7, IC-6, IC-11, IC-13 | 0 | 0 |
| IC-8 | 1 (Accept / Let them help is one explicit tap) | 1 |
| IC-12 | 1 (Delete Alert `story/[id]/index.tsx:221`) | 1 |
| Sign out | 1 (Alert `you.tsx:41`) | 1 |

## 7. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| TAP-01 | 3 | D2 | T1, T11; US-COMPOSE-05, -06 | /create, /story/[id]/edit | src/ui/StoryComposer.tsx:237 | Save is the last element, after the date block: under the tab bar with the keyboard down, hidden by it while typing; every save costs 1 H + 1 S + 1 M | ≤4 T, 0 S after sign-in (IC-1); US-COMPOSE-05 "type, pick one person with @, save" | Save in an `InputAccessoryView` on the body (or a sticky footer) inside StoryComposer | grep submit-story vs OccurredPicker line order; no InputAccessoryView |
| TAP-02 | 3 | D2 | T1, T11; US-DATE-05 | /create | src/app/(tabs)/create.tsx:36 | Every new story is dated today at day precision; a childhood memory saved untouched reads "Dec 12, 2026"; correcting to a year costs 2T 8K 2H 3M | Owner decision: decisions.md:40, US-DATE-05, D2 anchor 3 reward the default; harm not weighed: a false date on a saved memory | Owner to choose: no date until set, or default "year/unknown" with a visible "When? (optional)" line | grep occurredFromTimestamp(new Date in create.tsx |
| TAP-03 | 2 | D2 | T1, T2; US-AUTH-01, US-A11Y-04 | /sign-in | src/app/(auth)/sign-in.tsx:61 | Neither the email nor the code field is focused; +2 T per sign-in, and at the largest text the code field is below the fold (+1 S) | The only field of a one-field step is focused (D2; US-A11Y-04 keyboard suggestion) | `autoFocus` on both fields | grep -c autoFocus sign-in.tsx → 0 |
| TAP-04 | 2 | D2 | T1, T2; US-AUTH-01, US-A11Y-04 | /sign-in | src/app/(auth)/sign-in.tsx:65 | A complete 6-digit code does not submit; number-pad has no Return; +1 T "Sign in" every sign-in | Code step = 1 T on the iOS suggestion | call `verify` when the 6th digit arrives; keep the button for retry | grep onChangeText code handler |
| TAP-05 | 2 | D2 | T7, T5, T13; US-EXPORT-03, US-CLAIM-06, US-MANAGE-06 | /person/[id] | src/app/person/[id]/index.tsx:110 | Make a book, Give and "Who looks after" sit after the paged story list: 2 S with 5 stories, growing with each story | ≤3 T, no scroll past the stories (provisional) | move Make a book and Give into the actions block at :68-79 | line order make-book > StoryList |
| TAP-06 | 2 | D2 | T7; US-EXPORT-03 | /you | src/app/(tabs)/you.tsx:29 | You has no way to a book; from You it is 4 T + 2 S + 4 screens | ≤3 T from You (ux-eval §4 T7) | a "Make a book" row per looked-after person in the "People you look after" card | grep router.push / book in you.tsx |
| TAP-07 | 2 | D2 | T11; US-COMPOSE-06, -03 | /create?about=, ?teller= | src/ui/StoryComposer.tsx:185 | Opening the composer from "Tell a story about Dad" leaves `@Dad ` unfocused; +1 T +1 M every time | ≤4 T from People incl. Save; D2 anchor 3 "composer with that person already set" | `autoFocus` on the body when opened with a person | grep -c autoFocus StoryComposer.tsx → 0 |
| TAP-08 | 2 | D2 | T1, T11; US-COMPOSE-05 | /create | src/ui/OccurredPicker.tsx:63 | The date block is fully expanded (4 precisions, year, day, 12 months, Around then): Hick n 20 before the first keystroke; it is what pushes Save below the tab bar | Saving needs text and one person only (D2 anchor 3) | collapse to one summary line ("When: Dec 12, 2026 · Change") | grep PRECISIONS rendering unconditionally |
| TAP-09 | 2 | D2 | T11, T5; US-CLAIM-06, US-COMPOSE-06 | /person/[id]/give, /story/[id]/edit, /person/new, /ask/[id] | src/app/_layout.tsx:79 | The four sheets have no Cancel/Close; leaving needs a swipe-down nobody is told about (the flows themselves note it) | every step has a visible way back (cognitive walkthrough Q2) | `headerLeft` Cancel for modal screens in the Stack | grep headerLeft in _layout.tsx → none |
| TAP-10 | 1 | D2 | T4; US-AUD-03, US-MANAGE-01 | /story/[id], /person/[id] | src/app/story/[id]/index.tsx:178 | Return in the share email (and add-manager email) does nothing; 1 H + 1 T to send | Return sends the one share, still explicit | `returnKeyType="send"` + `onSubmitEditing` → the same share call | grep onSubmitEditing story/[id]/index.tsx → none |
| TAP-11 | 1 | D2 | T5; US-CLAIM-06 | /person/[id]/give | src/app/person/[id]/give.tsx:36 | The give sheet's only required field (email) is not focused; +1 T | ≤4 T plus the email (provisional) | `autoFocus` on give-email | grep autoFocus give.tsx → none |
| TAP-12 | 1 | D2 | T11, T10; US-HOME-01 | /person/[id], / | src/app/person/[id]/index.tsx:84 | Two segmented controls (4 choices) sit between "Tell a story" and the first story on every person page; Home has one (2) | choices appear when needed (progressive disclosure) | one "Sort" control after the first story, or behind a single button | grep Segmented order in person page |

```json
[
  {
    "id": "TAP-01", "skill": "audit-fewest-taps", "severity": 3, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T11"], "user_story": ["US-COMPOSE-05", "US-COMPOSE-06"],
    "route": "/create", "state": "populated",
    "files": ["src/ui/StoryComposer.tsx:237", "src/ui/StoryComposer.tsx:230", "src/app/(tabs)/create.tsx:41", "src/app/story/[id]/edit.tsx:36"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/27-create-ready.png#region=0,2400,1206,222", "e2e/artifacts/screens/default/28-create-scrolled.png#region=40,2110,1130,160", "e2e/artifacts/screens/default/25-create.png#region=0,2380,1206,242"],
      "flow_steps": ["e2e/flows/screens.yaml:209-219", "e2e/flows/main.yaml:75-79", "e2e/flows/common/dismiss_composer_keyboard.yaml:5-13"],
      "command": "grep -n \"OccurredPicker value\\|submit-story\\|InputAccessoryView\" src/ui/StoryComposer.tsx",
      "output_excerpt": "230:      <OccurredPicker value={occurred} onChange={setOccurred} />\n237:      <Button testID=\"submit-story\" ...",
      "quoted_text": "<Button testID=\"submit-story\""
    },
    "observed": "Save is the last element of the composer (line 237, after the date block at 230); on 27-create-ready with the keyboard already dismissed it sits under the floating tab bar, and while typing the keyboard hides it, so every save costs 1 H + 1 S + 1 M (IC-2 human path 4T 0K 1S 1H 4M).",
    "expected": "IC-1 budget after sign-in: ≤4 T, 0 S (provisional budget, replace after 5 hallway sessions); US-COMPOSE-05: 'opening Create needs no more than: type, pick one person with @, save'.",
    "fix": "Inside StoryComposer, render Save in an InputAccessoryView attached to the story body (inputAccessoryViewID), so it is reachable with the keyboard up; keep the in-form button for keyboard-down. One component change serves create.tsx and story/[id]/edit.tsx. A header button alone is not enough: Create is a tab with no header (_layout.tsx:76).",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -n \"OccurredPicker value\\|submit-story\\|InputAccessoryView\\|inputAccessoryViewID\" src/ui/StoryComposer.tsx",
      "confirms_if": "submit-story appears on a line after OccurredPicker and there is no InputAccessoryView/inputAccessoryViewID line",
      "fixed_if": "an InputAccessoryView (or sticky footer) containing the submit action is present and the body TextInput has inputAccessoryViewID"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-2",
      "klm_before": "4T 0K 1S 1H 4M +text | 3 screens, 0 backs",
      "klm_after": "4T 0K 0S 0H 3M +text | 3 screens, 0 backs",
      "budget": "≤4 T from People incl. Save; 0 S after sign-in for IC-1 (provisional budget, replace after 5 hallway sessions); T11 ≤2 min (ux-eval §4)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "hick_n": {"before": 20, "after": 20},
      "call_sites": ["src/app/(tabs)/create.tsx:41", "src/app/story/[id]/edit.tsx:36"],
      "also_affects": ["IC-1", "IC-10", "editing a story"],
      "severity_raise_considered": "over-65-recurring not applied: Walter's scenarios (T2, T5, T8) are reading, and the large-text composer is not in the pack (E0)",
      "guard": "US-COMPOSE-05: Maestro assertVisible submit-story right after tapping a mention suggestion, with no scroll step",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-02", "skill": "audit-fewest-taps", "severity": 3, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T11"], "user_story": ["US-DATE-05", "US-COMPOSE-05"],
    "route": "/create", "state": "populated",
    "files": ["src/app/(tabs)/create.tsx:36", "src/ui/OccurredPicker.tsx:34", "docs/decisions.md:40", "docs/user-stories.md:562"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=40,390,600,70", "e2e/artifacts/screens/default/27-create-ready.png#region=40,2040,1130,240"],
      "flow_steps": ["e2e/flows/screens.yaml:194-219", "e2e/flows/main.yaml:111-121"],
      "command": "grep -n \"occurredFromTimestamp(new Date\" \"src/app/(tabs)/create.tsx\"",
      "output_excerpt": "36:    occurred: occurredFromTimestamp(new Date().toISOString()),",
      "quoted_text": "occurred: occurredFromTimestamp(new Date().toISOString()),"
    },
    "observed": "Every new story is dated today at 'Exact day' precision (27-create-ready: Year 2026, Day 12); the pack's own just-saved story 'Dad taught me to whistle' reads 'Dec 12, 2026 · Told by you' (36-story-just-saved). Correcting it to a year costs 2T 8K 2H 3M (dismiss, Year, year field, erase 4, type 4, dismiss); leaving it costs 0 taps and records a false date.",
    "expected": "Recorded decision docs/decisions.md:40 ('defaults to the creation date'), US-DATE-05 ('A new story defaults to today') and D2 anchor 3 ('today's date already set') all choose this default. Harm the decision did not weigh: most stories in this app are memories from years ago (T1 prompt: 'one thing you remember about your father'), so the zero-tap path saves a false date on a memory, and the book (19-book) orders by it.",
    "fix": "Owner decision. Options: (a) no date until set, with a visible 'When? (optional)' line that does not block Save; (b) default precision 'year' or 'unknown' instead of today's exact day. Either keeps 0 taps for a story about today only if the writer says so.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"occurredFromTimestamp(new Date\" \"src/app/(tabs)/create.tsx\"; grep -n \"defaults to today\" src/ui/OccurredPicker.tsx",
      "confirms_if": "line 36 sets occurred from new Date() and OccurredPicker documents 'defaults to today'",
      "fixed_if": "the owner's recorded choice is implemented (no default date or a non-day default) and docs/decisions.md records it"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "correction to a 1985 year: 2T 8K 0S 2H 3M; unnoticed: 0T and a false date saved",
      "klm_after": "option (a): 1T 4K 0S 1H 2M when the writer wants a date; 0T and no false date otherwise",
      "budget": "≤4 T outside the text after sign-in (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "2 → 2",
      "hick_n": {"before": 20, "after": 20},
      "call_sites": ["src/app/(tabs)/create.tsx:36", "src/ui/OccurredPicker.tsx:34"],
      "owner_decision": true
    }
  },
  {
    "id": "TAP-03", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T2"], "user_story": ["US-AUTH-01", "US-A11Y-04"],
    "route": "/sign-in", "state": "new-user",
    "files": ["src/app/(auth)/sign-in.tsx:61", "src/app/(auth)/sign-in.tsx:44", "src/app/(auth)/sign-in.tsx:67"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/01-sign-in.png#region=0,500,1206,2122", "e2e/artifacts/screens/default/30-code.png#region=0,700,1206,1922", "e2e/artifacts/screens/large-text/90-code-field-below-fold.png#region=0,2440,1206,182"],
      "flow_steps": ["e2e/flows/screens.yaml:288-292", "e2e/flows/screens.yaml:304-309"],
      "command": "grep -c autoFocus \"src/app/(auth)/sign-in.tsx\"",
      "output_excerpt": "0",
      "quoted_text": "textContentType=\"oneTimeCode\""
    },
    "observed": "Neither sign-in field is focused: 01-sign-in and 30-code show no keyboard, so the email step and the code step each need a tap on the field before typing or before the iOS code suggestion can appear (+2 T, +1 M per sign-in); at the largest text the code field is below the fold after 'Email me a code' (large-text/90), adding ≥1 S.",
    "expected": "A one-field step opens with that field focused (welcome.tsx:85 and person/new.tsx:22 already do); US-A11Y-04: the code 'can be pasted or filled from the keyboard suggestion'.",
    "fix": "Add autoFocus to the email Field and the code Field in sign-in.tsx (the code field mounts when step becomes 'code', so autoFocus fires then). Screen has automaticallyAdjustKeyboardInsets; whether that also scrolls the large-text code field into view must be checked on a simulator.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"autoFocus\\|testID=\\\"email\\\"\\|testID=\\\"code\\\"\" \"src/app/(auth)/sign-in.tsx\"",
      "confirms_if": "testID lines for email and code print, and no autoFocus line",
      "fixed_if": "an autoFocus line inside each of the email and code Field blocks"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "sign-in: 5T 22K 0S 0H 3M | 2 screens (large text: +1 S)",
      "klm_after": "sign-in: 3T 22K 0S 0H 2M | 2 screens",
      "budget": "T1 ≤5 min incl. the code (ux-eval §4); no step budget for sign-in (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "faster",
      "protected_steps_before_after": "1 → 1 (the emailed code stays required)",
      "hick_n": {"before": 3, "after": 3},
      "call_sites": ["src/app/(auth)/sign-in.tsx:44", "src/app/(auth)/sign-in.tsx:61"],
      "guard": "US-AUTH-01: Maestro assert keyboard visible (e.g. a key) right after send-code, with no tapOn code",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-04", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T2"], "user_story": ["US-AUTH-01", "US-A11Y-04"],
    "route": "/sign-in", "state": "new-user",
    "files": ["src/app/(auth)/sign-in.tsx:65", "src/app/(auth)/sign-in.tsx:66", "src/app/(auth)/sign-in.tsx:72"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/30-code.png#region=40,700,1130,380"],
      "flow_steps": ["e2e/flows/screens.yaml:304-309", "e2e/flows/common/sign_in.yaml:21-26"],
      "command": "grep -n \"setCode\\|number-pad\\|onSubmitEditing={verify}\\|verify-code\" \"src/app/(auth)/sign-in.tsx\"",
      "output_excerpt": "65: onChangeText={(c) => setCode(c.replace(/\\D/g, '').slice(0, 6))}\n66: keyboardType=\"number-pad\"\n70: onSubmitEditing={verify}\n72: <Button testID=\"verify-code\" ...",
      "quoted_text": "onChangeText={(c) => setCode(c.replace(/\\D/g, '').slice(0, 6))}"
    },
    "observed": "When the 6th digit arrives nothing happens: the handler only stores the digits (line 65), and onSubmitEditing (70) cannot fire because the number-pad keyboard (66) has no Return key, so every sign-in needs a separate 'Sign in' tap (+1 T +1 M); every flow taps verify-code (screens.yaml:309, sign_in.yaml:26).",
    "expected": "The code step costs 1 T on the iOS one-time-code suggestion (checklist C8; US-A11Y-04 'filled from the keyboard suggestion').",
    "fix": "In the code onChangeText, when the cleaned value reaches 6 digits and not busy, call verify with that value; keep the 'Sign in' button for retry after an error.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "sed -n 61,72p \"src/app/(auth)/sign-in.tsx\"",
      "confirms_if": "onChangeText only calls setCode and keyboardType is number-pad",
      "fixed_if": "onChangeText (or an effect on code) calls verify when the code length is 6"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "code step: 3T 0K 0S 0H 2M (focus, suggestion, Sign in)",
      "klm_after": "code step: 2T 0K 0S 0H 1M (focus, suggestion); 1T with TAP-03",
      "budget": "T1 ≤5 min incl. the code (ux-eval §4); code step 1 T (checklist C8, provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "faster",
      "protected_steps_before_after": "1 → 1 (the emailed code stays required)",
      "hick_n": {"before": 3, "after": 2},
      "call_sites": ["src/app/(auth)/sign-in.tsx:65"],
      "guard": "US-AUTH-01: Maestro sign-in subflow without tapOn verify-code still reaches Home",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-05", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T7", "T5", "T13"], "user_story": ["US-EXPORT-03", "US-CLAIM-06", "US-MANAGE-06"],
    "route": "/person/[id]", "state": "populated",
    "files": ["src/app/person/[id]/index.tsx:110", "src/app/person/[id]/index.tsx:103", "src/app/person/[id]/index.tsx:113", "src/app/person/[id]/index.tsx:115"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/15-person.png#region=0,780,1206,1842", "e2e/artifacts/screens/default/16-person-scrolled.png#region=0,300,1206,2322", "e2e/artifacts/screens/default/17-person-scrolled-more.png#region=40,770,1130,1390"],
      "flow_steps": ["e2e/flows/main.yaml:266-270", "e2e/flows/main.yaml:280-284", "e2e/flows/screens.yaml:94-100"],
      "command": "grep -n \"<StoryList\\|make-book\\|GiveCard profile\\|AccessCard profile\" \"src/app/person/[id]/index.tsx\"",
      "output_excerpt": "103:        <StoryList\n110:        <Button testID=\"make-book\" ...\n113:      {isOwner && !profile.isSelf ? <GiveCard ...\n115:      <AccessCard profile=...",
      "quoted_text": "<Button testID=\"make-book\" kind=\"secondary\" label=\"Make a book\""
    },
    "observed": "Make a book (110), Give (113) and 'Who looks after this profile' (115) render after the paged StoryList (103): on Dad's page with 5 stories they appear only on the third screenful (15 → 16 → 17), so IC-7 from the page is 2T 2S, IC-4 adds 2 S, IC-13 adds 2 S, and each new story pushes them further.",
    "expected": "IC-7: ≤3 T from the person page, no scroll past the stories; IC-4 ≤4 T plus the email; IC-13 ≤3 T (provisional budget, replace after 5 hallway sessions).",
    "fix": "Move 'Make a book' and the Give button into the actions block at :68-79 (beside 'Tell a story about'), and put a one-line 'Owner: You · Manager: Sam' under the name at :60-64; leave the full AccessCard where it is.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"<StoryList\\|testID=\\\"make-book\\\"\\|testID=\\\"give-profile\\\"\" \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "the make-book and give-profile line numbers are greater than the <StoryList line number",
      "fixed_if": "make-book and give-profile line numbers are smaller than the <StoryList line number"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-7",
      "klm_before": "from Dad's page: 2T 0K 2S 0H 2M | 2 screens, 0 backs (IC-4: 3T 22K 2S 0H 3M)",
      "klm_after": "from Dad's page: 2T 0K 0S 0H 2M | 2 screens, 0 backs (IC-4: 3T 22K 0S 0H 3M)",
      "budget": "≤3 T from the person page, no scroll past the stories (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "IC-4 2 → 2; IC-7 0 → 0",
      "hick_n": {"before": 6, "after": 8},
      "call_sites": ["src/app/person/[id]/index.tsx:110", "src/app/person/[id]/index.tsx:113", "src/app/person/[id]/index.tsx:115"],
      "guard": "US-EXPORT-03: Maestro tapOn make-book on the person page with no scroll step",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-06", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T7"], "user_story": ["US-EXPORT-03"],
    "route": "/you", "state": "populated",
    "files": ["src/app/(tabs)/you.tsx:29", "src/app/(tabs)/you.tsx:25"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/12-you-waiting.png#region=40,1360,1130,255", "e2e/artifacts/screens/default/35-you-new.png"],
      "flow_steps": ["e2e/flows/main.yaml:259-270"],
      "command": "grep -n \"router.push\\|book\" \"src/app/(tabs)/you.tsx\"",
      "output_excerpt": "25: ... router.push(`/person/${me.selfProfileId}`)",
      "quoted_text": "<Text variant=\"heading\">People you look after</Text>"
    },
    "observed": "You's only navigation is 'Your profile' (25); the 'People you look after' card (29-34) is a count with no rows, so a book from You is People tab → Dad → 2 S → Make a book → Save or share as PDF = 4T 2S 5M over 4 screens.",
    "expected": "T7 'Taps to find it (budget: 3 from You)' (ux-eval §4, not provisional).",
    "fix": "In the 'People you look after' card, list each looked-after person with a 'Make a book' row that pushes /person/[id]/book.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"book\" \"src/app/(tabs)/you.tsx\"",
      "confirms_if": "no output",
      "fixed_if": "a router.push to /person/<id>/book inside you.tsx"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-7",
      "klm_before": "4T 0K 2S 0H 5M | 4 screens, 0 backs",
      "klm_after": "2T 0K 0S 0H 2M | 2 screens, 0 backs",
      "budget": "≤3 T from You (ux-eval §4 T7)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "0 → 0",
      "hick_n": {"before": 4, "after": 4},
      "call_sites": ["src/app/(tabs)/you.tsx:29"],
      "guard": "US-EXPORT-03: Maestro from You tab tapOn 'Make a book' then save-book, no tab change",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-07", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T11"], "user_story": ["US-COMPOSE-06", "US-COMPOSE-03"],
    "route": "/create", "state": "populated",
    "files": ["src/ui/StoryComposer.tsx:185", "src/app/(tabs)/create.tsx:34", "src/app/person/[id]/index.tsx:70"],
    "evidence": {
      "level": "E0",
      "screenshots": ["e2e/artifacts/screens/default/25-create.png#region=40,1040,1130,600"],
      "flow_steps": ["e2e/flows/main.yaml:54-60", "e2e/flows/main.yaml:95-101"],
      "command": "grep -c autoFocus src/ui/StoryComposer.tsx",
      "output_excerpt": "0",
      "quoted_text": "testID=\"story-body\""
    },
    "observed": "When the composer opens from 'Tell a story about Dad' with the body pre-filled '@Dad ' (create.tsx:34), the body is not focused (no autoFocus in StoryComposer), so the writer must find and tap the box before typing (+1 T +1 M on IC-2 and IC-10); the ?about= state itself is not in the pack (E0).",
    "expected": "IC-2 ≤4 T from People incl. Save (provisional budget, replace after 5 hallway sessions); D2 anchor 3 'opens a composer with that person ... already set'.",
    "fix": "Add autoFocus to the story-body TextInput when the composer opens with a person (initial.plain non-empty or a teller other than self); the cursor already starts at the end (StoryComposer.tsx:58). Do not autofocus on a bare Create tab switch.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"autoFocus\" src/ui/StoryComposer.tsx",
      "confirms_if": "no output",
      "fixed_if": "an autoFocus prop on the story-body TextInput"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-2",
      "klm_before": "4T 0K 1S 1H 4M +text | 3 screens, 0 backs",
      "klm_after": "3T 0K 1S 1H 3M +text | 3 screens, 0 backs",
      "budget": "≤4 T from People incl. Save (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "hick_n": {"before": 20, "after": 20},
      "call_sites": ["src/app/(tabs)/create.tsx:34", "src/app/person/[id]/index.tsx:70", "src/app/person/[id]/index.tsx:76"],
      "guard": "US-COMPOSE-06: Maestro after 'Tell a story about Dad' inputText without tapOn story-body",
      "owner_decision": false
    }
  },
  {
    "id": "TAP-08", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T11"], "user_story": ["US-COMPOSE-05", "US-DATE-01"],
    "route": "/create", "state": "populated",
    "files": ["src/ui/OccurredPicker.tsx:63", "src/ui/OccurredPicker.tsx:11", "src/ui/StoryComposer.tsx:230"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/25-create.png#region=0,1740,1206,640", "e2e/artifacts/screens/default/34-create-empty.png#region=0,480,1206,1900"],
      "flow_steps": ["e2e/flows/screens.yaml:184-212"],
      "command": "grep -n \"Segmented\\|MONTH_NAMES.map\\|Around then\\|occurred-year\" src/ui/OccurredPicker.tsx",
      "output_excerpt": "67: <Segmented\n86: testID=\"occurred-year\"\n97: {MONTH_NAMES.map(...\n109: label={value.circa ? '✓ Around then' : 'Around then'}",
      "quoted_text": "{ value: 'day', label: 'Exact day' },"
    },
    "observed": "The date block is always fully open: 4 precision segments, Year, Day, 12 month chips (7 visible) and 'Around then', so 25-create shows 20 choices before the first keystroke (17 on 34-create-empty), and the block's ~230 pt is what puts Save under the tab bar on 27-create-ready.",
    "expected": "D2 anchor 3: 'Saving needs text and one person only'; choices shown when the person asks for them (progressive disclosure, checklist C4).",
    "fix": "Collapse OccurredPicker to one summary line ('When: Dec 12, 2026 · Change') that expands the current controls on tap; the value and validation are unchanged. Estimated from layout order: Save then shows above the tab bar with the keyboard down.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "sed -n 62,78p src/ui/OccurredPicker.tsx",
      "confirms_if": "the Segmented precision control renders unconditionally (no expanded/open state guarding it)",
      "fixed_if": "the precision, year, month and circa controls render only when an expanded state is true, with a summary line otherwise"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "composer: 4T 4K 1S 1H 4M +text | Hick 20",
      "klm_after": "composer: 4T 4K 0S 1H 4M +text | Hick 7 (E0 estimate: Save rises ~230 pt above the tab bar with the keyboard down)",
      "budget": "after sign-in ≤4 T, 0 S (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "hick_n": {"before": 20, "after": 7},
      "call_sites": ["src/ui/StoryComposer.tsx:230"],
      "owner_decision": false
    }
  },
  {
    "id": "TAP-09", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T5", "T11"], "user_story": ["US-CLAIM-06", "US-COMPOSE-06", "US-PEOPLE-01"],
    "route": "/person/[id]/give", "state": "populated",
    "files": ["src/app/_layout.tsx:79", "src/app/_layout.tsx:77", "src/app/_layout.tsx:81", "src/app/_layout.tsx:83"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/20-give.png#region=0,190,1206,220", "e2e/artifacts/screens/default/24-edit.png#region=0,190,1206,200", "e2e/artifacts/screens/default/29-person-new.png#region=0,190,1206,200"],
      "flow_steps": ["e2e/flows/screens.yaml:131-134", "e2e/flows/screens.yaml:179-182", "e2e/flows/screens.yaml:250-253"],
      "command": "grep -n \"presentation: 'modal'\\|headerLeft\" src/app/_layout.tsx",
      "output_excerpt": "77: person/new ... presentation: 'modal'\n79: person/[id]/give ... presentation: 'modal'\n81: ask/[id] ... presentation: 'modal'\n83: story/[id]/edit ... presentation: 'modal'",
      "quoted_text": "<Stack.Screen name=\"person/[id]/give\" options={{ presentation: 'modal', title: '' }} />"
    },
    "observed": "The four modal sheets (add person, give, ask, edit story) have no Cancel or Close control (20-give, 24-edit, 29-person-new show an empty or title-only header); the only way out is a swipe-down, which the screens flow itself works around with a comment 'The sheet has no close button; swipe it down.' (screens.yaml:131).",
    "expected": "Each step offers a visible way back (cognitive walkthrough Q2, ux-eval Appendix A: 'will they notice the right action'); leaving a sheet = 1 T on a labelled control.",
    "fix": "In _layout.tsx give the modal Stack.Screens a headerLeft 'Cancel' button that calls router.back() (one shared option object), keeping swipe-down.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"headerLeft\\|Cancel\\|Close\" src/app/_layout.tsx \"src/app/person/[id]/give.tsx\" src/app/person/new.tsx \"src/app/story/[id]/edit.tsx\" \"src/app/ask/[id].tsx\"",
      "confirms_if": "no output",
      "fixed_if": "a headerLeft (or in-screen Cancel) for each of the four modal routes"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-4",
      "klm_before": "leave a sheet: 0T 0K 0S 0H 2M + 1 swipe | 1 back (+1 M: gesture not shown)",
      "klm_after": "leave a sheet: 1T 0K 0S 0H 1M | 1 back",
      "budget": "≤4 T plus the email for IC-4 (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "2 → 2",
      "hick_n": {"before": 5, "after": 6},
      "call_sites": ["src/app/_layout.tsx:77", "src/app/_layout.tsx:79", "src/app/_layout.tsx:81", "src/app/_layout.tsx:83"],
      "owner_decision": false
    }
  },
  {
    "id": "TAP-10", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T4"], "user_story": ["US-AUD-03", "US-MANAGE-01"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:178", "src/app/person/[id]/index.tsx:211"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/21-story.png#region=40,1457,1130,400"],
      "flow_steps": ["e2e/flows/tour.yaml:246-252"],
      "command": "grep -n \"onSubmitEditing\\|returnKeyType\\|autoComplete\" \"src/app/story/[id]/index.tsx\" \"src/app/person/[id]/index.tsx\"",
      "output_excerpt": "(no output)",
      "quoted_text": "label=\"Share with (their Stories email)\""
    },
    "observed": "Return in the 'Share with' email (178) and the 'Their Stories email' manager field (211) does nothing, so after typing the email the person dismisses the keyboard and taps Share (1 H + 1 T; tour.yaml:251-252 does exactly this); neither field has autoComplete=\"email\", unlike give.tsx:42.",
    "expected": "One named person, one story, one explicit send (G1.6, decision B1) at the lowest cost: Return sends.",
    "fix": "Add returnKeyType=\"send\" and onSubmitEditing that runs the same share (and grant) call when the field is non-empty; add autoComplete=\"email\" for consistency with give.tsx.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"onSubmitEditing\\|returnKeyType\" \"src/app/story/[id]/index.tsx\" \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "no output",
      "fixed_if": "onSubmitEditing on the share-email and access-email Fields"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-3",
      "klm_before": "from the story: 2T 22K 0S 1H 3M | 1 screen",
      "klm_after": "from the story: 2T 22K 0S 0H 2M | 1 screen (Return replaces the Share tap)",
      "budget": "≤3 T, no free typing when the recipient is already known (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "faster",
      "protected_steps_before_after": "1 → 1 (still one named person per story, explicit)",
      "hick_n": {"before": 7, "after": 7},
      "call_sites": ["src/app/story/[id]/index.tsx:178", "src/app/person/[id]/index.tsx:211"],
      "owner_decision": false
    }
  },
  {
    "id": "TAP-11", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T5"], "user_story": ["US-CLAIM-06", "US-CLAIM-01"],
    "route": "/person/[id]/give", "state": "populated",
    "files": ["src/app/person/[id]/give.tsx:36"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/20-give.png#region=40,780,1130,220"],
      "flow_steps": ["e2e/flows/main.yaml:286-290"],
      "command": "grep -n \"autoFocus\\|give-email\" \"src/app/person/[id]/give.tsx\"",
      "output_excerpt": "37:        testID=\"give-email\"",
      "quoted_text": "testID=\"give-email\""
    },
    "observed": "The give sheet opens with no keyboard (20-give) although the email is its only required field; +1 T +1 M before typing (main.yaml:286 focuses it).",
    "expected": "IC-4 ≤4 T plus the email (provisional budget, replace after 5 hallway sessions); the only required field is focused.",
    "fix": "autoFocus on the give-email Field. The who-for choice (default 'Dad themselves'), the keep-me switch and 'Nothing changes until they accept' stay as they are.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"autoFocus\" \"src/app/person/[id]/give.tsx\"",
      "confirms_if": "no output",
      "fixed_if": "an autoFocus line inside the give-email Field"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-4",
      "klm_before": "3T 22K 2S 0H 3M | 2 screens, 0 backs",
      "klm_after": "2T 22K 2S 0H 2M | 2 screens, 0 backs",
      "budget": "≤4 T plus the email (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "2 → 2",
      "hick_n": {"before": 5, "after": 5},
      "call_sites": ["src/app/person/[id]/give.tsx:36"],
      "owner_decision": false
    }
  },
  {
    "id": "TAP-12", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T11", "T10"], "user_story": ["US-COMPOSE-06", "US-HOME-01"],
    "route": "/person/[id]", "state": "populated",
    "files": ["src/app/person/[id]/index.tsx:84", "src/app/person/[id]/index.tsx:94", "src/app/(tabs)/index.tsx:17"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/15-person.png#region=40,1238,1130,265", "e2e/artifacts/screens/default/10-home.png#region=40,690,1130,120"],
      "flow_steps": ["e2e/flows/screens.yaml:94"],
      "command": "grep -n \"<Segmented\\|<StoryList\" \"src/app/person/[id]/index.tsx\" \"src/app/(tabs)/index.tsx\"",
      "output_excerpt": "person: 84 Segmented, 94 Segmented, 103 StoryList; home: 17 Segmented, 26 StoryList",
      "quoted_text": "{ value: 'withMe', label: 'With you' },"
    },
    "observed": "Every person page puts two segmented controls (All / With you, When it happened / When added: 4 choices) between the write buttons and the first story (15-person: Hick n 6 before the first story; first story starts ~1520 px down); Home adds one (2 choices) above the list.",
    "expected": "Choices appear when needed (checklist C17); the first story or the write action follows without intervening options.",
    "fix": "On the person page, replace the two Segmented controls with one 'Sort and filter' button that reveals them (or place them after the first story); keep defaults unchanged.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"<Segmented\\|<StoryList\" \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "two <Segmented lines precede the <StoryList line",
      "fixed_if": "at most one control precedes <StoryList, or the Segmented controls are inside a collapsed container"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-2",
      "klm_before": "person page: 1T 0K 0S 0H 1M | Hick 6 before the first story",
      "klm_after": "person page: 1T 0K 0S 0H 1M | Hick 3 before the first story",
      "budget": "≤4 T from People incl. Save (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "0 → 0",
      "hick_n": {"before": 6, "after": 3},
      "call_sites": ["src/app/person/[id]/index.tsx:84", "src/app/person/[id]/index.tsx:94", "src/app/(tabs)/index.tsx:17"],
      "owner_decision": false
    }
  }
]
```

### Checklist C1-C20

| Check | Answer |
|---|---|
| C1 Save below the fold | TAP-01 |
| C2 No autofocus with `?about=` | TAP-07 |
| C3 Optional Title before the body | No finding: the Title costs no tap or keystroke when skipped (`StoryComposer.tsx:157`); its position adds a glance, not an action. Proposal below. |
| C4 Teller chips and date controls expanded | TAP-08 (date: 16 of the 20 choices). Teller chips (4) left as they are: they state who is telling it. |
| C5 Date defaults to today | TAP-02 (owner decision) |
| C6 Add person lands on the person page | No finding: from the person page "Tell a story about {name}" is the first, primary button (`15-person`), 1 T. Return does not chain fields (`new.tsx` has no onSubmitEditing), but a field tap and a Return are both 1 T. The Note field is optional (Hick +1). Proposal below. |
| C7 First run to first story | Counted in IC-1 (4 T after sign-in, within; S and H over via TAP-01). Nothing named in the first composer: the question card for a named person is ACT's (Handoff). |
| C8 Code needs a "Sign in" tap | TAP-04 |
| C9 Share by typed email | No safe source of suggestions today: the only accounts Alex can see are managers of his own profiles (Sam), who can already read those stories. Proposal, not a finding; TAP-10 covers the Return cost. |
| C10 Add as manager by email only | Same as C9; Return cost in TAP-10. |
| C11 Make a book below the stories | TAP-05 |
| C12 No book from You | TAP-06 |
| C13 Give below everything | TAP-05 (same root cause) |
| C14 Waiting banner routes to You | No finding: 2 T within the ≤2 T budget; the card is first on `12-you-waiting`, no scroll. Proposal: inline cards. Count wording to JOY (Handoff). |
| C15 Ask only through a name chip | Within 3 T; +1 M discoverability. Label to VC, auto-back timer to VC (Handoffs). |
| C16 Give screen decisions | TAP-11 (autofocus). Recipient choice, switch and explanation unchanged. |
| C17 Sort and filter before content | TAP-12 |
| C18 Reaching the end of Home | Within: 1 S to the end of 5 cards; page size 20 (`src/api/supabase.ts:91`). End marker to JOY (Handoff). |
| C19 Add your memory | IC-9 blocked; Handoff to ACT. |
| C20 Return chaining and email keyboards | TAP-10 (share and manager email). `person/new.tsx` and `ask/[id].tsx` have no chaining, but no tap is saved (see C6). |

## 8. Rejected proposals

| Idea | Protected step it would remove |
|---|---|
| Skip the "Delete this story?" Alert because Restore is one tap on the deleted view | Delete Alert, `src/app/story/[id]/index.tsx:221` |
| Accept an offer straight from the Home banner tap ("1 thing is waiting") | the explicit Accept / That's me decision (US-CLAIM-06) |
| Default the give sheet to "Someone else" or pre-fill Sam's email because Sam already manages Dad | explicit recipient choice, `src/app/person/[id]/give.tsx:27-35` |
| "Share with everyone in this story" button on the story page | per-person, per-story sharing (G1.6, G3.5, decision B1) |
| Let the first story save without a mention and ask for the person afterwards | the mention rule, US-COMPOSE-02 (`StoryComposer.tsx:222-226`) |
| Keep people signed in without the emailed code on a new device | the emailed code, US-AUTH-01 |

## 9. Not assessed, and why

- **E2 timings**: T1 5-minute and composer under-1-minute budgets, T11 2-minute budget, T3 2-minute budget. Needs people (hallway sessions). Agents never claim E2/E3.
- **Large text, screens 10-39**: the large-text run stopped after 05 (index.md). S counts for Save, Make a book, Give, Who looks after, Share/Delete and the deleted view at the largest size are E0 estimates from layout order, not E1.
- **Real iPhone keyboard**: whether the iOS one-time-code suggestion appears on this number-pad field with the code from Mail, whether tapping blank space dismisses the keyboard as `keyboardShouldPersistTaps="handled"` (`components.tsx:74`) suggests, and whether `automaticallyAdjustKeyboardInsets` scrolls a newly focused field into view at large text.
- **The `?about=` and `?teller=` composer states**: no PNG; counted from code and `main.yaml:54-60`, `:95-101` (E0 for TAP-07).
- **IC-8 offer path**: the seed has no offer to Alex/Sam in the pack; counted at E0 from `Waiting.tsx:35-40` and `main.yaml:305`.
- **A story as a reader** ("Shared with you"), error and offline states: not in the pack, not on a counted path.
- **IC-9 Add your memory**: not built.
- **PURE step ratings for T1/T2**: owned by audit-activation-loop.

## 10. Handoffs

- audit-visual-clarity: /sign-in src/app/(auth)/sign-in.tsx:61: at the largest text the code field is below the fold after "Email me a code" and nothing brings it into view (large-text/90-code-field-below-fold.png).
- audit-visual-clarity: /you src/ui/components.tsx:78 (fixed 96 pt tab padding): at the largest text the floating tab bar covers the last control (Sign out); a tap on it opened People (large-text/91-sign-out-tap-hit-tab-bar.png).
- audit-visual-clarity: /story/[id] src/app/story/[id]/index.tsx:110-116: a name chip is the only way to ask about a profile and looks like a profile link, with no "Ask" label (IC-5 +1 M).
- audit-visual-clarity: /ask/[id] src/app/ask/[id].tsx:42: the sheet closes itself 800 ms after "Sent." (G2.6 timer).
- audit-enjoyability: /person/[id]/give src/app/person/[id]/give.tsx:26: the title reads "Give Dad their profile" (relationship label plus "their"; 20-give), tone and wording of the string.
- audit-enjoyability: / src/ui/Waiting.tsx:105: "1 thing is waiting for you" count wording on Home (G3).
- audit-enjoyability: / src/ui/story.tsx:114-121: Home's list stops with no "that's everything" end (G3.3, D6; 11-home-scrolled).
- audit-activation-loop: /story/[id] (no file: `grep -rn -i "add your memory\|addMemory" src` is empty): IC-9 / T3 Add your memory is unbuilt.
- audit-activation-loop: / src/app/(tabs)/index.tsx:31-36: the first-run empty state opens a blank composer; asking about a named person first (D1, D2 anchor 3) is the activation surface.
- audit-functionality: /person/[id] src/app/person/[id]/index.tsx:183-186: T13 asks where a successor is named; `grep -rni successor src/app src/ui` is empty and the screen does not say it is not built (G4.2).
- audit-functionality: if a known-recipient picker is adopted for sharing (C9 proposal), the server must limit suggestions to accounts already visible to the caller (G1.3, US-INVITE-05).

## 11. Proposals (E0, unscored)

- **First-run question pre-fills the composer** (US-HOME-05, US-COMPOSE-06): Home's empty state asks "Who do you want to remember first?", creates the person and opens the composer with `@Name ` focused. Removes the "+ Add" tap and the M of inventing a mention; meets D2 anchor 3. Surface owned by ACT.
- **Known-recipient chips when sharing** (US-AUD-03): only if a privacy-safe source exists (accounts already visible to the sharer); would remove 22 K per share.
- **Inline waiting cards on Home** (US-CLAIM-06, US-MANAGE-08): render OfferCard/RequestCard on Home with text unchanged; saves one screen change, consent tap unchanged.
- **Title after the body or behind "Add a title"** (US-COMPOSE-05): removes one decision before writing (C3).
- **"Write about {name}" after adding a person** (US-COMPOSE-06): the add-person sheet could close straight into the composer; and drop the optional Note from creation (it exists in Edit details, `person/[id]/index.tsx:247`).
- **Regression guards**: TAP-01, -03, -04, -05, -06, -07 each list an `extra.guard` Maestro assertion under its US-ID.

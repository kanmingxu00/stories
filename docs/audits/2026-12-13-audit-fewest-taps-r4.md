# audit-fewest-taps, round 4: 2026-12-13

| | |
|---|---|
| Date | 2026-12-13 |
| Git SHA | 7261de7 (7261de7e00fe947b8ca81560abb2612438fc55af) |
| Branch | improve/2026-12-13-baseline |
| Evidence pack | `e2e/artifacts/screens/` (index.md), generated 2026-12-12 18:36 from app code identical to 7261de7; default 36, large-text 36, dark 36 (dark not used) |
| Baseline | all green (scratchpad `baseline-r4.json`: jest 294 pass, pgTAP pass, e2e 149 pass / 18 todo, Maestro main + 5 guards pass). Reused, not re-run |
| Highest evidence level reached | E1 for the story page (`36-story-just-saved`, `22-story-scrolled`: "Add your memory" and "Invite with a link" are in the pack), person page (`15-person`, `18-person-bottom`) and Home (`10-home`). **E0** (code only, stated per finding) for: Search tab results, the "About you" card, the memory composer, "Keep off my page", the invite route, incoming helper / hand-over offer cards, "Add when it happened" |
| Coverage | 16 of 16 tasks (13 from SKILL.md + 3 round-4 additions IC-14..16). PNGs used: 7 default, 1 large-text. No Maestro flow exercises any round-4 feature (`grep -rn "add-memory\|keep-off\|invite-link\|about-you\|home-search\|occurred-change" e2e/flows` → no output), so every round-4 count is E0 |

Report only. No app code, flows, tests or the evidence pack were changed; no git operations. Every budget
marked "provisional" is a **provisional budget, replace after 5 hallway sessions**. Findings already fixed
or decided in rounds 1-3 (ledger `docs/audits/2026-12-12-stories-improve.md`, decisions of 2026-12-12) are
not refiled. TAP-05 (who looks after, IC-13) is now RESOLVED: "Looked after by you and Sam" sits under the
name (`src/app/person/[id]/index.tsx:109-113`, `default/15-person.png#region=40,840,1130,60`).

## 1. Scorecard row (ux-eval §9, D2 only)

| Dim | Name | Weight | R3 | R4 | Evidence | Anchor met | Anchor missed |
|---|---|---|---|---|---|---|---|
| D2 | Time and effort to first story | 12 | 2 | **2** | E1 (E0 for new features) | Anchor 2 fully; most of anchor 3: every "Write a story about X" entry opens focused with the person set; Save rides the keyboard; the date is now optional (TAP-02 owner decision (b) built), so the first story needs no date decision | Anchor 3 first clause (a brand-new account still opens a composer with nobody named; ACT's D1 edge). New effort traps around the new features: adding a date starts at this year and unfocused (TAP-R4-01), the Write tab can stay stuck in memory mode (TAP-R4-02). Never 4 at E0/E1 |

## 2. Per-task table (round 4)

KLM order `T K S H M | screens, backs`; `+text` is the person's own words.

| Task | Scenario / US | Flow-observed | Human (default) | Optimal today | Budget | Delta | Status |
|---|---|---|---|---|---|---|---|
| IC-1 First story | T1; US-AUTH-01, US-COMPOSE-05 | `screens.yaml:296-336` | `7T 31K 0S 0H 6M +text \| 6 screens` (unchanged since R2) | same | after sign-in ≤4 T, 0 S (provisional); ≤5 min (T1) | 0 | within |
| IC-2 About Dad from Search tab | T11; US-COMPOSE-06 | `after-save.yaml:18-47` | `4T 0K 0S 0H 3M +text \| 3 screens` (Search tab T, Dad T, Write a story about Dad T (focused), keyboard Save T) | same | ≤4 T incl. Save (provisional) | 0 | within |
| IC-3 Share with a cousin | T4; US-AUD-03 | `tour.yaml:237-252` | `3T 22K 1S 0H 3M` (share field now 1 S down below "Add your memory", `22-story-scrolled`) | same | ≤3 T (provisional) | +1 S | within (T) |
| IC-4 Hand over Dad's page | T5; US-CLAIM-06 | `person-actions.yaml:30` | `2T 22K 0S 0H 2M \| 2 screens` (`15-person`, `20-give`) | same | ≤4 T + email (provisional) | 0 | within |
| IC-5 Ask for a profile | US-CLAIM-07 | `tour.yaml:367-379` | `3T 0K 0S 0H 3M` | same | ≤3 T (provisional) | 0 | within |
| IC-6 Read what is new | T10; US-HOME-03 | `screens.yaml:72-79` | `0T 1S` to "That's every story for now." | same | 0 extra taps (provisional) | 0 | within |
| IC-7 Make a book | T7; US-EXPORT-03 | `people-you.yaml` | You `2T 0S`; page `2T 0S` (`15-person`) | same | ≤3 T (T7) | 0 | within |
| IC-8 Answer what is waiting | T5; US-MANAGE-08, US-CONSENT-05 | ask: `screens.yaml:67-98`; offer: E0 | `2T 2M` (banner → You → Accept / Let them help). Helper and hand-over offers use the same card (`Waiting.tsx:115-160`), E0 | same | ≤2 T (provisional) | 0 | within; "Not now" recurs every launch (TAP-R4-07) |
| IC-9 Add your memory | T3; US-MEMORY-01 | none (E0) | `3T 0K 1S 0H 3M +text \| 2 screens` (story T, scroll 1 S to "Add your memory" on a long story, tap T, body focused, keyboard "Add memory" T) | `2T` when the button is in the first screenful | ≤2 min (T3) | within on time (E0); **abandoning it leaves the Write tab in memory mode** | within / TAP-R4-02 |
| IC-10 Dad's own story (tell-as) | T11; US-COMPOSE-03 | `main.yaml:90-124` | `4T 3K 0S 0H 4M +text` (body now focused, TAP-07 resolved) | same | ≤4 T + one mention (provisional) | 0 | within |
| IC-11 Restore a version | US-VERSION-03 | `tour.yaml:224-228` | `2T 1S` (History now under "Add your memory": `22-story-scrolled#region=600,760,540,140`) | same | ≤3 T, no scroll (provisional) | +1 S | over by 1 S (accepted: "Add your memory" is the owner-decided T3 entry; see §8) |
| IC-12 Delete, then undo | US-DELETE-01, -02; G3.7 | `main.yaml:244-252` | delete `2T 1S`, undo `1T` | same | delete ≤3 T; undo ≤ delete | 0 | within |
| IC-13 Who looks after Grandma | T13; US-MANAGE-06 | `main.yaml:178` | `2T 0S` (line under the name) | same | ≤3 T (provisional) | 0 | **within (TAP-05 resolved)** |
| IC-14 Find a person or story from Home (R4) | RD-01/RD-03 (decisions 2026-12-12); US-HOME-01 | none (E0) | `2T 2K 0S 1H 3M` (search field T on Home, **field T again** on Search, type, result T) | `1T 2K 0S 0H 2M` if the `?focus=1` the Search tab already handles were passed | provisional: 1 T to a focused field | +1 T +1 M | over → TAP-R4-05 |
| IC-15 Keep a story about me off my page (R4) | US-CONSENT-03 | none (E0) | Walter: `2T 0K ≥2S 0H 3M` ("Read it" on About you, scroll past body, "Add your memory", Edit/History, sharing card, Delete, then "Keep off my page"). Large text ≥6 S (estimated from layout order) | `2T 0S` with the control under the people chips | provisional: ≤2 T, 0 S | +≥2 S | over → TAP-R4-03 |
| IC-16 Send a new story to Dad, who has no account (R4) | US-INVITE-01, -03 | none (E0) | `2T 0K 1S 0H 3M` from the T1 END (scroll 1 S, "Invite with a link" T, share sheet target T). Large text ≥5 S (estimated) | `2T 0S` from the "Saved to Dad's stories." card | provisional: ≤2 T, 0 S from the T1 END | +1 S (default), +≥5 S (large) | over → TAP-R4-04 |

## 3. Decisions table (changed rows only)

| Task | Step | Screen (PNG) | Hick n | Default pre-selected? |
|---|---|---|---|---|
| IC-1/16 | T1 END (story just saved) | `36-story-just-saved` | 9 (Write another, Dad chip, Add your memory, Edit, History, share field, Share, Invite with a link, Delete); 2 filled primary buttons | — |
| IC-9 | memory composer before first keystroke | E0 (`create.tsx:173-190`) | 5 (teller chips ≥1, Title, body (focused), Add when it happened / When, Add memory) + "Write a new story instead" | Me; date copied from the original |
| IC-1/2 | add a date | E0 (`OccurredPicker.tsx:53-171`) | 1 → 9 after "Add when it happened" (4 precisions, Year, Around then, Remove date, + Day / 12 months at day/month) | **this year, already applied** |
| IC-14 | Search, empty field | E0 (`people.tsx:150-161`) | Add a person + one row per person | field not focused |

## 4. Fold table (round 4)

| Primary action | Default | Large text | PNGs |
|---|---|---|---|
| Add your memory | 0 S right after save; 1 S on a long story | ≥2 S (estimated; `large-text/36` shows only the saved card and "Told by you" in the first screenful) | `36-story-just-saved`, `large-text/36-story-just-saved` |
| Invite with a link | 1 S (`22-story-scrolled#region=95,1950,995,130`) | ≥5 S (estimated) | `36`, `22-story-scrolled` |
| Keep off my page | ≥2 S (below Delete; not in pack, estimated) | ≥6 S (estimated) | E0 |
| Ask them to help (add a helper) | 3 S (`18-person-bottom#region=95,1760,470,130`) | ≥5 S (estimated) | `15`…`18-person` |
| Who looks after | 0 S | 0-1 S | `15-person` |

## 5. Pre-fill table (round-4 entry points)

| Entry point | Fields pre-filled | Fields the person must fill | Autofocus? |
|---|---|---|---|
| Home search button → Search tab | none | search text | **no** (`index.tsx:21` drops `?focus=1`) |
| "Add your memory" → `/create?replyTo=` | story people (fixed), teller Me, date = original's | body | yes (`create.tsx:180`) |
| "Add when it happened" | year = this year (applied at once) | the real year | **no** (year field `OccurredPicker.tsx:118-125`) |
| "Read it" (About you) → story | — | — | — |
| Invite link (`/invite/[token]`) signed out | token kept in memory | email, code, name | email and code yes (R2) |

## 6. Protected steps per task

| Task | Protected steps today | After proposals |
|---|---|---|
| IC-1/2/10 | mention rule (1) | 1 |
| IC-3/16 | per-person, per-story share; invitee picks nothing; writer picks recipient in the share sheet (1) | 1 (TAP-R4-04 only moves the button) |
| IC-4 | recipient choice + "Nothing changes until they accept" + hand-over Alert (3) | 3 |
| IC-8 | explicit Accept / That's me / Let them help (1 per item) | 1 (TAP-R4-07 remembers "Not now", which sends nothing) |
| IC-12 | delete Alert (1) | 1 |
| IC-15 | explicit "Keep off my page" tap (1) | 1 (TAP-R4-03 only moves it) |
| others | 0 | 0 |

## 7. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| TAP-R4-01 | 2 | D2 | T1, T11; US-DATE-01, US-DATE-05 | /create | `src/ui/OccurredPicker.tsx:63` | "Add when it happened" applies this year at once and leaves the year field unfocused: 1985 costs 2T 8K 1H, and stopping after the tap saves a false 2026 date | No date until the writer types one (US-DATE-05, decision 2026-12-12 Dates); ≤1 T + 4 K | Open with an empty, autofocused year field; call onChange only at 4 digits | `grep -n "getFullYear\|autoFocus\|selectTextOnFocus" src/ui/OccurredPicker.tsx` |
| TAP-R4-02 | 2 | D2 | T3, T1; US-MEMORY-01, US-COMPOSE-05 | /create?replyTo= | `src/app/(tabs)/create.tsx:57` | The memory composer lives in the Write tab; leaving it by any tab keeps `seed.replyTo`, so the next plain Write tap reopens "Add your memory"; the only exit is a ghost button below Save | Write opens a new-story composer; a memory is a sheet with Cancel, like Edit | Move the memory composer to its own modal route (e.g. `story/[id]/memory`) | `grep -n "replyTo" "src/app/(tabs)/create.tsx"` |
| TAP-R4-03 | 2 | D2 | T2; US-CONSENT-03 | /story/[id] | `src/app/story/[id]/index.tsx:143` | "Keep off my page" renders last, after the sharing card and Delete: ≥2 S default, ≥6 S large text (E0 estimate) | Reachable with no scroll from "Read it" (provisional) | Render it right after the people chips (`:121-125`) | `grep -n "KeepOffMyPage story\|CoownerControls story\|<Memories" "src/app/story/[id]/index.tsx"` |
| TAP-R4-04 | 2 | D2 | T1, T4; US-INVITE-01 | /story/[id]?saved=1 | `src/ui/NextStory.tsx:39` | Saved note offers only "Write another story"; "Invite with a link" is 1 S down at default, ≥5 S large text | ≤2 T, 0 S from the T1 END when the subject has no account (provisional) | In `SavedNote`, when the subject is a page without an account, add a secondary "Send Dad a link" using the same InviteLink action | `grep -n "invite\|Invite" src/ui/NextStory.tsx` |
| TAP-R4-05 | 1 | D2 | US-HOME-01; RD-01/RD-03 | / → /people | `src/app/(tabs)/index.tsx:21` | Home's field-looking search button navigates to `/people` without `focus=1`: +1 T +1 M before typing | One tap to a focused field (the Search tab already handles `?focus=1`, `people.tsx:99-103`) | `router.navigate({ pathname: '/people', params: { focus: '1' } })` | `grep -nF "router.navigate('/people')" "src/app/(tabs)/index.tsx"` |
| TAP-R4-06 | 1 | D2 | T1; US-MEMORY-01, US-COMPOSE-01 | /story/[id] | `src/app/story/[id]/index.tsx:134` | "Add your memory" (filled primary) shows to the story's own teller, including on the T1 END: Hick n 9 with 2 primaries | Writer edits own story; Hick n 8, one primary (D9 handled by VC) | Hide it when `story.createdByMe` and the teller is self | `grep -n "memoryRoot ?" "src/app/story/[id]/index.tsx"` |
| TAP-R4-07 | 1 | D2 | T5; US-CONSENT-05, US-CLAIM-06 | / → /you | `src/ui/Waiting.tsx:26` | "Not now" is kept in a module variable: after each cold start the Home banner and card return, +2 T per launch to put it aside again | Remembered on the device, as About you does with AsyncStorage | Persist put-aside offer ids per account in AsyncStorage | `grep -n "notNow\|AsyncStorage" src/ui/Waiting.tsx` |
| TAP-R4-08 | 1 | D2 | T13; US-MANAGE-01 | /person/[id] | `src/app/person/[id]/index.tsx:201` | "Ask them to help" sits in AccessCard after the whole story list: 3 S at default (`18-person-bottom`), grows with stories | ≤1 S (provisional) | Make the "Looked after by…" line (`:109-113`) a button that scrolls to or opens the AccessCard | `grep -n "<StoryList\|<AccessCard" "src/app/person/[id]/index.tsx"` |

```json
[
  {
    "id": "TAP-R4-01", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T11"], "user_story": ["US-DATE-01", "US-DATE-05"],
    "route": "/create", "state": "populated",
    "files": ["src/ui/OccurredPicker.tsx:63", "src/ui/OccurredPicker.tsx:118-125"],
    "evidence": {
      "level": "E0", "screenshots": [], "flow_steps": [],
      "command": "grep -n \"getFullYear\\|autoFocus\\|selectTextOnFocus\" src/ui/OccurredPicker.tsx",
      "output_excerpt": "63:            const year = new Date().getFullYear();",
      "quoted_text": "const year = new Date().getFullYear();"
    },
    "observed": "Tapping \"Add when it happened\" immediately applies this year (onChange at :67) and opens a year field with no autoFocus; entering 1985 costs 2T 8K (4 deletes + 4 digits) 1H 3M, and a writer who stops after the tap saves the story as 2026.",
    "expected": "US-DATE-05 and decisions.md 2026-12-12 (Dates): a story has no date until someone adds one; adding a year should cost at most 1 T + 4 K (provisional budget, replace after 5 hallway sessions).",
    "fix": "In OccurredPicker, open the choices with an empty year field that has autoFocus, and call onChange only once 4 digits are typed (keep Remove date).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"getFullYear\\|autoFocus\\|selectTextOnFocus\" src/ui/OccurredPicker.tsx",
      "confirms_if": "line 63 getFullYear inside the Add when it happened handler and no autoFocus or selectTextOnFocus line",
      "fixed_if": "no getFullYear in the add handler, and autoFocus on the occurred-year Field"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "2T 8K 0S 1H 3M (add 1985) | 0 screens, 0 backs",
      "klm_after": "1T 4K 0S 1H 2M | 0 screens, 0 backs",
      "budget": "≤1 T + 4 K to add a year (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "hick_n": {"before": 9, "after": 9},
      "call_sites": ["src/ui/StoryComposer.tsx:291"],
      "owner_decision": false,
      "guard": "RNTL US-DATE-05: after pressing occurred-change, the draft's occurred is still null and occurred-year has autoFocus"
    }
  },
  {
    "id": "TAP-R4-02", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T3", "T1"], "user_story": ["US-MEMORY-01", "US-COMPOSE-05"],
    "route": "/create?replyTo=", "state": "populated",
    "files": ["src/app/(tabs)/create.tsx:57", "src/app/(tabs)/create.tsx:189", "src/app/(tabs)/create.tsx:30-40", "src/app/story/[id]/index.tsx:138"],
    "evidence": {
      "level": "E0", "screenshots": [], "flow_steps": [],
      "command": "grep -n \"replyTo\" \"src/app/(tabs)/create.tsx\"",
      "output_excerpt": "57:  if (seed.replyTo) {  …  73:          onCancel={() => setSeed((s) => ({ n: s.n + 1 }))}",
      "quoted_text": "<Button kind=\"ghost\" label=\"Write a new story instead\" onPress={onCancel} />"
    },
    "observed": "\"Add your memory\" pushes the Write tab with ?replyTo=; seed.replyTo is cleared only by saving or by \"Write a new story instead\" (a ghost button below Save, :189), and a later plain Write-tab tap carries no params (:32) so it reopens the memory composer: +1 S +1 T +1 M to start a new story, and no Cancel at the top to return to the story.",
    "expected": "Write always opens a new-story composer (T1/T11 budgets); a memory is a sheet with Cancel like Edit (story/[id]/edit is a modal, _layout.tsx:110).",
    "fix": "Move MemoryComposer to its own modal route (e.g. src/app/story/[id]/memory.tsx with modalOptions) and push it from \"Add your memory\"; the Write tab then never holds memory state.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -n \"replyTo\" \"src/app/(tabs)/create.tsx\"",
      "confirms_if": "seed.replyTo is set from params (:21-39) and cleared only in onSave (:70) and onCancel (:73)",
      "fixed_if": "no replyTo handling in create.tsx; a story/[id]/memory route exists"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-9",
      "klm_before": "Write tab after an abandoned memory: 2T 0K 1S 0H 2M before the new-story composer | 1 screen, 0 backs",
      "klm_after": "1T 0K 0S 0H 1M | 1 screen, 0 backs",
      "budget": "T1: composer reached in 1 T from the tab (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "call_sites": ["src/app/story/[id]/index.tsx:138", "src/ui/Memories.tsx:48"],
      "owner_decision": false,
      "guard": "Maestro US-MEMORY-01: open Add your memory, tap the Home tab, tap Write: 'Write a story' title shows, 'Adding to' does not"
    }
  },
  {
    "id": "TAP-R4-03", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T2"], "user_story": ["US-CONSENT-03"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:143", "src/ui/AboutYou.tsx:105"],
    "evidence": {
      "level": "E0", "screenshots": ["e2e/artifacts/screens/default/22-story-scrolled.png#region=40,2200,1130,100"], "flow_steps": [],
      "command": "grep -n \"KeepOffMyPage story\\|CoownerControls story\\|<Memories\" \"src/app/story/[id]/index.tsx\"",
      "output_excerpt": "141: <Memories …  142: … <CoownerControls story={story} remove={remove} />  143: … <KeepOffMyPage story={story} />",
      "quoted_text": "{story.people.some((p) => p.isSelf && !p.isTeller) ? <KeepOffMyPage story={story} /> : null}"
    },
    "observed": "For the person a story is about (Walter, who owns his page and so gets CoownerControls), \"Keep off my page\" renders after the memories, Edit/History, the sharing card and Delete; Delete alone is already 1 S down on 22-story-scrolled, so Keep off is ≥2 S at default and ≥6 S at large text (estimated from layout order, not in the pack).",
    "expected": "From the About you card's \"Read it\", the one consent control meant for the person written about is reachable with no scroll (provisional budget, replace after 5 hallway sessions); US-CONSENT-03.",
    "fix": "Render KeepOffMyPage directly after the people chips row (:121-125), above Add your memory, keeping its explanation text and explicit tap.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"KeepOffMyPage story\\|CoownerControls story\\|<Memories\" \"src/app/story/[id]/index.tsx\"",
      "confirms_if": "KeepOffMyPage line number is greater than the CoownerControls line",
      "fixed_if": "KeepOffMyPage line number is smaller than the <Memories and CoownerControls lines"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-15",
      "klm_before": "2T 0K 2S 0H 3M | 2 screens, 0 backs (large text ≥6S)",
      "klm_after": "2T 0K 0S 0H 2M | 2 screens, 0 backs",
      "budget": "≤2 T, 0 S from About you (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "call_sites": ["src/ui/AboutYou.tsx:105"],
      "owner_decision": false,
      "guard": "Maestro US-CONSENT-03: as the person in a story, keep-off-page is visible without scrolling"
    }
  },
  {
    "id": "TAP-R4-04", "skill": "audit-fewest-taps", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1", "T4"], "user_story": ["US-INVITE-01", "US-INVITE-03"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/ui/NextStory.tsx:39-56", "src/app/story/[id]/index.tsx:353"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=40,390,1130,330", "e2e/artifacts/screens/default/22-story-scrolled.png#region=95,1950,995,130", "e2e/artifacts/screens/large-text/36-story-just-saved.png#region=40,390,1130,1750"],
      "flow_steps": [],
      "command": "grep -n \"invite\\|Invite\" src/ui/NextStory.tsx",
      "output_excerpt": "(no output)",
      "quoted_text": "label=\"Invite with a link\""
    },
    "observed": "Right after saving a story about Dad (a page with no account), the Saved card offers only \"Write another story about Dad\"; \"Invite with a link\" is the last control of the sharing card, below the fold at default (1 S, 36 → 22-story-scrolled) and ≥5 S at large text (large-text/36 fills the screen with the Saved card; estimated).",
    "expected": "Sending the story to the person it is about takes ≤2 T and 0 S from the T1 END (provisional budget, replace after 5 hallway sessions); US-INVITE-01.",
    "fix": "In SavedNote, when the story's subject page has no account, add a secondary \"Send Dad a link\" button that calls the same create-invite + Share.share action as InviteLink.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"invite\\|Invite\" src/ui/NextStory.tsx",
      "confirms_if": "no output",
      "fixed_if": "SavedNote renders an invite button (useCreateStoryInvite or a shared InviteLink)"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-16",
      "klm_before": "2T 0K 1S 0H 3M | 1 screen + share sheet (large text ≥5S)",
      "klm_after": "2T 0K 0S 0H 2M | 1 screen + share sheet",
      "budget": "≤2 T, 0 S from the T1 END (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "call_sites": ["src/app/story/[id]/index.tsx:111", "src/app/story/[id]/index.tsx:243"],
      "owner_decision": false,
      "guard": "RNTL US-INVITE-01: SavedNote for a story about a page with no account shows an invite button"
    }
  },
  {
    "id": "TAP-R4-05", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T10"], "user_story": ["US-HOME-01"],
    "route": "/", "state": "populated",
    "files": ["src/app/(tabs)/index.tsx:21", "src/app/(tabs)/people.tsx:99-103"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/10-home.png#region=48,470,1090,130"], "flow_steps": [],
      "command": "grep -nF \"router.navigate('/people')\" \"src/app/(tabs)/index.tsx\"",
      "output_excerpt": "21:      onPress={() => router.navigate('/people')}",
      "quoted_text": "onPress={() => router.navigate('/people')}"
    },
    "observed": "Home's search control looks like a text field (10-home) but navigates to /people without focus=1, so the Search tab's focus handling (people.tsx:99-103, autoFocus at :115) never runs: +1 T +1 M (+1 H) before the first letter; HomeFeed.test.tsx:95 asserts the bare '/people'.",
    "expected": "One tap from Home to a focused search field (provisional budget, replace after 5 hallway sessions); the Search tab's own comment says Home opens it with ?focus=1.",
    "fix": "router.navigate({ pathname: '/people', params: { focus: '1' } }) and update HomeFeed.test.tsx:95.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"router.navigate('/people')\" \"src/app/(tabs)/index.tsx\"",
      "confirms_if": "line 21 matches",
      "fixed_if": "no output, and grep -n \"focus: '1'\" \"src/app/(tabs)/index.tsx\" matches"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-14",
      "klm_before": "3T 2K 0S 0H 3M | 2 screens, 0 backs",
      "klm_after": "2T 2K 0S 0H 2M | 2 screens, 0 backs",
      "budget": "1 T to a focused field (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "0 → 0",
      "call_sites": ["src/app/(tabs)/index.tsx:21"],
      "owner_decision": false,
      "guard": "RNTL: pressing home-search calls navigate with params { focus: '1' }"
    }
  },
  {
    "id": "TAP-R4-06", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T1"], "user_story": ["US-MEMORY-01", "US-COMPOSE-01"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:134-140"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=48,1280,1090,140"], "flow_steps": [],
      "command": "grep -n \"memoryRoot ?\" \"src/app/story/[id]/index.tsx\"",
      "output_excerpt": "134:      {memoryRoot ? (",
      "quoted_text": "label=\"Add your memory\""
    },
    "observed": "\"Add your memory\" is shown to everyone, including the story's own teller: on the T1 END (36-story-just-saved) the writer sees 2 filled primary buttons and 9 choices, one of which adds a memory to their own story (Edit does that job).",
    "expected": "US-MEMORY-01 is a reader's action on someone else's story; the T1 END keeps one primary next step (Hick n 8, provisional).",
    "fix": "Render the button only when !(story.createdByMe && tellerIsSelf) (keep it for co-owners who did not tell it).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"memoryRoot ?\" \"src/app/story/[id]/index.tsx\"",
      "confirms_if": "the condition is only memoryRoot (no createdByMe / isTeller check)",
      "fixed_if": "the condition also excludes the story's own teller"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-1",
      "klm_before": "Hick n 9 at T1 END, 2 primaries",
      "klm_after": "Hick n 8 at T1 END, 1 primary",
      "budget": "one primary next step at the T1 END (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "0 → 0",
      "hick_n": {"before": 9, "after": 8},
      "call_sites": ["src/app/story/[id]/index.tsx:134"],
      "owner_decision": false
    }
  },
  {
    "id": "TAP-R4-07", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T5"], "user_story": ["US-CONSENT-05", "US-CLAIM-06"],
    "route": "/you", "state": "populated",
    "files": ["src/ui/Waiting.tsx:26", "src/ui/Waiting.tsx:148"],
    "evidence": {
      "level": "E0", "screenshots": [], "flow_steps": [],
      "command": "grep -n \"notNow\\|AsyncStorage\" src/ui/Waiting.tsx",
      "output_excerpt": "26:let notNow: ReadonlySet<string> = new Set();",
      "quoted_text": "let notNow: ReadonlySet<string> = new Set();"
    },
    "observed": "\"Not now\" on an offer the person cannot accept yet is held in a module variable, so after every cold start the Home banner returns and putting it aside again costs 2 T (banner, Not now) each launch, for as long as the 14-day offer lives.",
    "expected": "A put-aside answer stays put on the device, as About you's \"Got it\" does (AboutYou.tsx:47-66 AsyncStorage).",
    "fix": "Persist put-aside offer ids per account in AsyncStorage (same pattern as useDismissed in AboutYou.tsx); still send nothing to the sender.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"notNow\\|AsyncStorage\" src/ui/Waiting.tsx",
      "confirms_if": "notNow lines and no AsyncStorage line",
      "fixed_if": "an AsyncStorage read/write for put-aside offers"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-8",
      "klm_before": "2T 0K 0S 0H 2M per app launch",
      "klm_after": "0T per later launch",
      "budget": "0 repeat taps for a decision already made (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "call_sites": ["src/ui/Waiting.tsx:227"],
      "owner_decision": false
    }
  },
  {
    "id": "TAP-R4-08", "skill": "audit-fewest-taps", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D2", "scenario": ["T13"], "user_story": ["US-MANAGE-01"],
    "route": "/person/[id]", "state": "populated",
    "files": ["src/app/person/[id]/index.tsx:201", "src/app/person/[id]/index.tsx:363", "src/app/person/[id]/index.tsx:109-113"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/18-person-bottom.png#region=95,1590,995,300", "e2e/artifacts/screens/default/15-person.png#region=40,840,1130,60"],
      "flow_steps": ["e2e/flows/screens.yaml:117-123"],
      "command": "grep -n \"<StoryList\\|<AccessCard\" \"src/app/person/[id]/index.tsx\"",
      "output_excerpt": "188:        <StoryList  …  201:      <AccessCard",
      "quoted_text": "label=\"Ask them to help\""
    },
    "observed": "Asking someone to help look after Dad (now an offer they accept) needs 3 scrolls past every loaded story to the AccessCard (15 → 18-person-bottom), and the distance grows with each story; the header line \"Looked after by you and Sam\" is plain text.",
    "expected": "≤1 S to start a helper ask (provisional budget, replace after 5 hallway sessions).",
    "fix": "Make the profile-roles line a link that scrolls to (or opens) the AccessCard; the email field, the offer and its acceptance stay unchanged.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"<StoryList\\|<AccessCard\\|profile-roles\" \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "AccessCard after StoryList and profile-roles is a <Text>",
      "fixed_if": "profile-roles is pressable, or AccessCard precedes StoryList"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "task": "IC-13",
      "klm_before": "2T 22K 3S 0H 3M | 1 screen",
      "klm_after": "3T 22K 0S 0H 3M | 1 screen",
      "budget": "≤1 S (provisional budget, replace after 5 hallway sessions)",
      "protected_step_touched": "none",
      "protected_steps_before_after": "1 → 1",
      "call_sites": ["src/app/person/[id]/index.tsx:201"],
      "owner_decision": false
    }
  }
]
```

## 8. Rejected proposals

| Idea | Why rejected |
|---|---|
| Show "Keep off my page" pre-ticked, or apply it automatically to stories about you | Pre-ticks a consent decision (G1.5, G3); the tap must stay explicit (TAP-R4-03 only moves it) |
| Accept an invite link without signing up, to save the email + code | Removes the emailed code and the "nothing readable before sign-up" decision (2026-12-12 Reaching people) |
| One "Invite everyone in this story" button on the Saved card | Bulk send (G1.6, B1); TAP-R4-04 is one person, one story, through the share sheet |
| Move "Add your memory" below the sharing card to restore 0 S for History (IC-11) | The memory entry is the owner-decided T3 path; trading it for a co-owner tool is not a removal |
| Auto-accept a helper offer from someone already helping another page | Removes the acceptance the 2026-12-12 decision added |

## 9. Concrete checks (C1-C20), round 4

| Check | Result |
|---|---|
| C1 Save behind keyboard | No finding: keyboard-bar Save on title and body (`StoryComposer.tsx:201,240,307-327`); memory composer shares it |
| C2 autofocus with ?about= | No finding (`create.tsx:104`); memory composer `focusBody` (`:180`) |
| C3 Title before body | No finding new; memory composer repeats it (proposal P3) |
| C4 teller chips / date expanded | No finding for the collapsed state; expanded date never folds back (proposal P2) |
| C5 date defaults to today | Resolved by decision (no date). New wrong default on "Add when it happened" → TAP-R4-01 |
| C6 Add person lands on composer | No finding (R2 ACT-13 / TAP fix stands) |
| C7 first run | Handoff (ACT D1), unchanged |
| C8 code auto-submit | No finding (R2) |
| C9 share by typed email | Unchanged; invite link now covers non-users; placement → TAP-R4-04 |
| C10 add helper by email | Placement → TAP-R4-08 |
| C11-C13 book / give | No finding (`15-person`) |
| C14 waiting banner routes to You | Within budget; "Not now" recurrence → TAP-R4-07 |
| C15 ask chip | No finding (R2) |
| C16 give decisions | No finding |
| C17 sort/filter before content | Home has none now; person page one control (`index.tsx:137-148`) |
| C18 end of Home | No finding ("That's every story for now.") |
| C19 Add your memory | Built now (no longer blocked); IC-9 counted; mode leak → TAP-R4-02; own-story → TAP-R4-06 |
| C20 Return-key chaining | No new finding; search field has `returnKeyType="search"` |

## 10. Not assessed, and why

- Every round-4 feature count is E0: no PNG of the Search results, About you card, memory composer, Keep off control, invite route, incoming helper/hand-over offers or the open date picker exists, and no Maestro flow taps them.
- Whether `router.push('/create')` from a pushed story screen switches tabs or stacks a second tab navigator (back-path cost after saving a memory or "Write another"): needs the simulator (E1), not driven by this audit.
- Large-text S counts for Keep off, Invite and Ask them to help are estimates from layout order.
- E2 timings (T3 ≤2 min, T1 ≤5 min) and real-iPhone keyboard behaviour (number pad with no Return on the year field) are not claimed.

## 11. Handoffs

- audit-visual-clarity: /story/[id] `src/app/story/[id]/index.tsx:135-139`: "Add your memory" is a second filled primary under "Write another story about Dad" on the T1 END (D9 one primary action).
- audit-visual-clarity: /(tabs)/index `src/app/(tabs)/index.tsx:13-38`: the search button is styled as a text field but is a button; label vs. behaviour (D9/G2.5).
- audit-activation-loop: /story/[id] `src/ui/NextStory.tsx:39-56`: whether the T1 END should name "send it to Dad" as the next step for a page without an account (D3 edge; TAP-R4-04 counts only the taps).
- audit-functionality: /create `src/ui/OccurredPicker.tsx:61-68`: tapping "Add when it happened" writes this year into the draft before the writer types, so an abandoned picker saves a date the writer never chose (truth of the saved record; TAP-R4-01 covers the effort).
- audit-functionality: /story/[id] `src/app/story/[id]/index.tsx:341-347`: each "Invite with a link" tap mints a new single-use token and there is no revoke (decision 2026-12-12 gap); check accumulation of live tokens.
- audit-enjoyability: / `src/ui/Waiting.tsx:227-235`: an offer the person cannot accept returns to Home every launch (G3 pressure; TAP-R4-07 counts taps).

## 12. Proposals (E0, unscored)

- P1 (US-HOME-07): make the feed card's teller name/avatar open that person's page, Instagram-style, saving a tap over story → chip.
- P2 (US-DATE-01): fold the open date choices back to "When: 1985 · Change" once a 4-digit year is typed.
- P3 (US-MEMORY-01): in the memory composer, hide the Title field behind "Add a title"; a memory is usually a few lines.
- P4 (US-INVITE-03): after an invite is accepted at sign-up, land on the story with "Add your memory" visible in the first screenful.

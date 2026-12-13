---
name: audit-enjoyability
description: "Persona-driven emotional audit of Stories: walk Alex writing about Dad, Walter (71) reading about himself, and Grandma being remembered; score the peak and end of each scenario, the tone of every string, the treatment of people who have died, and a calm weekly return (D8, D6, all of G3). Every fix is checked against G3 (no streaks, counts, guilt or urgency). Report only: writes docs/audits/<date>-audit-enjoyability.md and edits no app code."
---

# audit-enjoyability

**Purpose.** Make the moments that matter feel warm and right: a first memory of Dad, Walter seeing a story about himself, Grandma remembered. Return should be earned through autonomy, competence and relatedness, never pressure. Delight and calm are one target.

**Read first:** `.claude/skills/README.md`. It holds the shared conventions: ownership routing, evidence levels, severity, the finding format, output locations and the verifier procedure. This skill does not restate them. Use `docs/ux-evaluation.md` for every definition. **Do not invent a scale, an ID scheme or a scenario.**

Supporting files in this folder:
- `checklist.md`: tone band, emotion words, table templates, the G3 sweep commands, the Kano sheet and the G3 counter-check.
- `inventory.sh`: the read-only string inventory used in step 2.

## Scope

**Owns** (finding prefix `JOY-`):
- D8, emotional tone.
- D6, a weekly reason to return that ends.
- **All of G3**, lines 1 to 10.
- The tone of voice of every user-facing string.
- The peak-end quality of each scenario.
- The acknowledgement moment after Save, Ask, Send or Accept.
- Respectful treatment of the person written about and of people who have died (memorial state, D8 anchor 1).
- Numbers shown where a name would feel warmer.
- The Kano classification and the delight Proposals.

**Not in scope.** Do not file these. Add one line to `Handoffs` instead:

| Problem | Owner |
|---|---|
| Whether a next step or a reply edge exists: D5, "Add your memory" (B7), G1.4 response options | audit-activation-loop |
| Label clarity, capitals, 15 pt, naming drift, how prominent a destructive button is, timers (G2.6) | audit-visual-clarity |
| Whether a claim is true, including "forever" wording (G4); missing or wrong error, empty or offline states (D10 existence); server enforcement | audit-functionality |
| Tap counts and defaults, including the date defaulting to today | audit-fewest-taps |
| Confetti or animation | Out of scope until the behavioural basics pass. Do not propose them. |

This skill judges **how the existing end feels**, never whether a feature exists.

## Inputs

| Input | Use |
|---|---|
| `docs/ux-evaluation.md` | §1 evidence levels; §2 G3 and G4; §3 D5, D6 and D8 anchors, the severity scale and the cast (Alex 34; Walter 71 as Dad; Grandma June, died 1999; Uncle Ray; Sam); §4 scenarios T1-T13; §6 "Calm" block; §9 scorecard |
| `docs/product.md`; `docs/decisions.md` | Decisions B4 (`:92`), B6 (`:94`), B7 (`:95`) and C1 (`:98`); "not built yet" (`:119`); the book and money (`:140`) |
| `docs/user-stories.md` | Areas MEMORY, MEMORIAL, CONSENT, PROMPT, RESURF and HOME |
| `e2e/artifacts/screens/index.md` and `e2e/artifacts/screens/{default,large-text,dark}/*.png` | E1 evidence pack (`npm run screens`) |
| `e2e/flows/main.yaml`, `e2e/flows/tour.yaml`, `e2e/flows/screens.yaml` | Step order. They are harness scripts, not proof that a tap path exists (README §6). |
| `supabase/seed.sql` | The fictional Rivera family: Walter `:38`, June `:39`, Ray `:40` |

Screens and components to read: everything under `src/app/**` (`(auth)/welcome.tsx`, `(auth)/sign-in.tsx`, `(tabs)/{index,people,create,you}.tsx`, `story/[id]/{index,edit,history}.tsx`, `person/[id]/{index,book,give}.tsx`, `person/new.tsx`, `ask/[id].tsx`), plus `src/ui/{components,story,Waiting,StoryComposer,OccurredPicker}.tsx` and `src/domain/draft.ts`.

Set these before you start:

```bash
cd "$(git rev-parse --show-toplevel)"   # repo root; also correct inside a worktree
SCRATCH=<absolute path of your session scratchpad>   # raw logs, the inventory and joy.json go here, never into the repo
mkdir -p "$SCRATCH" docs/audits
DATE=$(date +%F); SHA=$(git rev-parse --short HEAD); BRANCH=$(git branch --show-current)
OUT=docs/audits/$DATE-audit-enjoyability.md; [ -e "$OUT" ] && OUT=docs/audits/$DATE-audit-enjoyability-2.md
```

Shell paths in this repo contain `(`, `)`, `[` and `]` (`src/app/(tabs)/people.tsx`, `src/app/story/[id]/index.tsx`). **Always single-quote a path** in any command you run or write into `verify.how`, for example `grep -nF 'No account yet' 'src/app/(tabs)/people.tsx'`. Unquoted, `(tabs)` is a shell syntax error and the verifier's command fails.

## Procedure

### 1. Evidence

```bash
ls -la e2e/artifacts/screens/index.md && cat e2e/artifacts/screens/index.md
ls e2e/artifacts/screens/{default,large-text,dark} 2>/dev/null | head -100
```

- Record which variants and states exist (populated, empty or new-user), and when the pack was generated (`stat -f %Sm e2e/artifacts/screens/index.md`).
- If the pack is missing **and** you were run standalone (not under `stories-improve`), you may run `npm run screens` once. Never run it in parallel with another agent: there is one simulator. Under `stories-improve`, never run it: the orchestrator owns the pack.
- **Never run `npm run e2e` or `npm run e2e:tour`.** `e2e/scripts/run.sh` deletes `e2e/artifacts/`, including the pack.
- Do not drive the simulator or create accounts, offers or shares to reach a missing state: only audit-functionality mutates a database. The pack is driven as Sam (manages Dad), Alex (owns Dad, Grandma, Uncle Ray) and a brand-new account. Walter has **no account in the seed** (`supabase/seed.sql:38` is a ghost profile), so the reader view ("Shared with you"), the claim card on Welcome and an incoming offer under You are usually absent from `index.md`. Walk any state the pack lacks at E0 from code, mark those rows E0, and list the missing PNGs under "Not assessed".
- If it still cannot run, fall back to E0. Say so in the header, and list every screenshot-dependent check under "Not assessed".
- Read PNGs with the Read tool. Cite them as `e2e/artifacts/screens/<variant>/<file>.png#region=x0,y0,x1,y1`.

### 2. String inventory: the ground truth for copy

```bash
.claude/skills/audit-enjoyability/inventory.sh > "$SCRATCH/strings.txt"; wc -l "$SCRATCH/strings.txt"
```

- Each output line is `path:line:<source>`, so the inventory records path:line to the exact string.
- Every `evidence.quoted_text` must pass both checks:
  - `grep -F -- '<quoted_text>' "$SCRATCH/strings.txt"`
  - `grep -nF -- '<quoted_text>' '<cited file>'`
- `quoted_text` must sit on one source line. JSX often splits a sentence around `{interpolation}` or across lines; quote one literal fragment only.
- Server error sentences (`app.deny`, `app.invalid`, `app.not_found` in `supabase/migrations`) reach the screen raw through `error.message`; the inventory lists them. A later migration may redefine the same function, so cite the newest definition.
- For interpolated strings, quote only the literal fragment, for example `things are waiting for you` (`src/ui/Waiting.tsx:105`).
- If a string you need is missing from the inventory, find it with `grep -rnF` and add it by hand.

### 3. Tone pass

- Score each screen 1-5 on the four NN/g tone dimensions, using the target band in `checklist.md` §A.
- Run the starter greps in §A.
- Flag strings outside the band, system-speak (Owner, Manager, ghost, "Not available", "No account yet", a raw `error.message` used as body copy), guilt, urgency, and harsh deletion wording.
- Hand off capitals and naming drift to VC, and "forever" or any untrue claim to FN.
- Group the flagged strings by root cause. One component or helper that produces the copy is one finding, with its call sites listed.

### 4. Persona walkthroughs

Walk T1 (Alex, first story), T11 (second story), T3 (add your memory), T2 and T5 (Walter), T6 (Grandma remembered) and T10 (Monday: catch up, then stop). The scenario map with start states and source files is `checklist.md` §B.

For each step, fill one row:
- the PNG and its region;
- the visible copy, quoted with path:line;
- one emotion word from the fixed list;
- the Norman level (visceral, behavioral or reflective);
- the cognitive-walkthrough answer to "would they know what to do next?".

If T3 is not built (`grep -rnF "Add your memory" src` is empty; decisions.md:119), record a single row saying "not built". File nothing about the gap: ACT owns it.

### 5. Peak-end

Use the table and scoring anchors in `checklist.md` §C. For each scenario:
- mark the PEAK step and the END step. The END is the first screen after Save, Ask, Send or Accept.
- score each from -2 to +2, with one sentence that quotes on-screen text.

How to file the END:
- An END below +1 is at least severity 2.
- An END in the wrong register for the moment is **severity 3 on T1, T2 or T3**. For example, nothing acknowledges what was saved or who it reached, and the person lands on a utility page.
- If the END problem is really a missing next step, hand it to ACT. If it is button prominence, hand it to VC. File only the acknowledgement or register.

### 6. Person written about (mandatory)

Use the checks in `checklist.md` §D.

- **As Walter (the subject):** Is the language about him respectful? Can he see who wrote the story? (Byline "Told by" at `src/ui/story.tsx:51`; reader note "shared this with you" at `src/app/story/[id]/index.tsx:131-150`.) Record how being written about feels. Whether he has response options is ACT's question.
- **As Alex viewing Grandma June:** Run
  `grep -rniE "memorial|passed|died|remembered|deceased" src supabase/migrations`.
  Is she marked as remembered? Or is she shown as "No account yet" (`people.tsx:12`, `person/[id]/index.tsx:61`) or offered "Give ... their profile" (`person/[id]/index.tsx:271`)? Then, **as Sam** (who cannot open her profile), is she offered an ask ("this is me" / "let me help") from a story she is in (`story/[id]/index.tsx:115` pushes `/ask/[id]` for anyone the viewer cannot open; the pack's Sam section captures it)? Check against US-MEMORIAL-01 and -03, and D8 anchor 1.
- Apply `severity_raise`:
  - `non-consenting` for Walter while he is a ghost, and always for Grandma;
  - `over-65-recurring` for Walter when the problem shows every session.

### 7. Return pull (D6)

- List every reason to come back on Home (`src/app/(tabs)/index.tsx`) and You (`src/app/(tabs)/you.tsx`, `src/ui/Waiting.tsx`).
- Classify each one by the self-determination need it serves (`checklist.md` §E):
  - relatedness: someone added to your story;
  - competence: Dad's book grew;
  - autonomy: you chose the prompt.
- Check each one against G3.
- Is there one dated weekly reason, and an end marker ("That's everything new")? If either is missing, that is a D6 finding.
- **Never fix D6 with streaks, absence counts or inactivity reminders.**

### 8. G3 sweep, in full

Go through every line of G3.1 to G3.10 using the commands and places in `checklist.md` §F. Record each line as Pass, Fail or Unverified, with file:line, and an E1 PNG where you have one.

Places to check:
- the "Load more" footer, `src/ui/story.tsx:92-123`;
- the `keepMe` default, `person/[id]/give.tsx:18`;
- the "Not me" skip, held in memory only at `welcome.tsx:71`;
- each pair of choices for G3.9.

Each Fail is a finding.

### 9. Kano sheet

Classify each moment as must-be, performance or attractive, from the persona's point of view (`checklist.md` §G).
- A missing must-be is a finding. If its existence is FN's or ACT's, file only the feeling and hand off the existence.
- Attractive ideas go under Proposals: marked E0, unscored, each with a US-ID.

### 10. Variant check

Open every END screen in `large-text` and `dark`. Report only the emotional effect when a moment clips or loses its warmth, for example the acknowledgement line cut off. Hand the measured facts (sizes, contrast, clipping) to VC.

### 11. G3 counter-check on every fix

- Run each proposed fix through the six questions in `checklist.md` §H.
- Rewrite or reject any fix that adds counts, streaks, urgency, death-as-pressure, endless refill or pre-ticked options.
- Set `extra.fix_g3_check: "pass"` only on fixes that survive.
- List the rejected fixes, with the reason for each, in the report.

### 12. Score

- Score D8 and D6 from 0 to 4 using the §3 anchors. Apply the scoring rule in §1: give the highest anchor whose every clause you can point to.
- **Cap both at 3 at E0 or E1.** Name the missing clause for the next anchor up.
- Report UX-Lite, the Single Ease Question and one-word descriptions as "Not assessed (needs E2 hallway sessions)". Never estimate them.

## Concrete checks (each needs a result in the report)

| # | Check | Where | Note |
|---|---|---|---|
| 1 | **T1 END.** After Save, does the first screen acknowledge what was saved and who can see it, or does it read as a utility page? | `src/app/(tabs)/create.tsx:51` pushes `/story/${id}`; `src/app/story/[id]/index.tsx:210-231` (Edit, `History (n)`, Delete) | Score the emotional end. |
| 2 | **Memorial.** Is there a memorial state at all? | `src/app/(tabs)/people.tsx:12`, `src/app/person/[id]/index.tsx:61,271`, `src/app/person/[id]/give.tsx:26` | If none: Grandma is "No account yet" and offered her own profile. That is D8 anchor 1 and blocks T6. Severity 3-4 after the non-consenting raise. |
| 3 | **Ask END.** The "Sent" line flashes, then the screen closes. | `src/app/ask/[id].tsx:36-43` (`setTimeout(() => router.back(), 800)`) | File only the emotional abruptness, and only if its root cause is distinct from VC's G2.6 timer finding. Otherwise hand it off. |
| 4 | **Counts used as tone.** Numbers where names would do (G3.2 spirit). | `people.tsx:26-28` ("n stories"); `you.tsx:31-33` ("you own · … you help with"); any "0 stories" beside a person (check the populated and new-user People screens); `Waiting.tsx:105` ("things are waiting for you"); `welcome.tsx:59` ("so far. Is that you?"); `book.tsx:96` | |
| 5 | **Welcome.** Does a first-time user learn, in one warm sentence, what the app is for? Is the claim card warm enough for a 71-year-old? | First screen: `src/app/(auth)/sign-in.tsx:41` (subtitle "Keep the stories of the people you love."); name step `src/app/(auth)/welcome.tsx:77-90`; claim card `:51-75` ("added you as") | The claim card is E0 unless `index.md` lists it (Walter has no account in the seed). |
| 6 | **Book.** Is it framed as a gift (his name, a title) or as a statistic? Does the empty state invite rather than scold? | `src/app/person/[id]/book.tsx:88-107` | |
| 7 | **T10 Home.** Is there an end saying "That's everything new"? A single weekly reason? Any refill (G3.3)? | `src/app/(tabs)/index.tsx`, `src/ui/story.tsx:113-121` | |
| 8 | **Error and empty tone.** Does "Not available" or a draft error blame the user? | "Not available" at `story/[id]/index.tsx:37`, `person/[id]/index.tsx:37`, `story/[id]/history.tsx:24`, `person/[id]/book.tsx:53`; draft errors at `src/domain/draft.ts:17-23` | |
| 9 | **G3.9.** Is the more private choice at least as prominent as the wider one? | `person/[id]/give.tsx`; SharingCard `story/[id]/index.tsx:154`; button kinds `src/ui/components.tsx:134-136` | |

## Measurements (all go in the report's Metrics section)

- Peak and END scores (-2..+2) for T1, T2, T3, T5, T6, T10 and T11. **Budget:** every END must reach +1 or more.
- The count of negative emotion words per scenario (unsure, anxious, guilty, jarred, pushed). **Budget:** 0 on T1, T2, T5 and T6.
- The number of strings outside the tone band, with path:line for each.
- The number of places where a person who has died is treated as an active user. **Budget:** 0.
- The number of places showing a number where a name would do.
- G3 results: n Pass, n Fail and n Unverified, out of 10. **Budget:** 10 Pass. Any Fail is a gate failure.
- The fixes rejected by the G3 counter-check.
- The D8 and D6 scores, with the evidence level of each.
- UX-Lite: "Not assessed (needs E2 hallway sessions)".

## Finding format

Use the format in README §4 exactly: a markdown table, then a fenced `json` array that is the source of truth.

- Each finding has an `id` of `JOY-01`, `JOY-02` and so on, and `"skill": "audit-enjoyability"`.
- `gate_or_dimension` is one of `G3.n`, `D8` or `D6`.
- `scenario` and `user_story` use only the existing T- and US- IDs.

`extra` is required:

```json
"extra": {
  "moment": "peak | end | other",
  "persona": "Alex | Walter | Grandma June | Sam | Priya | Uncle Ray",
  "emotion_word": "one of: warm, proud, curious, neutral, unsure, anxious, guilty, sad-in-a-good-way, jarred, pushed",
  "fix_g3_check": "pass"
}
```

Rules:
- A copy finding's `verify.how` is a `grep -nF` of the quoted string in the cited file, with both single-quoted, for example `grep -nF 'No account yet' 'src/app/(tabs)/people.tsx'`. `confirms_if`: the line is printed. `fixed_if`: no line is printed, or the replacement string is printed.
- A screen finding cites a PNG region as well, and uses `verify.method: "screenshot"`.
- A G3 finding cites the G3 line and the decision or US story it serves.
- The `fix` is the smallest change at the lowest level: copy in the component, then the screen. It never adds a count, a streak, urgency or a pre-ticked option.
- At most 25 findings, most severe first. Anything over the cap goes in a list of one-line titles.

## Report: `$OUT` (`docs/audits/<YYYY-MM-DD>-audit-enjoyability.md`)

Sections, in order:

1. **Header.**
   - Date, SHA, branch.
   - The evidence pack path and when it was generated.
   - The highest evidence level reached.
   - Coverage: screens assessed out of the total in `index.md`, and scenarios assessed out of 7.
2. **Scorecard rows** (§9 format): G3 (Pass, Fail or Unverified), D8, D6.
3. **Metrics**: the list above.
4. **Walkthrough tables**: one per scenario (`checklist.md` §B).
5. **Peak-end table** (§C).
6. **Person-written-about table** (§D).
7. **Return-pull table** (§E).
8. **G3 table**: 10 rows (§F).
9. **Findings**: the table, then the JSON.
10. **Rejected fixes**: the ones the G3 counter-check rejected.
11. **Kano sheet** (§G).
12. **Not assessed, and why**: E2 items, missing variants, anything that needs a real iPhone.
13. **Handoffs**: one line each, as `<owner skill>: <problem> (<path:line>)`.
14. **Proposals**: E0, unscored, each with its US-ID. No confetti.

Write the report only. **Edit no app code, tests, migrations or docs other than `$OUT`.** Do not commit unless the caller asks.

## Done when

- [ ] `$OUT` exists and has every section listed above. The header carries the SHA and the evidence level.
- [ ] Every one of the 9 concrete checks has a result.
- [ ] All 10 G3 lines have Pass, Fail or Unverified, with file:line.
- [ ] Each of the 7 scenarios has a walkthrough table and a peak-end row. T3 may be one "not built" row.
- [ ] Every finding:
  - has file:line;
  - has a screenshot region or a command;
  - has a `quoted_text` that passes `grep -F` in a cited file;
  - has a `verify.how` that runs without reading your notes;
  - has `extra.fix_g3_check: "pass"`.
- [ ] The JSON parses and passes the orchestrator's validator. Copy the fenced `json` array from `$OUT` into `$SCRATCH/joy.json`, then run
  `node -e 'JSON.parse(require("fs").readFileSync(0,"utf8"))' < "$SCRATCH/joy.json"` and
  `node .claude/skills/stories-improve/findings.mjs validate "$OUT" --out "$SCRATCH/joy-kept.json"`.
  The validator must print `"dropped": 0`; fix every `DROP` line it prints (missing file, line beyond end of file, quoted_text not found, missing verify field, fix_size not S/M/L).
- [ ] No finding duplicates another skill's ownership. Those are in Handoffs instead.
- [ ] D8 and D6 are scored no higher than 3, and the evidence level is stated for each.
- [ ] UX-Lite is "Not assessed".
- [ ] `git status --porcelain` shows no change outside `docs/audits/`.

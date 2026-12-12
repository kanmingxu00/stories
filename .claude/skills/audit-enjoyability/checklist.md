# audit-enjoyability: checklists and templates

Companion to `SKILL.md`. Line numbers below were correct on 2026-12-11; re-grep before citing, never cite a line you have not opened.

## A. Tone band (step 3)

Score each screen 1-5 on the four NN/g tone dimensions (Moran, "The Four Dimensions of Tone of Voice", NN/g 2016).

| Dimension | 1 | 5 | Stories target |
|---|---|---|---|
| funny / serious | funny | serious | 3-4 (serious-leaning, never jokey about loss) |
| formal / casual | formal | casual | 3-4 (casual, plain words, contractions fine) |
| respectful / irreverent | respectful | irreverent | 1-2 (respectful, especially about the person written about) |
| enthusiastic / matter-of-fact | enthusiastic | matter-of-fact | 3-4 (warm to matter-of-fact; no exclamation marks, no hype) |

A string is **out of band** if it moves any dimension outside the target. Flag these string classes (each flagged string needs path:line from the inventory):

| Class | Examples to look for | Owner |
|---|---|---|
| System-speak | Owner, Manager, ghost, profile id, "Not available", "No account yet", "Has an account", raw `error.message` shown as body | JOY (tone). If the word is also used inconsistently across screens, hand the naming drift to VC. |
| Guilt / shortfall | "0 stories", "Just you so far" if it reads as lack, "n things are waiting for you", "you haven't" | JOY (G3.8 / G3.2 spirit) |
| Urgency | "now", "before", countdowns, "don't lose", "too late" | JOY (G3.8) |
| Harsh deletion | "Delete", "Remove", "Everyone will see that it was deleted" where a gentler true sentence exists | JOY (tone only). "forever" or any untrue claim: hand to FN (G4). |
| Blame | errors that say "you" did something wrong without a next step | JOY (tone). A missing or swallowed error state: FN (D10). |
| Capitals, under 15 pt, label naming drift | | hand to VC |

Starter greps (E0), run from the repo root. A grep that prints nothing exits 1: that is "no match", which is evidence (record the command), not an error.

```bash
grep -rnE "Owner|Manager|ghost|Not available|No account yet|Has an account" src/app src/ui
grep -rnE "error\??\.message" src/app src/ui          # raw server text shown to people
grep -rnE "!['\"\`]|!\s*<" src/app src/ui             # exclamation marks
grep -rniE "don't lose|too late|before it|hurry|now!|last chance" src
grep -rniE "delete|remove|forever" src/app src/ui
```

## B. Emotion words and walkthrough row (step 4)

Fixed list, use only these: `warm, proud, curious, neutral, unsure, anxious, guilty, sad-in-a-good-way, jarred, pushed`.
Negative words for the per-scenario count: `unsure, anxious, guilty, jarred, pushed`.

Walkthrough table, one per scenario:

| Step | Persona | Route | PNG (variant/file#region) | Visible copy (quoted, with path:line) | Emotion | Norman level (visceral, behavioral, reflective) | Knows what to do next? (yes/no + why) |
|---|---|---|---|---|---|---|---|

Scenario map (persona, start state, where the step order comes from):

| Scenario | Persona | Start | Step order source | Notes |
|---|---|---|---|---|
| T1 first story | Alex, 34 | new user | `e2e/flows/main.yaml`, `e2e/flows/tour.yaml`; `src/app/(auth)/welcome.tsx`, `src/app/(tabs)/create.tsx`, `src/ui/StoryComposer.tsx` | END = first screen after Save: `create.tsx:51` pushes `/story/[id]` |
| T11 second story | Alex | populated | Home empty/populated (`src/app/(tabs)/index.tsx`), person page "Tell a story about …" and "Write down a story ... told" (`person/[id]/index.tsx:70-75`) | Walk **both** entries: about Dad, and Dad's own story (tell-as, US-COMPOSE-03: teller chip "In …'s words.", `StoryComposer.tsx:150-153`, and the "Told by" byline Walter would read). Is his voice credited respectfully? END = story screen again; compare with T1 END |
| Restore and delete moments (no T-ID; tag US-VERSION-04, US-DELETE-01) | Alex | populated | `story/[id]/history.tsx` "Restore this version"; `story/[id]/index.tsx` Delete Alert and `DeletedStoryView` | Tone only: does restoring feel safe, does deleting a shared memory say who is affected without scolding? Record as `moment: "other"` rows; no peak-end score needed |
| T3 add your memory | Sam | populated | grep for "Add your memory"; decisions.md:95,119 say not built | If absent, record "not built" as a walkthrough row, file nothing about existence (ACT owns it) |
| T2 invited read | Walter, 71 | signed-in reader | `src/ui/story.tsx:73-77` ("Shared with you" on the card), `story/[id]/index.tsx:131-150` (`ReaderNote`) | Sharing is by Stories email today (decisions.md:119). Judge how reading about yourself feels. Walter has no account in the seed, so the reader view is E0 from code unless `index.md` lists a reader screen |
| T5 claim | Walter, 71 | offer pending | `welcome.tsx:51-75` claim card, `src/ui/Waiting.tsx`, `you.tsx` | END = first screen after "That's me" / Accept. No offer to Walter exists in the seed: E0 from code unless `index.md` lists the claim card |
| T6 remembered | Alex | populated, Grandma June (died 1999 in the cast) | `people.tsx`, `person/[id]/index.tsx`, `person/[id]/give.tsx`, `ask/[id].tsx` | Seed (`supabase/seed.sql:39`) has no death data; check whether the app can hold any |
| T10 Monday | Alex | populated | `src/app/(tabs)/index.tsx`, `src/ui/story.tsx:92-123`, `you.tsx`, `Waiting.tsx` | Is there an end? A weekly reason? |

## C. Peak-end table (step 5)

| Scenario | PEAK step | Peak score (-2..+2) | Peak sentence (quotes on-screen text) | END step | End score (-2..+2) | End sentence | Negative words (count) | Finding / handoff |
|---|---|---|---|---|---|---|---|---|

Rules: END below +1 means a finding of at least severity 2. An END whose register is wrong for the moment (no acknowledgement of what was saved or who it reached; lands on a utility page) is severity 3 on T1, T2, T3. Missing next step goes to ACT; button prominence goes to VC.

Scoring anchors: +2 the screen names the person and what just happened, in warm words; +1 acknowledges the act plainly; 0 neutral utility page; -1 utility page that leads with controls, counts or warnings; -2 the moment is jarring (wrong person state, scolding, abrupt disappearance).

## D. Person-written-about pass (step 6)

| Check | Where to look | Pass if |
|---|---|---|
| Walter sees who wrote it | `src/ui/story.tsx` card byline, `story/[id]/index.tsx` header | Teller's name is visible in words on the card and the story |
| Language about Walter is respectful | inventory strings with `heading`/`name` interpolation in `person/[id]/index.tsx` | No system words about him ("ghost", "No account yet") as the first thing he reads |
| Grandma marked as remembered | `grep -rniE "memorial|passed|died|remembered|deceased|death" src supabase/migrations` | Some state exists and changes copy (US-MEMORIAL-01, -03) |
| Grandma shown as "No account yet" | `people.tsx:12`, `person/[id]/index.tsx:61` | Not shown for a remembered person |
| Grandma offered "Give ... their profile" | `person/[id]/index.tsx:271`, `person/[id]/give.tsx:26` | Not offered for a remembered person |
| Grandma offered asks/invites | ask chip on a story's people (`story/[id]/index.tsx:115` pushes `/ask/[id]` for anyone the viewer cannot open, so check as Sam, not Alex), `ask/[id].tsx` | Not offered for a remembered person |
| "0 stories" beside a remembered person | `people.tsx:26-28` | Name, not a shortfall count |

Apply `severity_raise: non-consenting` for Walter-as-ghost and Grandma (neither agreed to be in the app). Apply `over-65-recurring` for Walter (71) when the problem shows every session.

## E. Return pull (step 7)

| Reason to return | Where (path:line) | Need served (relatedness, competence, autonomy) | Dated to this week? | Has an end marker? | G3 line it could break | Result |
|---|---|---|---|---|---|---|

D6 is at most 1 if there is no reason dated to this week and no marked end ("That's everything new"). Never propose streaks, counts of absence, or reminders about inactivity as the fix.

## F. G3 sweep (step 8). Every line gets Pass, Fail or Unverified with file:line

| G3 line | How to check (E0 command, then E1 PNG) | Known places to open |
|---|---|---|
| G3.1 no streaks, nothing counts absence | `grep -rniE "streak|in a row|you missed|last seen|since you" src` | Home, You |
| G3.2 no popularity numbers, names not numbers | `grep -rnE "Count\b|count\}|\.length\} " src/app src/ui` then read each. **Fail only for a popularity or reaction number on a story, or ordering by reactions** (the G3.2 text). Other counts ("n stories" beside a person, "History (n)", "n things are waiting") are not a G3.2 Fail: file them, if at all, as D8 tone findings (`gate_or_dimension: "D8"`), so they are not ranked as gate failures | `people.tsx:26-28`, `you.tsx:31-33`, `Waiting.tsx:23,105`, `welcome.tsx:58-60`, `person/[id]/book.tsx:96-98`, `story/[id]/index.tsx` "History (n)" |
| G3.3 every list ends | `grep -rnE "Load more|onEndReached|fetchNextPage|hasNextPage" src` | `src/ui/story.tsx:92-123` (footer disappears when `hasNextPage` is false, but is the end marked in words?), callers `src/app/(tabs)/index.tsx:30`, `person/[id]/index.tsx:107` |
| G3.4 notifications only per C1 | `grep -rln "expo-notifications\|Notifications\." src package.json` | None found on 2026-12-11: record Pass (nothing sent) with the command as evidence |
| G3.5 nothing pre-ticked, invites one at a time | `grep -rnE "useState\(true\)|value=\{true\}|defaultValue" src/app src/ui` | `person/[id]/give.tsx:18,48` `keepMe` defaults true: decide whether it is a pre-ticked choice that widens access, and say why |
| G3.6 suggestions dismissable, stay dismissed | read each suggestion card; `grep -rniE "dismiss|not now|skip" src` | `welcome.tsx` "Not me" skip state is in memory only (`setSkipped`): does it stay dismissed after relaunch? Unverified at E0 |
| G3.7 leaving no harder than joining | count steps: sign-up vs sign-out; add manager vs step down; share vs unshare; accept vs undo | `you.tsx`, `person/[id]/index.tsx:193-199`, `story/[id]/index.tsx` SharingCard (`:154`) |
| G3.8 no guilt, urgency, death-as-pressure | tone greps in section A | all copy |
| G3.9 more private option never visually weaker | compare `kind=` of paired choices; `src/ui/components.tsx:134-136` maps kinds to colours | `give.tsx` (Send vs keep-me), SharingCard share/unshare, `welcome.tsx` "That's me" (primary) vs "Not me" (ghost) |
| G3.10 no paywall | `grep -rniE "upgrade|premium|paywall|price|purchase" src` | book (`person/[id]/book.tsx`), decisions.md:140 |

## G. Kano sheet (step 9)

| Moment | Persona | Category (must-be, performance, attractive) | Present? (path:line or "absent") | Consequence |
|---|---|---|---|---|

Must-be moments to check at minimum:

- A draft is never lost (cross-check FN; file only the feeling, hand existence to FN).
- A person who has died is treated as having died (US-MEMORIAL-01, -03).
- The teller of a story about you is named.
- After saving, you see what you saved.
- Lists end.

Attractive ideas go to Proposals only, E0, unscored, each with a US-ID: book as a gift (`person/[id]/book.tsx`; US-EXPORT-03), "In Dad's words" (stories Walter told; US-BIO-03), Walter adding his memory (US-MEMORY-01), "not this" on resurfaced stories (US-RESURF-04), a question of the week naming a person (US-PROMPT-01, -02). Confetti and animation are out of scope.

## H. G3 counter-check on fixes (step 11)

For each proposed fix answer all six; any "yes" means rewrite or reject, and list it under "Rejected fixes":

1. Does it add a number where a name would do?
2. Does it add a streak, a count of absence or a "since you last..."?
3. Does it add urgency, a deadline, or mention death or age as a reason to act?
4. Does it add a list that refills or never ends?
5. Does it pre-select an option that shares, invites or widens?
6. Does it make the more private choice smaller, lighter or later than the wider one?

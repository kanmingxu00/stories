# Audit: enjoyability (JOY), round 4 — 2026-12-13

- **Date:** 2026-12-13 · **SHA:** 7261de7 (7261de7e00fe947b8ca81560abb2612438fc55af) · **Branch:** improve/2026-12-13-baseline
- **Mode:** round 4. Rounds 1-3 and two later waves fixed ~100 findings (ledger `docs/audits/2026-12-12-stories-improve.md`; owner decisions and the Instagram-like redesign in `docs/decisions.md`, section dated 2026-12-12). Nothing fixed or decided there is refiled. This round looks at the new features and how they interact: Search results, the "About you" card, memories ("Add your memory" and the Memories list), "Keep off my page", "Invite with a link" and `/invite/[token]`, offer cards for helper and hand-over acceptance, and optional dates ("Add when it happened").
- **Evidence pack:** `e2e/artifacts/screens/` (`index.md` generated 2026-12-12 18:36; app code identical to 7261de7). default, large-text and dark each have 36 screens. The pack shows "Add your memory" on the story screen (`default/03-story-coowner-sam.png`, `default/36-story-just-saved.png`). It does not show Search results, the About-you card, a memory card or the Memories list, Keep off my page, the invite route, helper or hand-over offer cards, or the composer's date link. Those are walked at **E0 from code**.
- **Baseline (all green, reused, not re-run):** `/private/tmp/claude-501/s/263425467140/scratchpad/baseline-r4.json`: 294 jest, pgTAP pass, 149 e2e pass / 18 todo, Maestro main + 5 guard flows pass.
- **Highest evidence level reached:** E1 (pack PNGs). Nothing claims E2 or E3.
- **Coverage:** PNGs opened: default 03, 10, 36, 38; large-text 36. Screens assessed: 36 of 36 from source, 5 from PNGs. Scenarios: 7 of 7 (T1, T11, T3 now built, T2 E0, T5, T6 E0, T10), plus T9 tone (Keep off my page).
- String inventory: `.claude/skills/audit-enjoyability/inventory.sh` → `/private/tmp/claude-501/s/263425467140/scratchpad/joy-r4-strings.txt` (722 lines).
- Report only. No app code, tests, migrations or other docs edited. No database or simulator touched.

## 1. Earlier JOY items, re-checked (no refiles)

| ID | Status | Evidence |
|---|---|---|
| JOY-R2-04 (claim arrival was a system alert) | RESOLVED | `src/ui/arrival.ts:7` "The page says it inline at the top, dismissed with \"Got it\""; `src/app/person/[id]/index.tsx:209-224` `ArrivalNote` card |
| JOY-14 (Owner/Manager on screens) | RESOLVED except one string | `ownerLine` at `src/app/person/[id]/index.tsx:376-379`; RNTL `PersonRoles.test.tsx:65`. **Missed:** the deleted-story view (JOY-R4-07) |
| JOY-04 (account closure, G3.7) | OWNER DECISION, unchanged | `src/app/(tabs)/you.tsx:64` "Closing your account isn't built yet." |
| JOY-05 (T1 END acknowledgement) | Held | `default/36-story-just-saved.png` "Saved to Dad's stories." It is now joined by a second primary action (JOY-R4-03) |

## 2. Scorecard rows (section 9 format)

| Gate | Round 3 | Round 4 | Evidence |
|---|---|---|---|
| G3 No dark patterns | Fail (9 Pass, 1 Fail) | **Fail (9 Pass, 1 Fail, 0 Unverified)** | Only line 7 fails, and it is owner decision JOY-04. The new features add no count, streak, urgency or pre-ticked widening |

| # | Dimension | Weight | Round 3 | Round 4 | Evidence level | The clause that decided it |
|---|---|---|---|---|---|---|
| D6 | Weekly reason to return that ends | 12 | 1 | **2** | E0 (About-you card) + E1 (end line) | Anchor 2: there is now one dated reason, the About-you card (`src/ui/AboutYou.tsx:15` 14-day window), plus a marked end (`src/ui/story.tsx:211`). It only reaches people who are written about. For 3 it needs a question for this week that names a person, and a list of what's new since the last visit. |
| D8 | Emotional tone | 6 | 2 | **2** | E1 (03, 10, 36, 38) + E0 | Anchor 2: warm and plain overall, but in one place a remembered person is treated as active: a story Grandma told is shown as "Grandma wrote about you" and posted under her name (JOY-R4-02). For 3 that has to go, and memories need to be shown as memories (JOY-R4-04). |

UX-Lite, Single Ease Question, one-word descriptions: **Not assessed (needs E2 hallway sessions).**

## 3. Metrics

- **Peak / END (-2..+2):** T1 +1 / +1 (E1). T11 +1 / +1 (E1). **T3 +1 / 0** (start E1, END E0): below budget, JOY-R4-01. T2 +1 / +1 (E0; the invite lands on the story with "… shared this with you to read."). T5 +1 / +1 (E0; inline arrival). T6 +1 / +1 (E0) for marking Grandma, but -1 when Walter sees "Grandma wrote about you" (JOY-R4-02). T10 +1 / +1 (E1 end line E0). **Budget: 6 of 7 ENDs at +1 or more; T3 misses.**
- **Negative emotion words:** T1 1 (unsure: "Add your memory" on his own new story), T11 0, T3 1 (unsure at END), T2 0, T5 1 (jarred: Alex reads "Walter said they're not Dad" after Walter tapped "No thanks"), T6 1 (jarred: "Grandma wrote about you"), T10 1 (unsure: an unframed memory in the feed). The budget of 0 on T1, T2, T5 and T6 is missed on T1, T5 and T6.
- **Strings outside the tone band: 3.** `src/app/story/[id]/index.tsx:70` (owner or manager), `src/ui/AboutYou.tsx:89` ("wrote about you" credited to the teller), `src/ui/Waiting.tsx:154` ("No thanks" as the answer to "Is that you?").
- **Places where a person who has died is treated as active: 2**, when she is the teller: `src/ui/AboutYou.tsx:87-89` and the feed card header `src/ui/story.tsx:84-91`. Budget is 0.
- **Numbers where a name would do: 1**: "History (1)" (`src/app/story/[id]/index.tsx:264`), not filed (polish, unchanged).
- **G3:** 9 Pass, 1 Fail (owner decision), 0 Unverified.
- **Fixes rejected by the G3 counter-check:** 2 (section 10).
- **D8 = 2 (E1), D6 = 2 (E0 + E1).**

## 4. Walkthrough tables (new and changed steps)

PNG paths are relative to `e2e/artifacts/screens/`. Regions are in PNG pixels (1206 x 2622).

| Scenario · step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman | Next step clear? |
|---|---|---|---|---|---|---|---|
| T1 · END | Alex | /story/[id] | default/36-story-just-saved.png#region=49,400,1160,730 | "Saved to Dad's stories." (`src/ui/NextStory.tsx:45`) | proud | reflective | yes |
| T1 · END, below | Alex | /story/[id] | default/36-story-just-saved.png#region=49,1305,1160,1450 | "Add your memory" (`src/app/story/[id]/index.tsx:137`) on the story he just wrote | unsure | behavioral | two answers: write another, or add a memory to his own memory (JOY-R4-03) |
| T11 · entry | Alex | / | default/10-home.png#region=49,890,1160,980 | "Write a story about Uncle Ray" (`src/ui/NextStory.tsx:106`) | warm | behavioral | yes |
| T3 · start | Sam | /story/[id] | default/03-story-coowner-sam.png#region=49,1330,1160,1475 | "Add your memory" | curious | behavioral | yes |
| T3 · composer | Sam | /create?replyTo | E0 | "Write down how you remember it." (`src/app/(tabs)/create.tsx:59`); "Adding to" (`src/ui/StoryComposer.tsx:176`); memory audience (`src/ui/Memories.tsx:19`) | warm | reflective | yes; he can say who will see it |
| T3 · END | Sam | /story/[id] | E0 | Lands on the original with no line about the memory (`src/app/(tabs)/create.tsx:71`); the memory sits below the primary button in "Memories" (`src/ui/Memories.tsx:35`) | unsure | reflective | partly: did it save, and where is it? (JOY-R4-01) |
| T10 · feed | Alex | / | E0 (no memory in the seed) | Sam's memory appears as its own post: "Sam" / "about Dad and you" (`src/ui/story.tsx:79`), with no word saying it is a memory of the fishing story | unsure | behavioral | partly (JOY-R4-04) |
| T10 · About you | Walter (claimed) | / | E0 | "Alex wrote about you: Fishing at the lake" (`src/ui/AboutYou.tsx:89`); "Read it" / "Got it" | warm | reflective | yes; dismissal persists (`AboutYou.tsx:64`) |
| T6 · About you, Grandma as teller | Walter | / | E0 | "Grandma wrote about you: …" when Alex wrote down a story Grandma told (`src/ui/AboutYou.tsx:87-89`) | jarred | visceral | yes, but it says his mother, who died in 1999, wrote something this week (JOY-R4-02) |
| T2 · invite | invitee | /invite/[token] → /story/[id] | E0 | Spinner "Opening the invite" (`src/app/invite/[token].tsx:51`), then "… shared this with you to read." (`src/domain/audience.ts:29`). Failure: "Can't open this invite" (`invite/[token].tsx:42`) with the server's one neutral sentence | warm | reflective | yes |
| T5 · via You | Walter (existing account) | /you | E0 | "has been keeping stories about" / "Is that you?" / "That's me" / "No thanks" (`src/ui/Waiting.tsx:52,134,142,154`) | unsure | behavioral | partly: "No thanks" answers a different question (JOY-R4-05) |
| T5 · sender | Alex | /person/[id] | E0 | "said they're not" (`src/app/person/[id]/index.tsx:410`) after Walter tapped "No thanks" | jarred | reflective | n/a (JOY-R4-05) |
| Hand-over / helper accept (US-CLAIM-06, US-MANAGE-08) | Sam / Walter | /you | E0 | "wants to hand over … page to you" (`Waiting.tsx:55`); "Accept" → the card disappears with no line (`Waiting.tsx:120-130`) | unsure | reflective | no (JOY-R4-06) |
| T9 · keep off | Walter | /story/[id] | E0 | "It stays everywhere else. It just won't be on your page, for you or anyone who views it." (`src/app/story/[id]/index.tsx:321`); "Keep off my page" / "Show on my page" | neutral | reflective | yes; calm, no blame |
| Restore/delete (US-DELETE-01) | Alex | /story/[id] | default/38-story-deleted.png#region=49,570,1160,745 | "As an owner or manager of someone in it, you can still see" (`src/app/story/[id]/index.tsx:70`) | neutral | reflective | yes; role nouns (JOY-R4-07) |
| Composer date | Alex | /create | E0 | "Add when it happened" (`src/ui/OccurredPicker.tsx:60`); undated card shows "Told by you" alone (`src/ui/story.tsx:57`) | warm | behavioral | yes; no date forced |
| Search | Alex | /people | E0 | "No stories match “…”." (`src/app/(tabs)/people.tsx:77`); remembered line in rows (`people.tsx:35-36`) | neutral | behavioral | yes |

## 5. Peak-end table

| Scenario | PEAK step | Peak | Peak sentence | END step | End | End sentence | Neg. words | Finding / handoff |
|---|---|---|---|---|---|---|---|---|
| T1 | after Save | +1 | "Saved to Dad's stories." names the person | story screen | +1 | Acknowledged, but a full-width "Add your memory" invites him to add to his own new story | 1 | JOY-R4-03; VC handoff (two primaries) |
| T11 | Home next step | +1 | "Write a story about Uncle Ray" | story screen | +1 | as T1 | 0 | — |
| T3 | composer header | +1 | "Write down how you remember it." with "Adding to: …" | original story | 0 | Nothing says the memory was added or who will see it | 1 | **JOY-R4-01 (sev 3)** |
| T2 | reader note | +1 | "Alex shared this with you to read." | same | +1 | Lands on the one story | 0 | ACT owns the response options |
| T5 | claim card | +1 | "… has been keeping stories about Walter Rivera" | own page | +1 | "This is your page now, Walter" inline | 1 (Alex side, You path) | JOY-R4-05 |
| T6 | marking | +1 | "Their stories stay, and you can keep adding to them." (`Remembered.tsx:76`) | profile | +1 | "Remembered · passed away in 1999" | 1 (Walter: "Grandma wrote about you") | JOY-R4-02 |
| T10 | About-you card | +1 | "Alex wrote about you: …" | end line | +1 | "That's every story for now." | 1 | JOY-R4-04 |

## 6. Person written about

| Check | Result |
|---|---|
| Walter sees who wrote it | **Partly.** On the story: "Added … by Alex" (`src/app/story/[id]/index.tsx:127`). On the About-you card and the feed header, the *teller* is shown as the writer (JOY-R4-02). |
| Language about Walter is respectful | Pass. "wrote about you", "Keep off my page", no system words in the header. |
| Walter can keep a story off his page without telling anyone | Pass (E0). The copy is calm and true to `decisions.md` 2026-12-12 "Consent". |
| Grandma marked as remembered | Pass (E0). The seed leaves her unmarked, so `default/03` shows "Ask about June Rivera", which is correct for an unmarked profile. |
| Grandma shown as "No account yet" / offered her own page | Pass. Hand over is hidden when remembered (`person/[id]/index.tsx:131`). |
| Grandma treated as an active writer | **Fail**: "Grandma wrote about you", and feed posts under her name and avatar (JOY-R4-02). `severity_raise: non-consenting`. |
| "0 stories" beside a remembered person | Pass. No counts. The person page empty line is "No stories yet." (`person/[id]/index.tsx:196`), not filed. |

## 7. Return pull

| Reason to return | Where | Need | Dated to this week? | End marker? | G3 line at risk | Result |
|---|---|---|---|---|---|---|
| Someone wrote about you | `src/ui/AboutYou.tsx:15,89` | relatedness | yes (last 14 days) | one card at most, "Got it" | none (no count, no push) | Pass; only for claimed accounts |
| Someone added a memory to your story | absent (US-MEMORY-07 planned); it arrives as an unframed feed post | relatedness | no | — | — | JOY-R4-04 (feeling); ACT handoff (telling the author) |
| Waiting banner | `src/ui/Waiting.tsx:227-235` | relatedness | no | goes when answered | G3.8 ok (names, no number) | Pass |
| Next person to write about | `src/ui/NextStory.tsx:99-108` | autonomy/competence | no | — | G3.2 ok (count not shown) | Pass |
| Feed end | `src/ui/story.tsx:211` | — | — | "That's every story for now." | G3.3 | Pass |

## 8. G3 table

| Line | Result | Evidence |
|---|---|---|
| G3.1 no streaks / absence counts | Pass | `grep -rniE "streak|in a row|you missed|last seen|since you" src` → no output (exit 1) |
| G3.2 no popularity numbers | Pass | No reaction counts. Memories have no count (`src/ui/Memories.tsx:26`). The About-you card shows at most one (`AboutYou.tsx:23`) |
| G3.3 every list ends | Pass | `src/ui/story.tsx:209-213`. Search results stop at 20 without saying so (FN handoff) |
| G3.4 notifications per C1 | Pass | `grep -rln "expo-notifications\|Notifications\." src package.json` → nothing |
| G3.5 nothing pre-ticked that widens | Pass | Only `give.tsx:18` `keepMe` true (keeps the sender, as recorded and accepted in earlier rounds). Invite links are made one at a time (`story/[id]/index.tsx:341-355`) |
| G3.6 dismissals stay dismissed | Pass | About-you card persisted per account (`AboutYou.tsx:61-65`). "Not me" is sent to the server (`welcome.tsx:95`). "Not now" stays in app memory by decision (`Waiting.tsx:22-31`, ux/F3) |
| G3.7 leaving no harder than joining | **Fail (owner decision JOY-04)** | `src/app/(tabs)/you.tsx:64`. Keep off / Show on my page is symmetric; step down is one tap |
| G3.8 no guilt, urgency, death-as-pressure | Pass | Urgency grep matches only a code comment (`src/ui/modal.tsx:18`) |
| G3.9 private option not weaker | Pass | Keep off / Show are both `secondary` (`story/[id]/index.tsx:325`). Offer pairs are equal `secondary` (`Waiting.tsx:141,153`). Share stays secondary until typed (`:237`) |
| G3.10 no paywall | Pass | `grep -rniE "upgrade|premium|paywall|price|purchase" src` → nothing |

## 9. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| JOY-R4-01 | 3 | D8 | T3 / US-MEMORY-01, US-MEMORY-04 | /create → /story/[id] | `src/app/(tabs)/create.tsx:71` | After "Add memory" the app pushes the original story with no `saved` flag and no line: nothing says the memory was added or who will see it | T3 END +1 or more: name the act and the audience (checklist §C) | Pass a `memory: '1'` param; on the story screen show "Your memory is under the story. Only the people in it will see it." in the SavedNote style | `grep -nF 'params: { id: storyId }' 'src/app/(tabs)/create.tsx'` |
| JOY-R4-02 | 3 | D8 | T6, T10 / US-MEMORIAL-03, US-HOME-07, US-CONSENT-01 | / | `src/ui/AboutYou.tsx:89`, `src/ui/story.tsx:85` | The About-you line and the feed card header credit the *teller* as the writer, so a story Alex wrote down in Grandma's words reads "Grandma wrote about you" and shows as a new post under her name | A remembered person is spoken of differently (D8 anchor 3). The writer and the voice are not confused (US-HOME-07) | About you: "{writer} wrote down a story {teller} told about you" when the teller is not the writer. Card header: "Grandma's story, written down by Alex" | `grep -nF 'wrote about you: ' src/ui/AboutYou.tsx` |
| JOY-R4-03 | 2 | D8 | T1, T11 / US-MEMORY-01, US-COMPOSE-01 | /story/[id] | `src/app/story/[id]/index.tsx:107` | "Add your memory" shows, full-width primary, on every story, including the one Alex just wrote, right under "Saved to Dad's stories." | The T1 END says one warm thing: saved, and the next story. You add a memory to someone else's story | Show it only when the viewer neither wrote nor tells the story (`!story.createdByMe` and the teller is not self) | screenshot + `grep -nF` |
| JOY-R4-04 | 2 | D8 | T10, T3 / US-MEMORY-01, US-MEMORY-07 | /, /person/[id], /story/[id] | `src/ui/story.tsx:141`, `src/app/story/[id]/index.tsx:113`, `src/ui/Memories.tsx:49` | Memories come back from `list_stories` and render as ordinary posts in the feed and on person pages, and as plain stories on their own page. Only the Memories list says "Memory from" | Sam's memory reads as a memory of a named story (relatedness), not a stray fragment | Card byline "Sam's memory of Fishing at the lake" when `isMemory`. On a memory's page, a line "A memory of {title}" that opens the original | `grep -nE 'isMemory|replyTo' src/ui/story.tsx` |
| JOY-R4-05 | 2 | D8 | T5 / US-CLAIM-06, US-CLAIM-09 | /you, /person/[id] | `src/ui/Waiting.tsx:154`, `src/app/person/[id]/index.tsx:410` | On You, the answer to "Is that you?" is "No thanks", and the sender is then told "Walter said they're not Dad" | The refusal word matches the question, and the sender is told what was said | Use "Not me" for claim offers on You, as Welcome does (`welcome.tsx:90`) | `grep -nF` both |
| JOY-R4-06 | 2 | D8 | US-CLAIM-06, US-MANAGE-08 | /you | `src/ui/Waiting.tsx:122` | Accepting a hand-over or helper offer acknowledges nothing: only `claim` gets `arrive()`, and the card just disappears | The Accept moment names what changed ("You look after Dad's page now"), as the claim arrival does | Route hand-over and helper Accept to the profile with an `ArrivalNote`-style line | `sed -n 120,130p src/ui/Waiting.tsx` |
| JOY-R4-07 | 1 | D8 | US-DELETE-01 / decision 2026-12-12 Consent | /story/[id] | `src/app/story/[id]/index.tsx:70` | The deleted view says "As an owner or manager of someone in it" on screen | Role nouns only in confirmation alerts (decisions.md 2026-12-12) | "Because you look after someone in it, you can still see its history and restore it." | `grep -nF` |

```json
[
  {
    "id": "JOY-R4-01", "skill": "audit-enjoyability", "severity": 3, "severity_raise": "none",
    "gate_or_dimension": "D8", "scenario": ["T3"], "user_story": ["US-MEMORY-01", "US-MEMORY-04"],
    "route": "/create?replyTo -> /story/[id]", "state": "populated",
    "files": ["src/app/(tabs)/create.tsx:71", "src/app/(tabs)/create.tsx:179", "src/ui/Memories.tsx:35"],
    "evidence": {
      "level": "E0",
      "screenshots": ["e2e/artifacts/screens/default/03-story-coowner-sam.png#region=49,1330,1160,1475"],
      "command": "grep -nF 'params: { id: storyId }' 'src/app/(tabs)/create.tsx'",
      "output_excerpt": "71:            router.push({ pathname: '/story/[id]', params: { id: storyId } });",
      "quoted_text": "params: { id: storyId }"
    },
    "observed": "After 'Add memory' (create.tsx:179) the app pushes the original story with no saved/memory flag (create.tsx:71), so no line acknowledges the memory or says who will see it. The memory only appears in a 'Memories' section below the full-width 'Add your memory' button (index.tsx:134-141).",
    "expected": "The T3 END scores +1 or more by naming what was added and who will see it (checklist §C: a wrong-register END on T3 is severity 3; T3 success: 'The tester can say who will see the memory').",
    "fix": "Push { id: storyId, memory: '1' } and, on the story screen, show one quiet line above the story when the viewer just added a memory: 'Your memory is under the story. Only the people in it, and whoever looks after them, will see it.' No count, no timer.",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -nF 'params: { id: storyId }' 'src/app/(tabs)/create.tsx'",
      "confirms_if": "line 71 is printed and no memory/saved param is passed",
      "fixed_if": "no line is printed, or the push carries a memory/saved flag that the story screen turns into an acknowledgement line" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "end", "persona": "Sam", "emotion_word": "unsure", "fix_g3_check": "pass" }
  },
  {
    "id": "JOY-R4-02", "skill": "audit-enjoyability", "severity": 3, "severity_raise": "non-consenting",
    "gate_or_dimension": "D8", "scenario": ["T6", "T10"], "user_story": ["US-MEMORIAL-03", "US-HOME-07", "US-CONSENT-01"],
    "route": "/", "state": "populated",
    "files": ["src/ui/AboutYou.tsx:89", "src/ui/AboutYou.tsx:87", "src/ui/story.tsx:85"],
    "evidence": {
      "level": "E0",
      "screenshots": ["e2e/artifacts/screens/default/10-home.png#region=49,1890,1160,2050"],
      "command": "grep -nF 'wrote about you: ' src/ui/AboutYou.tsx; grep -nF 'const name = capitalise(tellerName(story));' src/ui/story.tsx",
      "output_excerpt": "89:  const line = `${teller} wrote about you: ${storyHeading(story)}`;\n85:  const name = capitalise(tellerName(story));",
      "quoted_text": "wrote about you: "
    },
    "observed": "The About-you card names the story's teller as its writer (AboutYou.tsx:87-89), and the feed card header puts the teller's name and avatar where a post's author goes (story.tsx:84-91; default/10-home shows 'Dad' heading a story Alex wrote down). When Alex writes down a story Grandma June told (died 1999) that includes Walter, Walter's Home says 'Grandma wrote about you: …' this week, and the feed shows a new post under her name.",
    "expected": "D8 anchor 3: remembered people are marked and spoken of differently (US-MEMORIAL-03). Voice and authorship are never confused (US-HOME-07: \"Dad's story, written down by Alex\").",
    "fix": "About you: when the teller is not the writer, say '{createdByName} wrote down a story {teller} told about you'; otherwise keep '{writer} wrote about you'. Card header: keep the teller's name but make the byline say 'written down by {createdByName}' when they differ. No other change.",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -nF 'wrote about you: ' src/ui/AboutYou.tsx; grep -n 'createdByName' src/ui/story.tsx",
      "confirms_if": "line 89 is printed using the teller variable, and story.tsx prints no createdByName line",
      "fixed_if": "the About-you line uses createdByName when it differs from the teller, and the card byline names who wrote it down" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "peak", "persona": "Walter", "emotion_word": "jarred", "fix_g3_check": "pass" }
  },
  {
    "id": "JOY-R4-03", "skill": "audit-enjoyability", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D8", "scenario": ["T1", "T11"], "user_story": ["US-MEMORY-01", "US-COMPOSE-01"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:107", "src/app/story/[id]/index.tsx:137"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/36-story-just-saved.png#region=49,1305,1160,1450"],
      "command": "grep -nF 'const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;' 'src/app/story/[id]/index.tsx'",
      "output_excerpt": "107:  const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;",
      "quoted_text": "const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;"
    },
    "observed": "memoryRoot is set for every non-memory story, whoever is viewing, so the T1 END (default/36-story-just-saved) shows a full-width primary 'Add your memory' under 'Saved to Dad's stories.' on the story Alex just wrote.",
    "expected": "The END after Save says one warm thing: what was saved, and the named next story (JOY-05, decided). 'Add your memory' is an invitation to someone else's story (US-MEMORY-01: 'As Sam, reading Alex's fishing story').",
    "fix": "Set memoryRoot only when the viewer neither created the story nor is its teller (for example `!story.createdByMe && !story.people.some((p) => p.isSelf && p.isTeller)`). The button stays for Sam and Walter.",
    "fix_size": "S",
    "verify": { "method": "screenshot", "how": "Open e2e/artifacts/screens/default/36-story-just-saved.png#region=49,1305,1160,1450; then grep -nF 'const memoryRoot = story.isMemory ? (story.replyTo ?? null) : story.id;' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "the PNG shows 'Add your memory' under the saved note and the grep prints line 107 unchanged",
      "fixed_if": "the grep prints nothing (memoryRoot depends on the viewer) and a regenerated 36-story-just-saved has no 'Add your memory'" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "end", "persona": "Alex", "emotion_word": "unsure", "fix_g3_check": "pass" }
  },
  {
    "id": "JOY-R4-04", "skill": "audit-enjoyability", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D8", "scenario": ["T10", "T3"], "user_story": ["US-MEMORY-01", "US-MEMORY-07"],
    "route": "/, /person/[id], /story/[id]", "state": "populated",
    "files": ["src/ui/story.tsx:141", "src/app/story/[id]/index.tsx:113", "src/ui/Memories.tsx:49", "supabase/migrations/20261212060100_memory_fixes.sql:284"],
    "evidence": {
      "level": "E0",
      "command": "grep -nE 'isMemory|replyTo' src/ui/story.tsx; grep -nF 'Memory from' src/ui/Memories.tsx",
      "output_excerpt": "(no output from story.tsx, exit 1)\n49:      accessibilityLabel={`Memory from ${who}: ...",
      "quoted_text": "Memory from"
    },
    "observed": "list_stories returns memories like any story (memory_fixes.sql:279-300 has no is_memory filter), and StoryCard / StoryCardHeader (story.tsx:82-160) never read isMemory, so Sam's memory shows in Alex's feed and on Dad's page as its own post ('Sam · about Dad and you') with no word saying what it is a memory of. Opening it, the story screen (index.tsx:111-120) also shows no 'memory of' line. Only the Memories list under the original frames it ('Memory from', Memories.tsx:49).",
    "expected": "Someone adding to your story is the relatedness reason to return (checklist §E), and it should read as that: 'Sam added a memory to Fishing at the lake', not as a stray fragment.",
    "fix": "In StoryCardHeader, when story.isMemory, make the byline \"memory of {original title or 'a story'}\". On a memory's own page, add one line 'A memory of {title}' that opens the original when replyTo is set. No counts.",
    "fix_size": "M",
    "verify": { "method": "grep", "how": "grep -nE 'isMemory|replyTo' src/ui/story.tsx",
      "confirms_if": "no output (exit 1): the card has no memory framing",
      "fixed_if": "a line printed where the card or byline branches on isMemory" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "peak", "persona": "Alex", "emotion_word": "unsure", "fix_g3_check": "pass" }
  },
  {
    "id": "JOY-R4-05", "skill": "audit-enjoyability", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D8", "scenario": ["T5"], "user_story": ["US-CLAIM-06", "US-CLAIM-09"],
    "route": "/you, /person/[id]", "state": "populated",
    "files": ["src/ui/Waiting.tsx:154", "src/ui/Waiting.tsx:134", "src/app/person/[id]/index.tsx:410"],
    "evidence": {
      "level": "E0",
      "command": "grep -nF \"label={cantJoin ? 'Not me' : REFUSE}\" src/ui/Waiting.tsx; grep -nF \"said they're not\" 'src/app/person/[id]/index.tsx'",
      "output_excerpt": "154:          label={cantJoin ? 'Not me' : REFUSE}\n410:    ? `${answer.who} said they're not ${heading}.`",
      "quoted_text": "label={cantJoin ? 'Not me' : REFUSE}"
    },
    "observed": "On You, a claim offer asks 'Is that you?' (Waiting.tsx:134), but its refusal button says 'No thanks' (REFUSE, :154). The same refusal reaches the sender as 'Walter said they're not Dad' (person/[id]/index.tsx:410). Welcome uses 'Not me' for the same answer (welcome.tsx:90).",
    "expected": "The answer word matches the question, and the sender reads what the person actually chose (D8: plain and specific; no jarring line about a parent).",
    "fix": "For claim offers on You, label the refusal 'Not me', as Welcome does. Keep 'No thanks' for hand-over and helper offers. If the owner wants a 'not now' that is not a refusal, that already exists as putAside.",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -nF \"label={cantJoin ? 'Not me' : REFUSE}\" src/ui/Waiting.tsx",
      "confirms_if": "line 154 is printed: claim offers that can be accepted use 'No thanks'",
      "fixed_if": "no line is printed, and the claim refusal label is 'Not me' for every claim offer" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "end", "persona": "Walter", "emotion_word": "jarred", "fix_g3_check": "pass" }
  },
  {
    "id": "JOY-R4-06", "skill": "audit-enjoyability", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D8", "scenario": [], "user_story": ["US-CLAIM-06", "US-MANAGE-08"],
    "route": "/you", "state": "populated",
    "files": ["src/ui/Waiting.tsx:122", "src/ui/Waiting.tsx:142"],
    "evidence": {
      "level": "E0",
      "command": "sed -n 120,130p src/ui/Waiting.tsx",
      "output_excerpt": "const accept = async () => {\n    await respond.mutateAsync({ offerId: offer.id, accept: true });\n    if (offer.kind === 'claim') {\n      arrive({ ... })",
      "quoted_text": "if (offer.kind === 'claim') {"
    },
    "observed": "Accepting a hand-over ('wants to hand over … page to you') or a helper offer ('asked you to help look after') calls respond and nothing else. Only claim offers get arrive(). The card disappears from You and no line says what changed.",
    "expected": "Every Accept moment is acknowledged in warm words naming the person (skill scope: acknowledgement after Accept; checklist §C anchor +2).",
    "fix": "After Accept for 'owner' or 'manager', open the profile with a one-time inline line via the existing noteArrival path: 'You look after Dad's page now. Alex stays on to help.' / 'You help look after Dad's page now.' 'Got it' dismisses it.",
    "fix_size": "S",
    "verify": { "method": "command", "how": "sed -n 120,130p src/ui/Waiting.tsx",
      "confirms_if": "the only post-accept branch is `if (offer.kind === 'claim')`",
      "fixed_if": "hand-over and helper accepts also lead to an acknowledgement (an arrive/note call or an inline line)" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "end", "persona": "Sam", "emotion_word": "unsure", "fix_g3_check": "pass" }
  },
  {
    "id": "JOY-R4-07", "skill": "audit-enjoyability", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D8", "scenario": ["T11"], "user_story": ["US-DELETE-01"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/app/story/[id]/index.tsx:70"],
    "evidence": {
      "level": "E1",
      "screenshots": ["e2e/artifacts/screens/default/38-story-deleted.png#region=49,570,1160,745"],
      "command": "grep -nF 'As an owner or manager of someone in it, you can still see' 'src/app/story/[id]/index.tsx'",
      "output_excerpt": "70:          Deleted by {by} on {formatTimestamp(story.lastEditedAt)}. As an owner or manager of someone in it, you can still see",
      "quoted_text": "As an owner or manager of someone in it, you can still see"
    },
    "observed": "The deleted-story view says 'As an owner or manager of someone in it, you can still see its history and restore it.' on screen (default/38-story-deleted).",
    "expected": "decisions.md 2026-12-12 (Consent): people 'look after' or 'help look after' a page on screens; the words Owner and Manager appear only in confirmation alerts.",
    "fix": "'Because you look after someone in it, you can still see its history and bring it back.'",
    "fix_size": "S",
    "verify": { "method": "grep", "how": "grep -nF 'As an owner or manager of someone in it, you can still see' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "line 70 is printed",
      "fixed_if": "no line is printed" },
    "verdict": "UNVERIFIED",
    "extra": { "moment": "other", "persona": "Alex", "emotion_word": "neutral", "fix_g3_check": "pass" }
  }
]
```

## 10. Rejected fixes (G3 counter-check)

- For JOY-R4-04, "show '2 memories' on the original's card". Rejected by question 1: it adds a number where names would do.
- For D6, "a dot or badge on Home when someone wrote about you since your last visit". Rejected by question 2 ("since you last…") and by C1 (no push-like signals). The About-you card already covers this by name.

## 11. Kano sheet

| Moment | Persona | Category | Present? | Consequence |
|---|---|---|---|---|
| After adding a memory, you see that it was added | Sam | must-be | absent (`create.tsx:71`) | JOY-R4-01 |
| A person who has died is treated as having died | Walter / Grandma | must-be | mostly; fails where she is the teller (`AboutYou.tsx:89`, `story.tsx:85`) | JOY-R4-02 |
| The teller of a story about you is named | Walter | must-be | present; the writer is hidden when it differs | JOY-R4-02 |
| After saving, you see what you saved | Alex | must-be | present (`NextStory.tsx:45`) | — |
| Lists end | all | must-be | present (`story.tsx:211`) | — |
| Keep a story off your page, quietly | Walter, Dev | performance | present (`story/[id]/index.tsx:312-333`) | — |
| Invite someone with no account by link | Alex | performance | present (`story/[id]/index.tsx:341-355`) | — |
| "Someone wrote about you" | Walter | attractive | present (`AboutYou.tsx`) | — |
| Memories shown beside the original | Sam, Alex | attractive | present in the list only; unframed elsewhere | JOY-R4-04 |
| No date forced | Alex | performance | present (`OccurredPicker.tsx:60`) | — |

## 12. Not assessed, and why

- E1 for: Search results, the About-you card, a memory card or the Memories list, the memory composer and its END, Keep off my page, `/invite/[token]` and the reader landing after an invite, helper and hand-over offer cards and their Accept, the composer's "Add when it happened". None of these are in the pack (`index.md` 2026-12-12 18:36). All rows above are E0.
- Large-text and dark for any new-feature END: not in the pack.
- Remembered Grandma in the running app: the seed leaves her unmarked.
- UX-Lite, Single Ease Question, one-word descriptions: need E2 hallway sessions.
- How "Grandma wrote about you" actually lands for someone over 65: needs a person (E2).

## 13. Handoffs

- audit-visual-clarity: the T1 END now has two full-width primary buttons, "Write another story about Dad" and "Add your memory" (`src/ui/NextStory.tsx:48-52`, `src/app/story/[id]/index.tsx:135-139`; `default/36-story-just-saved.png`).
- audit-functionality: memories come back from `list_stories`, so they print in a person's book as standalone stories with no "memory of" context (`supabase/migrations/20261212060100_memory_fixes.sql:279-300`; book pages via the same API).
- audit-functionality: the invite message "I wrote down a story for you in Stories" is untrue when a helper on the teller's side who did not write the story sends the link (`src/auth/pendingInvite.ts:16`).
- audit-functionality: Search stops at 20 story results without saying more exist (`supabase/migrations/20261212040100_search_stories.sql:17,41`; `src/app/(tabs)/people.tsx:79-81`).
- audit-functionality: after a "No thanks" to a claim on You, the sender line "said they're not" (`src/app/person/[id]/index.tsx:410`) claims something the person did not say. The fix is in JOY-R4-05; check that the claim is true after it.
- audit-fewest-taps: Home's search button opens `/people` without `?focus=1`, so the field the comment promises is not focused (`src/app/(tabs)/index.tsx:21` vs `src/app/(tabs)/people.tsx:88-103`).
- audit-fewest-taps: for the person a story is about, "Keep off my page" sits below the sharing card and Delete, at the very end of the story screen (`src/app/story/[id]/index.tsx:142-143`; T9).
- audit-activation-loop: the author is not told when someone adds a memory to their story (US-MEMORY-07), so the relatedness edge is UNBUILT (`src/ui/Memories.tsx`; no Home line).
- audit-activation-loop: a reader by share or invite is offered "Add your memory" (`src/app/story/[id]/index.tsx:134-140`) but, by the B7 narrowing, does not see others' memories. Check that the reply edge makes sense for invitees.

## 14. Proposals (E0, unscored)

- "Sam added a memory" as a single named line on the original's card, which goes once read. No count (US-MEMORY-07).
- On a remembered person's page, "Stories Grandma told" as its own quiet filter, so her voice is gathered in one place (US-MEMORIAL-03, US-COMPOSE-03).
- After a memory is added, offer "Read the story again" rather than another composer (US-RESURF-03).
- The About-you card could offer "Add your memory" beside "Read it", so being written about leads straight to adding his side (US-MEMORY-01, US-CONSENT-01).

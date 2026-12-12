# Audit: enjoyability (JOY) — 2026-12-12

- **Date:** 2026-12-12 · **SHA:** 4316cf5 · **Branch:** feat/quality-skills
- **Evidence pack:** `e2e/artifacts/screens/` (`index.md` generated 2026-12-12 00:49 at 4316cf5). default 36 PNGs, dark 36 PNGs, large-text partial (01-05 plus failure shots 90, 91).
- **Highest evidence level reached:** E1 (pack PNGs, baseline test logs). Nothing here claims E2 or E3.
- **Baseline:** all green at 4316cf5 (`check` 20 jest passed; `test:db` 42 pgTAP passed; `e2e:api` 8 passed; `test:e2e` 121 passed, 21 todo). Taken from the orchestrator's baseline logs; no suite was re-run.
- **Coverage:** screens assessed 22 of 36 default PNGs listed in `index.md` (opened: 03, 04, 05, 10, 11, 12, 14, 15, 18, 19, 20, 23, 27, 31-claim-card, 31-welcome, 32, 33, 35, 36, 37, 38, 39); the other 14 were walked from source only. Dark: 36-story-just-saved (the T1 END) checked. Large text: no END screen exists in the partial run. Scenarios assessed 7 of 7 (T1, T11, T3 as "not built", T2 at E0, T5, T6, T10).
- **String inventory:** `.claude/skills/audit-enjoyability/inventory.sh`, 445 lines (kept in the session scratchpad).
- Report only. No app code, tests, migrations or other docs were edited. No database was touched; the simulator was not driven.

## 1. Scorecard rows (section 9 format)

| Gate | Result | Evidence, and the line that failed |
|---|---|---|
| G3 No dark patterns | **Fail** (7 Pass, 3 Fail, 0 Unverified) | Line 6: "Not me" is held in memory and the same offer comes back on Home and You (JOY-01, E1). Line 7: there is no way to close an account (JOY-04). Line 9: "Decline" / unshare "Remove" are ghost text beside filled widening buttons (JOY-02, E1). |

| # | Dimension | Weight | Score 0-4 | Evidence level | The clause that decided it |
|---|---|---|---|---|---|
| D6 | Weekly reason to return that ends | 12 | **1** | E1 (10-home, 11-home-scrolled) | Anchor 1: "a plain list with no reason attached to this week and no marked end". Missing for 2: one reason dated to this week (a question, a resurfaced story) or a list of what is new. |
| D8 | Emotional tone | 6 | **1** | E1 (14-people, 04-ask, 05-ask-sent, 36) | Anchor 1: "people who have died are treated exactly like active users in ways that jar: invitations, 'no account yet'". Missing for 2: Grandma must stop being invited and labelled "No account yet" (JOY-03); the voice elsewhere is already warm and plain. Missing for 3: remembered people marked; no counts as tone. |

UX-Lite, Single Ease Question and one-word descriptions: **Not assessed (needs E2 hallway sessions).**

## 2. Metrics

- **Peak / END scores (-2..+2).** T1 peak +1 / END 0. T11 peak +1 / END 0. T3 not built. T2 peak +1 / END -1 (E0). T5 peak 0 / END 0 (E0 for the END). T6 peak -1 / END -2. T10 peak +1 / END 0. **Budget (every END at +1 or more): 0 of 6 scored ENDs meet it.**
- **Negative emotion words per scenario** (unsure, anxious, guilty, jarred, pushed): T1 1, T11 1, T2 2, T5 2, T6 3, T10 2. **Budget 0 on T1, T2, T5, T6: missed on all four.**
- **Strings outside the tone band: 18.** `src/app/(tabs)/people.tsx:12`, `:27`, `:51`, `:59`; `src/app/person/[id]/index.tsx:37`, `:61`, `:186`, `:190`, `:271`, `:278`; `src/app/person/[id]/give.tsx:26`; `src/app/(auth)/welcome.tsx:56`, `:59`; `src/ui/Waiting.tsx:20`, `:105`; `src/app/(tabs)/you.tsx:32`; `src/app/story/[id]/index.tsx:37`, `:138`, `:223`; `src/app/story/[id]/history.tsx:24`; `src/app/person/[id]/book.tsx:53` (the four "Not available" titles count once each). "Delete forever" (`src/app/story/[id]/index.tsx:77`) is handed to FN, not counted here.
- **Places where a person who has died is treated as active: 5** (budget 0): `src/app/(tabs)/people.tsx:12` ("No account yet"), `src/app/person/[id]/index.tsx:61` (same), `src/app/person/[id]/index.tsx:271` and `src/app/person/[id]/give.tsx:26` ("Give Grandma their profile"), `src/app/ask/[id].tsx:24` ("This is me" offered for June). There is no passed-away state at all (grep below).
- **Numbers where a name would do: 7.** `src/app/(tabs)/people.tsx:27` ("0 stories"), `src/app/(tabs)/you.tsx:32` ("3 you own · 0 you help with"), `src/ui/Waiting.tsx:105` ("1 thing is waiting for you"), `src/ui/Waiting.tsx:23` ("6 stories"), `src/app/(auth)/welcome.tsx:59` ("6 stories so far"), `src/app/story/[id]/index.tsx:216` ("History (1)"), `src/app/person/[id]/book.tsx:96` ("5 stories, in the order they happened"; acceptable in a book, not filed).
- **G3:** 7 Pass, 3 Fail, 0 Unverified, of 10. **Budget 10 Pass: gate fails.**
- **Fixes rejected by the G3 counter-check:** 6 (section 10).
- **D8 = 1 (E1), D6 = 1 (E1).** Both capped at 3 at E0/E1 in any case.
- **UX-Lite:** Not assessed (needs E2 hallway sessions).

## 3. Walkthrough tables

PNG paths are relative to `e2e/artifacts/screens/`. Regions are in the PNG's own pixels (1206 x 2622).

### T1 First story (Alex, new user; Priya's account stands in for the new-user screens)

| Step | Persona | Route | PNG (variant/file#region) | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| 1 Sign in | Alex | /sign-in | E0 (01-sign-in.png not opened) | "Keep the stories of the people you love." (`src/app/(auth)/sign-in.tsx:41`) | warm | visceral | yes: one field, "Email me a code" |
| 2 Name | Alex | /welcome | default/31-welcome.png | "Your name", "Start" (`src/app/(auth)/welcome.tsx:81,89`) | neutral | behavioral | yes |
| 3 Empty Home | Alex | / | default/32-home-empty.png#region=49,860,1160,1440 | "Start with someone you love. Every story here is about another person." (`src/app/(tabs)/index.tsx:34`) | warm | reflective | yes: "Write a story" |
| 4 Composer | Alex | /create | default/27-create-ready.png | "Write down a memory about someone." (`src/app/(tabs)/create.tsx:40`); "Type @ to mention someone" (`src/ui/StoryComposer.tsx:196`) | curious | behavioral | mostly: the @ rule is explained in place (`src/ui/StoryComposer.tsx:224`) |
| 5 END after Save | Alex | /story/[id] | default/36-story-just-saved.png#region=49,390,1160,2085 | "Only the people in this story can see it." (`src/app/story/[id]/index.tsx:164`); buttons Edit, "History (1)", Delete | unsure | reflective | no: nothing says it was saved or what to do next (next step is ACT's) |

### T11 Second story (Alex, populated), both entries

| Step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| 1 Dad's page | Alex | /person/[id] | default/15-person.png#region=49,400,1160,1110 | "Tell a story about Dad" (`src/app/person/[id]/index.tsx:70`), "Write down a story Dad told" (`:75`); identity line "Walter Rivera · No account yet" (`:61`) | warm | reflective | yes; the account-status line is out of band (JOY-10) |
| 2a Composer about Dad | Alex | /create?about | E0 (27-create-ready.png is the Create-tab path, not pre-filled) | "@Dad" pre-filled from the person page (`src/app/(tabs)/create.tsx:34`) | curious | behavioral | yes |
| 2b Composer as Dad (tell-as) | Alex | /create?teller | E0 | "WHO IS TELLING IT?" (`src/ui/StoryComposer.tsx:143`); "In Dad's words." (`src/ui/StoryComposer.tsx:152`) | proud | reflective | yes; Dad's voice is credited plainly |
| 3 Byline Walter would read | Walter | / | default/10-home.png#region=49,1540,1160,1600 | "c. 1962 · Told by Dad" (`src/ui/story.tsx:51`) | warm | reflective | yes; respectful, his name or label is the teller |
| 4 END | Alex | /story/[id] | default/36-story-just-saved.png | same as T1 END | unsure | reflective | no (JOY-05) |

### Restore and delete moments (no T-ID; US-VERSION-04, US-DELETE-01)

| Step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| History | Alex | /story/[id]/history | default/23-history.png | "Every change is kept. Restoring copies an old version forward." (`src/app/story/[id]/history.tsx:34`), "Restore this version" (`:65`) | warm | reflective | yes; restoring feels safe ("every change is kept" truth handed to FN) |
| Delete confirm | Alex | /story/[id] | default/37-delete-confirm.png#region=120,1066,1085,1644 | "Everyone will see that it was deleted." (`src/app/story/[id]/index.tsx:223`) | anxious | reflective | yes, but "everyone" is unnamed (JOY-17) |
| Deleted | Alex | /story/[id] | default/38-story-deleted.png | "This story has been deleted." (`src/app/story/[id]/index.tsx:58`), "Restore" primary | neutral | behavioral | yes: Restore is the primary action, which is the kind default |
| Deleted card in a list | Alex | /person/[id] | default/39-offer-pending.png#region=49,1485,1160,1725 | "This story has been deleted." / "Tap to see history" (`src/ui/story.tsx:63,66`) | neutral | behavioral | yes |

### T3 Add your memory (Sam)

| Step | Persona | Route | PNG | Visible copy | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| — | Sam | — | — | **Not built.** `grep -rnF "Add your memory" src` prints nothing (exit 1); `docs/decisions.md:119` says added memories are not built yet. Nothing filed (ACT owns existence). | — | — | — |

### T2 Invited read (Walter, 71, signed-in reader) — E0, no reader screen in the pack

| Step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| 1 Card on Home | Walter | / | E0 | "Shared with you" (`src/ui/story.tsx:75`), "Told by Alex" byline (`src/ui/story.tsx:51`) | curious | visceral | yes: tap the card |
| 2 Story | Walter | /story/[id] | E0 | "Alex shared this with you. You can read it; only the people in it can change it." (`src/app/story/[id]/index.tsx:138`); one control "Remove from my stories" (`:144`) | jarred | reflective | partly: he can read, and the only action offered is leaving (JOY-07; response options are ACT's) |

### T5 Claim (Walter, offer pending; the pack's new account stands in for him)

| Step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| 1 Claim card | Walter | /welcome | default/31-claim-card.png#region=49,398,1160,1005 | "Alex added you as Walter Rivera" / "6 stories so far. Is that you?" (`src/app/(auth)/welcome.tsx:56,59`) | unsure | visceral | yes: "That's me" / "Not me" |
| 2 "Not me" path | Priya | / then /you | default/32-home-empty.png#region=49,477,1160,643; default/35-you-new.png#region=49,471,1160,847 | "1 thing is waiting for you" (`src/ui/Waiting.tsx:105`); "Alex says Walter Rivera is you" (`src/ui/Waiting.tsx:20`) | pushed | behavioral | yes, but the answer already given is asked again (JOY-01) |
| 3 END after "That's me" | Walter | /welcome then / | E0 (default/31-welcome.png shows the same name step) | "Your name", "Start" (`src/app/(auth)/welcome.tsx:81,89`) | unsure | reflective | no acknowledgement that the page is now his (JOY-09) |

### T6 Grandma June remembered (Alex and Sam)

| Step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| 1 People | Alex | /people | default/14-people.png#region=49,1494,1160,1719 | "June Rivera · No account yet" (`src/app/(tabs)/people.tsx:12`), "2 stories" (`:27`) | jarred | reflective | yes, but she is drawn as a person who has not signed up |
| 2 Her page (owner) | Alex | /person/[id] | E0 (Dad's equivalent: default/18-person-bottom.png#region=49,969,1160,1112) | "Give Grandma their profile" (`src/app/person/[id]/index.tsx:271`) | jarred | reflective | yes, and the offer is wrong for her |
| 3 Story she is in, as Sam | Sam | /story/[id] | default/03-story-coowner-sam.png#region=49,1035,520,1125 | chip "June Rivera" (`src/app/story/[id]/index.tsx:109`) | neutral | behavioral | no: the chip looks like a link and opens an ask (look-vs-do is VC's) |
| 4 Ask | Sam | /ask/[id] | default/04-ask.png#region=49,449,1160,980 | "Let me help" / "This is me" (`src/app/ask/[id].tsx:23,24`), placeholder "I'm his daughter" (`:32`) | pushed | reflective | yes |
| 5 END | Sam | /ask/[id] | default/05-ask-sent.png#region=49,1010,1160,1090 | "Sent. You'll see their answer under You." (`src/app/ask/[id].tsx:36`) | jarred | reflective | yes; the sheet then closes on an 800 ms timer (VC) |

### T10 Monday: catch up, then stop (Alex)

| Step | Persona | Route | PNG | Visible copy (path:line) | Emotion | Norman level | Knows what to do next? |
|---|---|---|---|---|---|---|---|
| 1 Home top | Alex | / | default/10-home.png#region=49,470,1160,1440 | "Memories of the people in your life." (`src/app/(tabs)/index.tsx:15`); "1 thing is waiting for you" (`src/ui/Waiting.tsx:105`) | pushed | visceral | yes |
| 2 Reading | Alex | / | default/10-home.png#region=49,850,1160,1440 | "Dad woke me at five to go fishing..." (seed) | warm | reflective | yes |
| 3 END of list | Alex | / | default/11-home-scrolled.png#region=49,1746,1160,2377 | nothing; the list stops after the last card (`src/ui/story.tsx:114-121`) | unsure | reflective | no marked end, no reason dated to this week (JOY-08) |
| 4 You | Alex | /you | default/12-you-waiting.png | "Sam asks to help look after Grandma" (`src/ui/Waiting.tsx:52`); "3 you own · 0 you help with" (`src/app/(tabs)/you.tsx:32`) | neutral | behavioral | yes |

## 4. Peak-end table

| Scenario | PEAK step | Peak | Peak sentence | END step | End | End sentence | Neg. words | Finding / handoff |
|---|---|---|---|---|---|---|---|---|
| T1 | Empty Home invitation | +1 | "Start with someone you love." names the purpose in warm words. | Story screen after Save (36) | 0 | The story is shown, but nothing says it was saved; the screen leads into "Shared with", an email field, Edit, "History (1)", Delete. | 1 | JOY-05; next step to ACT; Delete/Share prominence to VC |
| T11 | Dad's page | +1 | "Tell a story about Dad" and "Write down a story Dad told" name him; "In Dad's words." credits his voice. | Same story screen | 0 | Same as T1: no "saved to Dad's stories". | 1 | JOY-05 |
| T3 | — | n/a | Not built. | — | n/a | — | 0 | ACT (existence) |
| T2 (E0) | Card on Home | +1 | "Shared with you" plus "Told by Alex" shows who wrote it. | Reader note | -1 | "only the people in it can change it" said to the man it is about; the one control is "Remove from my stories". | 2 | JOY-07; response options to ACT |
| T5 | Claim card | 0 | "Alex added you as Walter Rivera / 6 stories so far. Is that you?" is plain but a database sentence with a count. | First screen after "That's me" | 0 | A generic "Your name / Start" step; nothing says the page is now his. | 2 | JOY-06, JOY-09; "Not me" re-ask JOY-01 |
| T6 | People list | -1 | "June Rivera · No account yet" draws a woman who died in 1999 as someone who has not signed up. | Ask sent | -2 | "Sent. You'll see their answer under You." after asking to claim or help with a dead grandmother as if she might answer; the sheet then vanishes. | 3 | JOY-03; timer to VC |
| T10 | Reading a story | +1 | "Dad woke me at five to go fishing" — real warmth from the content. | Bottom of Home | 0 | The list just stops; no "That's every story for now". | 2 | JOY-08 |

## 5. Person-written-about table

| Check | Where looked | Result |
|---|---|---|
| Walter sees who wrote it | `src/ui/story.tsx:51` "Told by"; `src/app/story/[id]/index.tsx:121` "Added ... by Alex"; reader note `:138` | **Pass** (E1 for bylines in 10-home; E0 for the reader note). |
| Language about Walter is respectful | `src/app/person/[id]/index.tsx:61`; `src/app/(auth)/welcome.tsx:56`; `src/app/person/[id]/give.tsx:26` | **Fail**: "No account yet" as his identity line (JOY-10), "added you as" (JOY-06), "Give Dad their profile" (JOY-16). |
| Grandma marked as remembered | `grep -rniE "memorial|passed|died|remembered|deceased|death" src supabase/migrations` | **Fail**: no output (exit 1). No state exists (JOY-03). |
| Grandma shown as "No account yet" | `src/app/(tabs)/people.tsx:12`, `src/app/person/[id]/index.tsx:61`; default/14-people.png#region=49,1494,1160,1719 | **Fail** (E1). |
| Grandma offered "Give ... their profile" | `src/app/person/[id]/index.tsx:113,271` (rendered for every owned non-self profile) | **Fail** (E0 for Grandma; the same button is E1 on Dad's page, 18-person-bottom). |
| Grandma offered asks/invites (as Sam) | `src/app/story/[id]/index.tsx:115`, `src/app/ask/[id].tsx:23-24`; default/04-ask.png | **Fail** (E1): "This is me" and "Let me help" for June. |
| "0 stories" beside a remembered person | `src/app/(tabs)/people.tsx:27` | Grandma shows "2 stories"; the count pattern itself is JOY-11. |
| Severity raises | | `non-consenting` on JOY-03 (Grandma) and JOY-06 (Walter before he agrees); `over-65-recurring` on JOY-07 (every shared story he opens). |

## 6. Return-pull table (D6)

| Reason to return | Where | Need served | Dated to this week? | End marker? | G3 line it could break | Result |
|---|---|---|---|---|---|---|
| Waiting banner ("1 thing is waiting for you") | `src/ui/Waiting.tsx:99-107`, `src/app/(tabs)/index.tsx:16` | relatedness (someone asked you) | no | n/a | G3.8 tone, G3.6 when it re-asks (JOY-01) | weak; a count, not a name (JOY-12) |
| New stories in Home, "Recently added" | `src/app/(tabs)/index.tsx:11-38` | relatedness | no (no "new since" grouping) | no (JOY-08) | G3.3 met mechanically: "Load more" is manual, no refill (`src/ui/story.tsx:114-121`) | plain list |
| Waiting list on You | `src/ui/Waiting.tsx:71-96`, `src/app/(tabs)/you.tsx:20` | relatedness / autonomy | no | the list is finite | none | ok |
| A person's book | `src/app/person/[id]/book.tsx:88-107` | competence (Dad's book grew) | no | n/a | G3.10 (free: no paywall grep hit) | a good return reason, not surfaced on Home or You |
| Weekly question | absent (US-PROMPT-01 planned) | autonomy | — | — | — | not built; Proposal P1 |

## 7. G3 table (10 lines)

| G3 line | Result | Evidence (file:line, command, PNG) |
|---|---|---|
| 1 No streaks, nothing counts absence | **Pass** | `grep -rniE "streak|in a row|you missed|last seen|since you" src` → no output (exit 1). |
| 2 No popularity numbers on stories | **Pass** | No reaction or popularity number on any story card (`src/ui/story.tsx:56-90`; 10-home). Other counts are D8 findings (JOY-11, -12, -13), per checklist F. |
| 3 Every list ends | **Pass** | `src/ui/story.tsx:114-121`: "Load more" is a button, footer disappears when `hasNextPage` is false; no `onEndReached`. The missing words at the end are D6 (JOY-08). |
| 4 Notifications only per C1 | **Pass** | `grep -rln "expo-notifications\|Notifications\." src package.json` → nothing (exit 1). Nothing is sent. |
| 5 Nothing pre-ticked, invites one at a time | **Pass (watch)** | `src/app/person/[id]/give.tsx:18` `keepMe` defaults to true. This is the recorded decision `docs/decisions.md:131` ("keep me as a manager" on by default); it keeps the giver's existing access rather than widening it, and the recipient sees "Alex stays on to help" before accepting (`src/ui/Waiting.tsx:24`; 35-you-new). Invites go one email at a time (`give.tsx:36-45`). Owner may revisit. |
| 6 Suggestions dismissable and stay dismissed | **Fail** | `src/app/(auth)/welcome.tsx:22,71` skip is component state only; the offer returns on Home and You in the same session (E1: 31-claim-card → 32-home-empty, 35-you-new). JOY-01. |
| 7 Leaving no harder than joining | **Fail** | Sign-out is 2 taps (`src/app/(tabs)/you.tsx:36-46`) and unshare is 1 tap (`src/app/story/[id]/index.tsx:168-172`), but no account closure exists (grep `delete.?account|close.?account` → nothing; US-SELF-07 Planned at `docs/user-stories.md:225`) and no whole-archive export. JOY-04. |
| 8 No guilt, shame, false urgency, death as pressure | **Pass** | `grep -rniE "don't lose|too late|before it|hurry|now!|last chance" src` → nothing; no exclamation marks (`grep -rnE "!['\"\`]|!\s*<" src/app src/ui` → nothing). Mild count pressure is filed as D8 (JOY-12). |
| 9 More private option never visually weaker | **Fail** | `src/ui/Waiting.tsx:61-64` "Let them help" primary vs "Decline" ghost; `src/app/story/[id]/index.tsx:168-172` "Remove" ghost small vs "Share" primary (`:189-193`); kinds at `src/ui/components.tsx:134-135`. E1: 12-you-waiting. JOY-02. |
| 10 No paywall | **Pass** | `grep -rniE "upgrade|premium|paywall|price|purchase" src` → nothing; the book is free (`src/app/person/[id]/book.tsx`; `docs/decisions.md:144`). |

## 8. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| JOY-01 | 4 | G3.6 | T5 / US-CLAIM-06, US-CLAIM-07 | /welcome -> / -> /you | `src/app/(auth)/welcome.tsx:71`, `src/app/(auth)/welcome.tsx:22`, `src/ui/Waiting.tsx:105`, `src/ui/Waiting.tsx:38` | After the new account taps "Not me" on the claim card (31-claim-card, flow line 318), the same offer is shown again twice within the same session: Home says "1 thing is waiting for you" (32-home-empty) and You shows "Alex says Walter Rivera is you" with a filled "That's me" button (35-you-new); the skip lives only in component state (welcome.tsx:22) and never reaches the server. | G3.6: every suggestion can be dismissed and stays dismissed; asking again for a choice already made is a DSA-listed practice. US-CLAIM-06: a handover needs the recipient's consent, and "Not me" is a refusal. | Make "Not me" record the answer: call the existing respondOffer({ offerId, accept: false }) (the same call as "No thanks" in Waiting.tsx:41), then show one plain line, "Got it. We won't ask you about this again." No new server code. (S) | flow: `grep -nF 'setSkipped((s) => [...s, offer.id])' 'src/app/(auth)/welcome.tsx'; then open e2e/artifacts/screens/default/35-you-new.png region 49,471,1160,847 (taken after the flow taps claim-no at e2e/flows/screens.yaml:318)` |
| JOY-02 | 4 | G3.9 | T6 / US-MANAGE-08, US-AUD-03 | /you; /story/[id] | `src/ui/Waiting.tsx:64`, `src/ui/Waiting.tsx:61`, `src/app/story/[id]/index.tsx:171`, `src/app/story/[id]/index.tsx:192`, `src/ui/components.tsx:134` | On Sam's request to help look after Grandma, the wider choice "Let them help" is a filled accent button and the more private choice "Decline" is transparent ghost text (kind="ghost", components.tsx:134 maps ghost to a transparent background); the story Sharing card repeats the pattern, with "Share" filled and "Remove" (unshare) as small ghost text (index.tsx:168-172). | G3.9: where a choice affects privacy, the more private option is never the visually weaker one. Granting management of a non-consenting person's profile (Grandma) and sharing a story are privacy choices. | Give each privacy pair equal weight: render "Decline", "No thanks" and the unshare "Remove" with kind="secondary" at the same size as their partner (or make both partners secondary). Copy unchanged. (S) | grep: `grep -nF 'label="Decline"' 'src/ui/Waiting.tsx'; grep -nB2 'label="Remove"' 'src/app/story/[id]/index.tsx'` |
| JOY-03 | 4 (non-consenting) | D8 | T6 / US-MEMORIAL-01, US-MEMORIAL-03 | /people; /person/[id]; /person/[id]/give; /ask/[id] | `src/app/(tabs)/people.tsx:12`, `src/app/person/[id]/index.tsx:61`, `src/app/person/[id]/index.tsx:271`, `src/app/ask/[id].tsx:24`, `src/app/ask/[id].tsx:32` | No passed-away state exists anywhere in src or supabase/migrations, so Grandma June (died 1999 in the cast) is listed as "June Rivera · No account yet" (14-people), is offered "Give Grandma their profile" to her owner (person/[id]/index.tsx:271), and Sam is offered "This is me" / "Let me help" for her with the placeholder "I'm his daughter" and ends on "Sent. You'll see their answer under You." (04-ask, 05-ask-sent); 5 places treat a remembered person as an active user (budget 0). | D8 anchor 1 is exactly this case ("people who have died are treated exactly like active users in ways that jar: invitations, 'no account yet'"); US-MEMORIAL-01 (MVP, decided 2026-11-25 item 10) and US-MEMORIAL-03: never offered invite-to-claim, never "no account yet", past tense. | Build the owner-only passed-away marker from decision 10 / US-MEMORIAL-01 (server column and RPC, owner-only), then branch copy on it: identity line shows the years or "Remembered" instead of the account status; hide GiveCard and the "This is me" option for that profile; ask placeholder becomes neutral ("I'm family"). No death-as-pressure copy anywhere. (L) | command: `grep -rniE 'memorial\|passed\|died\|remembered\|deceased\|death' src supabase/migrations; grep -nF 'No account yet' 'src/app/(tabs)/people.tsx'` |
| JOY-04 | 4 | G3.7 | T10 / US-SELF-07, US-EXPORT-01 | /you | `src/app/(tabs)/you.tsx:43`, `docs/user-stories.md:225` | Joining takes an email, a code and a name, but there is no way to close an account at all: the only exit on You is "Sign out" (you.tsx:36-46), the grep for any closure path returns nothing, and US-SELF-07 is "Status: Planned"; whole-archive export is also absent (only one person's book). | G3.7: leaving, deleting and exporting take no more steps than joining. | Build US-SELF-07 (closure with a per-profile hand-over choice, decision 6) reachable from You; until it ships, add one honest line under Sign out: "Closing your account isn't built yet." (G4.2 permits saying what is not built). Owner decision on scheduling. (L) | command: `grep -rniE 'delete.?account\|close.?account\|deleteAccount\|delete_account' src supabase/migrations; grep -nF 'Yes, sign out' 'src/app/(tabs)/you.tsx'` |
| JOY-05 | 3 | D8 | T1, T11 / US-COMPOSE-01, US-AUD-01 | /story/[id] | `src/app/(tabs)/create.tsx:51`, `src/app/story/[id]/index.tsx:126`, `src/app/story/[id]/index.tsx:213` | Right after "Save story", the first screen (36-story-just-saved) carries no word that anything was saved or kept: below the story it shows an email field, a disabled "Share", "Edit", "History (1)" and a red "Delete"; the only audience cue is the generic "Only the people in this story can see it." END score 0 (neutral utility page). | Peak-end rule (checklist C): the END of T1 must reach +1 or more, acknowledging the act and naming the person; an END with no acknowledgement on T1 is severity 3 (SKILL.md step 5). | Push with a flag (router.push({ pathname: '/story/[id]', params: { id, saved: '1' } })) and, when set, show one line above the story: "Saved to Dad's stories." (the first mentioned person's name as the viewer calls them). No counts, no confetti, no timer. (S) | screenshot: `grep -nF 'router.push(`/story/${id}`);' 'src/app/(tabs)/create.tsx'; open e2e/artifacts/screens/default/36-story-just-saved.png region 49,390,1160,2085` |
| JOY-06 | 3 (non-consenting) | D8 | T5 / US-CLAIM-07, US-CLAIM-11 | /welcome; /you | `src/app/(auth)/welcome.tsx:59`, `src/app/(auth)/welcome.tsx:56`, `src/ui/Waiting.tsx:20`, `src/ui/Waiting.tsx:23` | The first thing Walter (71) reads is database phrasing plus a count: "Alex added you as Walter Rivera" / "6 stories so far. Is that you?" (31-claim-card), and under You "Alex says Walter Rivera is you" / "6 stories · Alex stays on to help" (35-you-new); nothing says these are memories his family kept about him. | D8 anchor 3 (warm, plain and specific; names, not numbers); checklist concrete check 5 (claim card warm enough for a 71-year-old); a person written about without consent is spoken to respectfully (SKILL.md step 6). | Copy only: title "Alex has been keeping stories about Walter Rivera"; line "Is that you?"; drop the story count on both cards (welcome.tsx:59, Waiting.tsx:23). Keep "Alex stays on to help". (S) | grep: `grep -nF 'so far. Is that you?' 'src/app/(auth)/welcome.tsx'; grep -nF 'says ${offer.profileName} is you' 'src/ui/Waiting.tsx'` |
| JOY-07 | 3 (over-65-recurring) | D8 | T2 / US-AUD-04, US-HOME-07 | /story/[id] | `src/app/story/[id]/index.tsx:138`, `src/app/story/[id]/index.tsx:144` | When Alex shares a story about Dad with Walter's account, the reader card tells Walter "only the people in it can change it" although he is the person it is about, and its one control is "Remove from my stories"; this card shows on every shared story he opens (E0: no reader screen in the pack). | D8 anchor 3 and SKILL.md step 6: language about the subject is respectful and does not exclude him; the reader note should welcome, not lead with limits and leaving. | Copy only: "Alex shared this with you to read." as the body; move the limits to the hint line "Only the people who look after those in it can change it."; keep the control, renamed "Hide from my stories" only if functionality confirms it is a hide (handoff). (S) | grep: `grep -nF 'You can read it; only the people in it can change it.' 'src/app/story/[id]/index.tsx'` |
| JOY-08 | 2 | D6 | T10 / US-HOME-03, US-PROMPT-01 | /; /person/[id] | `src/ui/story.tsx:114`, `src/app/(tabs)/index.tsx:26` | Home is a plain list sorted by "Recently added"; when the last page is loaded the footer simply disappears (story.tsx:114-121) and the list stops after "No more training wheels" with blank space (11-home-scrolled); there is no reason dated to this week and no words marking the end. | D6 anchor 2-3: one reason dated to this week and a marked end ("That's everything new"); G3.3 is met mechanically but D6 asks for the end in words; T10 END must reach +1. | In StoryList, when !hasNextPage and the list is not empty, render one muted line "That's every story for now."; the weekly question (US-PROMPT-01) stays a Proposal. No counts, no reminders, no refill. (S) | screenshot: `grep -nF 'hasNextPage ? (' 'src/ui/story.tsx'; open e2e/artifacts/screens/default/11-home-scrolled.png region 49,1746,1160,2377` |
| JOY-09 | 2 | D8 | T5 / US-CLAIM-11, US-CLAIM-07 | /welcome -> /; /you | `src/ui/Waiting.tsx:38`, `src/app/(auth)/welcome.tsx:28` | After Walter taps "That's me" the next screens are the generic "Welcome" / "Your name" / "Start" step and then Home; accepting from You just removes the card (Waiting.tsx:38-39 has no success state). Nothing says the profile is now his or names Alex's stories about him (E0: no post-claim screen in the pack; 31-welcome shows the same name step without a claim). | Peak-end: the END of T5 (first screen after "That's me") should reach +1 by acknowledging the act; US-CLAIM-11 (review what was written about me when I arrive). | After a successful claim, route to the claimed person page with one line: "This is your page now, Walter. Alex stays on to help." (the second sentence only when keepSender is true). No count of stories. (M) | grep: `grep -nF "\"That's me\" : 'Accept'" 'src/ui/Waiting.tsx'; sed -n 28,40p 'src/app/(auth)/welcome.tsx'` |
| JOY-10 | 2 | D8 | T11 / US-GHOST-01, US-MEMORIAL-03 | /people; /person/[id] | `src/app/person/[id]/index.tsx:61`, `src/app/(tabs)/people.tsx:12` | The identity line under every person's name is their account status: Dad's page opens "Walter Rivera · No account yet" (15-person) and every People row for a living ghost repeats it (14-people), so the second thing Alex reads about Dad is a sign-up state. | Tone band (checklist A): system-speak ("No account yet", "Has an account") is out of band; D8 anchor 3 (warm, plain and specific). | Drop the account status from the identity line on both screens; keep it only inside "Who looks after this profile" where it is relevant. The name and the note ("Grew up by the river...") carry the line. (S) | grep: `grep -nF 'Has an account' 'src/app/person/[id]/index.tsx'; grep -nF 'No account yet' 'src/app/(tabs)/people.tsx'` |
| JOY-11 | 2 | D8 | T1, T10 / US-REACT-02 | /people | `src/app/(tabs)/people.tsx:27` | Each People row ends in a right-aligned tally ("5 stories", "2 stories", "1 story"); a new account sees "0 stories" beside its own name (33-people-empty), a shortfall count where nothing needs saying. | Checklist A guilt/shortfall class ("0 stories") and G3.2 spirit (names, not numbers), filed as D8 per checklist F. | Remove the per-person tally from PersonRow; if a second line is wanted, show the title of the most recent story the viewer can read. Never "0". (S) | grep: `grep -nF "profile.storyCount === 1 ? 'story' : 'stories'" 'src/app/(tabs)/people.tsx'` |
| JOY-12 | 2 | D8 | T10 / US-HOME-03, US-MANAGE-08 | / | `src/ui/Waiting.tsx:105` | Home opens with "1 thing is waiting for you" above every story (10-home); it names no person, and the same wording greets a brand-new account whose only "thing" is an offer it has already answered "Not me" to (32-home-empty). | Checklist A guilt/shortfall class ("n things are waiting for you"); G3.8 spirit (no pressure); D8 anchor 3 (specific, names not numbers). | Say who and what: for one item reuse its card title ("Sam asks to help look after Grandma"); for more, list the names ("Sam and Priya asked you something"). No number. (S) | grep: `grep -nF 'things are waiting for you' 'src/ui/Waiting.tsx'` |
| JOY-13 | 2 | D8 | T10 / US-MANAGE-06 | /you | `src/app/(tabs)/you.tsx:32` | "People you look after" is answered with two tallies, "3 you own · 0 you help with" (12-you-waiting) and "0 you own · 0 you help with" for a new account (35-you-new); the people are never named and "own" is used about family. | Checklist concrete check 4 (counts used as tone, you.tsx:31-33); D8 anchor 3 (names, not numbers). | List the names instead: "Dad, Grandma and Uncle Ray" and, only when non-empty, "You help with Grandma". Hide the card when both lists are empty. (S) | grep: `grep -nF 'you help with' 'src/app/(tabs)/you.tsx'` |
| JOY-14 | 2 | D8 | T11 / US-MANAGE-06 | /person/[id]; /people | `src/app/person/[id]/index.tsx:186`, `src/app/person/[id]/index.tsx:190`, `src/app/(tabs)/people.tsx:51` | Dad's page describes the people who care for him as a permissions table, "Owner: You" / "Manager: Sam" with "Make owner" and "Remove" (18-person-bottom), and People groups family under "PROFILES YOU OWN" (people.tsx:51). | Tone band: system-speak (Owner, Manager) is out of band (checklist A); D8 anchor 3. The heading "Who looks after this profile" already has the right voice. | Reword to the heading's own voice: "You look after Dad's page" / "Sam helps"; People section "People you look after" / "People you help with". Role names stay in confirmation dialogs where precision matters. Naming consistency across screens goes to VC. (S) | grep: `grep -nE '>(Owner\|Manager): ' 'src/app/person/[id]/index.tsx'; grep -nF 'Profiles you own' 'src/app/(tabs)/people.tsx'` |
| JOY-15 | 2 | D8 | T2 / US-AUD-04 | /story/[id]; /person/[id]; /story/[id]/history; /person/[id]/book | `src/app/story/[id]/index.tsx:37`, `src/app/person/[id]/index.tsx:37`, `src/app/story/[id]/history.tsx:24`, `src/app/person/[id]/book.tsx:53` | Four screens share one dead end titled "Not available" whose body is the raw server sentence (e.g. "This story isn't available.") or "Try again.", with no way forward; Walter following a link to a story that was unshared meets a store-shelf phrase. | Checklist concrete check 8 and tone band ("Not available" is system-speak; errors should not blame and should offer a next step); D8 anchor 3. | One shared helper: title "We can't open this", body unchanged, plus a "Back" button (router.back()). Whether each error state exists and is correct stays with FN. (S) | grep: `grep -rnF 'title="Not available"' src/app` |
| JOY-16 | 2 | D8 | T5 / US-CLAIM-01, US-CLAIM-06 | /person/[id]/give | `src/app/person/[id]/give.tsx:26`, `src/app/person/[id]/give.tsx:32`, `src/app/person/[id]/index.tsx:271` | The moment Alex hands Dad his own stories is titled "Give Dad their profile" with a choice "Dad themselves" / "Someone else" (20-give): a generic template with a system noun and an impersonal pronoun about a named father. | Tone band: respectful and specific about the person written about (checklist A, D row "language about Walter is respectful"); D8 anchor 3. | Copy that needs no pronoun: title "Invite Dad"; options "Dad" / "Someone to look after Dad"; button on Dad's page "Invite Dad to these stories". Label drift across give/offer/claim screens goes to VC. (S) | grep: `grep -nF 'their profile' 'src/app/person/[id]/give.tsx' 'src/app/person/[id]/index.tsx'` |
| JOY-17 | 2 | D8 | T11 / US-DELETE-01 | /story/[id] | `src/app/story/[id]/index.tsx:223` | Deleting a shared memory warns "Everyone will see that it was deleted. Owners and managers of the people in it can restore it from history." (37-delete-confirm): an anonymous "everyone", a hint of exposure, and role words, instead of naming who is affected and that it can come back. | Checklist A harsh-deletion class (say who is affected without scolding, gentler true sentence where one exists); checklist B restore/delete moments (US-DELETE-01). | Name the people and lead with recoverability: "Dad's page will show that this story was taken down. You, or anyone who looks after the people in it, can bring it back from History." (truth of the sentence checked by FN). (S) | grep: `grep -nF 'Everyone will see that it was deleted.' 'src/app/story/[id]/index.tsx'` |
| JOY-18 | 1 | D8 | T5 / US-CLAIM-01 | /person/[id] | `src/app/person/[id]/index.tsx:278` | After Send on the give sheet, the only acknowledgement is a card below the story list whose heading is a raw email address, "Offered to priya-default-1797064345@e2e.local", then "As Dad · waiting for them to accept" (39-offer-pending). | Peak-end (checklist C): the END after Send should name the person and what just happened (+1). | Lead with the person: heading "Offered to Dad", line "Sent to <email>". Whether "waiting for them to accept" is true goes to FN. (S) | grep: `grep -nF 'Offered to {offer.email}' 'src/app/person/[id]/index.tsx'` |

```json
[
  {
    "id": "JOY-01",
    "skill": "audit-enjoyability",
    "severity": 4,
    "severity_raise": "none",
    "gate_or_dimension": "G3.6",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-CLAIM-06",
      "US-CLAIM-07"
    ],
    "route": "/welcome -> / -> /you",
    "state": "new-user",
    "files": [
      "src/app/(auth)/welcome.tsx:71",
      "src/app/(auth)/welcome.tsx:22",
      "src/ui/Waiting.tsx:105",
      "src/ui/Waiting.tsx:38"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/31-claim-card.png#region=49,398,1160,1005",
        "e2e/artifacts/screens/default/32-home-empty.png#region=49,477,1160,643",
        "e2e/artifacts/screens/default/35-you-new.png#region=49,471,1160,847"
      ],
      "flow_steps": [
        "e2e/flows/screens.yaml:316-350"
      ],
      "command": "grep -nF 'setSkipped((s) => [...s, offer.id])' 'src/app/(auth)/welcome.tsx'",
      "output_excerpt": "71:          <Button testID=\"claim-no\" kind=\"ghost\" label=\"Not me\" onPress={() => setSkipped((s) => [...s, offer.id])} />",
      "quoted_text": "setSkipped((s) => [...s, offer.id])"
    },
    "observed": "After the new account taps \"Not me\" on the claim card (31-claim-card, flow line 318), the same offer is shown again twice within the same session: Home says \"1 thing is waiting for you\" (32-home-empty) and You shows \"Alex says Walter Rivera is you\" with a filled \"That's me\" button (35-you-new); the skip lives only in component state (welcome.tsx:22) and never reaches the server.",
    "expected": "G3.6: every suggestion can be dismissed and stays dismissed; asking again for a choice already made is a DSA-listed practice. US-CLAIM-06: a handover needs the recipient's consent, and \"Not me\" is a refusal.",
    "fix": "Make \"Not me\" record the answer: call the existing respondOffer({ offerId, accept: false }) (the same call as \"No thanks\" in Waiting.tsx:41), then show one plain line, \"Got it. We won't ask you about this again.\" No new server code.",
    "fix_size": "S",
    "verify": {
      "method": "flow",
      "how": "grep -nF 'setSkipped((s) => [...s, offer.id])' 'src/app/(auth)/welcome.tsx'; then open e2e/artifacts/screens/default/35-you-new.png region 49,471,1160,847 (taken after the flow taps claim-no at e2e/flows/screens.yaml:318)",
      "confirms_if": "line 71 is printed and the PNG shows the 'Alex says Walter Rivera is you' card with a That's me button",
      "fixed_if": "the grep prints nothing, claim-no calls respondOffer with accept false, and a regenerated 35-you-new.png shows no Waiting card"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Priya",
      "emotion_word": "pushed",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-02",
    "skill": "audit-enjoyability",
    "severity": 4,
    "severity_raise": "none",
    "gate_or_dimension": "G3.9",
    "scenario": [
      "T6"
    ],
    "user_story": [
      "US-MANAGE-08",
      "US-AUD-03"
    ],
    "route": "/you; /story/[id]",
    "state": "populated",
    "files": [
      "src/ui/Waiting.tsx:64",
      "src/ui/Waiting.tsx:61",
      "src/app/story/[id]/index.tsx:171",
      "src/app/story/[id]/index.tsx:192",
      "src/ui/components.tsx:134"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/12-you-waiting.png#region=49,471,1160,859"
      ],
      "command": "grep -nE 'label=\"Decline\"|label=\\{request.kind' src/ui/Waiting.tsx",
      "output_excerpt": "64:        <Button small kind=\"ghost\" label=\"Decline\" ...",
      "quoted_text": "label=\"Decline\""
    },
    "observed": "On Sam's request to help look after Grandma, the wider choice \"Let them help\" is a filled accent button and the more private choice \"Decline\" is transparent ghost text (kind=\"ghost\", components.tsx:134 maps ghost to a transparent background); the story Sharing card repeats the pattern, with \"Share\" filled and \"Remove\" (unshare) as small ghost text (index.tsx:168-172).",
    "expected": "G3.9: where a choice affects privacy, the more private option is never the visually weaker one. Granting management of a non-consenting person's profile (Grandma) and sharing a story are privacy choices.",
    "fix": "Give each privacy pair equal weight: render \"Decline\", \"No thanks\" and the unshare \"Remove\" with kind=\"secondary\" at the same size as their partner (or make both partners secondary). Copy unchanged.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'label=\"Decline\"' 'src/ui/Waiting.tsx'; grep -nB2 'label=\"Remove\"' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "both printed lines show kind=\"ghost\" while their partners (Waiting.tsx:61, index.tsx:192) have no kind (primary)",
      "fixed_if": "the narrower choice uses the same kind and size as the wider one"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Alex",
      "emotion_word": "pushed",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-03",
    "skill": "audit-enjoyability",
    "severity": 4,
    "severity_raise": "non-consenting",
    "gate_or_dimension": "D8",
    "scenario": [
      "T6"
    ],
    "user_story": [
      "US-MEMORIAL-01",
      "US-MEMORIAL-03"
    ],
    "route": "/people; /person/[id]; /person/[id]/give; /ask/[id]",
    "state": "populated",
    "files": [
      "src/app/(tabs)/people.tsx:12",
      "src/app/person/[id]/index.tsx:61",
      "src/app/person/[id]/index.tsx:271",
      "src/app/ask/[id].tsx:24",
      "src/app/ask/[id].tsx:32"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/14-people.png#region=49,1494,1160,1719",
        "e2e/artifacts/screens/default/04-ask.png#region=49,449,1160,980",
        "e2e/artifacts/screens/default/05-ask-sent.png#region=49,449,1160,1090"
      ],
      "command": "grep -rniE 'memorial|passed|died|remembered|deceased|death' src supabase/migrations",
      "output_excerpt": "(no output, exit 1)",
      "quoted_text": "No account yet"
    },
    "observed": "No passed-away state exists anywhere in src or supabase/migrations, so Grandma June (died 1999 in the cast) is listed as \"June Rivera · No account yet\" (14-people), is offered \"Give Grandma their profile\" to her owner (person/[id]/index.tsx:271), and Sam is offered \"This is me\" / \"Let me help\" for her with the placeholder \"I'm his daughter\" and ends on \"Sent. You'll see their answer under You.\" (04-ask, 05-ask-sent); 5 places treat a remembered person as an active user (budget 0).",
    "expected": "D8 anchor 1 is exactly this case (\"people who have died are treated exactly like active users in ways that jar: invitations, 'no account yet'\"); US-MEMORIAL-01 (MVP, decided 2026-11-25 item 10) and US-MEMORIAL-03: never offered invite-to-claim, never \"no account yet\", past tense.",
    "fix": "Build the owner-only passed-away marker from decision 10 / US-MEMORIAL-01 (server column and RPC, owner-only), then branch copy on it: identity line shows the years or \"Remembered\" instead of the account status; hide GiveCard and the \"This is me\" option for that profile; ask placeholder becomes neutral (\"I'm family\"). No death-as-pressure copy anywhere.",
    "fix_size": "L",
    "verify": {
      "method": "command",
      "how": "grep -rniE 'memorial|passed|died|remembered|deceased|death' src supabase/migrations; grep -nF 'No account yet' 'src/app/(tabs)/people.tsx'",
      "confirms_if": "the first command prints nothing and the second prints line 12",
      "fixed_if": "the first command prints a passed-away field used by people.tsx, person/[id]/index.tsx and ask/[id].tsx, and a remembered profile no longer renders 'No account yet', the give button or 'This is me'"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "peak",
      "persona": "Grandma June",
      "emotion_word": "jarred",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-04",
    "skill": "audit-enjoyability",
    "severity": 4,
    "severity_raise": "none",
    "gate_or_dimension": "G3.7",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-SELF-07",
      "US-EXPORT-01"
    ],
    "route": "/you",
    "state": "populated",
    "files": [
      "src/app/(tabs)/you.tsx:43",
      "docs/user-stories.md:225"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/12-you-waiting.png#region=49,1668,1160,1810"
      ],
      "command": "grep -rniE 'delete.?account|close.?account|deleteAccount|delete_account' src supabase/migrations",
      "output_excerpt": "(no output, exit 1)",
      "quoted_text": "Yes, sign out"
    },
    "observed": "Joining takes an email, a code and a name, but there is no way to close an account at all: the only exit on You is \"Sign out\" (you.tsx:36-46), the grep for any closure path returns nothing, and US-SELF-07 is \"Status: Planned\"; whole-archive export is also absent (only one person's book).",
    "expected": "G3.7: leaving, deleting and exporting take no more steps than joining.",
    "fix": "Build US-SELF-07 (closure with a per-profile hand-over choice, decision 6) reachable from You; until it ships, add one honest line under Sign out: \"Closing your account isn't built yet.\" (G4.2 permits saying what is not built). Owner decision on scheduling.",
    "fix_size": "L",
    "verify": {
      "method": "command",
      "how": "grep -rniE 'delete.?account|close.?account|deleteAccount|delete_account' src supabase/migrations; grep -nF 'Yes, sign out' 'src/app/(tabs)/you.tsx'",
      "confirms_if": "the first prints nothing and the second prints line 43 (the only exit control)",
      "fixed_if": "the first prints a closure RPC and a You-tab control that reaches it"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Alex",
      "emotion_word": "unsure",
      "fix_g3_check": "pass",
      "owner_decision": true
    }
  },
  {
    "id": "JOY-05",
    "skill": "audit-enjoyability",
    "severity": 3,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T1",
      "T11"
    ],
    "user_story": [
      "US-COMPOSE-01",
      "US-AUD-01"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/(tabs)/create.tsx:51",
      "src/app/story/[id]/index.tsx:126",
      "src/app/story/[id]/index.tsx:213"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/36-story-just-saved.png#region=49,390,1160,2085"
      ],
      "command": "grep -nF 'router.push(`/story/${id}`);' 'src/app/(tabs)/create.tsx'",
      "output_excerpt": "51:          router.push(`/story/${id}`);",
      "quoted_text": "router.push(`/story/${id}`);"
    },
    "observed": "Right after \"Save story\", the first screen (36-story-just-saved) carries no word that anything was saved or kept: below the story it shows an email field, a disabled \"Share\", \"Edit\", \"History (1)\" and a red \"Delete\"; the only audience cue is the generic \"Only the people in this story can see it.\" END score 0 (neutral utility page).",
    "expected": "Peak-end rule (checklist C): the END of T1 must reach +1 or more, acknowledging the act and naming the person; an END with no acknowledgement on T1 is severity 3 (SKILL.md step 5).",
    "fix": "Push with a flag (router.push({ pathname: '/story/[id]', params: { id, saved: '1' } })) and, when set, show one line above the story: \"Saved to Dad's stories.\" (the first mentioned person's name as the viewer calls them). No counts, no confetti, no timer.",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": "grep -nF 'router.push(`/story/${id}`);' 'src/app/(tabs)/create.tsx'; open e2e/artifacts/screens/default/36-story-just-saved.png region 49,390,1160,2085",
      "confirms_if": "line 51 prints and the PNG has no sentence acknowledging the save",
      "fixed_if": "create.tsx passes a saved flag and a regenerated 36-story-just-saved.png shows a line like 'Saved to Dad's stories.' above the story"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "end",
      "persona": "Alex",
      "emotion_word": "neutral",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-06",
    "skill": "audit-enjoyability",
    "severity": 3,
    "severity_raise": "non-consenting",
    "gate_or_dimension": "D8",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-CLAIM-07",
      "US-CLAIM-11"
    ],
    "route": "/welcome; /you",
    "state": "new-user",
    "files": [
      "src/app/(auth)/welcome.tsx:59",
      "src/app/(auth)/welcome.tsx:56",
      "src/ui/Waiting.tsx:20",
      "src/ui/Waiting.tsx:23"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/31-claim-card.png#region=49,398,1160,673",
        "e2e/artifacts/screens/default/35-you-new.png#region=49,471,1160,670"
      ],
      "command": "grep -nF 'so far. Is that you?' 'src/app/(auth)/welcome.tsx'",
      "output_excerpt": "59:            {offer.storyCount} {offer.storyCount === 1 ? 'story' : 'stories'} so far. Is that you?",
      "quoted_text": "so far. Is that you?"
    },
    "observed": "The first thing Walter (71) reads is database phrasing plus a count: \"Alex added you as Walter Rivera\" / \"6 stories so far. Is that you?\" (31-claim-card), and under You \"Alex says Walter Rivera is you\" / \"6 stories · Alex stays on to help\" (35-you-new); nothing says these are memories his family kept about him.",
    "expected": "D8 anchor 3 (warm, plain and specific; names, not numbers); checklist concrete check 5 (claim card warm enough for a 71-year-old); a person written about without consent is spoken to respectfully (SKILL.md step 6).",
    "fix": "Copy only: title \"Alex has been keeping stories about Walter Rivera\"; line \"Is that you?\"; drop the story count on both cards (welcome.tsx:59, Waiting.tsx:23). Keep \"Alex stays on to help\".",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'so far. Is that you?' 'src/app/(auth)/welcome.tsx'; grep -nF 'says ${offer.profileName} is you' 'src/ui/Waiting.tsx'",
      "confirms_if": "both lines print",
      "fixed_if": "neither prints and the replacement 'has been keeping stories about' prints in welcome.tsx"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "peak",
      "persona": "Walter",
      "emotion_word": "unsure",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-07",
    "skill": "audit-enjoyability",
    "severity": 3,
    "severity_raise": "over-65-recurring",
    "gate_or_dimension": "D8",
    "scenario": [
      "T2"
    ],
    "user_story": [
      "US-AUD-04",
      "US-HOME-07"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:138",
      "src/app/story/[id]/index.tsx:144"
    ],
    "evidence": {
      "level": "E0",
      "command": "grep -nF 'You can read it; only the people in it can change it.' 'src/app/story/[id]/index.tsx'",
      "output_excerpt": "138:        {story.createdByName ?? 'Someone'} shared this with you. You can read it; only the people in it can change it.",
      "quoted_text": "You can read it; only the people in it can change it."
    },
    "observed": "When Alex shares a story about Dad with Walter's account, the reader card tells Walter \"only the people in it can change it\" although he is the person it is about, and its one control is \"Remove from my stories\"; this card shows on every shared story he opens (E0: no reader screen in the pack).",
    "expected": "D8 anchor 3 and SKILL.md step 6: language about the subject is respectful and does not exclude him; the reader note should welcome, not lead with limits and leaving.",
    "fix": "Copy only: \"Alex shared this with you to read.\" as the body; move the limits to the hint line \"Only the people who look after those in it can change it.\"; keep the control, renamed \"Hide from my stories\" only if functionality confirms it is a hide (handoff).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'You can read it; only the people in it can change it.' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "line 138 prints",
      "fixed_if": "no line prints, or the replacement 'shared this with you to read' prints"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "end",
      "persona": "Walter",
      "emotion_word": "jarred",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-08",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D6",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-HOME-03",
      "US-PROMPT-01"
    ],
    "route": "/; /person/[id]",
    "state": "populated",
    "files": [
      "src/ui/story.tsx:114",
      "src/app/(tabs)/index.tsx:26"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/11-home-scrolled.png#region=49,1746,1160,2377"
      ],
      "command": "grep -rniE \"everything new|that's everything|question of the week|this week\" src",
      "output_excerpt": "(no output, exit 1)",
      "quoted_text": "hasNextPage ? ("
    },
    "observed": "Home is a plain list sorted by \"Recently added\"; when the last page is loaded the footer simply disappears (story.tsx:114-121) and the list stops after \"No more training wheels\" with blank space (11-home-scrolled); there is no reason dated to this week and no words marking the end.",
    "expected": "D6 anchor 2-3: one reason dated to this week and a marked end (\"That's everything new\"); G3.3 is met mechanically but D6 asks for the end in words; T10 END must reach +1.",
    "fix": "In StoryList, when !hasNextPage and the list is not empty, render one muted line \"That's every story for now.\"; the weekly question (US-PROMPT-01) stays a Proposal. No counts, no reminders, no refill.",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": "grep -nF 'hasNextPage ? (' 'src/ui/story.tsx'; open e2e/artifacts/screens/default/11-home-scrolled.png region 49,1746,1160,2377",
      "confirms_if": "line 114 prints with no else branch and the PNG shows the list ending with no closing words",
      "fixed_if": "StoryList renders an end line when hasNextPage is false and a regenerated 11-home-scrolled.png shows it"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "end",
      "persona": "Alex",
      "emotion_word": "unsure",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-09",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-CLAIM-11",
      "US-CLAIM-07"
    ],
    "route": "/welcome -> /; /you",
    "state": "new-user",
    "files": [
      "src/ui/Waiting.tsx:38",
      "src/app/(auth)/welcome.tsx:28"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/31-welcome.png"
      ],
      "command": "grep -nF \"\\\"That's me\\\" : 'Accept'\" 'src/ui/Waiting.tsx'",
      "output_excerpt": "38:          label={offer.kind === 'claim' ? \"That's me\" : 'Accept'}",
      "quoted_text": "\"That's me\" : 'Accept'"
    },
    "observed": "After Walter taps \"That's me\" the next screens are the generic \"Welcome\" / \"Your name\" / \"Start\" step and then Home; accepting from You just removes the card (Waiting.tsx:38-39 has no success state). Nothing says the profile is now his or names Alex's stories about him (E0: no post-claim screen in the pack; 31-welcome shows the same name step without a claim).",
    "expected": "Peak-end: the END of T5 (first screen after \"That's me\") should reach +1 by acknowledging the act; US-CLAIM-11 (review what was written about me when I arrive).",
    "fix": "After a successful claim, route to the claimed person page with one line: \"This is your page now, Walter. Alex stays on to help.\" (the second sentence only when keepSender is true). No count of stories.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"\\\"That's me\\\" : 'Accept'\" 'src/ui/Waiting.tsx'; sed -n 28,40p 'src/app/(auth)/welcome.tsx'",
      "confirms_if": "the accept handler has no success copy or navigation and finish() only sets query data",
      "fixed_if": "a successful claim navigates to the claimed profile and renders an acknowledgement line"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "end",
      "persona": "Walter",
      "emotion_word": "unsure",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-10",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T11"
    ],
    "user_story": [
      "US-GHOST-01",
      "US-MEMORIAL-03"
    ],
    "route": "/people; /person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:61",
      "src/app/(tabs)/people.tsx:12"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/15-person.png#region=49,525,720,590",
        "e2e/artifacts/screens/default/14-people.png#region=49,1244,1160,1469"
      ],
      "command": "grep -nF 'Has an account' 'src/app/person/[id]/index.tsx'",
      "output_excerpt": "61:          {[heading !== profile.name ? profile.name : null, profile.isGhost ? 'No account yet' : 'Has an account']",
      "quoted_text": "Has an account"
    },
    "observed": "The identity line under every person's name is their account status: Dad's page opens \"Walter Rivera · No account yet\" (15-person) and every People row for a living ghost repeats it (14-people), so the second thing Alex reads about Dad is a sign-up state.",
    "expected": "Tone band (checklist A): system-speak (\"No account yet\", \"Has an account\") is out of band; D8 anchor 3 (warm, plain and specific).",
    "fix": "Drop the account status from the identity line on both screens; keep it only inside \"Who looks after this profile\" where it is relevant. The name and the note (\"Grew up by the river...\") carry the line.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'Has an account' 'src/app/person/[id]/index.tsx'; grep -nF 'No account yet' 'src/app/(tabs)/people.tsx'",
      "confirms_if": "both lines print",
      "fixed_if": "neither prints in the identity-line expressions"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Alex",
      "emotion_word": "neutral",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-11",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T1",
      "T10"
    ],
    "user_story": [
      "US-REACT-02"
    ],
    "route": "/people",
    "state": "new-user",
    "files": [
      "src/app/(tabs)/people.tsx:27"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/33-people-empty.png#region=49,994,1160,1219",
        "e2e/artifacts/screens/default/14-people.png#region=900,1000,1160,1950"
      ],
      "command": "grep -nF \"profile.storyCount === 1 ? 'story' : 'stories'\" 'src/app/(tabs)/people.tsx'",
      "output_excerpt": "27:          {profile.storyCount} {profile.storyCount === 1 ? 'story' : 'stories'}",
      "quoted_text": "profile.storyCount === 1 ? 'story' : 'stories'"
    },
    "observed": "Each People row ends in a right-aligned tally (\"5 stories\", \"2 stories\", \"1 story\"); a new account sees \"0 stories\" beside its own name (33-people-empty), a shortfall count where nothing needs saying.",
    "expected": "Checklist A guilt/shortfall class (\"0 stories\") and G3.2 spirit (names, not numbers), filed as D8 per checklist F.",
    "fix": "Remove the per-person tally from PersonRow; if a second line is wanted, show the title of the most recent story the viewer can read. Never \"0\".",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF \"profile.storyCount === 1 ? 'story' : 'stories'\" 'src/app/(tabs)/people.tsx'",
      "confirms_if": "line 27 prints",
      "fixed_if": "no line prints"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Priya",
      "emotion_word": "guilty",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-12",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-HOME-03",
      "US-MANAGE-08"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "src/ui/Waiting.tsx:105"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=49,477,1160,643",
        "e2e/artifacts/screens/default/32-home-empty.png#region=49,477,1160,643"
      ],
      "command": "grep -nF 'things are waiting for you' 'src/ui/Waiting.tsx'",
      "output_excerpt": "105:      <Text variant=\"heading\">{n === 1 ? '1 thing is waiting for you' : `${n} things are waiting for you`}</Text>",
      "quoted_text": "things are waiting for you"
    },
    "observed": "Home opens with \"1 thing is waiting for you\" above every story (10-home); it names no person, and the same wording greets a brand-new account whose only \"thing\" is an offer it has already answered \"Not me\" to (32-home-empty).",
    "expected": "Checklist A guilt/shortfall class (\"n things are waiting for you\"); G3.8 spirit (no pressure); D8 anchor 3 (specific, names not numbers).",
    "fix": "Say who and what: for one item reuse its card title (\"Sam asks to help look after Grandma\"); for more, list the names (\"Sam and Priya asked you something\"). No number.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'things are waiting for you' 'src/ui/Waiting.tsx'",
      "confirms_if": "line 105 prints",
      "fixed_if": "no line prints and the banner renders a name"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Alex",
      "emotion_word": "pushed",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-13",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-MANAGE-06"
    ],
    "route": "/you",
    "state": "new-user",
    "files": [
      "src/app/(tabs)/you.tsx:32"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/35-you-new.png#region=49,1352,1160,1607",
        "e2e/artifacts/screens/default/12-you-waiting.png#region=49,1364,1160,1619"
      ],
      "command": "grep -nF 'you help with' 'src/app/(tabs)/you.tsx'",
      "output_excerpt": "32:          {ownedOthers} you own · {managed} you help with",
      "quoted_text": "you help with"
    },
    "observed": "\"People you look after\" is answered with two tallies, \"3 you own · 0 you help with\" (12-you-waiting) and \"0 you own · 0 you help with\" for a new account (35-you-new); the people are never named and \"own\" is used about family.",
    "expected": "Checklist concrete check 4 (counts used as tone, you.tsx:31-33); D8 anchor 3 (names, not numbers).",
    "fix": "List the names instead: \"Dad, Grandma and Uncle Ray\" and, only when non-empty, \"You help with Grandma\". Hide the card when both lists are empty.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'you help with' 'src/app/(tabs)/you.tsx'",
      "confirms_if": "line 32 prints with {ownedOthers} and {managed} counts",
      "fixed_if": "the card renders profile names and no count"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Priya",
      "emotion_word": "guilty",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-14",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T11"
    ],
    "user_story": [
      "US-MANAGE-06"
    ],
    "route": "/person/[id]; /people",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:186",
      "src/app/person/[id]/index.tsx:190",
      "src/app/(tabs)/people.tsx:51"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/18-person-bottom.png#region=49,1413,1160,1734"
      ],
      "command": "grep -nE '>(Owner|Manager): ' 'src/app/person/[id]/index.tsx'",
      "output_excerpt": "186:      <Text muted>Owner: {profile.owner ? who(profile.owner) : 'Nobody'}</Text>",
      "quoted_text": "Owner: "
    },
    "observed": "Dad's page describes the people who care for him as a permissions table, \"Owner: You\" / \"Manager: Sam\" with \"Make owner\" and \"Remove\" (18-person-bottom), and People groups family under \"PROFILES YOU OWN\" (people.tsx:51).",
    "expected": "Tone band: system-speak (Owner, Manager) is out of band (checklist A); D8 anchor 3. The heading \"Who looks after this profile\" already has the right voice.",
    "fix": "Reword to the heading's own voice: \"You look after Dad's page\" / \"Sam helps\"; People section \"People you look after\" / \"People you help with\". Role names stay in confirmation dialogs where precision matters. Naming consistency across screens goes to VC.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nE '>(Owner|Manager): ' 'src/app/person/[id]/index.tsx'; grep -nF 'Profiles you own' 'src/app/(tabs)/people.tsx'",
      "confirms_if": "lines 186, 190 and 51 print",
      "fixed_if": "none print"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Alex",
      "emotion_word": "neutral",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-15",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T2"
    ],
    "user_story": [
      "US-AUD-04"
    ],
    "route": "/story/[id]; /person/[id]; /story/[id]/history; /person/[id]/book",
    "state": "error",
    "files": [
      "src/app/story/[id]/index.tsx:37",
      "src/app/person/[id]/index.tsx:37",
      "src/app/story/[id]/history.tsx:24",
      "src/app/person/[id]/book.tsx:53"
    ],
    "evidence": {
      "level": "E0",
      "command": "grep -rnF 'title=\"Not available\"' src/app",
      "output_excerpt": "src/app/story/[id]/index.tsx:37: <EmptyState title=\"Not available\" body={story.error?.message ?? ...",
      "quoted_text": "title=\"Not available\""
    },
    "observed": "Four screens share one dead end titled \"Not available\" whose body is the raw server sentence (e.g. \"This story isn't available.\") or \"Try again.\", with no way forward; Walter following a link to a story that was unshared meets a store-shelf phrase.",
    "expected": "Checklist concrete check 8 and tone band (\"Not available\" is system-speak; errors should not blame and should offer a next step); D8 anchor 3.",
    "fix": "One shared helper: title \"We can't open this\", body unchanged, plus a \"Back\" button (router.back()). Whether each error state exists and is correct stays with FN.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rnF 'title=\"Not available\"' src/app",
      "confirms_if": "4 lines print",
      "fixed_if": "no line prints"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Walter",
      "emotion_word": "jarred",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-16",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-CLAIM-01",
      "US-CLAIM-06"
    ],
    "route": "/person/[id]/give",
    "state": "populated",
    "files": [
      "src/app/person/[id]/give.tsx:26",
      "src/app/person/[id]/give.tsx:32",
      "src/app/person/[id]/index.tsx:271"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/20-give.png#region=49,449,1160,730",
        "e2e/artifacts/screens/default/18-person-bottom.png#region=49,969,1160,1112"
      ],
      "command": "grep -nF 'their profile' 'src/app/person/[id]/give.tsx'",
      "output_excerpt": "26:    <Screen title={`Give ${name} their profile`}>",
      "quoted_text": "their profile"
    },
    "observed": "The moment Alex hands Dad his own stories is titled \"Give Dad their profile\" with a choice \"Dad themselves\" / \"Someone else\" (20-give): a generic template with a system noun and an impersonal pronoun about a named father.",
    "expected": "Tone band: respectful and specific about the person written about (checklist A, D row \"language about Walter is respectful\"); D8 anchor 3.",
    "fix": "Copy that needs no pronoun: title \"Invite Dad\"; options \"Dad\" / \"Someone to look after Dad\"; button on Dad's page \"Invite Dad to these stories\". Label drift across give/offer/claim screens goes to VC.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'their profile' 'src/app/person/[id]/give.tsx' 'src/app/person/[id]/index.tsx'",
      "confirms_if": "give.tsx:26 and index.tsx:271 print",
      "fixed_if": "no line prints"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "peak",
      "persona": "Alex",
      "emotion_word": "neutral",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-17",
    "skill": "audit-enjoyability",
    "severity": 2,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T11"
    ],
    "user_story": [
      "US-DELETE-01"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:223"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/37-delete-confirm.png#region=120,1066,1085,1644"
      ],
      "command": "grep -nF 'Everyone will see that it was deleted.' 'src/app/story/[id]/index.tsx'",
      "output_excerpt": "223:              'Everyone will see that it was deleted. Owners and managers of the people in it can restore it from history.',",
      "quoted_text": "Everyone will see that it was deleted."
    },
    "observed": "Deleting a shared memory warns \"Everyone will see that it was deleted. Owners and managers of the people in it can restore it from history.\" (37-delete-confirm): an anonymous \"everyone\", a hint of exposure, and role words, instead of naming who is affected and that it can come back.",
    "expected": "Checklist A harsh-deletion class (say who is affected without scolding, gentler true sentence where one exists); checklist B restore/delete moments (US-DELETE-01).",
    "fix": "Name the people and lead with recoverability: \"Dad's page will show that this story was taken down. You, or anyone who looks after the people in it, can bring it back from History.\" (truth of the sentence checked by FN).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'Everyone will see that it was deleted.' 'src/app/story/[id]/index.tsx'",
      "confirms_if": "line 223 prints",
      "fixed_if": "no line prints"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "other",
      "persona": "Alex",
      "emotion_word": "anxious",
      "fix_g3_check": "pass"
    }
  },
  {
    "id": "JOY-18",
    "skill": "audit-enjoyability",
    "severity": 1,
    "severity_raise": "none",
    "gate_or_dimension": "D8",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-CLAIM-01"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:278"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/39-offer-pending.png#region=49,1948,1160,2399"
      ],
      "command": "grep -nF 'Offered to {offer.email}' 'src/app/person/[id]/index.tsx'",
      "output_excerpt": "278:      <Text variant=\"heading\">Offered to {offer.email}</Text>",
      "quoted_text": "Offered to {offer.email}"
    },
    "observed": "After Send on the give sheet, the only acknowledgement is a card below the story list whose heading is a raw email address, \"Offered to priya-default-1797064345@e2e.local\", then \"As Dad · waiting for them to accept\" (39-offer-pending).",
    "expected": "Peak-end (checklist C): the END after Send should name the person and what just happened (+1).",
    "fix": "Lead with the person: heading \"Offered to Dad\", line \"Sent to <email>\". Whether \"waiting for them to accept\" is true goes to FN.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -nF 'Offered to {offer.email}' 'src/app/person/[id]/index.tsx'",
      "confirms_if": "line 278 prints",
      "fixed_if": "no line prints and the heading uses the person's name"
    },
    "verdict": "UNVERIFIED",
    "extra": {
      "moment": "end",
      "persona": "Alex",
      "emotion_word": "neutral",
      "fix_g3_check": "pass"
    }
  }
]
```

## 9. Concrete checks (all 9)

1. **T1 END:** utility page, no acknowledgement; END 0. JOY-05 (E1, 36-story-just-saved). Dark variant keeps its warmth (dark/36-story-just-saved.png); the disabled Share's contrast is handed to VC.
2. **Memorial:** no state at all; Grandma is "No account yet", offered her own profile and "This is me". JOY-03, severity 4 after the non-consenting raise.
3. **Ask END:** the copy itself is plain and kind ("Sent. You'll see their answer under You."); the abruptness comes from the 800 ms `setTimeout(() => router.back(), 800)` (`src/app/ask/[id].tsx:42`), which is VC's G2.6 timer. Handed off; not filed. For Grandma the END is jarring for a different root cause (JOY-03).
4. **Counts as tone:** People "n stories" (JOY-11), You "you own · you help with" (JOY-13), Waiting banner (JOY-12), claim card "6 stories so far" (JOY-06). "History (1)" and the book's "5 stories" are listed in Metrics but not filed.
5. **Welcome:** the first screen says what the app is for in one warm sentence ("Keep the stories of the people you love.", `src/app/(auth)/sign-in.tsx:41`): pass. The claim card is not warm enough for a 71-year-old (JOY-06, E1 via the new account).
6. **Book:** framed with his full name ("Walter Rivera's book", 19-book) and a plain list in date order; the empty state "Tell one and it will be in the book." (`src/app/person/[id]/book.tsx:90`) invites rather than scolds. Pass; gift framing is Proposal P3.
7. **T10 Home:** no end marker, no weekly reason, no refill. JOY-08; D6 = 1.
8. **Error and empty tone:** "Not available" plus raw server sentence on four screens (JOY-15, E0). Draft errors (`src/domain/draft.ts:17-23`) are plain and blame-free ("Write the story.", "Mention at least one other person with @."): pass.
9. **G3.9:** Fail (JOY-02). The give sheet has no privacy pair beyond `keepMe` (decision-covered); "That's me" vs "Not me" on Welcome is a claim choice, not a privacy narrowing, and is not counted.

## 10. Rejected fixes (G3 counter-check, checklist H)

| Proposed fix | Question failed | Why rejected / what replaced it |
|---|---|---|
| On the T1 END, "That's your 3rd story about Dad" | 1 (number where a name would do) | Replaced by "Saved to Dad's stories." (JOY-05). |
| Home nudge "You haven't written about Grandma this month" | 2 (counts absence) | Dropped; D6 is met by an end marker and a weekly question, never by absence. |
| Claim card "Walter, record your stories while you can" | 3 (age as pressure) | Replaced by "Alex has been keeping stories about Walter Rivera" (JOY-06). |
| Replace "Load more" with infinite scroll so the list never feels cut off | 4 (list that never ends) | Replaced by a marked end line (JOY-08). |
| After Save, pre-select "Share with Dad's email" to make the END social | 5 (pre-selects a widening option) | Dropped; the audience stays "people in the story" (decision B6). |
| Fix G3.9 by shrinking "Let them help" to ghost text too | 6 is passed, but it hides the action Sam asked for | Replaced by equal-weight secondary buttons for both (JOY-02). |

## 11. Kano sheet

| Moment | Persona | Category | Present? | Consequence |
|---|---|---|---|---|
| A draft is never lost | Alex | must-be | not assessed here (existence is FN's); composer keeps text on validation errors (`src/ui/StoryComposer.tsx:224`) | feeling handed to FN with D10 |
| A person who has died is treated as having died | Alex, Sam (about June) | must-be | **absent** (no marker anywhere) | JOY-03; T6 blocked |
| The teller of a story about you is named | Walter | must-be | present, `src/ui/story.tsx:51` | pass |
| After saving, you see what you saved | Alex | must-be | present (the story is shown, 36) but not acknowledged | JOY-05 (performance, not must-be, gap) |
| Lists end | Alex | must-be | present mechanically, unmarked in words (`src/ui/story.tsx:114-121`) | JOY-08 |
| "No" is remembered | Walter, Priya | must-be | **absent** (`src/app/(auth)/welcome.tsx:71`) | JOY-01 |
| A way out of the app | Alex | must-be | **absent** (no account closure) | JOY-04 |
| "In Dad's words." credit when telling as Dad | Alex, Walter | performance | present, `src/ui/StoryComposer.tsx:152` | pass |
| Restore from history | Alex | performance | present, `src/app/story/[id]/history.tsx:65`; deleted view leads with "Restore" | pass |
| Book of a person's stories | Alex | attractive | present, `src/app/person/[id]/book.tsx` | Proposal P3 (gift framing) |
| Weekly question naming a person | Alex | attractive | absent | Proposal P1 |
| Walter adds his own memory | Walter | attractive | absent (decisions.md:119) | ACT / Proposal P4 |

## 12. Not assessed, and why

- UX-Lite, Single Ease Question, one-word descriptions, D8/D6 anchor 4: need E2 hallway sessions or E3 cohort data.
- **Large text, screens 10-39** (including the END screens 36, 38, 39 and the claim card 31; only 05-ask-sent exists at large text): the large-text run is partial (`index.md`, "Large text: partial"). Whether an acknowledgement line would clip at the largest size is Not assessed at E1.
- **Reader view ("Shared with you")** for Walter (T2): not in the pack; E0 only.
- **Post-claim first screen** (T5 END after "That's me" with a claim, or after Accept on You): not in the pack; E0 only.
- **Grandma's own person page** as owner (GiveCard for her): not in the pack (15-18 are Dad's); E0 from `src/app/person/[id]/index.tsx:113,271`.
- **Error and offline states** ("Not available"): not in the pack; E0.
- **Not-me persistence across relaunch:** the in-session re-ask is E1; behaviour after a cold relaunch on a real iPhone was not observed.
- 26-create-mention-picker and 28-create-scrolled were not opened; their copy was read from `src/ui/StoryComposer.tsx`.

## 13. Handoffs

- audit-visual-clarity: the give, edit and add-person sheets have no visible close or cancel control, only a swipe down (G2.8 drag-only) (`src/app/_layout.tsx:77`, `src/app/_layout.tsx:79`, `src/app/_layout.tsx:83`; `e2e/flows/screens.yaml:250`).
- audit-visual-clarity: at the largest text size the code field is below the fold after "Email me a code" and nothing scrolls it into view (G2.7) (`src/app/(auth)/sign-in.tsx:60-72`; large-text/90-code-field-below-fold.png).
- audit-visual-clarity: at the largest text size the floating tab bar covers "Sign out", the last control on You (`src/app/(tabs)/you.tsx:36-46`; large-text/91-sign-out-tap-hit-tab-bar.png).
- audit-visual-clarity: the ask sheet closes itself 800 ms after "Sent" (G2.6 timer) (`src/app/ask/[id].tsx:42`).
- audit-visual-clarity: on the T1 END the red "Delete" and the disabled "Share" draw the eye; the dark-mode disabled "Share" has low contrast (`src/app/story/[id]/index.tsx:189-230`; dark/36-story-just-saved.png).
- audit-visual-clarity: meaningful text in capitals ("VERSION 2 · CURRENT", "WHO IS TELLING IT?", "WHEN DID IT HAPPEN?", "WAITING FOR YOU") (`src/app/story/[id]/history.tsx:36`, `src/ui/StoryComposer.tsx:143`, `src/ui/OccurredPicker.tsx:65`, `src/ui/Waiting.tsx:80`).
- audit-visual-clarity: the people chip on a story looks like a profile link but opens an ask for anyone the viewer cannot open (`src/app/story/[id]/index.tsx:115`; default/03-story-coowner-sam.png).
- audit-visual-clarity: the same act is named differently across give, offer and claim screens ("Give ... their profile", "Offered to", "says ... is you", "added you as") (`src/app/person/[id]/give.tsx:26`, `src/app/person/[id]/index.tsx:278`, `src/ui/Waiting.tsx:20`, `src/app/(auth)/welcome.tsx:56`).
- audit-functionality: "Delete forever" on the purge confirmation is G4.1 wording (`src/app/story/[id]/index.tsx:77`).
- audit-functionality: "Every change is kept." while permanent delete erases every version (`src/app/story/[id]/history.tsx:34`).
- audit-functionality: "waiting for them to accept" promises a reply path; confirm the recipient is reached at all (no notifications are sent) (`src/app/person/[id]/index.tsx:280`).
- audit-functionality: "Cancel offer" swallows errors silently (`src/app/person/[id]/index.tsx:286`).
- audit-functionality: confirm whether "Remove from my stories" hides or removes access before any rename to "Hide" (`src/app/story/[id]/index.tsx:144-147`).
- audit-activation-loop: no named next step after saving a first story (D5) (`src/app/(tabs)/create.tsx:51`; `src/app/story/[id]/index.tsx:210-231`).
- audit-activation-loop: "Add your memory" (T3, B7) is not built (`docs/decisions.md:119`).
- audit-activation-loop: Walter, as a reader of a story about him, has no response option other than leaving (G1.4) (`src/app/story/[id]/index.tsx:131-150`).
- audit-fewest-taps: the composer's date defaults to today, so a memory from 1998 is saved as "Dec 12, 2026" unless changed (`src/app/(tabs)/create.tsx:36`; default/36-story-just-saved.png).
- audit-fewest-taps: "Make a book" sits below the whole story list on a person's page and is not reachable from You (`src/app/person/[id]/index.tsx:110`).

## 14. Proposals (E0, unscored)

- **P1 Question of the week that names a person** (US-PROMPT-01, US-PROMPT-05): one card on Home, "This week: ask Dad about the river house", dismissable with "not this one"; for a remembered person it asks someone who knew her (US-PROMPT-05). No counts, no reminders.
- **P2 "New since Monday" and a marked end** (US-HOME-03): group what is new above the rest and close it with "That's everything new."
- **P3 The book as a gift** (US-EXPORT-03): cover line "Stories of Walter Rivera, kept by Alex and Sam"; title the share sheet "A book for Dad".
- **P4 Walter adds his own memory** (US-MEMORY-01): on a story he is in, "Add what you remember", carried at the story's audience (B7).
- **P5 "Not this" on resurfaced stories** (US-RESURF-04): before any resurfacing ships, especially about someone who has died.
- **P6 Remembered line** (US-MEMORIAL-03): the years she lived (when the owner gives them) or "Remembered" in place of any account status, past tense in prompts.

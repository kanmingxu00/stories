# audit-visual-clarity, round 4: 2026-12-13

- Date: 2026-12-13
- Git SHA: 7261de7e00fe947b8ca81560abb2612438fc55af (branch `improve/2026-12-13-baseline`)
- Evidence pack: `e2e/artifacts/screens/` (index.md says "Generated 2026-12-12 18:36"). It has 36 PNGs in each of default, large-text and dark. The last commit touching `src/` is 2026-12-12 17:57 (98a17a9), before the pack, so the pack is **not stale**.
- Correction to the brief: the pack **does** show some of the newest features. These are the feed with search on Home (10-home), the Search tab (14-people), "Add your memory" and "Invite with a link" on the story screen (21, 22, 36), and the profile-style person page (15-18). It does **not** show the following, which are E0 from code: Search results, the About-you card, the Memories list, a memory card or screen, "Keep off my page", the invite route, the helper and hand-over offer cards (including "Not now"/"Not me"), and undated stories under "When it happened".
- Highest evidence level reached: **E1** (PNGs from a running build). Contrast, greps and code reading are E0. E2 and E3 are not claimed.
- Coverage: 36 screens x 3 variants = 108 of 108 opened for the new features (11 opened in full and squinted: 10, 11, 14, 15, 21, 22, 36, 39 default; 10, 11, 15, 21, 22, 36, 02 large-text; 10 dark). For the other screens, this round relies on the round-3 re-verification in the ledger. Scenarios: T1, T4, T8 and T11 walked from code plus pack; T2, T3, T5, T9 and T10 for the new features from code.
- Baseline: `baseline-r4.json` reports check 294/294, test:db PASS, e2e 149 pass / 18 todo, and Maestro main plus guards PASS. Nothing was re-run except `contrast.mjs` and `squint.sh`.
- Scope of this round: this report covers only what is new or still broken since rounds 1-3 and the 2026-12-12 waves. Nothing fixed or decided in `docs/audits/2026-12-12-stories-improve.md` or in `docs/decisions.md` (2026-12-12) is refiled. VC-R2-05 (long body words split at AX5) stays accepted. VC-R2-04 stays refuted.

## 2. Scorecard

| Gate / dimension | Result | Evidence |
|---|---|---|
| **G2 Accessibility** | **Fail (G2.4)** | See the line results below |
| G2.1 44 pt targets | Pass | Every new control is at least 44 pt. SearchButton is `minHeight: 44` (`(tabs)/index.tsx:23`). The Search field is 44 (`people.tsx:125`). AboutYou, Memories, KeepOff and InviteLink use Button or Card. Avatar is not interactive. The inline mention link is unchanged and accepted (it has a 44 pt chip alternative) |
| G2.2 contrast | Pass | Text: 0 failing pairs in light and in dark (Appendix A). Boundaries: the input edge passes (3.13-4.11). Card edges (1.10/1.11) fail only where the edge is the sole cue. That happens on the waiting banner (VC-R4-09), filed as D9 |
| G2.3 Dynamic Type | Pass (pack) / Unverified (new states) | large-text 15, 21, 36: rows stack and no label spills out. About-you, the offer cards, Memories and KeepOff are not in the pack. Their code uses `Row stack` and full-width Buttons |
| G2.4 VoiceOver | **Fail** | The EmptyState title is not a heading. On `/invite/[token]` (headerShown false) the screen therefore has 0 headings (VC-R4-01). The SearchButton's name "Search" collides with the Search tab (VC-R4-07). Reading order: Unverified (needs a device) |
| G2.5 colour only | Pass | KeepOff state is said in words. The Chip check mark is unchanged |
| G2.6 timers / motion | Pass | The only `setTimeout` is a 250 ms search debounce (`people.tsx:26`), which dismisses nothing. "Not now" lasts the app session and is not timed. There is no custom animation |
| G2.7 code entry | Pass | `sign-in.tsx:43` strips non-digits, then `.slice(0, 6)`. `textContentType="oneTimeCode"` (`:78`). No `maxLength` |
| G2.8 gestures | Pass | No PanResponder, Swipeable or long-press in `src/app` or `src/ui` |
| **D4** who can see what (weight 10) | **1** (was 2) | Anchor 1 says: "Story content appears with no audience stated on the same surface." Search story results have no audience line (VC-R4-04). The Memories list has none, and the nearest audience text describes a wider group (VC-R4-03). Home, the person page, the composer and the story screen still say it in words, which is at anchor 2 |
| **D9** readability (weight 8) | **2** | Anchor 3 says "Each module has one main action" and "Every action has visible words". The first clause fails at the T1 end (VC-R4-02, 2 primaries) and the second on the waiting banner (VC-R4-09). Type is at least 15 pt and rows stack, so anchor 2 holds |

### Per screen (`Route | state | five-second | squint #1 | primaries | D4 | D9 | G2 lines failed`)

| Route | State (pack) | Five-second | Squint #1 | Primaries | D4 | D9 | G2 failed |
|---|---|---|---|---|---|---|---|
| /sign-in | 01, 30 | yes | "Email me a code" / code field | 1 | n/a | 3 | none |
| /welcome | 31-welcome, 31-claim-card | yes | Start / card title | 1 / 0 (claim pair equal by design) | n/a | 3 | none |
| / (Sam) | 02-home-sam | yes | first card title | 0 (read-only feed) | 2 | 2 | none |
| / (Alex) | 10, 11 | partial (search box reads as a field; the banner does not read as tappable) | waiting banner then card title | 0 | 2 | 2 | 2.4 (SearchButton name) |
| / empty | 32-home-empty | yes | "Write a story" | 1 | n/a | 3 | none |
| /people (Search) | 14, 33 | partial (no title; the field is not focused) | "Add a person" | 1 | 1 (results, E0) | 2 | none |
| /person/[id] | 15-18, 39 | yes | "Write a story about Dad" | 1 | 2 | 2 | none |
| /person/[id]/book | 19 | yes | "Save or share as PDF" | 1 | 2 | 3 | none |
| /person/[id]/give | 20 | yes | "Send" | 1 | n/a | 3 | none |
| /story/[id] (teller) | 21, 22 | partial | **"Add your memory"** (not the content) | 1 (2 once an email is typed) | 2 (1 with memories, E0) | 2 | none |
| /story/[id] just saved | 36 | partial | **two equal accent blobs** | **2** | 2 | 2 | none |
| /story/[id] co-owner (Sam) | 03 | yes | "Add your memory" | 1 | 2 | 2 | none |
| /story/[id] deleted | 37, 38 | yes | Restore | 1 | n/a | 3 | none (reader branch: 2.4, VC-R4-01) |
| /story/[id]/history | 23 | yes | version text | 1 per older version ("Restore this version", one per module) | 2 | 3 | none |
| /story/[id]/edit | 24 | yes | Save | 1 | 2 | 3 | none |
| /create | 25-28, 34 | yes | body field / Save story | 1 | 2 | 3 | none |
| /create memory mode | not in pack (E0) | n/a | n/a | 1 ("Add memory") | 2 (memoryAudience shown) | 3 | none |
| /ask/[id] | 04, 05 | yes | send button / "Done" | 1 | n/a | 3 | none |
| /person/new | 29 | yes | "Add person" | 1 | n/a | 3 | none |
| /you | 12, 13, 35 | yes | request card | 0 (all secondary; decided equal pairs) | n/a | 3 | none |
| /invite/[token] | not in pack (E0) | n/a | n/a | 0 (only "Go to Home", secondary) | n/a | 2 | **2.4** (VC-R4-01) |

## 3. Metrics

| Metric | Budget | Round 4 |
|---|---|---|
| Contrast pairs failing, text (light / dark) | 0 | 0 / 0 |
| Sole-cue boundaries failing | 0 | 1. The Home waiting banner card edge is 1.10 light and 1.11 dark, with a hairline border at 1.26 and 1.42 (VC-R4-09). Input edges pass (3.13-4.11). The Home SearchButton edge is 1.26 / 1.42, but its words are the cue (noted in VC-R4-07) |
| Interactive targets under 44 pt | 0 | 0 components, 0 call sites |
| Enabled primaries per screen state | exactly 1 (0 on read-only screens) | 1 breach: 36-story-just-saved has 2. The story screen reaches 2 once the Share email is typed. In the E0 state of a page with an arrival note, "Got it" is primary (VC-R4-15) |
| Full-width buttons in the first viewport | at most 2 | 21-story: 3 (Add your memory, then Edit and History at half width, so 2 rows). 36: 2. 15-person: 1 full-width plus 3 intrinsic. Within budget except 21 (borderline: Edit and History share one row) |
| Squint #1 is the intended primary or the content | yes everywhere | no on 21-story and 36-story-just-saved (VC-R4-02) |
| Five-second match | yes | partial on Home (search box, banner), Search, and the story screen |
| Meaningful text under 15 pt or in capitals | 0 | 0. The theme caption and overline are 15. No capitals in source. Avatar initials at 12 pt are decorative and hidden from VoiceOver |
| Distinct font sizes | at most 6 | 7 (32, 30, 22, 17, 16, 15, 12). The Avatar adds 30 and 12 (VC-R4-18) |
| Off-token literals | 0 outside theme.ts | 7 lines (Appendix B). New: `Avatar.tsx:36` computed fontSize, `people.tsx:42` `gap: 2` |
| Clipped or overlapping items at large text | 0 | 0 in the opened shots. Long body words still split (VC-R2-05, accepted) |
| Screen-heights to main content at large text | at most 1 | Home about 1.8 (first card at the bottom of 11-home-scrolled), and above 2 with an About-you card (E0) (VC-R4-10). Story screen 0. Person page about 1 |
| Dark-mode boundary failures | 0 | 1 (the waiting banner card, same fix as light; included in VC-R4-09) |
| Timer dismissals | 0 | 0 |
| Label-drift pairs | 0 | 5. These are page/profile (VC-R4-12), say yes/Accept (VC-R4-13), Cancel/Cancel offer (VC-R4-14), Got it ghost/primary (VC-R4-15) and story/memory with no marker (VC-R4-05). The pair "Add your memory" / "Add memory" (submit) shares its verb and was accepted |
| D4 / D9 overall | n/a | D4 1, D9 2 |

Seeded checklist leads:
- A1-A9: resolved in rounds 1-3. A9 (inline mention) is accepted because a 44 pt chip alternative exists.
- B1 resolved (Share is neutral when disabled; Delete is a link). It is replaced by VC-R4-02, a new primary.
- B2 resolved (one caption line, "Added … by you").
- B3: the person page has a header title and a display title, both "Dad". The round-3 redesign makes the page a profile with an avatar, so this is not refiled.
- B4 not reproduced: VC-R2-04 was refuted.
- B5 resolved (the "Ask about X" verb chip).
- B6 resolved (no timer).
- B7 not in the pack. At AX5 the Day field (96 pt) still fits 2 digits by estimate. Not filed.
- B8: "Tap to see history" is caption 15. Not refiled.
- B9 resolved ("Shared with you" is ui 16 accent).
- B10 resolved (no sort control on Home).
- B11 accepted. B12 resolved (no capitals). B13 Pass.
- B14: the book body is 14 pt (owner decision) and `.meta` is 12 pt at 7.26:1 (accepted round 3).
- Section C: see D4 above.
- Section D: see the label-drift metric.
- Section E: see G2.4 above.

D10 appearance (not scored): the invite failure screen has a sentence and one way out ("Go to Home"). It is designed, but its title is not a heading (VC-R4-01). On Search, "No one matches" and "No stories match" are plain muted sentences with no next step. This is acceptable for search.

## 4. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| VC-R4-01 | 4 | G2.4 | T2, T12 / US-A11Y-02 | /invite/[token] | src/ui/components.tsx:304-315, src/app/invite/[token].tsx:38-47, src/app/_layout.tsx:94, src/ui/ErrorState.tsx:35-48, src/app/story/[id]/index.tsx:58-63 | EmptyState renders its title as a plain 22 pt Text with no accessibilityRole="header" (components.tsx:308); on the new invite route (headerShown: false, _layout.tsx:94) "Can't open this invite" is therefore a screen with 0 marked headings, and the same holds for the reader's deleted-story view, CantOpen and the account-load error (8 call sites). | G2.4: "headings are marked" on every screen; a VoiceOver user arriving from a link can find the screen's title with the headings rotor (US-A11Y-02). | components.tsx EmptyState: add accessibilityRole="header" to the title Text. One line, fixes all 8 call sites. | grep -n -A2 "export function EmptyState" src/ui/components.tsx; grep -n '<Text variant="title"' src/ui/components.tsx |
| VC-R4-02 | 3 | D9 | T1, T11 / US-COMPOSE-05, US-HOME-04 | /story/[id] | src/app/story/[id]/index.tsx:134-140, src/ui/NextStory.tsx:47-53 | Right after saving a first story (36-story-just-saved) the screen has 2 enabled full-width filled primaries ("Write another story about Dad" in the saved card and "Add your memory" under the story), and on every story the teller opens (21-story) "Add your memory" is the heaviest blob on screen, heavier than the title and text. | D9 anchor 3 "Each module has one main action"; skill budget: exactly 1 enabled primary per screen state; squint #1 is the intended primary or the content. For the teller the intended next step after saving is the saved card's button (T1 END), and on a story the content is the focus. | Screen: render "Add your memory" as kind="secondary" (or not at all) when story.createdByMe, and always secondary while the SavedNote shows. Whether the teller should be offered it at all goes to activation-loop (handoff). | grep -n -A3 'testID="add-memory"' "src/app/story/[id]/index.tsx" |
| VC-R4-03 | 3 | D4 | T3, T4 / US-AUD-07, US-HOME-04 | /story/[id] | src/ui/Memories.tsx:28-40, src/ui/Memories.tsx:18-19, src/app/story/[id]/index.tsx:141, src/app/story/[id]/index.tsx:206 | On a story with memories, the "Memories" list (Memories.tsx:35) carries 0 words about who sees those memories; the next card on screen is "Who can see it", whose sentence and "Also shared with:" list (index.tsx:193-217) describe the original story, including readers-by-share who cannot see the memories. | D4 anchor 3: the audience is said in words on the same surface as the content; the owner decision of 2026-12-12 (Memories narrows B7) makes the memory audience narrower than the story's, so it must be stated next to the memories, not left to the story's card. Severity 3: "a privacy statement is unclear though true". | Memories.tsx: under the "Memories" SectionHeader render memoryAudience (already written, Memories.tsx:18) as one muted ui-size line. | grep -n "memoryAudience" src/ui/Memories.tsx |
| VC-R4-04 | 2 | D4 | T10, T4 / US-HOME-04, US-AUD-07 | /people | src/app/(tabs)/people.tsx:68-84, src/ui/story.tsx:188-196 | Search story results (people.tsx:79-81) render StoryCards directly, not through StoryList, so the one audience sentence that replaced the per-card line in round 3 (story.tsx:192-196) is absent: matching stories you can change appear with 0 words about who can see them (only VoiceOver hears cardAudience). | D4 anchor 1 is "Story content appears with no audience stated on the same surface"; every list of story cards says it once in words (the VC-R2-03 resolution). | people.tsx StoryResults: render the same listAudience line above the results when any result has access !== "reader" (or extract a StoryCards component that both StoryList and Search use). | grep -n "listAudience" "src/app/(tabs)/people.tsx" |
| VC-R4-05 | 2 | D9 | T10, T3 / US-HOME-04, US-A11Y-02 | / | src/ui/story.tsx:101-112, src/ui/story.tsx:126-160, src/app/story/[id]/index.tsx:107-119 | A memory appears in Home, a person page and Search as an ordinary story card ("Sam Rivera / about Dad / title / text", VoiceOver "Story: ..."), and opened on its own it shows no line naming or linking the story it answers: grep finds 0 uses of isMemory in story.tsx, and LiveStoryView shows only StoryMeta, title and body above the text. | D9: a control or item says what it is; one thing has one name. A memory is a reply seen by fewer people (decision 2026-12-12), so it should read as "Sam's memory of <story>" wherever it appears. | story.tsx: when story.isMemory, the byline reads "memory of <original heading>" (or "a memory") and storyCardLabel starts "Memory: "; on the memory's own screen, a one-line link "A memory of <title>" above the text that opens replyTo when set. | grep -c "isMemory" src/ui/story.tsx |
| VC-R4-06 | 2 | D4 | T9, T2 / US-CONSENT-03, US-A11Y-02 | /story/[id] | src/app/story/[id]/index.tsx:142-143, src/app/story/[id]/index.tsx:312-333 | For a person a story is about, "Keep off my page" is the last thing on the screen, below the sharing card and the red Delete link (22-story-scrolled shows Delete as the end of the page today), with 0 headings; its explanation comes first and opens with a pronoun ("It stays everywhere else.") before the reader has been told what "it" is or what the control does. | D4/D9: a consent control for the person written about (G1.4 response, US-CONSENT-03) is legible on its own: a heading in words ("Your page"), the effect stated after the control is named, and never visually grouped with the destructive Delete. | Screen: wrap KeepOffMyPage in a Card with a header Text ("On your page"), put the button first and the sentence after it, starting "This story ..."; keep it above DangerLink. Placement on the task path is fewest-taps (handoff). | sed -n 312,333p "src/app/story/[id]/index.tsx" \| grep -c 'accessibilityRole="header"'; grep -n "KeepOffMyPage story={story}" "src/app/story/[id]/index.tsx" |
| VC-R4-07 | 2 | D9 | T10, T11 / US-A11Y-02, US-HOME-04 | / | src/app/(tabs)/index.tsx:13-38, src/app/(tabs)/people.tsx:97-103 | Home's search control is drawn as a text field (sunken fill, border, grey placeholder "Search people and stories") but is a button that opens Search without the ?focus=1 the Search screen waits for (people.tsx:97-103), so the field arrives unfocused with no keyboard (14-people, reached through home-search per the Maestro log); its VoiceOver name is "Search", the same as the Search tab; its edge is border 1.26:1 / 1.42:1 and fill 1.10:1 / 1.06:1 against the page (light / dark). | D9: a control's look says what it does; a field-shaped control behaves as a field (tap, then type). G2.4: two controls on one screen with different jobs have different names. | index.tsx: router.navigate({ pathname: "/people", params: { focus: "1" } }); accessibilityLabel "Search people and stories"; borderColor t.inputBorder like the real field (people.tsx:132). | grep -n "router.navigate" "src/app/(tabs)/index.tsx" |
| VC-R4-08 | 2 | D9 | T5 / US-CLAIM-06, US-CONSENT-05 | /you | src/ui/Waiting.tsx:136-157 | On a "this is you" offer that can't be joined, the card shows "Not now" and "Not me" as 2 identical small secondary buttons side by side, although "Not now" only hides the card for this app session and tells nobody, while "Not me" is a real refusal the sender sees ("X said they're not Y"); nothing on the card says which one is told to the sender. | D9: controls whose consequences differ look and read differently; the decision of 2026-12-12 distinguishes the two, so the screen must too. | Waiting.tsx: make "Not now" kind="ghost" and add a caption under the row: "Not me tells Alex. Not now tells nobody." (names from offer.fromName). | sed -n 146,157p src/ui/Waiting.tsx |
| VC-R4-09 | 2 | D9 | T10, T5 / US-NOTIF-02, US-HOME-03 | / | src/ui/Waiting.tsx:227-235, src/ui/AboutYou.tsx:90-110 | The Home waiting banner ("Sam asks to help look after Grandma", 10-home) is a whole-card button with only a statement inside: no verb, chevron or button; its edge is 1.10:1 (light) / 1.11:1 (dark) card-on-page plus a hairline border at 1.26 / 1.42; the About-you card that can sit right under it looks the same but has explicit "Read it" / "Got it" buttons. | D9 anchor 3: "Every action has visible words"; two neighbouring cards that work differently look different. WCAG 1.4.11 for a boundary that is the only cue a control is there. | Waiting.tsx WaitingBanner: add a visible "See what's waiting" ghost Button (or a trailing "Open" label) inside the card; keep the whole card tappable. | sed -n 227,236p src/ui/Waiting.tsx \| grep -c "Button\\|Open\\|See " |
| VC-R4-10 | 2 | D9 | T8, T10 / US-A11Y-01, US-HOME-04 | / | src/app/(tabs)/index.tsx:45-50, src/ui/AboutYou.tsx:90-110 | Home now stacks up to 5 modules above the first story (search, waiting banner, About-you card with 2 buttons, next-step link, audience sentence); at the largest size the pack, which has no About-you card, already shows 0 story text in 10-home and the first card only at the bottom of 11-home-scrolled (about 1.8 viewports down); an About-you card (17 pt heading x ~3.1 plus 2 stacked 48 pt buttons, E0 estimate about 0.6 viewport) pushes it past 2. | Skill budget: screen-heights to the main content at large text <= 1; Home's content is the feed (decision 2026-12-12 "Home is one newest-first feed"). | Show the About-you story as the first feed card with a one-line "About you" label instead of a separate card, and drop NextStep when About-you or the waiting banner is showing, so at most 2 modules precede the feed. | Open e2e/artifacts/screens/large-text/10-home.png and 11-home-scrolled.png; count viewports from the top of Home to the first story card; then sed -n 45,50p "src/app/(tabs)/index.tsx" |
| VC-R4-11 | 1 | D9 | T7, T10 / US-DATE-01 | /person/[id] | src/app/person/[id]/index.tsx:162-170, src/ui/story.tsx:72-80 | Under "When it happened" undated stories are sorted last (decision 2026-12-12) but their byline drops the date silently ("about Dad"), so the end of an oldest-first list shows stories with no date and no label explaining why they sit after 2003. | D9: the order is understandable from the screen; an absent date is said in words ("No date yet") rather than left blank. | storyByline: when no date, append " · no date yet" (or show a "No date yet" caption before the first undated card when sort = occurred). | grep -n "no date" src/ui/story.tsx |
| VC-R4-12 | 1 | D9 | T13, T5 / US-MANAGE-01 | /person/[id] | src/app/person/[id]/index.tsx:300, src/app/ask/[id].tsx:20, src/ui/Waiting.tsx:98, src/ui/Remembered.tsx:76 | One thing is named two ways: the person page's own card is headed "Who looks after this profile" directly under "You look after this page", and "profile" also appears in the ask sheet subtitle, "You asked for X's profile", "Your profile" and the remember card, while every other string says "page". | D9 / skill Step 5: the same thing has the same word everywhere (decision 2026-12-12 uses "page" for people's profiles on screens). | Replace on-screen "profile" with "page" in the 7 strings (person index:300, ask:20, Waiting:98 (twice), Waiting:106, you:28, Remembered:76). | grep -rn "this profile\\|'s profile\\|Your profile" src/app src/ui --include='*.tsx' \| grep -v __tests__ \| grep -v ":[0-9]*: \* " |
| VC-R4-13 | 1 | D9 | T5, T13 / US-CONSENT-05 | /you | src/ui/Waiting.tsx:61-68, src/ui/Waiting.tsx:142 | The helper and hand-over offer cards explain the choice as "If you say yes, ..." but the button under that sentence reads "Accept", and the sender is told "Nothing changes until they say yes" (person/[id]/index.tsx:283, 438). | Skill Step 5: the same act has the same words; the button should be the words the sentence uses. | Waiting.tsx:142: label "Yes" / "Yes, help look after X" for manager offers and "Yes, it's mine now" style wording for hand-over, or change the sentences to "If you accept". | grep -n "'Accept'" src/ui/Waiting.tsx |
| VC-R4-14 | 1 | D9 | T13 / US-MANAGE-01 | /person/[id] | src/app/person/[id]/index.tsx:329-336, src/app/person/[id]/index.tsx:442-448 | On one page, withdrawing a waiting offer is "Cancel offer" for a hand-over (39-offer-pending) but a bare "Cancel" for a helper ask, the same word the details editor uses to close its form (index.tsx:401); both call the same cancel.mutate. | Skill Step 5: one act, one label; "Cancel" alone reads as closing a form, not withdrawing an ask. | index.tsx:333: label "Cancel ask" (or "Cancel offer" for both). | sed -n 329,336p "src/app/person/[id]/index.tsx" |
| VC-R4-15 | 1 | D9 | T5, T10 / US-CLAIM-11 | / | src/ui/AboutYou.tsx:107, src/app/person/[id]/index.tsx:220 | Putting a one-time note away is "Got it" in both new notes, but it is a ghost link on Home's About-you card and a filled primary on the arrival note, so the same quiet act carries the heaviest weight on the page in one place. | Skill Step 5: the same act has the same label, kind and position. | person/[id]/index.tsx:220: kind="ghost" (or secondary) to match AboutYou. | grep -rn "label=\"Got it\"" src/ui src/app |
| VC-R4-16 | 1 | D9 | T10, T11 / US-HOME-04 | /people | src/app/(tabs)/people.tsx:68-84, src/ui/story.tsx:146 | A story found by Search shows its first 4 lines only, with no highlight or excerpt of the matched words, so a match in paragraph 3 (search_stories searches the whole visible text) appears with 0 visible reason it was found. | D9: a result says why it is there; search results show the matching words. | StoryResults: pass the query to StoryCard and, when the match is not in the first lines, show a one-line excerpt around it (bold the words). | grep -n "export function StoryCard" src/ui/story.tsx; grep -n "<StoryCard" "src/app/(tabs)/people.tsx" |
| VC-R4-17 | 1 | D9 | T10 / US-A11Y-01 | /people | src/app/(tabs)/people.tsx:109, src/app/(tabs)/you.tsx:22, src/app/(tabs)/index.tsx:45 | Search is the only tab with no display title: it opens straight onto a field and "Add a person" (14-people), while Home, Write and You each start with a 32 pt title; with the field unfocused the screen never says "Search". | D9: consistent page structure across tabs; the screen names itself. | people.tsx: <Screen tab title="Search"> (the field and button stay below it). | grep -n "<Screen tab" "src/app/(tabs)/people.tsx" |
| VC-R4-18 | 1 | D9 | T10 / US-A11Y-01 | / | src/ui/Avatar.tsx:34-39 | The new Avatar computes its own font size outside theme.type, adding 12 pt and 30 pt to the rendered sizes (32, 22, 17, 16, 15 from the theme), so 7 distinct sizes render against a budget of 6; it also sets allowFontScaling={false}. | Skill metric: <= 6 distinct font sizes; sizes come from theme.ts. Initials are decorative (hidden from VoiceOver), so this is token conformance, not G2.3. | Avatar: take sizes from a small table in theme.ts (e.g. 32 -> caption 15, 40 -> ui 16, 80 -> display 32). | grep -n "fontSize:" src/ui/Avatar.tsx |

```json
[
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-01",
    "severity": 4,
    "gate_or_dimension": "G2.4",
    "scenario": [
      "T2",
      "T12"
    ],
    "user_story": [
      "US-A11Y-02"
    ],
    "route": "/invite/[token]",
    "state": "error",
    "files": [
      "src/ui/components.tsx:304-315",
      "src/app/invite/[token].tsx:38-47",
      "src/app/_layout.tsx:94",
      "src/ui/ErrorState.tsx:35-48",
      "src/app/story/[id]/index.tsx:58-63"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n '<Text variant=\"title\">{title}</Text>' src/ui/components.tsx; grep -rn \"<EmptyState\" src --include='*.tsx' | grep -v __tests__ | wc -l",
      "output_excerpt": "308:      <Text variant=\"title\">{title}</Text>   |   8 call sites",
      "quoted_text": "<Text variant=\"title\">{title}</Text>"
    },
    "observed": "EmptyState renders its title as a plain 22 pt Text with no accessibilityRole=\"header\" (components.tsx:308); on the new invite route (headerShown: false, _layout.tsx:94) \"Can't open this invite\" is therefore a screen with 0 marked headings, and the same holds for the reader's deleted-story view, CantOpen and the account-load error (8 call sites).",
    "expected": "G2.4: \"headings are marked\" on every screen; a VoiceOver user arriving from a link can find the screen's title with the headings rotor (US-A11Y-02).",
    "fix": "components.tsx EmptyState: add accessibilityRole=\"header\" to the title Text. One line, fixes all 8 call sites.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n -A2 \"export function EmptyState\" src/ui/components.tsx; grep -n '<Text variant=\"title\"' src/ui/components.tsx",
      "confirms_if": "the EmptyState title line is `<Text variant=\"title\">{title}</Text>` with no accessibilityRole",
      "fixed_if": "the EmptyState title Text carries accessibilityRole=\"header\""
    },
    "extra": {
      "measured": "0 marked headings on /invite/[token] error state (headerShown false); EmptyState title role none at 8 call sites",
      "threshold": ">= 1 marked heading per screen (G2.4)",
      "call_sites": [
        "src/app/invite/[token].tsx:41",
        "src/app/story/[id]/index.tsx:61",
        "src/ui/ErrorState.tsx:38",
        "src/ui/NextStory.tsx:70",
        "src/app/(tabs)/people.tsx:156",
        "src/app/person/[id]/book.tsx:98",
        "src/app/story/[id]/edit.tsx:27",
        "src/app/_layout.tsx:67"
      ],
      "note": "Pre-existing component gap, newly the only title on the invite route added 2026-12-12. Severity follows the skill rule \"G2 line failures are 4\"; the title is still read as text, only heading navigation is lost."
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-02",
    "severity": 3,
    "gate_or_dimension": "D9",
    "scenario": [
      "T1",
      "T11"
    ],
    "user_story": [
      "US-COMPOSE-05",
      "US-HOME-04"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:134-140",
      "src/ui/NextStory.tsx:47-53"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/36-story-just-saved.png#region=50,536,1156,1445",
        "e2e/artifacts/screens/default/21-story.png#region=50,1276,1156,1419",
        "e2e/artifacts/screens/large-text/21-story.png#region=50,490,1156,965"
      ],
      "command": "grep -n -A3 'testID=\"add-memory\"' \"src/app/story/[id]/index.tsx\"; .claude/skills/audit-visual-clarity/squint.sh e2e/artifacts/screens/default/36-story-just-saved.png \"$SCRATCH/squint\"",
      "output_excerpt": "136:          testID=\"add-memory\"\n137-          label=\"Add your memory\"  (no kind -> primary). Squint 36: two equal accent blobs, \"Write another story about Dad\" and \"Add your memory\"; the one-line story is lighter than both.",
      "quoted_text": "label=\"Add your memory\""
    },
    "observed": "Right after saving a first story (36-story-just-saved) the screen has 2 enabled full-width filled primaries (\"Write another story about Dad\" in the saved card and \"Add your memory\" under the story), and on every story the teller opens (21-story) \"Add your memory\" is the heaviest blob on screen, heavier than the title and text.",
    "expected": "D9 anchor 3 \"Each module has one main action\"; skill budget: exactly 1 enabled primary per screen state; squint #1 is the intended primary or the content. For the teller the intended next step after saving is the saved card's button (T1 END), and on a story the content is the focus.",
    "fix": "Screen: render \"Add your memory\" as kind=\"secondary\" (or not at all) when story.createdByMe, and always secondary while the SavedNote shows. Whether the teller should be offered it at all goes to activation-loop (handoff).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n -A3 'testID=\"add-memory\"' \"src/app/story/[id]/index.tsx\"",
      "confirms_if": "the Button block shows testID, label and onPress but no kind= prop (so it is primary) and no createdByMe condition around it",
      "fixed_if": "the Button has kind=\"secondary\" for the teller / saved state, or is hidden when story.createdByMe; 36-story-just-saved shows one filled button"
    },
    "extra": {
      "measured": "2 enabled primaries (T1 END); squint #1 = \"Add your memory\" on 21-story, not the content",
      "threshold": "exactly 1 primary per screen state (skill budget, D9 anchor 3)",
      "call_sites": [
        "src/app/story/[id]/index.tsx:135",
        "src/ui/NextStory.tsx:48"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-03",
    "severity": 3,
    "gate_or_dimension": "D4",
    "scenario": [
      "T3",
      "T4"
    ],
    "user_story": [
      "US-AUD-07",
      "US-HOME-04"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/ui/Memories.tsx:28-40",
      "src/ui/Memories.tsx:18-19",
      "src/app/story/[id]/index.tsx:141",
      "src/app/story/[id]/index.tsx:206"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n \"memoryAudience\" src/ui/Memories.tsx; grep -n \"<Memories storyId\\|Also shared with\" \"src/app/story/[id]/index.tsx\"",
      "output_excerpt": "18:export const memoryAudience =   (only match: defined, never rendered in Memories())\n141:      {story.isMemory ? null : <Memories storyId={story.id} />}\n206:      {members.length > 0 ? <Text muted>Also shared with:</Text> : null}",
      "quoted_text": "<SectionHeader title=\"Memories\" />"
    },
    "observed": "On a story with memories, the \"Memories\" list (Memories.tsx:35) carries 0 words about who sees those memories; the next card on screen is \"Who can see it\", whose sentence and \"Also shared with:\" list (index.tsx:193-217) describe the original story, including readers-by-share who cannot see the memories.",
    "expected": "D4 anchor 3: the audience is said in words on the same surface as the content; the owner decision of 2026-12-12 (Memories narrows B7) makes the memory audience narrower than the story's, so it must be stated next to the memories, not left to the story's card. Severity 3: \"a privacy statement is unclear though true\".",
    "fix": "Memories.tsx: under the \"Memories\" SectionHeader render memoryAudience (already written, Memories.tsx:18) as one muted ui-size line.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"memoryAudience\" src/ui/Memories.tsx",
      "confirms_if": "exactly one match, the `export const memoryAudience =` definition at line 18",
      "fixed_if": "a second match inside the Memories() render (a Text showing memoryAudience)"
    },
    "extra": {
      "measured": "0 audience sentences on the Memories list; nearest audience text describes a wider group",
      "threshold": "audience in words on the same surface, >= 15 pt (D4 anchor 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-04",
    "severity": 2,
    "gate_or_dimension": "D4",
    "scenario": [
      "T10",
      "T4"
    ],
    "user_story": [
      "US-HOME-04",
      "US-AUD-07"
    ],
    "route": "/people",
    "state": "populated",
    "files": [
      "src/app/(tabs)/people.tsx:68-84",
      "src/ui/story.tsx:188-196"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n \"listAudience\" \"src/app/(tabs)/people.tsx\" src/ui/story.tsx",
      "output_excerpt": "src/ui/story.tsx:5 import, src/ui/story.tsx:194 {listAudience}  -- no match in people.tsx",
      "quoted_text": "<StoryCard key={s.id} story={s} />"
    },
    "observed": "Search story results (people.tsx:79-81) render StoryCards directly, not through StoryList, so the one audience sentence that replaced the per-card line in round 3 (story.tsx:192-196) is absent: matching stories you can change appear with 0 words about who can see them (only VoiceOver hears cardAudience).",
    "expected": "D4 anchor 1 is \"Story content appears with no audience stated on the same surface\"; every list of story cards says it once in words (the VC-R2-03 resolution).",
    "fix": "people.tsx StoryResults: render the same listAudience line above the results when any result has access !== \"reader\" (or extract a StoryCards component that both StoryList and Search use).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"listAudience\" \"src/app/(tabs)/people.tsx\"",
      "confirms_if": "no output",
      "fixed_if": "a match rendering listAudience above the story results"
    },
    "extra": {
      "measured": "0 audience sentences on the Search story results",
      "threshold": "1 audience sentence per story list (D4 anchor 3; VC-R2-03 resolution)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-05",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T10",
      "T3"
    ],
    "user_story": [
      "US-HOME-04",
      "US-A11Y-02"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "src/ui/story.tsx:101-112",
      "src/ui/story.tsx:126-160",
      "src/app/story/[id]/index.tsx:107-119"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -c \"isMemory\" src/ui/story.tsx; grep -n \"s.reply_to\" supabase/migrations/20261212060100_memory_fixes.sql",
      "output_excerpt": "0   (StoryCard and storyCardLabel never read isMemory; list_stories returns memories, memory_fixes.sql:299 only filters them on a kept-off page)",
      "quoted_text": "export function StoryCard({ story }: { story: Story }) {"
    },
    "observed": "A memory appears in Home, a person page and Search as an ordinary story card (\"Sam Rivera / about Dad / title / text\", VoiceOver \"Story: ...\"), and opened on its own it shows no line naming or linking the story it answers: grep finds 0 uses of isMemory in story.tsx, and LiveStoryView shows only StoryMeta, title and body above the text.",
    "expected": "D9: a control or item says what it is; one thing has one name. A memory is a reply seen by fewer people (decision 2026-12-12), so it should read as \"Sam's memory of <story>\" wherever it appears.",
    "fix": "story.tsx: when story.isMemory, the byline reads \"memory of <original heading>\" (or \"a memory\") and storyCardLabel starts \"Memory: \"; on the memory's own screen, a one-line link \"A memory of <title>\" above the text that opens replyTo when set.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -c \"isMemory\" src/ui/story.tsx",
      "confirms_if": "0",
      "fixed_if": ">= 1, and the card byline or label names it as a memory"
    },
    "extra": {
      "measured": "0 visual or spoken cues distinguishing a memory card from a story card",
      "threshold": "every item says what it is (D9 anchor 3, label consistency)",
      "call_sites": [
        "src/app/(tabs)/index.tsx:50",
        "src/app/person/[id]/index.tsx:188",
        "src/app/(tabs)/people.tsx:80"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-06",
    "severity": 2,
    "gate_or_dimension": "D4",
    "scenario": [
      "T9",
      "T2"
    ],
    "user_story": [
      "US-CONSENT-03",
      "US-A11Y-02"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:142-143",
      "src/app/story/[id]/index.tsx:312-333"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/22-story-scrolled.png#region=50,2243,1156,2316"
      ],
      "command": "grep -n \"KeepOffMyPage story={story}\\|<CoownerControls\\|testID=\\\"delete-story\\\"\" \"src/app/story/[id]/index.tsx\"; sed -n 312,333p \"src/app/story/[id]/index.tsx\" | grep -c 'accessibilityRole=\"header\"'",
      "output_excerpt": "142: CoownerControls (Edit, History, Who can see it, Delete at 271)\n143: KeepOffMyPage (rendered after)\n0",
      "quoted_text": "It stays everywhere else. It just won't be on your page, for you or anyone who views it."
    },
    "observed": "For a person a story is about, \"Keep off my page\" is the last thing on the screen, below the sharing card and the red Delete link (22-story-scrolled shows Delete as the end of the page today), with 0 headings; its explanation comes first and opens with a pronoun (\"It stays everywhere else.\") before the reader has been told what \"it\" is or what the control does.",
    "expected": "D4/D9: a consent control for the person written about (G1.4 response, US-CONSENT-03) is legible on its own: a heading in words (\"Your page\"), the effect stated after the control is named, and never visually grouped with the destructive Delete.",
    "fix": "Screen: wrap KeepOffMyPage in a Card with a header Text (\"On your page\"), put the button first and the sentence after it, starting \"This story ...\"; keep it above DangerLink. Placement on the task path is fewest-taps (handoff).",
    "fix_size": "S",
    "verify": {
      "method": "command",
      "how": "sed -n 312,333p \"src/app/story/[id]/index.tsx\" | grep -c 'accessibilityRole=\"header\"'; grep -n \"KeepOffMyPage story={story}\" \"src/app/story/[id]/index.tsx\"",
      "confirms_if": "0 headers in the KeepOffMyPage block, and it is rendered at line 143 after CoownerControls (which ends with the Delete link)",
      "fixed_if": "the block has a header Text and sits before the Delete link"
    },
    "extra": {
      "measured": "0 headings; position = last element, after Delete; explanation precedes the control",
      "threshold": "heading in words, control named before its effect, not grouped with Delete (D4 anchor 3, D9 anchor 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-07",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T10",
      "T11"
    ],
    "user_story": [
      "US-A11Y-02",
      "US-HOME-04"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "src/app/(tabs)/index.tsx:13-38",
      "src/app/(tabs)/people.tsx:97-103"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=50,478,1156,606",
        "e2e/artifacts/screens/default/14-people.png#region=50,236,1156,367",
        "e2e/artifacts/screens/dark/10-home.png#region=50,478,1156,606"
      ],
      "command": "grep -n \"router.navigate('/people')\\|accessibilityLabel=\\\"Search\\\"\" \"src/app/(tabs)/index.tsx\"; grep -n \"home-search\" \"e2e/artifacts/screens/maestro-default/2026-12-12_181619/Stories screens/logs/maestro.log\" | head -1",
      "output_excerpt": "19:      accessibilityLabel=\"Search\"\n21:      onPress={() => router.navigate('/people')}\nmaestro.log:3629 Tapping on element ... resource-id=home-search  (then 14-people: field unfocused, no keyboard)",
      "quoted_text": "onPress={() => router.navigate('/people')}"
    },
    "observed": "Home's search control is drawn as a text field (sunken fill, border, grey placeholder \"Search people and stories\") but is a button that opens Search without the ?focus=1 the Search screen waits for (people.tsx:97-103), so the field arrives unfocused with no keyboard (14-people, reached through home-search per the Maestro log); its VoiceOver name is \"Search\", the same as the Search tab; its edge is border 1.26:1 / 1.42:1 and fill 1.10:1 / 1.06:1 against the page (light / dark).",
    "expected": "D9: a control's look says what it does; a field-shaped control behaves as a field (tap, then type). G2.4: two controls on one screen with different jobs have different names.",
    "fix": "index.tsx: router.navigate({ pathname: \"/people\", params: { focus: \"1\" } }); accessibilityLabel \"Search people and stories\"; borderColor t.inputBorder like the real field (people.tsx:132).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"router.navigate\" \"src/app/(tabs)/index.tsx\"",
      "confirms_if": "router.navigate('/people') with no focus param",
      "fixed_if": "the call passes focus: '1' and the Search field opens focused"
    },
    "extra": {
      "measured": "field-look control lands on an unfocused field (0 keyboard); VO name collides with the Search tab; edge 1.26:1 light / 1.42:1 dark",
      "threshold": "look matches behaviour (D9 anchor 3); unique control names (G2.4); 3:1 edge if the edge is the cue (WCAG 1.4.11)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-08",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-CLAIM-06",
      "US-CONSENT-05"
    ],
    "route": "/you",
    "state": "populated",
    "files": [
      "src/ui/Waiting.tsx:136-157"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n \"label=\\\"Not now\\\"\\|'Not me'\\|kind=\\\"secondary\\\"\" src/ui/Waiting.tsx",
      "output_excerpt": "148: ... small kind=\"secondary\" label=\"Not now\" ...\n153:          kind=\"secondary\"\n154:          label={cantJoin ? 'Not me' : REFUSE}",
      "quoted_text": "label={cantJoin ? 'Not me' : REFUSE}"
    },
    "observed": "On a \"this is you\" offer that can't be joined, the card shows \"Not now\" and \"Not me\" as 2 identical small secondary buttons side by side, although \"Not now\" only hides the card for this app session and tells nobody, while \"Not me\" is a real refusal the sender sees (\"X said they're not Y\"); nothing on the card says which one is told to the sender.",
    "expected": "D9: controls whose consequences differ look and read differently; the decision of 2026-12-12 distinguishes the two, so the screen must too.",
    "fix": "Waiting.tsx: make \"Not now\" kind=\"ghost\" and add a caption under the row: \"Not me tells Alex. Not now tells nobody.\" (names from offer.fromName).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "sed -n 146,157p src/ui/Waiting.tsx",
      "confirms_if": "both the Not now Button and the Not me/No thanks Button have kind=\"secondary\" and no explanatory Text follows the Row",
      "fixed_if": "the two differ in kind or a sentence states which one the sender is told about"
    },
    "extra": {
      "measured": "2 visually identical buttons with different consequences (silent vs sender told)",
      "threshold": "different act, different look or words (D9 anchor 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-09",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T10",
      "T5"
    ],
    "user_story": [
      "US-NOTIF-02",
      "US-HOME-03"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "src/ui/Waiting.tsx:227-235",
      "src/ui/AboutYou.tsx:90-110"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=50,658,1156,819",
        "e2e/artifacts/screens/dark/10-home.png#region=50,658,1156,819"
      ],
      "command": "sed -n 227,236p src/ui/Waiting.tsx; node .claude/skills/audit-visual-clarity/contrast.mjs | grep \"card edge vs page\"",
      "output_excerpt": "232:    <Card onPress={() => router.push('/you')} ...>\n233:      <Text variant=\"heading\">{summary}</Text>\n| surface | background | ... | 1.10 | 3 | card edge vs page | FAIL  (dark 1.11)",
      "quoted_text": "<Card onPress={() => router.push('/you')}"
    },
    "observed": "The Home waiting banner (\"Sam asks to help look after Grandma\", 10-home) is a whole-card button with only a statement inside: no verb, chevron or button; its edge is 1.10:1 (light) / 1.11:1 (dark) card-on-page plus a hairline border at 1.26 / 1.42; the About-you card that can sit right under it looks the same but has explicit \"Read it\" / \"Got it\" buttons.",
    "expected": "D9 anchor 3: \"Every action has visible words\"; two neighbouring cards that work differently look different. WCAG 1.4.11 for a boundary that is the only cue a control is there.",
    "fix": "Waiting.tsx WaitingBanner: add a visible \"See what's waiting\" ghost Button (or a trailing \"Open\" label) inside the card; keep the whole card tappable.",
    "fix_size": "S",
    "verify": {
      "method": "command",
      "how": "sed -n 227,236p src/ui/Waiting.tsx | grep -c \"Button\\|Open\\|See \"",
      "confirms_if": "0",
      "fixed_if": ">= 1 visible action label inside the banner"
    },
    "extra": {
      "measured": "0 visible action words on a tappable card; edge 1.10:1 light, 1.11:1 dark",
      "threshold": "visible words for every action (D9 anchor 3); 3:1 sole-cue boundary (WCAG 1.4.11)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-10",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T8",
      "T10"
    ],
    "user_story": [
      "US-A11Y-01",
      "US-HOME-04"
    ],
    "route": "/",
    "state": "large-text",
    "files": [
      "src/app/(tabs)/index.tsx:45-50",
      "src/ui/AboutYou.tsx:90-110"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/10-home.png#region=0,0,1206,2622",
        "e2e/artifacts/screens/large-text/11-home-scrolled.png#region=50,2054,1156,2622"
      ],
      "command": "sed -n 45,50p \"src/app/(tabs)/index.tsx\"",
      "output_excerpt": "<SearchButton /> <WaitingBanner /> <AboutYou /> {... <NextStep />} then StoryList (listAudience line, then cards)",
      "quoted_text": "<AboutYou />"
    },
    "observed": "Home now stacks up to 5 modules above the first story (search, waiting banner, About-you card with 2 buttons, next-step link, audience sentence); at the largest size the pack, which has no About-you card, already shows 0 story text in 10-home and the first card only at the bottom of 11-home-scrolled (about 1.8 viewports down); an About-you card (17 pt heading x ~3.1 plus 2 stacked 48 pt buttons, E0 estimate about 0.6 viewport) pushes it past 2.",
    "expected": "Skill budget: screen-heights to the main content at large text <= 1; Home's content is the feed (decision 2026-12-12 \"Home is one newest-first feed\").",
    "fix": "Show the About-you story as the first feed card with a one-line \"About you\" label instead of a separate card, and drop NextStep when About-you or the waiting banner is showing, so at most 2 modules precede the feed.",
    "fix_size": "M",
    "verify": {
      "method": "screenshot",
      "how": "Open e2e/artifacts/screens/large-text/10-home.png and 11-home-scrolled.png; count viewports from the top of Home to the first story card; then sed -n 45,50p \"src/app/(tabs)/index.tsx\"",
      "confirms_if": "no story card in 10-home and the first card starting in the lower third of 11-home-scrolled; AboutYou rendered as its own module above the feed",
      "fixed_if": "first story card within the first viewport scrolled once (<= 1 screen-height) with an About-you story present"
    },
    "extra": {
      "measured": "~1.8 screen-heights to the first story at AX5 without About-you; 5 modules above the feed",
      "threshold": "<= 1 screen-height to main content (skill budget)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-11",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T7",
      "T10"
    ],
    "user_story": [
      "US-DATE-01"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:162-170",
      "src/ui/story.tsx:72-80"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "sed -n 72,80p src/ui/story.tsx",
      "output_excerpt": "return who && when ? `about ${who} · ${when}` : who ? `about ${who}` : when;",
      "quoted_text": "return who && when ? `about ${who} · ${when}` : who ? `about ${who}` : when;"
    },
    "observed": "Under \"When it happened\" undated stories are sorted last (decision 2026-12-12) but their byline drops the date silently (\"about Dad\"), so the end of an oldest-first list shows stories with no date and no label explaining why they sit after 2003.",
    "expected": "D9: the order is understandable from the screen; an absent date is said in words (\"No date yet\") rather than left blank.",
    "fix": "storyByline: when no date, append \" · no date yet\" (or show a \"No date yet\" caption before the first undated card when sort = occurred).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"no date\" src/ui/story.tsx",
      "confirms_if": "no output",
      "fixed_if": "a byline or caption that says the story has no date"
    },
    "extra": {
      "measured": "0 words marking undated stories in a date-ordered list",
      "threshold": "state said in words (D9 anchor 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-12",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T13",
      "T5"
    ],
    "user_story": [
      "US-MANAGE-01"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:300",
      "src/app/ask/[id].tsx:20",
      "src/ui/Waiting.tsx:98",
      "src/ui/Remembered.tsx:76"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -rn \"this profile\\|'s profile\\|Your profile\" src/app src/ui --include='*.tsx' | grep -v __tests__ | wc -l; grep -rn \"this page\\|'s page\\|your page\\|my page\" src/app src/ui --include='*.tsx' | grep -v __tests__ | wc -l",
      "output_excerpt": "\"profile\" in 7 on-screen strings vs \"page\" in 15+ (Hand over Dad's page, You look after this page, Keep off my page)",
      "quoted_text": "Who looks after this profile"
    },
    "observed": "One thing is named two ways: the person page's own card is headed \"Who looks after this profile\" directly under \"You look after this page\", and \"profile\" also appears in the ask sheet subtitle, \"You asked for X's profile\", \"Your profile\" and the remember card, while every other string says \"page\".",
    "expected": "D9 / skill Step 5: the same thing has the same word everywhere (decision 2026-12-12 uses \"page\" for people's profiles on screens).",
    "fix": "Replace on-screen \"profile\" with \"page\" in the 7 strings (person index:300, ask:20, Waiting:98 (twice), Waiting:106, you:28, Remembered:76).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"this profile\\|'s profile\\|Your profile\" src/app src/ui --include='*.tsx' | grep -v __tests__ | grep -v \":[0-9]*: \\* \"",
      "confirms_if": ">= 1 on-screen string uses \"profile\"",
      "fixed_if": "no on-screen string uses \"profile\""
    },
    "extra": {
      "measured": "2 nouns (page, profile) for one thing; 7 \"profile\" strings",
      "threshold": "0 label-drift pairs (skill metric)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-13",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T5",
      "T13"
    ],
    "user_story": [
      "US-CONSENT-05"
    ],
    "route": "/you",
    "state": "populated",
    "files": [
      "src/ui/Waiting.tsx:61-68",
      "src/ui/Waiting.tsx:142"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n \"If you say yes\\|'Accept'\" src/ui/Waiting.tsx",
      "output_excerpt": "63: If you say yes, you can add and change stories ...\n66: ... 'If you say yes, this page is yours to look after.'\n142: label={offer.kind === 'claim' ? \"That's me\" : 'Accept'}",
      "quoted_text": "label={offer.kind === 'claim' ? \"That's me\" : 'Accept'}"
    },
    "observed": "The helper and hand-over offer cards explain the choice as \"If you say yes, ...\" but the button under that sentence reads \"Accept\", and the sender is told \"Nothing changes until they say yes\" (person/[id]/index.tsx:283, 438).",
    "expected": "Skill Step 5: the same act has the same words; the button should be the words the sentence uses.",
    "fix": "Waiting.tsx:142: label \"Yes\" / \"Yes, help look after X\" for manager offers and \"Yes, it's mine now\" style wording for hand-over, or change the sentences to \"If you accept\".",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"'Accept'\" src/ui/Waiting.tsx",
      "confirms_if": "a match at the offer button while offerMeaning says \"say yes\"",
      "fixed_if": "button and sentence use the same verb"
    },
    "extra": {
      "measured": "1 act, 2 verbs (say yes / Accept)",
      "threshold": "0 label-drift pairs"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-14",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T13"
    ],
    "user_story": [
      "US-MANAGE-01"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:329-336",
      "src/app/person/[id]/index.tsx:442-448"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/39-offer-pending.png#region=50,380,1156,500"
      ],
      "command": "grep -n \"label=\\\"Cancel\\\"\\|'Cancel offer'\" \"src/app/person/[id]/index.tsx\"",
      "output_excerpt": "333:            label=\"Cancel\"   (helper offer)\n445:        label={cancel.isPending ? 'Cancelling…' : 'Cancel offer'}   (hand-over offer)",
      "quoted_text": "label={cancel.isPending ? 'Cancelling…' : 'Cancel offer'}"
    },
    "observed": "On one page, withdrawing a waiting offer is \"Cancel offer\" for a hand-over (39-offer-pending) but a bare \"Cancel\" for a helper ask, the same word the details editor uses to close its form (index.tsx:401); both call the same cancel.mutate.",
    "expected": "Skill Step 5: one act, one label; \"Cancel\" alone reads as closing a form, not withdrawing an ask.",
    "fix": "index.tsx:333: label \"Cancel ask\" (or \"Cancel offer\" for both).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "sed -n 329,336p \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "label=\"Cancel\" on the helper row",
      "fixed_if": "label names the offer, matching line 445"
    },
    "extra": {
      "measured": "1 act, 2 labels on one route",
      "threshold": "0 label-drift pairs"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-15",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T5",
      "T10"
    ],
    "user_story": [
      "US-CLAIM-11"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "src/ui/AboutYou.tsx:107",
      "src/app/person/[id]/index.tsx:220"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -rn \"label=\\\"Got it\\\"\" src/ui src/app",
      "output_excerpt": "AboutYou.tsx:107 small kind=\"ghost\" label=\"Got it\"\nperson/[id]/index.tsx:220 small label=\"Got it\"  (primary)",
      "quoted_text": "<Button testID=\"arrival-ok\" small label=\"Got it\" onPress={() => setSeen(true)} />"
    },
    "observed": "Putting a one-time note away is \"Got it\" in both new notes, but it is a ghost link on Home's About-you card and a filled primary on the arrival note, so the same quiet act carries the heaviest weight on the page in one place.",
    "expected": "Skill Step 5: the same act has the same label, kind and position.",
    "fix": "person/[id]/index.tsx:220: kind=\"ghost\" (or secondary) to match AboutYou.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"label=\\\"Got it\\\"\" src/ui src/app",
      "confirms_if": "one with kind=\"ghost\" and one with no kind",
      "fixed_if": "both share the same kind"
    },
    "extra": {
      "measured": "1 act, 2 button kinds (ghost vs primary)",
      "threshold": "0 label-drift pairs"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-16",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T10",
      "T11"
    ],
    "user_story": [
      "US-HOME-04"
    ],
    "route": "/people",
    "state": "populated",
    "files": [
      "src/app/(tabs)/people.tsx:68-84",
      "src/ui/story.tsx:146"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n \"numberOfLines={4}\" src/ui/story.tsx; grep -n \"<StoryCard\" \"src/app/(tabs)/people.tsx\"",
      "output_excerpt": "146:        <MentionText body={story.body} numberOfLines={4} />\n80:        <StoryCard key={s.id} story={s} />",
      "quoted_text": "<MentionText body={story.body} numberOfLines={4} />"
    },
    "observed": "A story found by Search shows its first 4 lines only, with no highlight or excerpt of the matched words, so a match in paragraph 3 (search_stories searches the whole visible text) appears with 0 visible reason it was found.",
    "expected": "D9: a result says why it is there; search results show the matching words.",
    "fix": "StoryResults: pass the query to StoryCard and, when the match is not in the first lines, show a one-line excerpt around it (bold the words).",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -n \"export function StoryCard\" src/ui/story.tsx; grep -n \"<StoryCard\" \"src/app/(tabs)/people.tsx\"",
      "confirms_if": "StoryCard takes only { story } and Search passes only story={s} (the query never reaches the card)",
      "fixed_if": "the search result card receives the query and shows or highlights the matched words"
    },
    "extra": {
      "measured": "0 matched-word cues per result",
      "threshold": "result shows why it matched (D9)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-17",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-A11Y-01"
    ],
    "route": "/people",
    "state": "populated",
    "files": [
      "src/app/(tabs)/people.tsx:109",
      "src/app/(tabs)/you.tsx:22",
      "src/app/(tabs)/index.tsx:45"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/14-people.png#region=0,0,1206,400",
        "e2e/artifacts/screens/default/12-you-waiting.png#region=0,0,1206,400"
      ],
      "command": "grep -n \"<Screen tab\" \"src/app/(tabs)/people.tsx\" \"src/app/(tabs)/you.tsx\" \"src/app/(tabs)/index.tsx\"",
      "output_excerpt": "people.tsx:109 <Screen tab onRefresh=...>  (no title)\nyou.tsx:22 <Screen tab title=\"You\">\nindex.tsx:45 <Screen tab title=\"Stories\" ...>",
      "quoted_text": "<Screen tab onRefresh={() => profiles.refetch()}>"
    },
    "observed": "Search is the only tab with no display title: it opens straight onto a field and \"Add a person\" (14-people), while Home, Write and You each start with a 32 pt title; with the field unfocused the screen never says \"Search\".",
    "expected": "D9: consistent page structure across tabs; the screen names itself.",
    "fix": "people.tsx: <Screen tab title=\"Search\"> (the field and button stay below it).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"<Screen tab\" \"src/app/(tabs)/people.tsx\"",
      "confirms_if": "no title= prop",
      "fixed_if": "title=\"Search\" (or similar)"
    },
    "extra": {
      "measured": "1 of 4 tabs without a title",
      "threshold": "every tab names itself (consistency, D9)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R4-18",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T10"
    ],
    "user_story": [
      "US-A11Y-01"
    ],
    "route": "/",
    "state": "populated",
    "files": [
      "src/ui/Avatar.tsx:34-39"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [],
      "command": "grep -n \"fontSize: Math.round\" src/ui/Avatar.tsx; grep -rn \"<Avatar\" src/app src/ui --include='*.tsx' | grep -o \"size={[0-9]*}\"",
      "output_excerpt": "36: fontSize: Math.round(size * 0.38)  -> 15 (size 40), 12 (size 32, Memories.tsx:51), 30 (size 80, person page)",
      "quoted_text": "fontSize: Math.round(size * 0.38)"
    },
    "observed": "The new Avatar computes its own font size outside theme.type, adding 12 pt and 30 pt to the rendered sizes (32, 22, 17, 16, 15 from the theme), so 7 distinct sizes render against a budget of 6; it also sets allowFontScaling={false}.",
    "expected": "Skill metric: <= 6 distinct font sizes; sizes come from theme.ts. Initials are decorative (hidden from VoiceOver), so this is token conformance, not G2.3.",
    "fix": "Avatar: take sizes from a small table in theme.ts (e.g. 32 -> caption 15, 40 -> ui 16, 80 -> display 32).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"fontSize:\" src/ui/Avatar.tsx",
      "confirms_if": "a computed fontSize",
      "fixed_if": "no fontSize literal or computation in Avatar.tsx"
    },
    "extra": {
      "measured": "7 distinct font sizes",
      "threshold": "<= 6 (skill metric)"
    }
  }
]
```

## 5. Not assessed, and why

- **G2.4 reading order**: needs VoiceOver on a device.
- **E1 states missing from the pack** (E0 only). These are:
  - Search with a query (people results and story results)
  - the About-you card
  - the Memories list
  - a memory as a card and as its own screen
  - "Keep off my page" and "Show on my page"
  - `/invite/[token]` while loading and on failure
  - the helper and hand-over offer cards on You and the Home banner, including the "Not now"/"Not me" pair
  - the memory composer
  - the open date picker and "Add when it happened"
  - undated stories under "When it happened"
  - the arrival note
  - the reader's deleted-story view.
- **G2.3 at AX5 for those states**: Unverified (no PNG). The code uses `Row stack` and full-width Buttons, so the round-3 fixes should apply.
- **Dark variant of those states**: Unverified.
- **Five-second and squint tests**: run in full only on 10, 14, 15, 21, 22 and 36 (default). The other screens carry the round-3 verification unchanged (no `src/` change touched them since then except through shared components already checked).
- **Hallway test with a person over 65 (D9 anchor 4) and tester comprehension (D4 anchor 4)**: E2, not claimed.

## 6. Handoffs

- -> audit-activation-loop: the teller is offered "Add your memory" on their own story, including right after saving it. Owners should decide whether the teller adds memories to their own story at all (`src/app/story/[id]/index.tsx:134`).
- -> audit-activation-loop: a signed-out person who opens an invite link is sent to the plain sign-in screen. Nothing tells them a story is waiting for them (`src/app/invite/[token].tsx:25-28`).
- -> audit-fewest-taps: "Keep off my page" sits after the sharing card and the Delete link. At the largest size it is several screens below the story, on the T9 path (`src/app/story/[id]/index.tsx:143`).
- -> audit-fewest-taps: Home's search control costs a second tap before typing, because the field is not focused (`src/app/(tabs)/index.tsx:21`). The look is filed as VC-R4-07.
- -> audit-fewest-taps: defaults. The memory composer pre-fills the original story's date (`src/app/(tabs)/create.tsx:176`). "Add when it happened" sets the current year the moment it is opened (`src/ui/OccurredPicker.tsx:63-67`).
- -> audit-functionality: after leaving the "Add your memory" composer without saving, the Write tab keeps showing that composer for the old story, because `seed.replyTo` persists until save or cancel (`src/app/(tabs)/create.tsx:21-27,57`).
- -> audit-functionality: "Remove from my stories" removes the reader at once and navigates back. There is no confirmation and no undo (`src/app/story/[id]/index.tsx:157-166`).
- -> audit-functionality: the card VoiceOver audience (`cardAudience`) says "anyone it's shared with" on memories, which can never be shared. It is wider, not narrower, so it is probably fine under G1.2. Truth is functionality's to judge (`src/ui/story.tsx:68,108`).
- -> audit-enjoyability: the tone of the About-you line ("<teller> wrote about you: <title>") for someone who never asked to be written about, and whether "Got it" is the right ending (`src/ui/AboutYou.tsx:89,107`).

## 7. Proposals (E0, unscored)

- One "Memories" pattern everywhere (US-HOME-04, ACT-04): use the same small "memory" label on the card byline, the card's VoiceOver name, the memory's own screen ("A memory of <title>") and the Memories list header. A single helper in `story.tsx` would serve VC-R4-03 and VC-R4-05 together.
- A shared `StoryCards` list component (US-HOME-04, US-AUD-07). Home, the person page and Search would render cards through one component that always prints the audience line once. This stops VC-R4-04-type drift whenever a new list appears.
- "On your page" card for the person written about (US-CONSENT-03): a heading, "Keep off my page" first, the effect in one sentence, and later the removal request in the same card.
- Button `kind="ghost-danger"` in `components.tsx` to replace the screen-local `DangerLink` (the TODO at `story/[id]/index.tsx:286`), so destructive links share one look (US-DELETE-01).

## 8. Appendices

### Appendix A. Contrast tables (`node .claude/skills/audit-visual-clarity/contrast.mjs`)

### light

| fg | bg | fg hex | bg hex | ratio | threshold | kind | result |
|---|---|---|---|---|---|---|---|
| text | background | #2B231D | #F7F1E8 | 13.74 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | surface | #2B231D | #FFFCF7 | 15.08 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | surfaceSunken | #2B231D | #EFE6D8 | 12.48 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | accentSoft | #2B231D | #F3DFD3 | 11.98 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | dangerSoft | #2B231D | #F6DCDC | 11.90 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | background | #6E6157 | #F7F1E8 | 5.33 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | surface | #6E6157 | #FFFCF7 | 5.85 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | surfaceSunken | #6E6157 | #EFE6D8 | 4.84 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | accentSoft | #6E6157 | #F3DFD3 | 4.65 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | dangerSoft | #6E6157 | #F6DCDC | 4.61 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | background | #A4492A | #F7F1E8 | 5.25 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | surface | #A4492A | #FFFCF7 | 5.76 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | surfaceSunken | #A4492A | #EFE6D8 | 4.76 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | accentSoft | #A4492A | #F3DFD3 | 4.57 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | dangerSoft | #A4492A | #F6DCDC | 4.54 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | background | #8A3B1F | #F7F1E8 | 6.86 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | surface | #8A3B1F | #FFFCF7 | 7.53 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | surfaceSunken | #8A3B1F | #EFE6D8 | 6.23 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | accentSoft | #8A3B1F | #F3DFD3 | 5.98 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | dangerSoft | #8A3B1F | #F6DCDC | 5.94 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | background | #A12B2B | #F7F1E8 | 6.46 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | surface | #A12B2B | #FFFCF7 | 7.09 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | surfaceSunken | #A12B2B | #EFE6D8 | 5.86 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | accentSoft | #A12B2B | #F3DFD3 | 5.63 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | dangerSoft | #A12B2B | #F6DCDC | 5.59 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | background | #3F6B45 | #F7F1E8 | 5.50 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | surface | #3F6B45 | #FFFCF7 | 6.03 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | surfaceSunken | #3F6B45 | #EFE6D8 | 4.99 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | accentSoft | #3F6B45 | #F3DFD3 | 4.80 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | dangerSoft | #3F6B45 | #F6DCDC | 4.76 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accentText | accent | #FFFFFF | #A4492A | 5.89 | 4.5 | text on filled primary | PASS |
| accentText | danger | #FFFFFF | #A12B2B | 7.25 | 4.5 | text on filled danger (if used) | PASS |
| border | surface | #E3D7C6 | #FFFCF7 | 1.39 | 3 | boundary (WCAG 1.4.11, if only cue) | FAIL |
| border | background | #E3D7C6 | #F7F1E8 | 1.26 | 3 | boundary (WCAG 1.4.11, if only cue) | FAIL |
| border | surfaceSunken | #E3D7C6 | #EFE6D8 | 1.15 | 3 | boundary (WCAG 1.4.11, if only cue) | FAIL |
| inputBorder | surface | #968676 | #FFFCF7 | 3.44 | 3 | text field edge (WCAG 1.4.11, only cue) | PASS |
| inputBorder | background | #968676 | #F7F1E8 | 3.13 | 3 | text field edge (WCAG 1.4.11, only cue) | PASS |
| surface | background | #FFFCF7 | #F7F1E8 | 1.10 | 3 | card edge vs page (if only cue) | FAIL |
| accentSoft | surface | #F3DFD3 | #FFFCF7 | 1.26 | 3 | chip fill vs card (if only cue) | FAIL |
| accent | accentSoft | #A4492A | #F3DFD3 | 4.57 | 3 | selected vs unselected chip fill | PASS |
| surface | surfaceSunken | #FFFCF7 | #EFE6D8 | 1.21 | 3 | selected segment vs Segmented track (if only cue) | FAIL |
| surfaceSunken fill | background | #EFE6D8 | #F7F1E8 | 1.10 | - | disabled button visual weight vs page (for squint test) | INFO |
| surfaceSunken fill | surface | #EFE6D8 | #FFFCF7 | 1.21 | - | disabled button visual weight vs page (for squint test) | INFO |

### dark

| fg | bg | fg hex | bg hex | ratio | threshold | kind | result |
|---|---|---|---|---|---|---|---|
| text | background | #F3EAE0 | #1B1714 | 14.97 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | surface | #F3EAE0 | #26201C | 13.52 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | surfaceSunken | #F3EAE0 | #14110F | 15.81 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | accentSoft | #F3EAE0 | #3D2A20 | 11.39 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| text | dangerSoft | #F3EAE0 | #3E2222 | 12.12 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | background | #B3A598 | #1B1714 | 7.42 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | surface | #B3A598 | #26201C | 6.70 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | surfaceSunken | #B3A598 | #14110F | 7.84 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | accentSoft | #B3A598 | #3D2A20 | 5.64 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| textMuted | dangerSoft | #B3A598 | #3E2222 | 6.01 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | background | #E08A64 | #1B1714 | 6.77 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | surface | #E08A64 | #26201C | 6.12 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | surfaceSunken | #E08A64 | #14110F | 7.15 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | accentSoft | #E08A64 | #3D2A20 | 5.15 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accent | dangerSoft | #E08A64 | #3E2222 | 5.48 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | background | #F0A584 | #1B1714 | 8.84 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | surface | #F0A584 | #26201C | 7.98 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | surfaceSunken | #F0A584 | #14110F | 9.33 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | accentSoft | #F0A584 | #3D2A20 | 6.72 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| mention | dangerSoft | #F0A584 | #3E2222 | 7.15 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | background | #EE8B8B | #1B1714 | 7.38 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | surface | #EE8B8B | #26201C | 6.66 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | surfaceSunken | #EE8B8B | #14110F | 7.79 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | accentSoft | #EE8B8B | #3D2A20 | 5.61 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| danger | dangerSoft | #EE8B8B | #3E2222 | 5.97 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | background | #9CC7A2 | #1B1714 | 9.42 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | surface | #9CC7A2 | #26201C | 8.50 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | surfaceSunken | #9CC7A2 | #14110F | 9.94 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | accentSoft | #9CC7A2 | #3D2A20 | 7.16 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| success | dangerSoft | #9CC7A2 | #3E2222 | 7.62 | 4.5 | text (3.0 if >=18pt or bold) | PASS |
| accentText | accent | #1B1714 | #E08A64 | 6.77 | 4.5 | text on filled primary | PASS |
| accentText | danger | #1B1714 | #EE8B8B | 7.38 | 4.5 | text on filled danger (if used) | PASS |
| border | surface | #3A322C | #26201C | 1.28 | 3 | boundary (WCAG 1.4.11, if only cue) | FAIL |
| border | background | #3A322C | #1B1714 | 1.42 | 3 | boundary (WCAG 1.4.11, if only cue) | FAIL |
| border | surfaceSunken | #3A322C | #14110F | 1.50 | 3 | boundary (WCAG 1.4.11, if only cue) | FAIL |
| inputBorder | surface | #85776B | #26201C | 3.71 | 3 | text field edge (WCAG 1.4.11, only cue) | PASS |
| inputBorder | background | #85776B | #1B1714 | 4.11 | 3 | text field edge (WCAG 1.4.11, only cue) | PASS |
| surface | background | #26201C | #1B1714 | 1.11 | 3 | card edge vs page (if only cue) | FAIL |
| accentSoft | surface | #3D2A20 | #26201C | 1.19 | 3 | chip fill vs card (if only cue) | FAIL |
| accent | accentSoft | #E08A64 | #3D2A20 | 5.15 | 3 | selected vs unselected chip fill | PASS |
| surface | surfaceSunken | #26201C | #14110F | 1.17 | 3 | selected segment vs Segmented track (if only cue) | FAIL |
| surfaceSunken fill | background | #14110F | #1B1714 | 1.06 | - | disabled button visual weight vs page (for squint test) | INFO |
| surfaceSunken fill | surface | #14110F | #26201C | 1.17 | - | disabled button visual weight vs page (for squint test) | INFO |

### print (src/domain/book.ts on #FFFFFF)

| rule | colour | ratio | font-size | threshold | result |
|---|---|---|---|---|---|
| body | #2b2622 | 14.97 | 14pt | 4.5 | PASS |
| .cover h1 | (inherits) | - | 34pt | 4.5 | INFO |
| .cover p | #7a6f66 | 4.89 | - | 4.5 | PASS |
| .story h2 | (inherits) | - | 17pt | 4.5 | INFO |
| .meta | #5f554d | 7.26 | 12pt | 4.5 | PASS |

### Appendix B. Off-token grep and font sizes

```
src/app/(tabs)/people.tsx:42:        <View style={{ flex: 1, gap: 2 }}>
src/ui/StoryComposer.tsx:215:          <Card style={{ padding: space.sm, gap: 0 }}>
src/ui/Avatar.tsx:36:        style={{ color: t.mention, fontWeight: '700', fontSize: Math.round(size * 0.38) }}
src/ui/components.tsx:162:      <Text style={{ color: fg, fontWeight: '600', fontSize: 16 }}>{label}</Text>
src/ui/components.tsx:369:  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
src/ui/components.tsx:370:  segmentedStacked: { flexDirection: 'column', gap: 2 },
src/ui/modal.tsx:19:      <Text maxFontSizeMultiplier={1.5} style={{ color: t.accent, fontSize: 17 }}>
```

Distinct rendered font sizes:
- From the theme: 32 (display), 22 (title), 17 (heading, body), 16 (ui, Button label), 15 (caption, overline).
- Literals: Button 16 and modal Cancel 17, both already counted. Avatar `Math.round(size * 0.38)` gives 15, 12 and 30.
- Total: 7 (32, 30, 22, 17, 16, 15, 12).

### Appendix C. Component pass (E0)

| Component | Visible minHeight / minWidth | hitSlop | Text variant (pt) | accessibilityRole | Label source | State shown by more than colour? |
|---|---|---|---|---|---|---|
| Text (`components.tsx:24`) | n/a | n/a | default ui 16; display capped 1.7x, title 2.4x | inherits | children | n/a |
| Screen (`:46`) | n/a | n/a | title display 32 | header on the title | `title` | n/a |
| Card (`:104`) | content | none | n/a | button when onPress | `accessibilityLabel` prop | pressed opacity only. A tappable card with only a statement inside reads as not tappable (VC-R4-09) |
| Button (`:126`) | 48 (small 44); radius lg at AX sizes | 6 (extra) | 16 / 600, scales | button | label | disabled uses a neutral fill plus the muted label, not colour alone |
| Chip (`:167`) | 44 | none | ui 16 / 600 | button, or text when not tappable | label | selected shows a check mark |
| useStacked (`:205`) | n/a | n/a | n/a | n/a | n/a | stacks above fontScale 1.35 |
| Segmented (`:209`) | 44 per option | none | ui 16, 600 when selected | tablist / tab | `label` | selected shows a fill plus weight (accepted round 2) |
| Field (`:251`) | input padding 12, inputBorder 3.13-4.11:1 | n/a | label overline 15, input ui 16 / body 17 | TextInput, labelled | `label` | an error shows a danger border plus a caption text |
| SectionHeader (`:291`) | n/a | n/a | overline 15 | header | title | n/a |
| EmptyState (`:304`) | n/a | n/a | title 22, body 16 | **none on the title** (VC-R4-01) | n/a | n/a |
| Row (`:321`) | n/a | n/a | n/a | n/a | n/a | stacks with `stack` at AX sizes |
| Avatar (`Avatar.tsx:19`) | 32/40/80, not interactive | n/a | computed 12/15/30, no scaling | hidden | name beside it | n/a |
| AboutYou card (`AboutYou.tsx:80`) | Buttons 44 | 6 | heading 17 | text; buttons "Read it", "Got it" | visible words | n/a |
| MemoryCard (`Memories.tsx:43`) | Card | none | ui 16 / 700, heading 17, body 17 (6 lines) | button | "Memory from <who>: …" | n/a. Nothing marks it as a memory outside the Memories list (VC-R4-05) |
| MentionText link (`story.tsx:15`) | ~26 line height, no padding | none | body 17 / 600 | link when openable | the text | underlined when openable (accepted) |
| StoryCard (`story.tsx:126`) | Card | none | ui 16 name, caption 15 byline, title 22, body 17 | button | `storyCardLabel` | "Shared with you" in words |
| StoryPersonChip (`story.tsx:115`) | Chip 44 | none | 16 | button / text | "Ask about X" verb | in words |
| WaitingBanner (`Waiting.tsx:227`) | Card | none | heading 17 | button | "<summary>, waiting for you" | no visible action word (VC-R4-09) |
| OfferCard / RequestCard (`Waiting.tsx:115,162`) | small Buttons 44, stacked | 6 | heading 17, ui 16 | buttons | visible words | "Not now" and "Not me" look identical (VC-R4-08) |
| SearchButton (`(tabs)/index.tsx:13`) | 44 | none | ui 16 muted | button | "Search" (collides with the tab) | n/a (VC-R4-07) |
| Search field (`people.tsx:110`) | 44, inputBorder | n/a | ui 16 | TextInput | "Search people and stories" | n/a |
| KeepOffMyPage (`story/[id]/index.tsx:312`) | small Button 44 | 6 | ui 16 muted sentence | button | label | state said in words; no heading (VC-R4-06) |
| InviteLink (`story/[id]/index.tsx:341`) | small Button 44 | 6 | caption 15 | button | "Invite with a link" | disabled while pending |
| DangerLink (`story/[id]/index.tsx:288`) | 44 | 6 | 16 / 600 danger | button | label | disabled turns muted (it is also disabled) |
| OccurredPicker (`OccurredPicker.tsx:41`) | ghost Buttons 44, Chips 44, Day field 96 wide | 6 | overline 15, ui 16 | buttons / tabs | visible words | month chips show a check mark |
| StoryComposer (`StoryComposer.tsx`) | Chips 44, inputs at least 200 | n/a | overline 15, body 17 | inputs labelled | "Story" | "Adding to: <title>" in memory mode |
| CancelButton (`modal.tsx`) | 44 | n/a | 17, capped 1.5x | button | "Cancel" | n/a |

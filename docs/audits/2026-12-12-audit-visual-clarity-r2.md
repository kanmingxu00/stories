# Audit: visual clarity, round 2 delta (audit-visual-clarity)

- Date: 2026-12-12
- Git SHA: 78d5e90 (branch `improve/2026-12-12-wave3`); round 1 base `feat/quality-skills` (4316cf5); diff reviewed: `git diff --stat feat/quality-skills..HEAD -- src` (58 files, waves 1-3, PRs #14-#16).
- Evidence pack (E1): `e2e/artifacts/screens/` generated 2026-12-12 10:31 (`index.md`); last commit touching `src/` 2026-12-12 09:04, so the pack is current. default 36 PNG, dark 36 PNG, large-text 22 PNG (01-26; the run stops in the composer, see VC-R2-06). Extra: `e2e/artifacts/screens/maestro-large-text/2026-12-12_101947/.../step-196-scrollUntilVisible-story-title.png`.
- Highest evidence level: E1. Code, grep and `contrast.mjs` are E0.
- Coverage: 36 default + 36 dark + 22 large-text = 94 of 108 screen x variant states (large-text 27-39 not captured). Scenarios T1, T4, T8, T11 (4 of 4), plus T2/T5 screens.
- Mode: ROUND 2 DELTA (stories-improve O7.2/O9). Owner decisions not re-raised: ACT-01/02/10, ACT-03, ACT-04, ACT-05, ACT-12, FN-12, FN-16, TAP-02 (the 'When: Dec 12, 2026' default seen in 25/27 is TAP-02), JOY-04, JOY-14 ('look after' role nouns), FN-06 part, VC-23 part (14pt print body).

## 1. Scorecard

### Gates

| Gate | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| G2 Accessibility | Fail (7 of 8 lines) | **Fail (1 of 8 lines: G2.3)** | Only G2.3 still fails, on new large-text evidence (VC-R2-01, VC-R2-02). |

| G2 line | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| G2.1 44 pt targets | Fail | Pass | Chip 44, segment 44, small Button 44, CancelButton 44 (modal.tsx:32), DangerLink 44 (story/[id]/index.tsx:264). Inline mention link unpadded but now visibly a link with a 44 pt chip alternative. |
| G2.2 contrast | Fail (boundary) | Pass | 0 text failures in 30+30 pairs; input edge 3.13-4.11:1 (inputBorder). Card edge, chip fill and selected segment still < 3:1 but are not the sole cue. |
| G2.3 Dynamic Type | Fail | **Fail** | 13-you-scrolled: 'No thanks' off screen; 21-story: 'Hist/ory'; 17-person-scrolled-more: 'Sort and filter' clipped (VC-R2-01); Cancel clipped on 3 sheets (VC-R2-02). VC-06 resolved. |
| G2.4 VoiceOver | Fail | Pass (names/roles); order Unverified | Card labels carry title, spoken date, teller, audience; 7 header roles. Traversal order needs a device. |
| G2.5 colour only | Fail | Pass | Chip check mark; mention underline; Segmented weight; field error text. |
| G2.6 timers / motion | Fail | Pass | `grep setTimeout\|setInterval src/app src/ui`: 0; no custom animation. |
| G2.7 code entry | Pass | Pass | sign-in.tsx: oneTimeCode, strip-then-slice; code field now focused on the code step (default/30-code.png shows the number pad). |
| G2.8 gestures | Fail | Pass | All 4 sheets have a worded Cancel (modal.tsx:28). |

### Dimensions (capped at 3, E1)

| # | Dimension | Round 1 | Round 2 | Deciding clause |
|---|---|---|---|---|
| D4 | Who can see what | 1 | **2** | Every card, the composer and the story screen now say in words who can see it (anchor 2 met), but the card line is generic, worded differently from the composer, and not tappable to list readers by name with reasons (anchor 3 not met). VC-R2-03. |
| D9 | Readability, older-user fit | 1 | **2** | Every target is 44 pt, contrast passes, meaningful text is >= 15 pt, no capitals; held at 2 by 'rows have fixed sizes that cannot grow with the text' (VC-R2-01) and words broken mid-word at the largest size (VC-R2-05). |

### Per flow (lens owns T1, T4, T8, T11)

| Flow | D4 r1 -> r2 | D9 r1 -> r2 | G2 lines failing r1 -> r2 |
|---|---|---|---|
| T1 first story (create, just saved) | 1 -> 2 | 1 -> 2 | 2.1, 2.2, 2.5 -> 2.3 suspected at largest size (composer, VC-R2-06, unverified) |
| T4 manage a person (person, give, story) | 1 -> 2 | 1 -> 2 | 2.1, 2.2, 2.4, 2.8 -> 2.3 (Edit/History, Sort and filter, Cancel) |
| T8 Walter reads about himself (sign-in, home, story) | 1 -> 2 | 1 -> 2 | 2.1, 2.3, 2.4 -> 2.3 (title mid-word splits are D9, not clipping) |
| T11 tell as someone else / edit | 1 -> 2 | 1 -> 2 | 2.1, 2.5, 2.8 -> 2.3 (Cancel on edit sheet, by code) |

### Per screen (changed screens; default unless noted)

| Route | State (shot) | Five-second | Squint #1 | Enabled primaries | D4 | D9 | G2 lines failed |
|---|---|---|---|---|---|---|---|
| /  | populated Alex (10, 11) | yes | waiting banner, then card title | 0 (list) | 2 | 2 | 2.3 (title splits; segment now stacks) |
| /  | empty Priya (32) | yes | 'Write a story' in starter card | 1 | n/a | 2 | none |
| /story/[id] | co-owner Sam (03) | yes (chips now say what they do) | title | 0 (Share disabled until email) | 2 | 2 | none at default |
| /story/[id] | just saved (36) | yes | 'Write another story about Dad' | 1 | 2 | 2 | 2.3 large (Edit/History) |
| /story/[id] | 2 versions (21, 22) | yes | title / story text | 0 | 2 | 2 | 2.3 large (21: 'Hist/ory') |
| /story/[id] | deleted (38) | yes | Restore, then pink 'Delete permanently' | 1 | n/a | 2 | none (VC-R2-07 style drift) |
| /ask/[id] | asking (04) | yes | 'Send request' | 1 | n/a | 2 | 2.3 large (Cancel) |
| /ask/[id] | sent (05) | partial (form still editable) | 'Done' | 1 | n/a | 2 | 2.3 large (Cancel) |
| /you | waiting (12, 13) | yes | request card | 0 (equal-weight consent pair, by design) | n/a | 2 | 2.3 large ('No thanks' off screen) |
| /person/[id] | Dad (15-18) | yes | 'Write a story about Dad' | 1 | 2 | 2 | 2.3 large ('Sort and filter'); 4 full-width buttons (VC-R2-04) |
| /person/[id] | offer pending (39) | yes | 'Write a story about Dad' | 1 | 2 | 2 | none at default |
| /person/[id]/give | give (20) | yes | title, then disabled Send (neutral) | 0 until email | n/a | 2 | 2.3 large (Cancel) |
| /create | empty (25) | yes | '✓ Me' chip / body box | 0 (Save disabled, neutral) | 2 | 2 | none at default; 25 large: teller chips scroll sideways with a cut-off 'Gr' as the affordance |
| /create | ready (27, 28) | yes | 'Save story' | 1 | 2 | 2 | none at default |
| /welcome | claim card (31) | yes | card heading | 0 (That's me / Not me equal weight, consent) | n/a | 2 | none |
| /welcome | name (31-welcome) | yes | name field (disabled Start is neutral now) | 0 until name | n/a | 2 | none |
| /sign-in | code (30) | yes | code field, keyboard up | 0 until 6 digits | n/a | 2 | none |
| /you | new (35) | yes | name card | 0 | n/a | 2 | none |

Dark (36 shots): nothing vanishes; input edges now visible (3.71-4.11:1); disabled buttons render as a darker well (#14110F) with 7.84:1 labels, calm rather than glaring; accent primary #E08A64 reads well. No dark-only finding.

## 2. Metrics

| Metric | Budget | Round 1 | Round 2 |
|---|---|---|---|
| Contrast failing, text (light / dark) | 0 | 0 / 0 | 0 / 0 |
| Contrast, sole-cue boundaries failing | 0 | 1 / 1 | 0 / 0 (inputBorder 3.13 / 4.11 on background) |
| Interactive targets under 44 pt | 0 | 4 components, 32 call sites | 0 (inline mention link has a 44 pt chip alternative) |
| Enabled primaries per state | exactly 1 (0 on read-only) | 0 on 12 interactive states | 0 on 7 states where the action is disabled until input (by design) or a deliberate equal-weight consent pair (12, 31-claim); story-just-saved now 1 |
| Full-width buttons in first viewport | <= 2 | story 4, deleted 3 | person 4 (VC-R2-04), deleted 3; story now 1 + a 2-up row |
| Squint #1 = primary or content | yes | no on 21/36, 25, 31-welcome, 20, 29 | yes everywhere checked (36, 21, 15, 25, 32 squinted) |
| Five-second match | yes | yes 26, partial 3, no 1 | yes 17, partial 1 (05 sent) |
| Meaningful text < 15 pt or capitals | 0 | 29 runs | 0 (caption/overline 15 pt, sentence case) |
| Distinct font sizes | <= 6 | 7 | 5 (32, 22, 17, 16, 15) |
| Off-token literals | 0 | 5 | 6: people.tsx:20 gap 2, StoryComposer.tsx:174 gap 0, modal.tsx:18 fontSize 17 (new), components.tsx:153 fontSize 16, :328 padding 3, :329 gap 2 |
| Clipped/overlapping/split items at large text | 0 | 02: 2; 91: 1 | 04/05/20: Cancel clipped (3); 13: 1 control off screen; 21: 1 split label; 17: 1 clipped action; 02/17/13: 3 mid-word word splits |
| Screen-heights to main content at large text | <= 1 | 02: 0; 03: 0 | 02: 0; 03: 0; 10: 1; 15: 2 (VC-R2-04); 21: 0; 25: 1 (body starts at bottom of first shot) |
| Dark boundary failures | 0 | 1 | 0 |
| Timer dismissals | 0 | 1 | 0 |
| Label-drift pairs | 0 | 8 | 3: card vs composer audience sentence (VC-R2-03), 'Mark as passed away' vs 'Mark as remembered' (VC-R2-08), live 'Delete' link vs 'Delete permanently' button (VC-R2-07) |
| D10 appearance (not scored) | - | - | Errors now look designed: LoadError says what failed plus 'Try again' (ErrorState.tsx:10-17); CantOpen uses EmptyState with Back. Home empty state (32) asks one question with one button. Sort control still shows with 0 stories (32). |

### Large-text composer stall: is it a real-user problem?

The run stops at `common/dismiss_composer_keyboard.yaml` (scroll UP until `story-title` is 30% visible, 60 s). step-196 shows the page scrolled to the body/About/When block with the body still focused; the Title field never comes back. Assessment: **partly tooling, partly real**. Maestro swipes from screen centre, which at the largest size lands inside the focused, grown body TextInput; XCUITest drags that start in a focused text view are often taken as caret or selection moves. A person can start a drag on the labels or margins, and the Screen ScrollView has `keyboardDismissMode="interactive"` (components.tsx:75). But the body has no maxHeight (StoryComposer.tsx:212), so with a long story almost the whole visible area is that field, and the keyboard bar offers only Save, with no way to hide the keyboard. Filed as VC-R2-06 (severity 2, PLAUSIBLE until checked on a device), not as a G2.3 Fail.

## 3. Carried round-1 findings

| ID | Status | Evidence |
|---|---|---|
| VC-01 | RESOLVED | src/ui/modal.tsx:28 modalOptions() sets headerLeft CancelButton; used by all 4 modal screens (src/app/_layout.tsx:89,91,93,95); default/04-ask.png shows Cancel. (Literal verify grep on _layout.tsx prints 0, but fixed_if allows the shared options object.) Large-text clipping of the new Cancel is filed as VC-R2-02. |
| VC-02 | RESOLVED | grep setTimeout src/app/ask/[id].tsx: no output; src/app/ask/[id].tsx:40-43 shows 'Sent.' plus a Done button (default/05-ask-sent.png). |
| VC-03 | RESOLVED | src/ui/components.tsx:325 chip minHeight: 44; label is ui 16 pt (components.tsx:187); large-text/25-create.png chips 44 pt+. |
| VC-04 | RESOLVED | src/ui/components.tsx:332 segment minHeight: 44. |
| VC-05 | RESOLVED | src/ui/components.tsx:317 buttonSmall: { minHeight: 44, ... }. |
| VC-06 | RESOLVED | src/ui/components.tsx:208 stacks Segmented when fontScale > 1.35; large-text/11-home-scrolled.png shows 'Recently added' / 'When it happened' stacked with whole words. |
| VC-07 | RESOLVED | src/ui/story.tsx:68-76 storyCardLabel = title + spoken date ('around 1962', occurred.ts:92) + teller + audience; people.tsx:19 PersonRow label includes subtitle. |
| VC-08 | RESOLVED | accessibilityRole="header" now on SectionHeader (components.tsx:276), story title (story/[id]/index.tsx:107), person heading (person/[id]/index.tsx:62) and card headings (7 matches). |
| VC-09 | RESOLVED | src/ui/story.tsx:33 underline only when canOpen; default/36-story-just-saved.png 'Dad' underlined, 03 'Mom' plain. Inline link still unpadded but the 44 pt person chip is the padded alternative (fixed_if met). |
| VC-10 | RESOLVED | theme.ts:14 inputBorder #968676 / #85776B; contrast.mjs: 3.44 surface, 3.13 background (light), 3.71 / 4.11 (dark), PASS; used in components.tsx:256 and StoryComposer.tsx:216. |
| VC-11 | RESOLVED | components.tsx:181-186 selected Chip prepends a check mark; default/25-create.png '✓ Me'. |
| VC-12 | RESOLVED | story.tsx:122-126 audience line on every non-reader card at variant ui (16 pt); reader cards keep 'Shared with you' (decisions.md 2026-11-26). Wording/density follow-up filed as VC-R2-03. |
| VC-13 | RESOLVED | StoryComposer.tsx:243 renders audienceSentence above Save; default/27-create-ready.png 'The people in this story and whoever looks after them can see it.' (verify grep 'can see' matches only a comment because the text comes from domain/audience.ts:13). |
| VC-14 | RESOLVED | theme.ts:59 caption: { fontSize: 15, lineHeight: 20 }. |
| VC-15 | RESOLVED | squint of default/36-story-just-saved.png: #1 'Write another story about Dad' (filled primary), #2 story text/Who-can-see card; Delete is a small red text link (DangerLink, story/[id]/index.tsx:257), not top 2. Large-text Edit/History row regression filed as VC-R2-01. |
| VC-17 | RESOLVED | grep toUpperCase: only story.tsx:65 sentence-case capitalise (first letter); overline 15 pt no letterSpacing (theme.ts:60); typeAndContrast.test.tsx enforces. |
| VC-18 | RESOLVED | grep 'opacity: disabled ? 0.45' no match; components.tsx:137-139 disabled = surfaceSunken fill + textMuted (4.84:1 light, 7.84:1 dark). |
| VC-19 | RESOLVED | story.tsx:78-88 StoryPersonChip: profile chip, 'Ask about June Rivera' chip, plain text for You; default/03-story-coowner-sam.png region 50,1034,860,1130 shows 'Dad' vs 'Ask about June Rivera'. |
| VC-20 | PARTIAL | literal 96 gone from components.tsx (now screenBottomPadding, components.tsx:80, using safe-area bottom with a 96 pt floor in src/ui/insets.ts:7); default/12-you-waiting.png Sign out sits clear of the bar, but the large-text run stops at 26-create so the Sign-out tap at the largest size was not re-run. |
| VC-21 | RESOLVED | one verb 'Hand over' on button (person/[id]/index.tsx:222,301), alert (:196,:201), give title (give.tsx:26) and incoming card (Waiting.tsx:24); 'look after' remains as the role noun (JOY-14 owner decision). |
| VC-22 | RESOLVED | tab 'Write' ((tabs)/_layout.tsx:18), 'Write a story' (create.tsx:35,56; NextStory.tsx:59), 'Write a story about Dad' (person/[id]/index.tsx:72), 'Write another story about Dad' (NextStory.tsx:35); 'Write down a story Dad told' kept by design. |
| VC-23 | OWNER-DECISION | book.ts:41 .meta now 12pt upright #5f554d (7.26:1) - that half is resolved; body still 12pt (book.ts:35) pending the owner's 14pt print-body decision. |
| VC-24 | RESOLVED | ask/[id].tsx:20 title 'Ask about ${who}' with subtitle; button 'Send request' (default/04-ask.png). |
| VC-25 | RESOLVED | Waiting.tsx:19 const REFUSE = 'No thanks' used on both cards (:103, :130). |

VC-16 was merged into TAP-03 in round 1 and is not carried here. Totals: 22 RESOLVED, 1 PARTIAL (VC-20), 1 OWNER-DECISION (VC-23), 0 OPEN, 0 REGRESSED. Two fixes caused new large-text problems, filed as new findings with `extra.regression_of`: VC-15 led to VC-R2-01, VC-01 to VC-R2-02 and VC-12 to VC-R2-03.

## 4. Findings (new in round 2)

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| VC-R2-01 | 4 | G2.3 | T5, T8, T4 / US-A11Y-01, US-MANAGE-01 | /you, /story/[id], /person/[id] | src/ui/Waiting.tsx:91, src/ui/Waiting.tsx:118, src/app/story/[id]/index.tsx:231, src/ui/components.tsx:346 | At the largest text size 3 side-by-side rows do not stack: on You the request card's "No thanks" is pushed past the right edge (a 70 px sliver at x 1135-1206 in 13-you-scrolled), so the refusal is unreachable; on a story "History (2)" breaks mid-word into "Hist / ory / (2)" beside "Edit" (21-story); on a person page "Sort and filter" runs off the screen edge ("Sort and" cut at x 1206, 17-person-scrolled-more). | G2.3 / US-A11Y-01: at the largest accessibility size nothing is cut off or unreachable and side-by-side rows stack (D9 anchor 3: rows are shown stacking at accessibility sizes). A refusal must be as reachable as the acceptance (G3.9). | Add one stacking row at the component level (e.g. Row prop stackAtLargeText, or a ButtonRow, using the same fontScale > SEGMENTED_STACK_FONT_SCALE test as Segmented) and use it in Waiting.tsx (offer and request cards), CoownerControls Edit/History and SectionHeader (title above action when stacked). | Open e2e/artifacts/screens/large-text/13-you-scrolled.png region 1130,840,1206,1070 and e2e/artifacts/screens/large-text/21-story.png region 48,1560,1160,2200; then grep -n "<Row>" src/ui/Waiting.tsx |
| VC-R2-02 | 4 | G2.3 | T4, T5, T11 / US-A11Y-01, US-A11Y-03 | /ask/[id], /person/[id]/give, /person/new, /story/[id]/edit | src/ui/modal.tsx:18, src/ui/modal.tsx:28 | The new sheet Cancel label scales with Dynamic Type (about 53 pt at the largest size) inside the fixed-height native header capsule, so its lower third is cut off and it overlaps the scrolled content on 3 of 3 sheets in the pack (ask, ask sent, give). | G2.3: at the largest accessibility size nothing is cut off; header controls follow the iOS pattern (capped size plus Large Content Viewer) or move into the content. | Give the CancelButton Text a maxFontSizeMultiplier (about 1.4, as UIKit caps bar-button text) and use type.ui/heading instead of the fontSize 17 literal; or render Cancel in the sheet body when fontScale > 1.35. | Open e2e/artifacts/screens/large-text/05-ask-sent.png region 45,230,640,370 and run grep -n "maxFontSizeMultiplier" src/ui/modal.tsx |
| VC-R2-03 | 2 | D4 | T4, T8, T10 / US-HOME-04, US-AUD-07 | /, /person/[id] | src/ui/story.tsx:63, src/ui/story.tsx:124, src/domain/audience.ts:13 | Every non-reader story card ends with the same 16-word sentence (2 lines at default, about 8 lines per card at the largest size, longer than the 4-line story preview), worded differently from the composer and story screen ("The people in this story and whoever looks after them can see it"), so the audience is said 2 ways and the card line carries nothing specific to that story. | D4 anchor 3: every card says in words who can see it and the composer shows the same sentence; D9: one phrasing per meaning, metadata no heavier than the content. | Derive the card line from the audience.ts family and shorten it (e.g. "Seen by the people in it and those who look after them"), or show a short per-story line ("Shared with 2 more") when the list provides it; truth of the wording stays with audit-functionality. | grep -n "cardAudience =" src/ui/story.tsx |
| VC-R2-04 | 2 | D9 | T4, T11 / US-A11Y-01, US-HOME-04 | /person/[id] | src/app/person/[id]/index.tsx:72, src/app/person/[id]/index.tsx:81, src/app/person/[id]/index.tsx:83 | Waves 2-3 moved "Make a book" and "Hand over Dad's page" (or the pending-offer card) above the story list, so Dad's page opens with 4 stacked full-width buttons (15-person) and at the largest size the first story card only appears in the third shot (15, 16 passed; card in 17). | Skill budget: at most 2 full-width buttons in the first viewport and at most 1 screen-height to the main content at large text; D9 anchor 3: each module has one main action. | Keep "Write a story about Dad" (primary) and "Write down a story Dad told" at the top; put "Make a book" and the hand-over control in a secondary block below the stories (or one row of small secondary buttons). The placement on task paths is audit-fewest-taps'. | grep -n "make-book\\|GiveCard profile\\|<StoryList" "src/app/person/[id]/index.tsx" |
| VC-R2-05 | 2 | D9 | T8, T4 / US-A11Y-01 | /, /person/[id], /you | src/ui/theme.ts:54, src/ui/story.tsx:113 | At the largest size the 22 pt serif title grows to about 68 pt, so any word over about 8 letters is split mid-word: "Saturday morning / s in the kitchen" on every Saturday-mornings card and "granddaught / er" in a request note (3 split words in 3 shots); no text style sets a maxFontSizeMultiplier. | D9 anchor 3 / US-A11Y-01: text scales without breaking inside words; Apple caps very large display styles so headings stay legible. | Cap the display and title variants (maxFontSizeMultiplier about 1.6-2 in Text when variant is display/title) so they still scale but whole words fit; body and ui keep full scaling. | grep -rn "maxFontSizeMultiplier" src --include=*.tsx \| grep -v __tests__ \| wc -l |
| VC-R2-06 | 2 | D9 | T1, T11 / US-A11Y-01, US-COMPOSE-01 | /create | src/ui/StoryComposer.tsx:212, src/ui/StoryComposer.tsx:257 | At the largest size the focused story body (about 53 pt serif, no maxHeight) fills the space between the status bar and the keyboard bar; the keyboard bar offers only "Save story", with no way to put the keyboard away, and a 60 s scrollUntilVisible UP from screen centre never brought the Title field back (step-196). | G2.3 / D9: every control stays reachable at the largest size by an obvious means; a person who wants to go back to the title or teller can leave the body field in one tap. | Add a worded "Done" (Keyboard.dismiss) to the keyboard bar next to Save; then confirm on a device that a drag inside the grown body scrolls the page. Whether the simulator stall also happens to a person needs a device check. | grep -n "Keyboard.dismiss\\|label=\"Done\"" src/ui/StoryComposer.tsx |
| VC-R2-07 | 1 | D9 | T4 / US-DELETE-01 | /story/[id] | src/app/story/[id]/index.tsx:73, src/app/story/[id]/index.tsx:257 | Destructive actions now have 2 looks on one route: "Delete" on a live story is a screen-local text link (DangerLink), while "Delete permanently" on the deleted story is a full-width pink danger Button that ranks second in the squint test after Restore. | Checklist D / D9: the same kind of act has the same kind and weight everywhere; a destructive control does not rank in the top 2 of the squint test. | Move DangerLink into components.tsx as Button kind 'ghost-danger' (the TODO in the file) and use it for "Delete permanently" as well. | grep -n "kind=\"danger\"\\|function DangerLink" "src/app/story/[id]/index.tsx" |
| VC-R2-08 | 1 | D9 | T4 / US-MEMORIAL-01 | /person/[id] | src/ui/Remembered.tsx:60, src/ui/Remembered.tsx:92, src/ui/Remembered.tsx:46 | One act is named 2 ways in one flow: the button says "Mark as passed away", the card that opens is headed "Remember Dad" and its confirm button says "Mark as remembered"; undo says "Remove the passed-away marker". | Checklist D / D9: the same act has the same label from start to confirm (decisions.md:75 uses 'marked as passed away' for the act and 'remembered' for the state). | Use one verb for the act on both buttons (e.g. "Mark as passed away" then "Yes, mark as passed away"), keeping "remembered" for the resulting state; tone is audit-enjoyability's call. | grep -n "Mark as passed away\\|Mark as remembered" src/ui/Remembered.tsx |
| VC-R2-09 | 1 | D9 | T2, T5 / US-CLAIM-06, US-A11Y-07 | /ask/[id] | src/app/ask/[id].tsx:40, src/app/ask/[id].tsx:32 | After "Send request" succeeds, the Let me help / This is me control and the note field stay editable above "Sent." and "Done", with Cancel still in the header, so the sheet reads as an unsent form with 2 ways out. | D9 anchor 3: each state has one main action and its purpose is plain; a sent request should not look editable. | When ask.isSuccess, replace the form with the confirmation (or render the segment and note read-only) and keep Done as the only action. | grep -n "editable={!ask.isSuccess}\\|ask.isSuccess ?" "src/app/ask/[id].tsx" |

```json
[
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-01",
    "severity": 4,
    "gate_or_dimension": "G2.3",
    "scenario": [
      "T5",
      "T8",
      "T4"
    ],
    "user_story": [
      "US-A11Y-01",
      "US-MANAGE-01"
    ],
    "route": "/you, /story/[id], /person/[id]",
    "state": "large-text",
    "files": [
      "src/ui/Waiting.tsx:91",
      "src/ui/Waiting.tsx:118",
      "src/app/story/[id]/index.tsx:231",
      "src/ui/components.tsx:346"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/13-you-scrolled.png#region=1130,840,1206,1070",
        "e2e/artifacts/screens/large-text/21-story.png#region=48,1560,1160,2200",
        "e2e/artifacts/screens/large-text/17-person-scrolled-more.png#region=600,600,1206,1000"
      ],
      "command": "grep -n \"<Row>\" src/ui/Waiting.tsx; grep -n \"flexBasis: 140\" \"src/app/story/[id]/index.tsx\"; grep -n \"sectionHeader:\" src/ui/components.tsx",
      "output_excerpt": "91:      <Row>\n118:      <Row>\n231:          <View style={{ flexGrow: 1, flexBasis: 140 }}>\n346:  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },",
      "quoted_text": "<Row>"
    },
    "observed": "At the largest text size 3 side-by-side rows do not stack: on You the request card's \"No thanks\" is pushed past the right edge (a 70 px sliver at x 1135-1206 in 13-you-scrolled), so the refusal is unreachable; on a story \"History (2)\" breaks mid-word into \"Hist / ory / (2)\" beside \"Edit\" (21-story); on a person page \"Sort and filter\" runs off the screen edge (\"Sort and\" cut at x 1206, 17-person-scrolled-more).",
    "expected": "G2.3 / US-A11Y-01: at the largest accessibility size nothing is cut off or unreachable and side-by-side rows stack (D9 anchor 3: rows are shown stacking at accessibility sizes). A refusal must be as reachable as the acceptance (G3.9).",
    "fix": "Add one stacking row at the component level (e.g. Row prop stackAtLargeText, or a ButtonRow, using the same fontScale > SEGMENTED_STACK_FONT_SCALE test as Segmented) and use it in Waiting.tsx (offer and request cards), CoownerControls Edit/History and SectionHeader (title above action when stacked).",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": "Open e2e/artifacts/screens/large-text/13-you-scrolled.png region 1130,840,1206,1070 and e2e/artifacts/screens/large-text/21-story.png region 48,1560,1160,2200; then grep -n \"<Row>\" src/ui/Waiting.tsx",
      "confirms_if": "a second button is cut off at the right edge in 13 and 'History' is split mid-word in 21; two bare <Row> lines in Waiting.tsx",
      "fixed_if": "in a regenerated large-text pack both Waiting buttons and Edit/History are stacked full-width with whole words, and 'Sort and filter' sits inside the margins"
    },
    "extra": {
      "measured": "3 rows not stacked; 1 control off screen, 2 labels clipped or split mid-word",
      "threshold": "0 clipped/unreachable items at the largest size (G2.3)",
      "call_sites": [
        "src/ui/Waiting.tsx:91",
        "src/ui/Waiting.tsx:118",
        "src/app/story/[id]/index.tsx:230",
        "src/app/person/[id]/index.tsx:88"
      ],
      "regression_of": "VC-15 (Edit/History row added in wave 1); SectionHeader action added in wave 2"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-02",
    "severity": 4,
    "gate_or_dimension": "G2.3",
    "scenario": [
      "T4",
      "T5",
      "T11"
    ],
    "user_story": [
      "US-A11Y-01",
      "US-A11Y-03"
    ],
    "route": "/ask/[id], /person/[id]/give, /person/new, /story/[id]/edit",
    "state": "large-text",
    "files": [
      "src/ui/modal.tsx:18",
      "src/ui/modal.tsx:28"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/05-ask-sent.png#region=45,230,640,370",
        "e2e/artifacts/screens/large-text/04-ask.png#region=45,230,640,370",
        "e2e/artifacts/screens/large-text/20-give.png#region=45,230,640,370"
      ],
      "command": "grep -n \"fontSize: 17\" src/ui/modal.tsx",
      "output_excerpt": "18:      <Text style={{ color: t.accent, fontSize: 17 }}>Cancel</Text>",
      "quoted_text": "fontSize: 17 }}>Cancel"
    },
    "observed": "The new sheet Cancel label scales with Dynamic Type (about 53 pt at the largest size) inside the fixed-height native header capsule, so its lower third is cut off and it overlaps the scrolled content on 3 of 3 sheets in the pack (ask, ask sent, give).",
    "expected": "G2.3: at the largest accessibility size nothing is cut off; header controls follow the iOS pattern (capped size plus Large Content Viewer) or move into the content.",
    "fix": "Give the CancelButton Text a maxFontSizeMultiplier (about 1.4, as UIKit caps bar-button text) and use type.ui/heading instead of the fontSize 17 literal; or render Cancel in the sheet body when fontScale > 1.35.",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": "Open e2e/artifacts/screens/large-text/05-ask-sent.png region 45,230,640,370 and run grep -n \"maxFontSizeMultiplier\" src/ui/modal.tsx",
      "confirms_if": "'Cancel' glyphs are cut at the bottom of the capsule and grep prints nothing",
      "fixed_if": "grep prints a maxFontSizeMultiplier line (or Cancel moves into the content) and a regenerated large-text 04/05/20 shows the whole word"
    },
    "extra": {
      "measured": "3 of 3 sheets with Cancel clipped at the largest size",
      "threshold": "0 clipped items (G2.3)",
      "regression_of": "VC-01 fix (modal Cancel added in wave 1)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-03",
    "severity": 2,
    "gate_or_dimension": "D4",
    "scenario": [
      "T4",
      "T8",
      "T10"
    ],
    "user_story": [
      "US-HOME-04",
      "US-AUD-07"
    ],
    "route": "/, /person/[id]",
    "state": "populated",
    "files": [
      "src/ui/story.tsx:63",
      "src/ui/story.tsx:124",
      "src/domain/audience.ts:13"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=97,1480,1081,1612",
        "e2e/artifacts/screens/large-text/02-home-sam.png#region=97,0,1030,836"
      ],
      "command": "grep -n \"cardAudience =\" src/ui/story.tsx; grep -n \"const base\" src/domain/audience.ts",
      "output_excerpt": "63:export const cardAudience = \"Visible to the people in it, anyone it's shared with, and whoever looks after them.\";\n13:  const base = 'The people in this story and whoever looks after them can see it';",
      "quoted_text": "Visible to the people in it, anyone it's shared with, and whoever looks after them."
    },
    "observed": "Every non-reader story card ends with the same 16-word sentence (2 lines at default, about 8 lines per card at the largest size, longer than the 4-line story preview), worded differently from the composer and story screen (\"The people in this story and whoever looks after them can see it\"), so the audience is said 2 ways and the card line carries nothing specific to that story.",
    "expected": "D4 anchor 3: every card says in words who can see it and the composer shows the same sentence; D9: one phrasing per meaning, metadata no heavier than the content.",
    "fix": "Derive the card line from the audience.ts family and shorten it (e.g. \"Seen by the people in it and those who look after them\"), or show a short per-story line (\"Shared with 2 more\") when the list provides it; truth of the wording stays with audit-functionality.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"cardAudience =\" src/ui/story.tsx",
      "confirms_if": "the card sentence is a literal that does not start with or reuse audienceSentence's base",
      "fixed_if": "the card line is built from src/domain/audience.ts (same phrase family as the composer) and is at most one line at default size in a regenerated 10-home"
    },
    "extra": {
      "measured": "2 phrasings of one audience statement; 16 words x every card; ~8 lines per card at the largest size",
      "threshold": "1 phrasing (label drift 0); metadata shorter than the preview",
      "regression_of": "VC-12 fix (card line added in wave 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-04",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T4",
      "T11"
    ],
    "user_story": [
      "US-A11Y-01",
      "US-HOME-04"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:72",
      "src/app/person/[id]/index.tsx:81",
      "src/app/person/[id]/index.tsx:83"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/15-person.png#region=48,807,1158,1457",
        "e2e/artifacts/screens/large-text/16-person-scrolled.png#region=0,450,1206,2622"
      ],
      "command": "grep -n \"make-book\\|GiveCard profile\" \"src/app/person/[id]/index.tsx\"",
      "output_excerpt": "81:        <Button testID=\"make-book\" kind=\"secondary\" label=\"Make a book\" onPress={() => router.push(`/person/${id}/book`)} />\n83:          <GiveCard profile={profile} heading={heading} />",
      "quoted_text": "<GiveCard profile={profile} heading={heading} />"
    },
    "observed": "Waves 2-3 moved \"Make a book\" and \"Hand over Dad's page\" (or the pending-offer card) above the story list, so Dad's page opens with 4 stacked full-width buttons (15-person) and at the largest size the first story card only appears in the third shot (15, 16 passed; card in 17).",
    "expected": "Skill budget: at most 2 full-width buttons in the first viewport and at most 1 screen-height to the main content at large text; D9 anchor 3: each module has one main action.",
    "fix": "Keep \"Write a story about Dad\" (primary) and \"Write down a story Dad told\" at the top; put \"Make a book\" and the hand-over control in a secondary block below the stories (or one row of small secondary buttons). The placement on task paths is audit-fewest-taps'.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"make-book\\|GiveCard profile\\|<StoryList\" \"src/app/person/[id]/index.tsx\"",
      "confirms_if": "the make-book and GiveCard lines come before the <StoryList line",
      "fixed_if": "at most 2 full-width buttons precede the Stories section, and a regenerated large-text pack shows a story card by 16-person-scrolled"
    },
    "extra": {
      "measured": "4 full-width buttons in the first viewport; 2 screen-heights to the first story at large text",
      "threshold": "<= 2 full-width buttons; <= 1 screen-height",
      "regression_of": "round 1 15-person had <= 2 full-width buttons above the list"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-05",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T8",
      "T4"
    ],
    "user_story": [
      "US-A11Y-01"
    ],
    "route": "/, /person/[id], /you",
    "state": "large-text",
    "files": [
      "src/ui/theme.ts:54",
      "src/ui/story.tsx:113"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/17-person-scrolled-more.png#region=30,1630,1170,2622",
        "e2e/artifacts/screens/large-text/02-home-sam.png#region=97,1500,1060,2300",
        "e2e/artifacts/screens/large-text/13-you-scrolled.png#region=95,300,1030,650"
      ],
      "command": "grep -rn \"maxFontSizeMultiplier\" src --include=*.tsx | grep -v __tests__ | wc -l",
      "output_excerpt": "0",
      "quoted_text": "title: { fontFamily: serif, fontSize: 22"
    },
    "observed": "At the largest size the 22 pt serif title grows to about 68 pt, so any word over about 8 letters is split mid-word: \"Saturday morning / s in the kitchen\" on every Saturday-mornings card and \"granddaught / er\" in a request note (3 split words in 3 shots); no text style sets a maxFontSizeMultiplier.",
    "expected": "D9 anchor 3 / US-A11Y-01: text scales without breaking inside words; Apple caps very large display styles so headings stay legible.",
    "fix": "Cap the display and title variants (maxFontSizeMultiplier about 1.6-2 in Text when variant is display/title) so they still scale but whole words fit; body and ui keep full scaling.",
    "fix_size": "S",
    "verify": {
      "method": "command",
      "how": "grep -rn \"maxFontSizeMultiplier\" src --include=*.tsx | grep -v __tests__ | wc -l",
      "confirms_if": "0",
      "fixed_if": "display/title cap present and regenerated large-text 02/17 show 'mornings' unbroken"
    },
    "extra": {
      "measured": "3 mid-word splits in 3 large-text shots; title at ~68 pt",
      "threshold": "0 mid-word splits (G2.3/D9)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-06",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T1",
      "T11"
    ],
    "user_story": [
      "US-A11Y-01",
      "US-COMPOSE-01"
    ],
    "route": "/create",
    "state": "large-text",
    "files": [
      "src/ui/StoryComposer.tsx:212",
      "src/ui/StoryComposer.tsx:257"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/maestro-large-text/2026-12-12_101947/Stories screens/screenshots/step-196-scrollUntilVisible-story-title.png#region=0,0,1206,2622",
        "e2e/artifacts/screens/large-text/26-create-mention-picker.png#region=48,1650,1160,2622"
      ],
      "command": "grep -n \"minHeight: 200\\|InputAccessoryView nativeID\" src/ui/StoryComposer.tsx",
      "output_excerpt": "212:              minHeight: 200,\n257:      <InputAccessoryView nativeID={keyboardBarId}>",
      "quoted_text": "minHeight: 200,"
    },
    "observed": "At the largest size the focused story body (about 53 pt serif, no maxHeight) fills the space between the status bar and the keyboard bar; the keyboard bar offers only \"Save story\", with no way to put the keyboard away, and a 60 s scrollUntilVisible UP from screen centre never brought the Title field back (step-196).",
    "expected": "G2.3 / D9: every control stays reachable at the largest size by an obvious means; a person who wants to go back to the title or teller can leave the body field in one tap.",
    "fix": "Add a worded \"Done\" (Keyboard.dismiss) to the keyboard bar next to Save; then confirm on a device that a drag inside the grown body scrolls the page. Whether the simulator stall also happens to a person needs a device check.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"Keyboard.dismiss\\|label=\\\"Done\\\"\" src/ui/StoryComposer.tsx",
      "confirms_if": "no output",
      "fixed_if": "a Done/hide-keyboard control exists in the keyboard bar and the large-text screens run passes 27-create-ready"
    },
    "extra": {
      "measured": "0 ways to hide the keyboard in the composer bar; Title unreachable by a 60 s scroll in the simulator",
      "threshold": "every control reachable at the largest size (G2.3)",
      "assessment": "Probably partly a tooling artefact (XCUITest drag starting inside a focused text view), but the missing hide-keyboard control is real; PLAUSIBLE until checked on a device."
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-07",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T4"
    ],
    "user_story": [
      "US-DELETE-01"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:73",
      "src/app/story/[id]/index.tsx:257"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/38-story-deleted.png#region=48,1238,1158,1370",
        "e2e/artifacts/screens/default/36-story-just-saved.png#region=480,2400,730,2480"
      ],
      "command": "grep -n \"kind=\\\"danger\\\"\\|function DangerLink\" \"src/app/story/[id]/index.tsx\"",
      "output_excerpt": "73:        kind=\"danger\"\n257:function DangerLink({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {",
      "quoted_text": "function DangerLink("
    },
    "observed": "Destructive actions now have 2 looks on one route: \"Delete\" on a live story is a screen-local text link (DangerLink), while \"Delete permanently\" on the deleted story is a full-width pink danger Button that ranks second in the squint test after Restore.",
    "expected": "Checklist D / D9: the same kind of act has the same kind and weight everywhere; a destructive control does not rank in the top 2 of the squint test.",
    "fix": "Move DangerLink into components.tsx as Button kind 'ghost-danger' (the TODO in the file) and use it for \"Delete permanently\" as well.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"kind=\\\"danger\\\"\\|function DangerLink\" \"src/app/story/[id]/index.tsx\"",
      "confirms_if": "both lines print",
      "fixed_if": "no local DangerLink and no kind=\"danger\" full-width button on the story route"
    },
    "extra": {
      "measured": "2 destructive styles on 1 route",
      "threshold": "1 style per act kind (label drift 0)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-08",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T4"
    ],
    "user_story": [
      "US-MEMORIAL-01"
    ],
    "route": "/person/[id]",
    "state": "populated",
    "files": [
      "src/ui/Remembered.tsx:60",
      "src/ui/Remembered.tsx:92",
      "src/ui/Remembered.tsx:46"
    ],
    "evidence": {
      "level": "E0",
      "command": "grep -n \"Mark as passed away\\|Mark as remembered\\|Remove the passed-away marker\" src/ui/Remembered.tsx",
      "output_excerpt": "46:          label=\"Remove the passed-away marker\"\n60:    return <Button testID=\"mark-remembered\" kind=\"ghost\" small label=\"Mark as passed away\" onPress={() => setOpen(true)} />;\n92:          label={set.isPending ? 'Saving…' : 'Mark as remembered'}",
      "quoted_text": "Mark as remembered"
    },
    "observed": "One act is named 2 ways in one flow: the button says \"Mark as passed away\", the card that opens is headed \"Remember Dad\" and its confirm button says \"Mark as remembered\"; undo says \"Remove the passed-away marker\".",
    "expected": "Checklist D / D9: the same act has the same label from start to confirm (decisions.md:75 uses 'marked as passed away' for the act and 'remembered' for the state).",
    "fix": "Use one verb for the act on both buttons (e.g. \"Mark as passed away\" then \"Yes, mark as passed away\"), keeping \"remembered\" for the resulting state; tone is audit-enjoyability's call.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"Mark as passed away\\|Mark as remembered\" src/ui/Remembered.tsx",
      "confirms_if": "both phrases print",
      "fixed_if": "only one act phrase prints"
    },
    "extra": {
      "measured": "2 labels for 1 act",
      "threshold": "0 label-drift pairs"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "verdict": "UNVERIFIED",
    "severity_raise": "none",
    "id": "VC-R2-09",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T2",
      "T5"
    ],
    "user_story": [
      "US-CLAIM-06",
      "US-A11Y-07"
    ],
    "route": "/ask/[id]",
    "state": "populated",
    "files": [
      "src/app/ask/[id].tsx:40",
      "src/app/ask/[id].tsx:32"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/05-ask-sent.png#region=48,750,1158,1470"
      ],
      "command": "grep -n \"ask.isSuccess\\|<Field\" \"src/app/ask/[id].tsx\"",
      "output_excerpt": "32:      <Field\n40:      {ask.isSuccess ? (",
      "quoted_text": "{ask.isSuccess ? ("
    },
    "observed": "After \"Send request\" succeeds, the Let me help / This is me control and the note field stay editable above \"Sent.\" and \"Done\", with Cancel still in the header, so the sheet reads as an unsent form with 2 ways out.",
    "expected": "D9 anchor 3: each state has one main action and its purpose is plain; a sent request should not look editable.",
    "fix": "When ask.isSuccess, replace the form with the confirmation (or render the segment and note read-only) and keep Done as the only action.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"editable={!ask.isSuccess}\\|ask.isSuccess ?\" \"src/app/ask/[id].tsx\"",
      "confirms_if": "only the ask.isSuccess ternary around the buttons prints",
      "fixed_if": "the form is hidden or read-only when ask.isSuccess"
    },
    "extra": {
      "measured": "2 editable controls left live after sending; 2 exits (Cancel, Done)",
      "threshold": "0 live inputs in a confirmation state; 1 main action"
    }
  }
]
```

## 5. Not assessed, and why

- Large-text 27-39 (create ready, sign-in code, welcome, empty states, just-saved, deleted, offer pending): the large-text run stopped in the composer (VC-R2-06). Judged from code only (E0): the welcome claim buttons are stacked full-width, so they pass. The just-saved Edit/History row is the same component as 21.
- VC-20 Sign out tap at the largest size: this pack did not re-run it.
- G2.4 VoiceOver reading order: needs a device.
- Composer drag behaviour at the largest size on a real iPhone: needs a device (VC-R2-06).
- Squint run on 5 screens (36, 21, 15, 25, 32). The rest were judged from 900 px copies.

## 6. Handoffs

- -> audit-functionality: the card audience sentence lists 'anyone it's shared with' while audienceSentence on the composer and story screen leaves it out. Check which wording is true for the list's access levels (src/ui/story.tsx:63, src/domain/audience.ts:13).
- -> audit-fewest-taps: Make a book and Hand over now sit above Dad's stories (src/app/person/[id]/index.tsx:81-84). Where they belong on the T4/T7 path is yours; VC-R2-04 only measures density.
- -> audit-fewest-taps: the composer keyboard bar has no hide-keyboard control (src/ui/StoryComposer.tsx:257). This affects every edit of the title after the body autofocuses.
- -> audit-enjoyability: tone of 'Mark as passed away' vs 'Remember Dad' (src/ui/Remembered.tsx:60,74). VC-R2-08 only asks for one label per act.
- -> audit-enjoyability: on the claim card (31-claim-card) 'That's me' and 'Not me' have equal weight, so neither is the primary. This looks like an intended G3 consent choice; please confirm (src/app/(auth)/welcome.tsx).

## 7. Proposals (E0, unscored)

- A shared `useLargeText()` hook (fontScale > 1.35), used by Segmented, the new stacking rows and the header Cancel, so every layout switches at the same size. (US-A11Y-01)
- Make the card audience line a tappable control that opens the story's 'Who can see it' card. That is the D4 anchor 3 step. (US-AUD-07)
- Hide the Home sort control while there are 0 stories (32-home-empty). (US-HOME-04)
- Extend the large-text screens flow to focus the title before the body, so the run reaches 27-39. (US-A11Y-01)

## 8. Appendices

### Appendix A: contrast (contrast.mjs on 78d5e90)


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
| body | #2b2622 | 14.97 | 12pt | 4.5 | PASS |
| .cover h1 | (inherits) | - | 34pt | 4.5 | INFO |
| .cover p | #7a6f66 | 4.89 | - | 4.5 | PASS |
| .story h2 | (inherits) | - | 17pt | 4.5 | INFO |
| .meta | #5f554d | 7.26 | 12pt | 4.5 | PASS |


### Appendix B: off-token literals and font sizes

```
src/app/(tabs)/people.tsx:20:      <View style={{ gap: 2 }}>
src/ui/StoryComposer.tsx:174:          <Card style={{ padding: space.sm, gap: 0 }}>
src/ui/modal.tsx:18:      <Text style={{ color: t.accent, fontSize: 17 }}>Cancel</Text>
src/ui/components.tsx:153:      <Text style={{ color: fg, fontWeight: '600', fontSize: 16 }}>{label}</Text>
src/ui/components.tsx:328:  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
src/ui/components.tsx:329:  segmentedStacked: { flexDirection: 'column', gap: 2 },
```

Font sizes rendered: display 32, title 22, heading/body 17, ui 16 (and Button 16), caption/overline 15, plus the modal Cancel at 17. That makes 5 distinct sizes. Small buttons no longer use 14.

### Appendix C: component pass (changed components only)

| Component | min height | hitSlop | text (pt) | role | label source | state beyond colour |
|---|---|---|---|---|---|---|
| Button (small) | 44 | 6 | 16 | button | children text | disabled: neutral fill + muted label + accessibilityState |
| Chip | 44 | - | 16 / 600 | button or text | label | selected: check mark |
| Chip (no onPress, unselected) | n/a (plain text) | - | 16 / 600 | text | text | not tappable-looking |
| Segmented option | 44 (stacks > 1.35) | - | 16 | tab | text | weight 600 vs 400 + fill |
| SectionHeader | - | - | 15 / 600 | header | text | action does not stack (VC-R2-01) |
| CancelButton (modal.tsx) | 44 x 44 | 6 | 17 literal, unscaled cap missing | button | 'Cancel' | - (clips at large text, VC-R2-02) |
| DangerLink (story screen, local) | 44 | 6 | 16 / 600 danger | button | text | - (VC-R2-07) |
| MentionText link | ~26 line, no padding | - | 17 / 600 | link (openable only) | text | underline when openable |
| StoryCard | card | - | caption 15, title 22, body 17, audience 16 | button | storyCardLabel (title, spoken date, teller, audience, edited) | Edited in words |
| SavedNote (NextStory.tsx) | card | - | heading 17 | text | 'Saved to X's stories.' | - |
| LoadError / CantOpen (ErrorState.tsx) | Button 44 | - | 16 | - | text | live region polite |
| RememberControl (Remembered.tsx) | Button 44 | - | 16 | button | text | - (VC-R2-08) |
| Composer keyboard bar | Button small 44 | 6 | 16 | button | 'Save story' | disabled neutral; no hide-keyboard (VC-R2-06) |

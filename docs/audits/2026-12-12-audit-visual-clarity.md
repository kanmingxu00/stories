# Audit: visual clarity (audit-visual-clarity)

- Date: 2026-12-12
- Git SHA: 4316cf5 (branch `feat/quality-skills`)
- Evidence pack: `e2e/artifacts/screens/` generated 2026-12-12 00:49 at 4316cf5 (`index.md`). Last commit touching `src/` is 2026-12-11 21:53 -0800, before the pack: the pack is current.
- Variants: default 36 PNG, dark 36 PNG, large-text **partial** (01-05 plus failure shots 90 and 91). Large-text checks for screens 10-39 are E0 from code.
- Highest evidence level reached: **E1** (PNGs from the running build). Code reading, grep and `contrast.mjs` are E0. No E2/E3 claims.
- Coverage: screen states x variants assessed 36 default + 36 dark + 7 large-text = 79 of 108 (36 x 3); 29 large-text screen states Not assessed at E1. Scenarios walked: T1, T4, T8, T11 (4 of 4), plus T2/T5/T13 screens touched.
- Method: README sections 1-4 and SKILL steps 0-6. Squint test (`squint.sh`) run on 6 screens (10-home, 15-person, 21-story, 25-create, 32-home-empty, 36-story-just-saved); the other screens were judged from a reduced copy of the default PNG (marked "est." below).

## 1. Scorecard

### Gates

| Gate | Result | Evidence, and the line that failed |
|---|---|---|
| G2 Accessibility | **Fail** | G2.1, G2.2, G2.3, G2.4, G2.5, G2.6, G2.8 fail; G2.7 passes. |

| G2 line | Result | Evidence |
|---|---|---|
| G2.1 44 pt targets | Fail | Chip 30 pt (`components.tsx:306`), segment 34 pt (`:312`), small Button 36 pt (`:301`, hitSlop does not count), inline mention links unpadded (`story.tsx:33`). VC-03, VC-04, VC-05, VC-09. |
| G2.2 contrast | Fail (boundary only) | All 30 text pairs pass in both schemes (lowest light: textMuted on dangerSoft 4.61; lowest dark: accent on accentSoft 5.15). Input edge is the sole cue at 1.26:1 light / 1.42:1 dark. VC-10. |
| G2.3 Dynamic Type | Fail | `large-text/02-home-sam.png`: Segmented labels break mid-word (VC-06); `91`: a visible control under the floating tab bar is not tappable (VC-20). Screens 10-39 Unverified at E1. |
| G2.4 VoiceOver | Fail | Only 1 heading role in the app (VC-08); story card label drops teller/date/audience, "c. 1962" not in words (VC-07). Reading order: Unverified (needs device). |
| G2.5 colour only | Fail | Selected Chip = fill/text colour only (VC-11). Field error passes (error text at `components.tsx:245`). Segmented passes narrowly (selected weight 600 vs 400 plus fill). |
| G2.6 timers / motion | Fail | `ask/[id].tsx:42` auto-closes after 800 ms (VC-02). Reduce Motion clause: Pass (no custom animation; only native Stack/NativeTabs transitions). |
| G2.7 code entry | Pass | `sign-in.tsx:65-68`: `textContentType="oneTimeCode"`, `autoComplete="one-time-code"`, handler strips non-digits then `.slice(0, 6)`, no `maxLength`, so "123 456" pastes. Ergonomics at large text filed as VC-16 (D9). |
| G2.8 gestures | Fail | 4 modal sheets have no one-tap close, swipe only (VC-01). |

### Dimensions (capped at 3 at E0/E1)

| # | Dimension | Weight | Score | The clause that decided it |
|---|---|---|---|---|
| D4 | Who can see what | 10 | **1** | "Story content appears with no audience stated on the same surface": Home and Person story cards for owners/co-owners and the composer state no audience (VC-12, VC-13). The story screen alone reaches 2 ("Only the people in this story can see it.", 16 pt muted, not tappable, no looked-after-profile readers). |
| D9 | Readability and older-user fit | 8 | **1** | "Reading text is 17 points or more, but some control is under 44 points, or a meaningful text link has no padded target": body is 17/26 serif, but chips 30, segments 34, small buttons 36, mentions unpadded. |

### Per screen (default unless noted)

| Route | State (shot) | Five-second | Squint #1 | Enabled primaries | D4 | D9 | G2 lines failed |
|---|---|---|---|---|---|---|---|
| /sign-in | signed out (01) | yes | "Stories" title / disabled "Email me a code" (est.) | 0 (disabled until valid email) | n/a | 2 | 2.2, 2.3 (no fail seen at 01 large) |
| /sign-in | code sent (30) | yes | title (est.) | 0 until 6 digits | n/a | 2 | 2.2; at large text code field off screen (90, VC-16) |
| / | populated Sam (02) | yes | first story title (est.) | 0 (read-only list) | 1 | 1 | 2.1, 2.3 (large: mid-word breaks), 2.4 |
| /story/[id] | co-owner Sam (03) | partial (chips ambiguous) | title, then disabled Share | 0 | 2 | 1 | 2.1, 2.4, 2.5 |
| /ask/[id] | asking (04) | no (reads as a profile) | "Ask" (est.) | 1 | n/a | 1 | 2.1, 2.8 |
| /ask/[id] | sent (05) | yes | sentence (est.) | 0 | n/a | 1 | 2.6, 2.8 |
| / | populated Alex (10, 11) | yes | waiting banner, then card title (squint) | 0 (read-only list) | 1 | 1 | 2.1, 2.4 |
| /you | waiting (12, 13) | yes | "Let them help" | 1 | n/a | 1 | 2.1, 2.3 (large: 91) |
| /people | populated (14) | yes | "Add a person" (est.) | 1 | n/a | 2 | 2.2, 2.4 |
| /person/[id] | Dad (15-18) | yes | "Tell a story about Dad" (squint) | 1 (+ disabled "Add as manager") | 1 | 1 | 2.1, 2.2, 2.4 |
| /person/[id]/book | Dad (19) | yes | "Save or share as PDF" (est.) | 1 | 1 | 2 (print: VC-23) | 2.4 |
| /person/[id]/give | give (20) | yes | disabled Send (est.) | 0 | n/a | 1 | 2.1, 2.8 |
| /story/[id] | 2 versions (21, 22) | yes | title; #2 disabled Share, #3 Delete (squint) | 0 | 2 | 1 | 2.1, 2.2, 2.4 |
| /story/[id]/history | two versions (23) | yes | version cards (est.) | 0 (Restore is secondary) | 1 | 1 | 2.1 |
| /story/[id]/edit | editing (24) | yes | "Save changes" partly visible (est.) | 1 | 1 | 1 | 2.1, 2.5, 2.8 |
| /create | empty (25) | yes | "Me" chip / composer box (squint) | 0 (Save disabled, under tab bar) | 1 | 1 | 2.1, 2.2, 2.5 |
| /create | mention picker (26) | yes | suggestion card (est.) | 0 | 1 | 1 | 2.1 |
| /create | ready (27, 28) | yes | "Save story" | 1 | 1 | 1 | 2.1, 2.5 |
| /person/new | add (29) | yes | disabled "Add person" (est.) | 0 | n/a | 2 | 2.8 |
| /welcome | claim card (31-claim-card) | yes | "That's me" (est.) | 1 | n/a | 2 | none seen |
| /welcome | name field (31-welcome) | yes | disabled "Start"; "Sign out" is the only saturated live control (est.) | 0 | n/a | 2 | 2.2 |
| / | empty Priya (32) | yes | "Write a story" (squint) | 1 | n/a | 1 | 2.1 (sort shown with 0 stories) |
| /people | empty (33) | yes | "Add a person" (est.) | 1 | n/a | 2 | none new |
| /create | no people (34) | partial (needs a person first) | "Me" chip (est.) | 0 | 1 | 1 | 2.1, 2.5 |
| /you | new (35) | yes | name card (est.) | 0 | n/a | 2 | 2.1 |
| /story/[id] | just saved, T1 END (36) | partial | disabled Share, then Delete (squint) | 0 | 2 | 1 | 2.1, 2.4 |
| /story/[id] | delete confirm (37) | yes | system alert | n/a (native alert) | n/a | 2 | none |
| /story/[id] | deleted (38) | yes | "Restore" (est.) | 1 | n/a | 2 | none new |
| /person/[id] | offer pending (39) | yes | story cards (est.) | 1 | 1 | 1 | 2.1 |

Dark variant (36 shots): text and accents read well; nothing vanishes; input and card edges are near-invisible (same token root as VC-10, border 1.28-1.50:1), and the selected segment (#26201C on #14110F, 1.17:1) relies on weight alone. No dark-only finding whose fix differs from light.

## 2. Metrics

| Metric | Budget | Measured |
|---|---|---|
| Contrast pairs failing, text (light / dark) | 0 | 0 / 0 (30 pairs each) |
| Contrast, sole-cue boundaries failing (light / dark) | 0 | 1 / 1 (input edge 1.26 / 1.42 on background). Card edge 1.10 / 1.11, chip fill 1.26 / 1.19 and selected segment 1.21 / 1.17 also fail 3:1 but are not the sole cue (text content / weight). |
| Interactive targets under 44 pt | 0 | 4 components (Chip 30, segment 34, small Button 36, MentionText link ~26), 32 call sites (5 + 6 + 18 + 3) |
| Enabled primaries per screen state | exactly 1 (0 on read-only) | 0 on 12 interactive states (story x3, give, create x3, person/new, welcome name, sign-in x2, ask-sent); 1 elsewhere (table above) |
| Full-width buttons in first viewport | <= 2 | Story screen 4 (Share, Edit, History, Delete, 21/36); deleted story 3; others <= 2 |
| Squint #1 = intended primary or content | yes everywhere | no on 21/36 (disabled Share, Delete in top 2), 25 (Me chip), 31-welcome, 20, 29 (disabled primary) |
| Five-second match | yes | yes 26, partial 3 (03, 34, 36), no 1 (04 ask) |
| Meaningful text under 15 pt or in capitals | 0 | 22 caption (13 pt) runs + 7 overline/capital sources (VC-14, VC-17); printed meta 10 pt (VC-23) |
| Distinct font sizes | <= 6 | 7: 32, 22, 17, 16, 14 (small Button literal), 13, 12 |
| Off-token literals | 0 outside theme.ts | 5: `components.tsx:150` fontSize 14/16, `:304` paddingVertical 6, `:309` padding 3, `:78` paddingBottom 96, `people.tsx:18` gap 2 |
| Clipped/overlapping items at large text | 0 | 01: 0; 02: 2 (mid-word breaks); 03: 0; 04: 0 (Ask partly below fold, scrollable); 05: 1 (confirmation below fold, then auto-closed); 90: code field off screen; 91: 1 (tab bar over Sign out). 10-39: Not assessed |
| Screen-heights to main content at large text | <= 1 | 02: 0 (first card starts in shot 1); 03: 0; others Not assessed (one shot per screen, 10-39 missing) |
| Dark-mode boundary failures | 0 | 1 (same input-edge root as light; not filed separately) |
| Timer dismissals | 0 | 1 (VC-02) |
| Label-drift pairs | 0 | 8: write a story x4 pairs (VC-22), ownership transfer x3 (VC-21), refusal x1 (VC-25) |
| D10 appearance (not scored) | - | Empty states (32, 33) look designed, one sentence + one action; Person empty list is bare muted "No stories yet." with "Make a book" still below; loading is a bare ActivityIndicator with no words on every screen; deleted-story card reads well (38). |

Seeded checklist status:
- A1 filed VC-05; A2 filed VC-03; A3 filed VC-04; A4 filed VC-17; A5 filed VC-10; A6 overflow (off-token, 7 font sizes); A7 filed VC-11 for Chip, Segmented resolved (weight change is a non-colour cue); A8 resolved (error text renders); A9 filed VC-09.
- B1 filed VC-15; B2 overflow; B3 overflow; B4 not reproduced at default (first story card is in the first shot of 15-person), large text Not assessed; B5 filed VC-19; B6 filed VC-02 (raise: none, ask is not on Walter's every-session path); B7 Not assessed at E1 (no large-text create shot), listed in overflow; B8 covered by VC-14 (caption) and the deleted card reads clearly in 39; B9 covered by VC-12; B10 overflow; B11 covered by VC-18; B12 covered by VC-17; B13 resolved (G2.7 pass); B14 filed VC-23.
- C (D4) filed VC-12, VC-13; story screen and reader note have a worded line (score 2); truth handed off.
- D filed VC-21, VC-22, VC-25. "Add your memory": no responding control exists anywhere (handoff to activation-loop). Edit/History/Delete on the story screen vs history screen: history has only "Restore this version" (consistent).
- E filed VC-07, VC-08; every NativeTabs trigger has a Label (pass); Stack titles `''` on person, give, book, ask, story leave the display text as the only title and it is unmarked (VC-08).

## 3. Findings

| ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify |
|---|---|---|---|---|---|---|---|---|---|
| VC-01 | 4 | G2.8 | T4, T8, T11 / US-A11Y-02, US-A11Y-03 | /person/[id]/give, /story/[id]/edit, /person/new, /ask/[id] | src/app/_layout.tsx:77, src/app/_layout.tsx:79, src/app/_layout.tsx:81, src/app/_layout.tsx:83 | 4 modal sheets (give, edit, add person, ask) render a header with no Cancel/Close control (0 one-tap ways out); the only way to leave without submitting is a downward swipe. | G2.8: no action needs a drag without a one-tap alternative (WCAG 2.2 SC 2.5.7); each sheet has a visible, worded Cancel (D9 anchor 3: every action has visible words). | In src/app/_layout.tsx give the four modal Stack.Screens a headerLeft text button "Cancel" that calls router.back() (one shared option object), and set a non-empty title for give and ask. | grep -c "headerLeft" src/app/_layout.tsx; grep -n "presentation: 'modal'" src/app/_layout.tsx |
| VC-02 | 4 | G2.6 | T8 / US-A11Y-07 | /ask/[id] | src/app/ask/[id].tsx:42, src/app/ask/[id].tsx:36 | After Ask succeeds, the confirmation "Sent. You'll see their answer under You." is shown for 800 ms and the sheet then closes itself; at the largest text size the sentence starts at y=2243 px of 2622, so it is barely on screen before it is dismissed. | G2.6 / US-A11Y-07: nothing dismisses itself on a timer; the only allowed limits are code expiry and the removal-request deadline. | Remove the setTimeout; keep the confirmation on screen with a "Done" button (router.back()) the person taps when they have read it. | grep -rn "setTimeout" "src/app/ask/[id].tsx" |
| VC-03 | 4 | G2.1 | T1, T4, T8, T11 / US-A11Y-03 | /create, /story/[id], /story/[id]/edit | src/ui/components.tsx:306, src/ui/components.tsx:175 | Chip is 30 pt tall (minHeight 30, no hitSlop) with a 13 pt label; it is the tap target for the teller choice, the 12 month chips, "Around then" and the people chips on a story (open profile / ask). | G2.1: every tappable control is at least 44 x 44 pt; hitSlop does not count (ux-evaluation section 6, Reading and tapping). D9: names at >= 15 pt. | In styles.chip set minHeight: 44 and paddingVertical: space.sm; render the label with variant="ui" (16 pt) instead of caption. | grep -n "chip:" -A6 src/ui/components.tsx |
| VC-04 | 4 | G2.1 | T1, T8, T11 / US-A11Y-03 | /, /person/[id], /ask/[id], /person/[id]/give, /create | src/ui/components.tsx:312, src/ui/components.tsx:208 | Each Segmented option is 34 pt tall (minHeight 34, no hitSlop) with a 13 pt caption label; 6 call sites, 2 of them stacked on the Person page. | G2.1: every tappable control is at least 44 x 44 pt (ux-evaluation section 8 notes this exact control fails G2 line 1). | In styles.segment set minHeight: 44 and use variant="ui" (16 pt) for the option label. | grep -n "segment: {" -A3 src/ui/components.tsx |
| VC-05 | 4 | G2.1 | T4, T5, T13 / US-A11Y-03 | /you, /person/[id], /story/[id], /story/[id]/history | src/ui/components.tsx:301, src/ui/components.tsx:144 | Small buttons are 36 pt tall and reach 48 pt only through hitSlop={6}; 18 call sites, including the accept/decline pair on You, "Make owner"/"Remove" on a profile and "Restore this version". | G2.1: 44 x 44 pt visible target; a hitSlop does not replace it for someone with a tremor (ux-evaluation section 6). | Set buttonSmall minHeight to 44 (keep the narrower horizontal padding); keep hitSlop only as extra. | grep -n "buttonSmall:" src/ui/components.tsx |
| VC-06 | 4 | G2.3 | T8 / US-A11Y-01 | /, /ask/[id] | src/ui/components.tsx:309, src/ui/components.tsx:311 | At the largest text size the Home sort control keeps two half-width columns, so both labels break mid-word: "Recentl / y added" and "happene / d" (2 broken labels in 02-home-sam). | G2.3 / US-A11Y-01: at the largest accessibility size nothing is cut off and side-by-side rows stack. | In Segmented, read useWindowDimensions().fontScale (or PixelRatio.getFontScale()) and switch flexDirection to 'column' when fontScale > 1.35 or when any option would not fit; never break inside a word. | Open e2e/artifacts/screens/large-text/02-home-sam.png region 48,1410,1158,2005 |
| VC-07 | 4 | G2.4 | T8, T10 / US-A11Y-02, US-HOME-04 | /, /person/[id], /people | src/ui/story.tsx:72, src/ui/story.tsx:61, src/app/(tabs)/people.tsx:16, src/domain/occurred.ts:77 | A Pressable Card's accessibilityLabel replaces its children, so VoiceOver reads a story card as only "Story: Fishing at the lake, button": the date, teller ("Told by Dad"), "Shared with you" and the text are dropped (4 of 5 card elements); People rows drop "No account yet" and the story count; a fuzzy date would be read as "c. 1962" rather than words. | G2.4 / US-A11Y-02: every control has a name that carries its meaning, a mention is read as a name and a fuzzy date in words. | Build the card label from the parts ("Fishing at the lake. Around 1962, told by Dad. Shared with you.") with a helper next to StoryMeta, and give formatOccurred a spoken variant ("around 1962", "the 1990s"); do the same for PersonRow. | grep -n "accessibilityLabel" src/ui/story.tsx |
| VC-08 | 4 | G2.4 | T8 / US-A11Y-02 | /story/[id], /person/[id], /people, /you | src/ui/components.tsx:261, src/app/story/[id]/index.tsx:102, src/app/person/[id]/index.tsx:59 | Only Screen's title prop is marked as a heading (1 match in the codebase); the story title on /story/[id] (a 32 pt display line under an empty Stack title), the Person page display heading, SectionHeader ("Stories", "Profiles you own") and card headings ("Shared with", "Who looks after this profile") are announced as plain text. | G2.4: headings are marked, so VoiceOver's heading rotor can move between the story, its sharing card and its actions. | Add accessibilityRole="header" in SectionHeader and to Text when variant is display/title/heading used as a section title (or a Heading component), and to the story title at story/[id]/index.tsx:102. | grep -rn "accessibilityRole=\"header\"" src/app src/ui |
| VC-09 | 3 | G2.1 | T8, T2 / US-A11Y-03 | /story/[id], /story/[id]/history | src/ui/story.tsx:31, src/ui/story.tsx:32, src/ui/story.tsx:33 | An openable mention is a bare <Text onPress> one line of 17 pt text (~26 pt line, no padding), and it looks identical (same colour, weight 600) to a mention that cannot be opened ("Mom" in 03-story-coowner-sam is not openable for Sam, "Dad" in 21-story is). | D9 anchor 1 / G2.1: a meaningful text link has a padded 44 pt target; G2.5/D9: a control's look says whether it does something. | Keep mentions styled as names but make only openable ones look like links (underline), and rely on the people chips row (once 44 pt, VC-03) as the padded way to open a profile; or drop onPress from inline mentions. | grep -n "textDecorationLine" src/ui/story.tsx; grep -n "accessibilityRole={canOpen" src/ui/story.tsx |
| VC-10 | 3 | G2.2 | T1, T8 / US-A11Y-03 | /sign-in, /create, /story/[id], /person/[id], /people | src/ui/theme.ts:12, src/ui/components.tsx:241, src/ui/StoryComposer.tsx:205 | A text field's only visible edge is a hairline t.border on a t.surface fill over the page: 1.26:1 (light) and 1.42:1 (dark) against the background, input fill vs page 1.10:1; an empty field is identified only by its placeholder. | G2.2 boundary (WCAG 1.4.11): a boundary that is the only cue for a control's edge has >= 3:1. | Add an inputBorder token (about #A8998A light, #7A6C61 dark, >= 3:1 on background and surface) and use it with borderWidth 1 in Field styles.input and the composer TextInput. | node .claude/skills/audit-visual-clarity/contrast.mjs \| grep "^\| border \| background \|" |
| VC-11 | 3 | G2.5 | T1, T11 / US-A11Y-03, US-COMPOSE-01 | /create, /story/[id]/edit | src/ui/components.tsx:173, src/ui/components.tsx:175 | A selected Chip differs from an unselected one only by fill and text colour (same weight, no check mark, no outline) for the teller chips ("Me" vs "Dad") and the 12 month chips; only "Around then" adds a ✓. | G2.5: nothing is told by colour alone; every state (selected) is shown by more than colour (ux-evaluation section 6). | In Chip, when selected prepend "✓ " to the label (as OccurredPicker already does for "Around then") or add a 2 pt outline, so selection has a non-colour cue; then drop the manual ✓ in OccurredPicker. | grep -n "selected ?" src/ui/components.tsx |
| VC-12 | 3 | D4 | T4, T10 / US-HOME-04, US-AUD-07 | /, /person/[id] | src/ui/story.tsx:73, src/ui/story.tsx:74, src/ui/story.tsx:75 | Story cards on Home and a person's page say nothing about who can see them unless the viewer is a reader; then the only line is "Shared with you" at 13 pt, which still does not say who else sees it (0 of 5 cards in 10-home/15-person carry an audience). | D4 anchor 3 / US-HOME-04: every story card says in words, at >= 15 pt, in the same card, who can see it. | Add one audience line component under StoryMeta on every card ("Only the people in it" / "Shared with 2 people" / "Shared with you by Alex") in variant="ui" (16 pt); the wording and its truth come from audit-functionality's audience source. | grep -n "access === 'reader'\\|Shared with\\|can see" src/ui/story.tsx |
| VC-13 | 3 | D4 | T1, T4 / US-AUD-07, US-COMPOSE-07 | /create, /story/[id]/edit | src/ui/StoryComposer.tsx:237, src/ui/StoryComposer.tsx:216 | The composer shows "About: Dad" in a 13 pt caption and then "Save story"; no sentence anywhere on the screen says who will be able to read the story once saved (0 audience lines before the save button). | D4 anchor 3: the composer shows the same who-can-see sentence before saving; T1 success: the person can say afterwards who can see it (US-AUD-07). | Render the same audience line as VC-12 directly above the Save button, derived from the mentioned people ("Only you and the people who look after Dad can see this"), at 16 pt. | grep -n "can see" src/ui/StoryComposer.tsx |
| VC-14 | 3 | D9 | T8, T10 / US-A11Y-01, US-HOME-04 | /, /story/[id], /person/[id], /people, /you | src/ui/theme.ts:53, src/ui/story.tsx:50, src/app/story/[id]/index.tsx:120 | 22 caption (13 pt) runs carry meaningful information: when it happened and who told it on every story (StoryMeta), "Added ... by you", names in chips, "No account yet" and story counts on People, "3 stories · Sam stays on to help" on an offer, "Tap to see history" on a deleted card, "Nothing changes until they accept." | D9 anchor 3: all meaningful text is at least 15 pt at the default size; raised +1 because Walter meets the 13 pt date/teller line every time he reads a story about himself (T8). | Raise theme.type.caption to fontSize 15, lineHeight 20 (one token change); keep 13 pt only for genuinely decorative text if any remains. | grep -n "caption:" src/ui/theme.ts |
| VC-15 | 3 | D9 | T1, T4 / US-COMPOSE-01, US-AUD-03 | /story/[id] | src/app/story/[id]/index.tsx:190, src/app/story/[id]/index.tsx:218, src/app/story/[id]/index.tsx:215 | On a just-saved story (T1 END) the screen has 0 enabled primary actions: the only filled accent control is the disabled "Share" (fill 1.96:1 on the page), which with the pink full-width "Delete" makes up the two heaviest blobs in the squint test; Edit, History and Delete are 3 equal full-width buttons stacked below. | D9 anchor 3: each module has one main action; a disabled or destructive control must not rank in the top 2 of the squint test (skill Step 3b). | Make the Share button secondary (or hide it) until an email is typed; put Edit and History in one row of secondary buttons and render Delete as a ghost danger text button at the end. | .claude/skills/audit-visual-clarity/squint.sh e2e/artifacts/screens/default/36-story-just-saved.png /tmp/vc-squint then open the printed PNG |
| VC-16 | 3 | D9 | T8, T12 / US-A11Y-04, US-A11Y-01 | /sign-in | src/app/(auth)/sign-in.tsx:61, src/app/(auth)/sign-in.tsx:41 | At the largest text size, after "Email me a code" the first viewport holds only the title, the 4-line tagline and "We sent a 6-digit code to ..."; the CODE label starts at y≈2480 px of 2622 and the field and Sign in button are off screen; the field is not focused, so the keyboard (and its one-time-code autofill) does not appear either. | D9 / G2.7 intent: the code step forgives a slow reader (T8); the place to enter the code is visible without searching (US-A11Y-04). | autoFocus the code Field when step becomes 'code' (the ScrollView already uses automaticallyAdjustKeyboardInsets, so it scrolls into view and shows the iOS code suggestion), and drop the tagline subtitle on the code step. | grep -n "autoFocus" "src/app/(auth)/sign-in.tsx" |
| VC-17 | 2 | D9 | T1, T8 / US-A11Y-01 | all screens with fields or sections | src/ui/components.tsx:230, src/ui/components.tsx:262, src/ui/Waiting.tsx:80, src/ui/StoryComposer.tsx:143, src/ui/OccurredPicker.tsx:65, src/app/story/[id]/history.tsx:36 | Every field label and section header, plus 4 literal labels, render at 12 pt (overline) in capitals, e.g. "SHARE WITH (THEIR STORIES EMAIL)", "WHO IS TELLING IT?", "VERSION 2 · CURRENT" (7 source sites). | D9 anchor 3 / section 6: meaningful text is at least 15 pt and not in capitals. | Drop toUpperCase() in Field and SectionHeader, rewrite the literal capitals in sentence case, and change theme.type.overline to 15 pt weight 600 without letterSpacing (or retire it in favour of heading). | grep -rn "toUpperCase" src/ui src/app --include='*.tsx' |
| VC-18 | 2 | D9 | T1 / US-AUTH-02, US-COMPOSE-01 | /welcome, /person/new, /person/[id]/give, /create | src/ui/components.tsx:148 | A disabled primary keeps its accent fill at 45% opacity (fill 1.96:1 on the page, label 2.06:1), so on Welcome, Add a person, Give and the composer the inert button is the largest coloured blob; on Welcome the only saturated live control is the ghost "Sign out". | Skill Step 3b / D9: a disabled control must not rank in the top 2 of the squint test; the eye should land on the field to fill in. | Render disabled buttons of every kind as surfaceSunken fill with textMuted label (no opacity on the accent), so the field above stays the focal point. | grep -n "opacity: disabled ? 0.45" src/ui/components.tsx |
| VC-19 | 2 | D9 | T2, T5 / US-CLAIM-06, US-A11Y-02 | /story/[id], /create | src/app/story/[id]/index.tsx:115, src/ui/components.tsx:169, src/ui/StoryComposer.tsx:219 | Three chip behaviours share one look: "Dad" opens a profile, "June Rivera" opens an ask-for-access sheet, and "You" / the composer's "About:" chips do nothing; in 03-story-coowner-sam the two chips are visually identical. | D9 / README section 1: a control's look says what it does (the ask chip must not look like a profile link); a non-interactive label must not look tappable. | Render non-interactive chips as plain text names; give the ask chip a visible verb ("Ask about June") or a distinct outline style, keeping profile chips as they are. | Open e2e/artifacts/screens/default/03-story-coowner-sam.png region 50,1034,516,1130 and read src/app/story/[id]/index.tsx:107-117 |
| VC-20 | 2 | G2.3 | T8, T1 / US-A11Y-01 | /you, /people, /create, / | src/ui/components.tsx:71, src/ui/components.tsx:78 | Tab screens opt out of automatic insets and reserve a fixed 96 pt for the floating tab bar, so a control can rest visible under the translucent bar: at the largest size a tap on the scrolled-to "Sign out" on You hit the tab bar and opened People; at default size "Save story" first appears under the bar on Create. | G2.3: at the largest accessibility size nothing is unreachable; a control that is visible is tappable. | Use the tab bar's real height (useBottomTabBarHeight-equivalent for NativeTabs or contentInsetAdjustmentBehavior 'automatic' with the native tab bar inset) instead of the 96 pt literal, so scroll content ends above the bar. | Open e2e/artifacts/screens/large-text/91-sign-out-tap-hit-tab-bar.png (People opened after tapping Sign out) and grep -n "paddingBottom: (tab ? 96" src/ui/components.tsx |
| VC-21 | 2 | D9 | T5, T13 / US-MANAGE-06, US-CLAIM-06 | /person/[id], /person/[id]/give, /you | src/app/person/[id]/index.tsx:193, src/app/person/[id]/index.tsx:174, src/app/person/[id]/index.tsx:271, src/ui/Waiting.tsx:21 | Transferring ownership is named 4 ways on one profile and its follow-ups: "Make owner" (ghost, beside "Remove"), "Hand Dad to Sam?" / "Yes, hand over", "Give Dad their profile" / "Someone else", and on the receiver's side "wants you to look after". | D9 / checklist D: the same act has the same label, kind and position everywhere. | Pick one verb (e.g. "Hand over") and use it for the button, the alert, the give sheet's 'Someone else' option and the incoming card; keep "Give X their profile" only for the claim case. | grep -rn "Make owner\\|hand over\\|look after" src/app src/ui --include='*.tsx' |
| VC-22 | 2 | D9 | T1, T11 / US-COMPOSE-01, US-COMPOSE-06 | /, /create, /person/[id] | src/app/(tabs)/_layout.tsx:18, src/app/(tabs)/create.tsx:40, src/app/(tabs)/index.tsx:35, src/app/person/[id]/index.tsx:70 | Starting a story is called "Create" (tab), "New story" (screen), "Write a story" (Home), "Tell a story about Dad" and "Write down a story Dad told" (Person): 5 labels for one act; the tab word "Create" does not say what is created. | D9 / checklist D: one act, one label; ux-evaluation H-4 suggests labelling the tab "Write". | Use "Write" for the tab and "Write a story" / "Write a story about Dad" everywhere else; keep "Write down a story Dad told" for tell-as. | grep -rnE "Tell a story\|Write a story\|New story\|Create<" src/app --include='*.tsx' |
| VC-23 | 2 | D9 | T7 / US-EXPORT-01 | /person/[id]/book (printed PDF) | src/domain/book.ts:25, src/domain/book.ts:19 | In the printed book, the date and teller of each story are 10 pt grey (#7a6f66, 4.89:1) italic and the story text is 12 pt; print ignores Dynamic Type, so this is the only size an older reader gets. | D9: meaningful text (dates, teller) readable by a 71-year-old; large-print guidance is 14 pt+ body, and metadata should not be the smallest, lightest, italic text. | Set body to 14pt and .meta to 12pt upright in #5f554d (>= 7:1); keep h2 at 17pt or more. | grep -n "font-size" src/domain/book.ts |
| VC-24 | 2 | D9 | T2, T5 / US-CLAIM-06, US-MANAGE-01 | /ask/[id] | src/app/ask/[id].tsx:17 | The ask sheet's only heading is the person's name ("June Rivera") over a Let me help / This is me control and an "Ask" button: nothing says who is being asked (the owner) or what happens next, so the five-second purpose is a profile page, not a request. | D9 anchor 3 / five-second check: the screen's purpose and its one action are stated in words. | Title it "Ask about June Rivera" with one line "Alex looks after this profile and will see your note."-style copy supplied by the owner of the wording; label the button "Send request". | grep -n "<Screen title=" "src/app/ask/[id].tsx" |
| VC-25 | 1 | D9 | T5 / US-MANAGE-01 | /you | src/ui/Waiting.tsx:41, src/ui/Waiting.tsx:64 | Refusing something waiting for you is "No thanks" on an offer card and "Decline" on a request card, in the same WAITING FOR YOU list (2 labels for 1 act). | D9 / checklist D: the same kind of refusal has the same words. | Use one word for both ("No thanks" or "Decline"); the choice of tone is audit-enjoyability's. | grep -n "No thanks\\|Decline" src/ui/Waiting.tsx |

```json
[
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-01",
    "severity": 4,
    "gate_or_dimension": "G2.8",
    "scenario": [
      "T4",
      "T8",
      "T11"
    ],
    "user_story": [
      "US-A11Y-02",
      "US-A11Y-03"
    ],
    "route": "/person/[id]/give, /story/[id]/edit, /person/new, /ask/[id]",
    "state": "populated",
    "files": [
      "src/app/_layout.tsx:77",
      "src/app/_layout.tsx:79",
      "src/app/_layout.tsx:81",
      "src/app/_layout.tsx:83"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/20-give.png#region=0,186,1206,437",
        "e2e/artifacts/screens/default/24-edit.png#region=0,186,1206,408",
        "e2e/artifacts/screens/default/29-person-new.png#region=0,186,1206,408",
        "e2e/artifacts/screens/default/04-ask.png#region=0,186,1206,437"
      ],
      "command": "grep -n \"presentation: 'modal'\" src/app/_layout.tsx; grep -rn \"headerLeft\\|headerRight\" src/app",
      "output_excerpt": "77: person/new ... presentation: 'modal', title: 'Add a person'\n79: person/[id]/give ... presentation: 'modal', title: ''\n81: ask/[id] ... presentation: 'modal', title: ''\n83: story/[id]/edit ... presentation: 'modal', title: 'Edit story'\n(no headerLeft/headerRight anywhere in src/app)",
      "quoted_text": "presentation: 'modal'"
    },
    "observed": "4 modal sheets (give, edit, add person, ask) render a header with no Cancel/Close control (0 one-tap ways out); the only way to leave without submitting is a downward swipe.",
    "expected": "G2.8: no action needs a drag without a one-tap alternative (WCAG 2.2 SC 2.5.7); each sheet has a visible, worded Cancel (D9 anchor 3: every action has visible words).",
    "fix": "In src/app/_layout.tsx give the four modal Stack.Screens a headerLeft text button \"Cancel\" that calls router.back() (one shared option object), and set a non-empty title for give and ask.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -c \"headerLeft\" src/app/_layout.tsx; grep -n \"presentation: 'modal'\" src/app/_layout.tsx",
      "confirms_if": "headerLeft count is 0 while 4 modal lines are printed",
      "fixed_if": "every modal Stack.Screen line (or a shared modal options object they use) defines headerLeft with a worded Cancel/Close"
    },
    "extra": {
      "measured": "0 one-tap dismiss controls on 4 modal sheets",
      "threshold": "1 one-tap alternative per drag-only action (G2.8, WCAG 2.5.7)",
      "call_sites": [
        "src/app/person/[id]/give.tsx:26",
        "src/app/story/[id]/edit.tsx:35",
        "src/app/person/new.tsx:21",
        "src/app/ask/[id].tsx:17"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-02",
    "severity": 4,
    "gate_or_dimension": "G2.6",
    "scenario": [
      "T8"
    ],
    "user_story": [
      "US-A11Y-07"
    ],
    "route": "/ask/[id]",
    "state": "populated",
    "files": [
      "src/app/ask/[id].tsx:42",
      "src/app/ask/[id].tsx:36"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/05-ask-sent.png",
        "e2e/artifacts/screens/large-text/05-ask-sent.png#region=0,2243,1206,2622"
      ],
      "command": "grep -rn \"setTimeout\\|setInterval\" src/app src/ui --include='*.tsx'",
      "output_excerpt": "src/app/ask/[id].tsx:42: ... .then(() => setTimeout(() => router.back(), 800), () => {})",
      "quoted_text": "setTimeout(() => router.back(), 800)"
    },
    "observed": "After Ask succeeds, the confirmation \"Sent. You'll see their answer under You.\" is shown for 800 ms and the sheet then closes itself; at the largest text size the sentence starts at y=2243 px of 2622, so it is barely on screen before it is dismissed.",
    "expected": "G2.6 / US-A11Y-07: nothing dismisses itself on a timer; the only allowed limits are code expiry and the removal-request deadline.",
    "fix": "Remove the setTimeout; keep the confirmation on screen with a \"Done\" button (router.back()) the person taps when they have read it.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"setTimeout\" \"src/app/ask/[id].tsx\"",
      "confirms_if": "one line containing setTimeout(() => router.back(), 800)",
      "fixed_if": "no output"
    },
    "extra": {
      "measured": "1 auto-dismiss after 800 ms",
      "threshold": "0 timer dismissals (G2.6)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-03",
    "severity": 4,
    "gate_or_dimension": "G2.1",
    "scenario": [
      "T1",
      "T4",
      "T8",
      "T11"
    ],
    "user_story": [
      "US-A11Y-03"
    ],
    "route": "/create, /story/[id], /story/[id]/edit",
    "state": "populated",
    "files": [
      "src/ui/components.tsx:306",
      "src/ui/components.tsx:175"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/25-create.png#region=50,548,903,641",
        "e2e/artifacts/screens/default/25-create.png#region=50,2205,1206,2301",
        "e2e/artifacts/screens/default/03-story-coowner-sam.png#region=50,1034,516,1130"
      ],
      "command": "grep -n \"chip:\" -A6 src/ui/components.tsx",
      "output_excerpt": "302:  chip: {\n303:    paddingHorizontal: space.md,\n304:    paddingVertical: 6,\n305:    borderRadius: radius.pill,\n306:    minHeight: 30,",
      "quoted_text": "minHeight: 30,"
    },
    "observed": "Chip is 30 pt tall (minHeight 30, no hitSlop) with a 13 pt label; it is the tap target for the teller choice, the 12 month chips, \"Around then\" and the people chips on a story (open profile / ask).",
    "expected": "G2.1: every tappable control is at least 44 x 44 pt; hitSlop does not count (ux-evaluation section 6, Reading and tapping). D9: names at >= 15 pt.",
    "fix": "In styles.chip set minHeight: 44 and paddingVertical: space.sm; render the label with variant=\"ui\" (16 pt) instead of caption.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"chip:\" -A6 src/ui/components.tsx",
      "confirms_if": "a line \"minHeight: 30,\" inside the chip style",
      "fixed_if": "chip minHeight >= 44 and its label is not variant=\"caption\""
    },
    "extra": {
      "measured": "30 pt height, 13 pt label",
      "threshold": "44 pt (G2.1); 15 pt meaningful text (D9)",
      "call_sites": [
        "src/app/story/[id]/index.tsx:107",
        "src/ui/StoryComposer.tsx:147",
        "src/ui/StoryComposer.tsx:219",
        "src/ui/OccurredPicker.tsx:98",
        "src/ui/OccurredPicker.tsx:108"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-04",
    "severity": 4,
    "gate_or_dimension": "G2.1",
    "scenario": [
      "T1",
      "T8",
      "T11"
    ],
    "user_story": [
      "US-A11Y-03"
    ],
    "route": "/, /person/[id], /ask/[id], /person/[id]/give, /create",
    "state": "populated",
    "files": [
      "src/ui/components.tsx:312",
      "src/ui/components.tsx:208"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=50,690,1156,800",
        "e2e/artifacts/screens/default/15-person.png#region=50,1240,1156,1500"
      ],
      "command": "grep -n \"segment: {\" -A3 src/ui/components.tsx",
      "output_excerpt": "310:  segment: {\n311:    flex: 1,\n312:    minHeight: 34,",
      "quoted_text": "minHeight: 34,"
    },
    "observed": "Each Segmented option is 34 pt tall (minHeight 34, no hitSlop) with a 13 pt caption label; 6 call sites, 2 of them stacked on the Person page.",
    "expected": "G2.1: every tappable control is at least 44 x 44 pt (ux-evaluation section 8 notes this exact control fails G2 line 1).",
    "fix": "In styles.segment set minHeight: 44 and use variant=\"ui\" (16 pt) for the option label.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"segment: {\" -A3 src/ui/components.tsx",
      "confirms_if": "a line \"minHeight: 34,\" in the segment style",
      "fixed_if": "segment minHeight >= 44"
    },
    "extra": {
      "measured": "34 pt height, 13 pt label",
      "threshold": "44 pt (G2.1)",
      "call_sites": [
        "src/app/(tabs)/index.tsx:17",
        "src/app/person/[id]/index.tsx:84",
        "src/app/person/[id]/index.tsx:94",
        "src/app/ask/[id].tsx:18",
        "src/app/person/[id]/give.tsx:27",
        "src/ui/OccurredPicker.tsx:67"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-05",
    "severity": 4,
    "gate_or_dimension": "G2.1",
    "scenario": [
      "T4",
      "T5",
      "T13"
    ],
    "user_story": [
      "US-A11Y-03"
    ],
    "route": "/you, /person/[id], /story/[id], /story/[id]/history",
    "state": "populated",
    "files": [
      "src/ui/components.tsx:301",
      "src/ui/components.tsx:144"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/12-you-waiting.png#region=99,702,700,810",
        "e2e/artifacts/screens/default/17-person-scrolled-more.png#region=524,1660,1100,1725"
      ],
      "command": "grep -n \"buttonSmall\\|hitSlop\" src/ui/components.tsx",
      "output_excerpt": "144:      hitSlop={6}\n147:        small && styles.buttonSmall,\n301:  buttonSmall: { minHeight: 36, paddingHorizontal: space.lg },",
      "quoted_text": "buttonSmall: { minHeight: 36, paddingHorizontal: space.lg },"
    },
    "observed": "Small buttons are 36 pt tall and reach 48 pt only through hitSlop={6}; 18 call sites, including the accept/decline pair on You, \"Make owner\"/\"Remove\" on a profile and \"Restore this version\".",
    "expected": "G2.1: 44 x 44 pt visible target; a hitSlop does not replace it for someone with a tremor (ux-evaluation section 6).",
    "fix": "Set buttonSmall minHeight to 44 (keep the narrower horizontal padding); keep hitSlop only as extra.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"buttonSmall:\" src/ui/components.tsx",
      "confirms_if": "minHeight: 36 in the buttonSmall style",
      "fixed_if": "buttonSmall minHeight >= 44"
    },
    "extra": {
      "measured": "36 pt visible height (48 pt only via hitSlop)",
      "threshold": "44 pt visible (G2.1)",
      "call_sites": [
        "src/app/person/[id]/index.tsx:193",
        "src/app/person/[id]/index.tsx:198",
        "src/app/person/[id]/index.tsx:222",
        "src/app/person/[id]/index.tsx:251",
        "src/app/person/[id]/index.tsx:257",
        "src/app/person/[id]/index.tsx:284",
        "src/app/(tabs)/you.tsx:25",
        "src/app/story/[id]/history.tsx:64",
        "src/app/story/[id]/index.tsx:143",
        "src/app/story/[id]/index.tsx:170",
        "src/app/story/[id]/index.tsx:191",
        "src/ui/Waiting.tsx:37",
        "src/ui/Waiting.tsx:41",
        "src/ui/Waiting.tsx:60",
        "src/ui/Waiting.tsx:64",
        "src/ui/Waiting.tsx:91",
        "src/ui/StoryComposer.tsx:170",
        "src/ui/StoryComposer.tsx:176"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-06",
    "severity": 4,
    "gate_or_dimension": "G2.3",
    "scenario": [
      "T8"
    ],
    "user_story": [
      "US-A11Y-01"
    ],
    "route": "/, /ask/[id]",
    "state": "large-text",
    "files": [
      "src/ui/components.tsx:309",
      "src/ui/components.tsx:311"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/02-home-sam.png#region=48,1410,1158,2005",
        "e2e/artifacts/screens/large-text/04-ask.png#region=48,1310,1160,1710"
      ],
      "command": "grep -n \"segmented: {\\|flex: 1,\" src/ui/components.tsx",
      "output_excerpt": "309:  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },\n311:    flex: 1,",
      "quoted_text": "segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },"
    },
    "observed": "At the largest text size the Home sort control keeps two half-width columns, so both labels break mid-word: \"Recentl / y added\" and \"happene / d\" (2 broken labels in 02-home-sam).",
    "expected": "G2.3 / US-A11Y-01: at the largest accessibility size nothing is cut off and side-by-side rows stack.",
    "fix": "In Segmented, read useWindowDimensions().fontScale (or PixelRatio.getFontScale()) and switch flexDirection to 'column' when fontScale > 1.35 or when any option would not fit; never break inside a word.",
    "fix_size": "M",
    "verify": {
      "method": "screenshot",
      "how": "Open e2e/artifacts/screens/large-text/02-home-sam.png region 48,1410,1158,2005",
      "confirms_if": "the two segment labels are split mid-word (\"Recentl\" / \"y added\", \"happene\" / \"d\")",
      "fixed_if": "in a regenerated large-text pack the options are stacked or wrap only at word boundaries"
    },
    "extra": {
      "measured": "2 labels broken mid-word, row did not stack",
      "threshold": "0 clipped items; rows stack (G2.3)",
      "call_sites": [
        "src/app/(tabs)/index.tsx:17",
        "src/app/person/[id]/index.tsx:84",
        "src/app/person/[id]/index.tsx:94",
        "src/app/ask/[id].tsx:18",
        "src/app/person/[id]/give.tsx:27",
        "src/ui/OccurredPicker.tsx:67"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-07",
    "severity": 4,
    "gate_or_dimension": "G2.4",
    "scenario": [
      "T8",
      "T10"
    ],
    "user_story": [
      "US-A11Y-02",
      "US-HOME-04"
    ],
    "route": "/, /person/[id], /people",
    "state": "populated",
    "files": [
      "src/ui/story.tsx:72",
      "src/ui/story.tsx:61",
      "src/app/(tabs)/people.tsx:16",
      "src/domain/occurred.ts:77"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=50,860,1156,1460"
      ],
      "command": "grep -n \"accessibilityLabel\" src/ui/story.tsx \"src/app/(tabs)/people.tsx\"; grep -n \"c\\. \" src/domain/occurred.ts",
      "output_excerpt": "story.tsx:61: <Card onPress={open} accessibilityLabel=\"Deleted story\" ...\nstory.tsx:72: <Card onPress={open} accessibilityLabel={`Story: ${story.title || 'Untitled'}`}>\npeople.tsx:16: ... accessibilityLabel={title}>\noccurred.ts:77: return date.circa ? `c. ${range}` : range;",
      "quoted_text": "accessibilityLabel={`Story: ${story.title || 'Untitled'}`}"
    },
    "observed": "A Pressable Card's accessibilityLabel replaces its children, so VoiceOver reads a story card as only \"Story: Fishing at the lake, button\": the date, teller (\"Told by Dad\"), \"Shared with you\" and the text are dropped (4 of 5 card elements); People rows drop \"No account yet\" and the story count; a fuzzy date would be read as \"c. 1962\" rather than words.",
    "expected": "G2.4 / US-A11Y-02: every control has a name that carries its meaning, a mention is read as a name and a fuzzy date in words.",
    "fix": "Build the card label from the parts (\"Fishing at the lake. Around 1962, told by Dad. Shared with you.\") with a helper next to StoryMeta, and give formatOccurred a spoken variant (\"around 1962\", \"the 1990s\"); do the same for PersonRow.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -n \"accessibilityLabel\" src/ui/story.tsx",
      "confirms_if": "line 72 label is only `Story: ${story.title || 'Untitled'}`",
      "fixed_if": "the StoryCard label includes the teller, the spoken date and the audience"
    },
    "extra": {
      "measured": "1 of 5 card elements announced (title only)",
      "threshold": "name carries teller, date in words, audience (G2.4)",
      "call_sites": [
        "src/ui/story.tsx:61",
        "src/ui/story.tsx:72",
        "src/app/(tabs)/people.tsx:16",
        "src/ui/Waiting.tsx:104"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-08",
    "severity": 4,
    "gate_or_dimension": "G2.4",
    "scenario": [
      "T8"
    ],
    "user_story": [
      "US-A11Y-02"
    ],
    "route": "/story/[id], /person/[id], /people, /you",
    "state": "populated",
    "files": [
      "src/ui/components.tsx:261",
      "src/app/story/[id]/index.tsx:102",
      "src/app/person/[id]/index.tsx:59"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/21-story.png#region=50,500,1156,600"
      ],
      "command": "grep -rn \"accessibilityRole=\\\"header\\\"\" src/app src/ui",
      "output_excerpt": "src/ui/components.tsx:83:            <Text variant=\"display\" accessibilityRole=\"header\">   (the only match)",
      "quoted_text": "{story.title ? <Text variant=\"display\">{story.title}</Text> : null}"
    },
    "observed": "Only Screen's title prop is marked as a heading (1 match in the codebase); the story title on /story/[id] (a 32 pt display line under an empty Stack title), the Person page display heading, SectionHeader (\"Stories\", \"Profiles you own\") and card headings (\"Shared with\", \"Who looks after this profile\") are announced as plain text.",
    "expected": "G2.4: headings are marked, so VoiceOver's heading rotor can move between the story, its sharing card and its actions.",
    "fix": "Add accessibilityRole=\"header\" in SectionHeader and to Text when variant is display/title/heading used as a section title (or a Heading component), and to the story title at story/[id]/index.tsx:102.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"accessibilityRole=\\\"header\\\"\" src/app src/ui",
      "confirms_if": "only src/ui/components.tsx:83 matches",
      "fixed_if": "SectionHeader and the story title also carry accessibilityRole=\"header\""
    },
    "extra": {
      "measured": "1 heading role in the app",
      "threshold": "every visible heading marked (G2.4)",
      "call_sites": [
        "src/ui/components.tsx:261",
        "src/app/story/[id]/index.tsx:102",
        "src/app/story/[id]/index.tsx:136",
        "src/app/story/[id]/index.tsx:163",
        "src/app/person/[id]/index.tsx:59",
        "src/app/person/[id]/index.tsx:185"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-09",
    "severity": 3,
    "gate_or_dimension": "G2.1",
    "scenario": [
      "T8",
      "T2"
    ],
    "user_story": [
      "US-A11Y-03"
    ],
    "route": "/story/[id], /story/[id]/history",
    "state": "populated",
    "files": [
      "src/ui/story.tsx:31",
      "src/ui/story.tsx:32",
      "src/ui/story.tsx:33"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/03-story-coowner-sam.png#region=408,757,542,830",
        "e2e/artifacts/screens/default/21-story.png#region=40,650,160,700"
      ],
      "command": "grep -n \"accessibilityRole={canOpen\\|onPress={canOpen\\|color: t.mention\" src/ui/story.tsx",
      "output_excerpt": "31: style={{ color: t.mention, fontWeight: '600' }}\n32: accessibilityRole={canOpen ? 'link' : undefined}\n33: onPress={canOpen ? () => router.push(`/person/${seg.profileId}`) : undefined}>",
      "quoted_text": "accessibilityRole={canOpen ? 'link' : undefined}"
    },
    "observed": "An openable mention is a bare <Text onPress> one line of 17 pt text (~26 pt line, no padding), and it looks identical (same colour, weight 600) to a mention that cannot be opened (\"Mom\" in 03-story-coowner-sam is not openable for Sam, \"Dad\" in 21-story is).",
    "expected": "D9 anchor 1 / G2.1: a meaningful text link has a padded 44 pt target; G2.5/D9: a control's look says whether it does something.",
    "fix": "Keep mentions styled as names but make only openable ones look like links (underline), and rely on the people chips row (once 44 pt, VC-03) as the padded way to open a profile; or drop onPress from inline mentions.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"textDecorationLine\" src/ui/story.tsx; grep -n \"accessibilityRole={canOpen\" src/ui/story.tsx",
      "confirms_if": "no textDecorationLine and the canOpen line exists (same style for both cases)",
      "fixed_if": "openable mentions are visibly distinct (e.g. underline) or no longer tappable inline"
    },
    "extra": {
      "measured": "~26 pt unpadded inline target; 0 visual difference between tappable and non-tappable names",
      "threshold": "44 pt padded target (G2.1, D9 anchor 1)",
      "call_sites": [
        "src/ui/story.tsx:81",
        "src/app/story/[id]/index.tsx:104",
        "src/app/story/[id]/history.tsx:60"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-10",
    "severity": 3,
    "gate_or_dimension": "G2.2",
    "scenario": [
      "T1",
      "T8"
    ],
    "user_story": [
      "US-A11Y-03"
    ],
    "route": "/sign-in, /create, /story/[id], /person/[id], /people",
    "state": "populated",
    "files": [
      "src/ui/theme.ts:12",
      "src/ui/components.tsx:241",
      "src/ui/StoryComposer.tsx:205"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/21-story.png#region=99,1509,1110,1649",
        "e2e/artifacts/screens/dark/21-story.png#region=99,1509,1110,1649"
      ],
      "command": "node .claude/skills/audit-visual-clarity/contrast.mjs | grep \"^| border |\"",
      "output_excerpt": "| border | surface | #E3D7C6 | #FFFCF7 | 1.39 | 3 | boundary ... | FAIL |\n| border | background | #E3D7C6 | #F7F1E8 | 1.26 | 3 | ... | FAIL |\n(dark) | border | surface | #3A322C | #26201C | 1.28 | ... FAIL; | border | background | 1.42 | FAIL",
      "quoted_text": "border: '#E3D7C6',"
    },
    "observed": "A text field's only visible edge is a hairline t.border on a t.surface fill over the page: 1.26:1 (light) and 1.42:1 (dark) against the background, input fill vs page 1.10:1; an empty field is identified only by its placeholder.",
    "expected": "G2.2 boundary (WCAG 1.4.11): a boundary that is the only cue for a control's edge has >= 3:1.",
    "fix": "Add an inputBorder token (about #A8998A light, #7A6C61 dark, >= 3:1 on background and surface) and use it with borderWidth 1 in Field styles.input and the composer TextInput.",
    "fix_size": "S",
    "verify": {
      "method": "command",
      "how": "node .claude/skills/audit-visual-clarity/contrast.mjs | grep \"^| border | background |\"",
      "confirms_if": "ratio < 3 and FAIL in both light and dark rows",
      "fixed_if": "the token used for input borders measures >= 3:1 on background and surface in both schemes"
    },
    "extra": {
      "measured": "1.26:1 light, 1.42:1 dark (input edge vs page)",
      "threshold": "3:1 sole-cue boundary (G2.2 / WCAG 1.4.11)",
      "call_sites": [
        "src/ui/components.tsx:241",
        "src/ui/StoryComposer.tsx:205"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-11",
    "severity": 3,
    "gate_or_dimension": "G2.5",
    "scenario": [
      "T1",
      "T11"
    ],
    "user_story": [
      "US-A11Y-03",
      "US-COMPOSE-01"
    ],
    "route": "/create, /story/[id]/edit",
    "state": "populated",
    "files": [
      "src/ui/components.tsx:173",
      "src/ui/components.tsx:175"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/25-create.png#region=50,548,903,641",
        "e2e/artifacts/screens/default/24-edit.png#region=50,2265,1206,2360"
      ],
      "command": "grep -n \"selected ? t.accent : t.accentSoft\\|selected ? t.accentText : t.mention\" src/ui/components.tsx",
      "output_excerpt": "173:        { backgroundColor: selected ? t.accent : t.accentSoft },\n175:      <Text variant=\"caption\" style={{ color: selected ? t.accentText : t.mention, fontWeight: '600' }}>",
      "quoted_text": "{ backgroundColor: selected ? t.accent : t.accentSoft },"
    },
    "observed": "A selected Chip differs from an unselected one only by fill and text colour (same weight, no check mark, no outline) for the teller chips (\"Me\" vs \"Dad\") and the 12 month chips; only \"Around then\" adds a ✓.",
    "expected": "G2.5: nothing is told by colour alone; every state (selected) is shown by more than colour (ux-evaluation section 6).",
    "fix": "In Chip, when selected prepend \"✓ \" to the label (as OccurredPicker already does for \"Around then\") or add a 2 pt outline, so selection has a non-colour cue; then drop the manual ✓ in OccurredPicker.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"selected ?\" src/ui/components.tsx",
      "confirms_if": "Chip selected state changes only backgroundColor and color",
      "fixed_if": "Chip adds a check mark, outline or weight change when selected"
    },
    "extra": {
      "measured": "0 non-colour cues for selected chip (fill 4.57:1 change only)",
      "threshold": ">= 1 non-colour cue (G2.5)",
      "call_sites": [
        "src/ui/StoryComposer.tsx:147",
        "src/ui/OccurredPicker.tsx:98"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-12",
    "severity": 3,
    "gate_or_dimension": "D4",
    "scenario": [
      "T4",
      "T10"
    ],
    "user_story": [
      "US-HOME-04",
      "US-AUD-07"
    ],
    "route": "/, /person/[id]",
    "state": "populated",
    "files": [
      "src/ui/story.tsx:73",
      "src/ui/story.tsx:74",
      "src/ui/story.tsx:75"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=50,860,1156,1460",
        "e2e/artifacts/screens/default/15-person.png#region=50,1530,1156,2200"
      ],
      "command": "grep -n \"Shared with you\\|story.access === 'reader'\" src/ui/story.tsx",
      "output_excerpt": "73:      {story.access === 'reader' ? (\n74:        <Text variant=\"caption\" color=\"accent\" style={{ fontWeight: '600' }}>\n75:          Shared with you",
      "quoted_text": "<Text variant=\"caption\" color=\"accent\" style={{ fontWeight: '600' }}>"
    },
    "observed": "Story cards on Home and a person's page say nothing about who can see them unless the viewer is a reader; then the only line is \"Shared with you\" at 13 pt, which still does not say who else sees it (0 of 5 cards in 10-home/15-person carry an audience).",
    "expected": "D4 anchor 3 / US-HOME-04: every story card says in words, at >= 15 pt, in the same card, who can see it.",
    "fix": "Add one audience line component under StoryMeta on every card (\"Only the people in it\" / \"Shared with 2 people\" / \"Shared with you by Alex\") in variant=\"ui\" (16 pt); the wording and its truth come from audit-functionality's audience source.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -n \"access === 'reader'\\|Shared with\\|can see\" src/ui/story.tsx",
      "confirms_if": "the only audience text is the reader-only \"Shared with you\" in a caption",
      "fixed_if": "StoryCard renders an audience line for every access level at variant ui/body"
    },
    "extra": {
      "measured": "0 audience lines on owner/co-owner cards; reader line 13 pt",
      "threshold": "audience in words on every card, >= 15 pt (D4 anchor 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-13",
    "severity": 3,
    "gate_or_dimension": "D4",
    "scenario": [
      "T1",
      "T4"
    ],
    "user_story": [
      "US-AUD-07",
      "US-COMPOSE-07"
    ],
    "route": "/create, /story/[id]/edit",
    "state": "populated",
    "files": [
      "src/ui/StoryComposer.tsx:237",
      "src/ui/StoryComposer.tsx:216"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/28-create-scrolled.png#region=0,1150,1206,2280"
      ],
      "command": "grep -n \"can see\\|Shared\\|About:\" src/ui/StoryComposer.tsx",
      "output_excerpt": "216:                About:\n(no 'can see' / 'Shared' match)",
      "quoted_text": "<Button testID=\"submit-story\" label={busy ? 'Saving…' : submitLabel} onPress={submit} disabled={!valid || busy} />"
    },
    "observed": "The composer shows \"About: Dad\" in a 13 pt caption and then \"Save story\"; no sentence anywhere on the screen says who will be able to read the story once saved (0 audience lines before the save button).",
    "expected": "D4 anchor 3: the composer shows the same who-can-see sentence before saving; T1 success: the person can say afterwards who can see it (US-AUD-07).",
    "fix": "Render the same audience line as VC-12 directly above the Save button, derived from the mentioned people (\"Only you and the people who look after Dad can see this\"), at 16 pt.",
    "fix_size": "M",
    "verify": {
      "method": "grep",
      "how": "grep -n \"can see\" src/ui/StoryComposer.tsx",
      "confirms_if": "no output",
      "fixed_if": "a who-can-see sentence renders above the submit button"
    },
    "extra": {
      "measured": "0 audience sentences in the composer",
      "threshold": "1 sentence before saving (D4 anchor 3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "over-65-recurring",
    "verdict": "UNVERIFIED",
    "id": "VC-14",
    "severity": 3,
    "gate_or_dimension": "D9",
    "scenario": [
      "T8",
      "T10"
    ],
    "user_story": [
      "US-A11Y-01",
      "US-HOME-04"
    ],
    "route": "/, /story/[id], /person/[id], /people, /you",
    "state": "populated",
    "files": [
      "src/ui/theme.ts:53",
      "src/ui/story.tsx:50",
      "src/app/story/[id]/index.tsx:120"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/10-home.png#region=99,909,560,962",
        "e2e/artifacts/screens/default/21-story.png#region=50,1060,1156,1160",
        "e2e/artifacts/screens/default/39-offer-pending.png#region=99,1630,900,1670"
      ],
      "command": "grep -n \"caption:\" src/ui/theme.ts; grep -rn 'variant=\"caption\"' src/app src/ui --include='*.tsx' | grep -v __tests__ | wc -l",
      "output_excerpt": "53:  caption: { fontSize: 13, lineHeight: 18 },\n22",
      "quoted_text": "caption: { fontSize: 13, lineHeight: 18 },"
    },
    "observed": "22 caption (13 pt) runs carry meaningful information: when it happened and who told it on every story (StoryMeta), \"Added ... by you\", names in chips, \"No account yet\" and story counts on People, \"3 stories · Sam stays on to help\" on an offer, \"Tap to see history\" on a deleted card, \"Nothing changes until they accept.\"",
    "expected": "D9 anchor 3: all meaningful text is at least 15 pt at the default size; raised +1 because Walter meets the 13 pt date/teller line every time he reads a story about himself (T8).",
    "fix": "Raise theme.type.caption to fontSize 15, lineHeight 20 (one token change); keep 13 pt only for genuinely decorative text if any remains.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"caption:\" src/ui/theme.ts",
      "confirms_if": "fontSize: 13",
      "fixed_if": "caption fontSize >= 15"
    },
    "extra": {
      "measured": "13 pt, 22 call sites",
      "threshold": "15 pt meaningful text (D9 anchor 3)",
      "call_sites": [
        "src/ui/story.tsx:50",
        "src/ui/story.tsx:65",
        "src/ui/story.tsx:74",
        "src/app/story/[id]/index.tsx:120",
        "src/app/(tabs)/people.tsx:21",
        "src/app/(tabs)/people.tsx:26",
        "src/ui/Waiting.tsx:31",
        "src/app/person/[id]/give.tsx:53",
        "src/app/story/[id]/history.tsx:55"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-15",
    "severity": 3,
    "gate_or_dimension": "D9",
    "scenario": [
      "T1",
      "T4"
    ],
    "user_story": [
      "US-COMPOSE-01",
      "US-AUD-03"
    ],
    "route": "/story/[id]",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:190",
      "src/app/story/[id]/index.tsx:218",
      "src/app/story/[id]/index.tsx:215"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/36-story-just-saved.png#region=50,1392,1156,2074",
        "e2e/artifacts/screens/default/21-story.png#region=50,1740,1156,2430"
      ],
      "command": "grep -n \"testID=\\\"share-story\\\"\\|kind=\\\"danger\\\"\\|label=\\\"Edit\\\"\" \"src/app/story/[id]/index.tsx\"",
      "output_excerpt": "70:        kind=\"danger\"   (deleted view)\n190:            testID=\"share-story\"\n215:        <Button testID=\"edit-story\" kind=\"secondary\" label=\"Edit\" ...\n218:          kind=\"danger\"",
      "quoted_text": "testID=\"share-story\""
    },
    "observed": "On a just-saved story (T1 END) the screen has 0 enabled primary actions: the only filled accent control is the disabled \"Share\" (fill 1.96:1 on the page), which with the pink full-width \"Delete\" makes up the two heaviest blobs in the squint test; Edit, History and Delete are 3 equal full-width buttons stacked below.",
    "expected": "D9 anchor 3: each module has one main action; a disabled or destructive control must not rank in the top 2 of the squint test (skill Step 3b).",
    "fix": "Make the Share button secondary (or hide it) until an email is typed; put Edit and History in one row of secondary buttons and render Delete as a ghost danger text button at the end.",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": ".claude/skills/audit-visual-clarity/squint.sh e2e/artifacts/screens/default/36-story-just-saved.png /tmp/vc-squint then open the printed PNG",
      "confirms_if": "the two strongest blobs are the pale-orange Share bar and the pink Delete bar",
      "fixed_if": "the story text or one enabled primary is the strongest blob; Delete is not in the top 2"
    },
    "extra": {
      "measured": "0 enabled primaries; squint #1/#2 = disabled Share, Delete",
      "threshold": "1 enabled primary; squint #1 = content or primary"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-16",
    "severity": 3,
    "gate_or_dimension": "D9",
    "scenario": [
      "T8",
      "T12"
    ],
    "user_story": [
      "US-A11Y-04",
      "US-A11Y-01"
    ],
    "route": "/sign-in",
    "state": "large-text",
    "files": [
      "src/app/(auth)/sign-in.tsx:61",
      "src/app/(auth)/sign-in.tsx:41"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/90-code-field-below-fold.png#region=0,2480,1206,2622"
      ],
      "command": "grep -n \"autoFocus\\|testID=\\\"code\\\"\\|subtitle=\" \"src/app/(auth)/sign-in.tsx\"",
      "output_excerpt": "41:    <Screen tab title=\"Stories\" subtitle=\"Keep the stories of the people you love.\">\n62:            testID=\"code\"\n(no autoFocus)",
      "quoted_text": "<Screen tab title=\"Stories\" subtitle=\"Keep the stories of the people you love.\">"
    },
    "observed": "At the largest text size, after \"Email me a code\" the first viewport holds only the title, the 4-line tagline and \"We sent a 6-digit code to ...\"; the CODE label starts at y≈2480 px of 2622 and the field and Sign in button are off screen; the field is not focused, so the keyboard (and its one-time-code autofill) does not appear either.",
    "expected": "D9 / G2.7 intent: the code step forgives a slow reader (T8); the place to enter the code is visible without searching (US-A11Y-04).",
    "fix": "autoFocus the code Field when step becomes 'code' (the ScrollView already uses automaticallyAdjustKeyboardInsets, so it scrolls into view and shows the iOS code suggestion), and drop the tagline subtitle on the code step.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"autoFocus\" \"src/app/(auth)/sign-in.tsx\"",
      "confirms_if": "no output",
      "fixed_if": "the code Field has autoFocus (and a regenerated large-text pack shows the field on screen after Send code)"
    },
    "extra": {
      "measured": "code field 0 pt visible in the first viewport at the largest size",
      "threshold": "code field visible and focused after Send code"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-17",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T1",
      "T8"
    ],
    "user_story": [
      "US-A11Y-01"
    ],
    "route": "all screens with fields or sections",
    "state": "populated",
    "files": [
      "src/ui/components.tsx:230",
      "src/ui/components.tsx:262",
      "src/ui/Waiting.tsx:80",
      "src/ui/StoryComposer.tsx:143",
      "src/ui/OccurredPicker.tsx:65",
      "src/app/story/[id]/history.tsx:36"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/25-create.png#region=50,480,700,520",
        "e2e/artifacts/screens/default/21-story.png#region=99,1440,900,1490",
        "e2e/artifacts/screens/default/23-history.png#region=99,446,560,490"
      ],
      "command": "grep -rn 'variant=\"overline\"\\|toUpperCase' src/app src/ui --include='*.tsx'",
      "output_excerpt": "components.tsx:230: {label.toUpperCase()}\ncomponents.tsx:262: {title.toUpperCase()}\nWaiting.tsx:79-80 WAITING FOR YOU\nStoryComposer.tsx:142-143 WHO IS TELLING IT?\nOccurredPicker.tsx:64-65 WHEN DID IT HAPPEN?\nhistory.tsx:36 .toUpperCase()",
      "quoted_text": "{label.toUpperCase()}"
    },
    "observed": "Every field label and section header, plus 4 literal labels, render at 12 pt (overline) in capitals, e.g. \"SHARE WITH (THEIR STORIES EMAIL)\", \"WHO IS TELLING IT?\", \"VERSION 2 · CURRENT\" (7 source sites).",
    "expected": "D9 anchor 3 / section 6: meaningful text is at least 15 pt and not in capitals.",
    "fix": "Drop toUpperCase() in Field and SectionHeader, rewrite the literal capitals in sentence case, and change theme.type.overline to 15 pt weight 600 without letterSpacing (or retire it in favour of heading).",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"toUpperCase\" src/ui src/app --include='*.tsx'",
      "confirms_if": "matches at components.tsx:230, components.tsx:262 and history.tsx:36",
      "fixed_if": "no output and no all-capitals literal labels remain"
    },
    "extra": {
      "measured": "12 pt capitals, 7 source sites",
      "threshold": "15 pt, sentence case (D9 anchor 3)",
      "call_sites": [
        "src/ui/components.tsx:230",
        "src/ui/components.tsx:262",
        "src/ui/Waiting.tsx:80",
        "src/ui/StoryComposer.tsx:143",
        "src/ui/StoryComposer.tsx:161",
        "src/ui/OccurredPicker.tsx:65",
        "src/app/story/[id]/history.tsx:36"
      ]
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-18",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T1"
    ],
    "user_story": [
      "US-AUTH-02",
      "US-COMPOSE-01"
    ],
    "route": "/welcome, /person/new, /person/[id]/give, /create",
    "state": "new-user",
    "files": [
      "src/ui/components.tsx:148"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/31-welcome.png#region=50,647,1156,947",
        "e2e/artifacts/screens/default/20-give.png#region=50,1155,1156,1300",
        "e2e/artifacts/screens/default/29-person-new.png#region=50,1195,1156,1340"
      ],
      "command": "grep -n \"opacity: disabled ? 0.45\" src/ui/components.tsx; node .claude/skills/audit-visual-clarity/contrast.mjs | grep \"disabled primary visual weight\"",
      "output_excerpt": "148: { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },\n| accent @0.45 fill | background | #d2a593 | #F7F1E8 | 1.96 | - | disabled primary visual weight ... | INFO |",
      "quoted_text": "{ backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },"
    },
    "observed": "A disabled primary keeps its accent fill at 45% opacity (fill 1.96:1 on the page, label 2.06:1), so on Welcome, Add a person, Give and the composer the inert button is the largest coloured blob; on Welcome the only saturated live control is the ghost \"Sign out\".",
    "expected": "Skill Step 3b / D9: a disabled control must not rank in the top 2 of the squint test; the eye should land on the field to fill in.",
    "fix": "Render disabled buttons of every kind as surfaceSunken fill with textMuted label (no opacity on the accent), so the field above stays the focal point.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"opacity: disabled ? 0.45\" src/ui/components.tsx",
      "confirms_if": "one match on the Button style",
      "fixed_if": "no match; disabled uses a neutral fill"
    },
    "extra": {
      "measured": "disabled fill 1.96:1 vs page, still squint #1 on 4 screens",
      "threshold": "disabled not in squint top 2"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-19",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T2",
      "T5"
    ],
    "user_story": [
      "US-CLAIM-06",
      "US-A11Y-02"
    ],
    "route": "/story/[id], /create",
    "state": "populated",
    "files": [
      "src/app/story/[id]/index.tsx:115",
      "src/ui/components.tsx:169",
      "src/ui/StoryComposer.tsx:219"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/03-story-coowner-sam.png#region=50,1034,516,1130",
        "e2e/artifacts/screens/default/28-create-scrolled.png#region=50,1185,350,1275"
      ],
      "command": "grep -n \"pathname: '/ask/\\[id\\]'\" \"src/app/story/[id]/index.tsx\"; grep -n \"accessibilityRole={onPress\" src/ui/components.tsx",
      "output_excerpt": "115: : () => router.push({ pathname: '/ask/[id]', params: { id: p.id, name: p.displayName } })\n169: accessibilityRole={onPress ? 'button' : 'text'}",
      "quoted_text": "pathname: '/ask/[id]'"
    },
    "observed": "Three chip behaviours share one look: \"Dad\" opens a profile, \"June Rivera\" opens an ask-for-access sheet, and \"You\" / the composer's \"About:\" chips do nothing; in 03-story-coowner-sam the two chips are visually identical.",
    "expected": "D9 / README section 1: a control's look says what it does (the ask chip must not look like a profile link); a non-interactive label must not look tappable.",
    "fix": "Render non-interactive chips as plain text names; give the ask chip a visible verb (\"Ask about June\") or a distinct outline style, keeping profile chips as they are.",
    "fix_size": "S",
    "verify": {
      "method": "screenshot",
      "how": "Open e2e/artifacts/screens/default/03-story-coowner-sam.png region 50,1034,516,1130 and read src/app/story/[id]/index.tsx:107-117",
      "confirms_if": "the \"Dad\" and \"June Rivera\" chips look identical while routing to /person and /ask",
      "fixed_if": "the ask chip and non-tappable names look different from profile chips"
    },
    "extra": {
      "measured": "3 behaviours, 1 appearance",
      "threshold": "1 appearance per behaviour (D9)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-20",
    "severity": 2,
    "gate_or_dimension": "G2.3",
    "scenario": [
      "T8",
      "T1"
    ],
    "user_story": [
      "US-A11Y-01"
    ],
    "route": "/you, /people, /create, /",
    "state": "large-text",
    "files": [
      "src/ui/components.tsx:71",
      "src/ui/components.tsx:78"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/large-text/91-sign-out-tap-hit-tab-bar.png#region=61,2376,1147,2560",
        "e2e/artifacts/screens/default/25-create.png#region=50,2505,1156,2622"
      ],
      "command": "grep -n \"contentInsetAdjustmentBehavior\\|paddingBottom: (tab ? 96\" src/ui/components.tsx",
      "output_excerpt": "71: contentInsetAdjustmentBehavior={tab ? 'never' : 'automatic'}\n78: paddingBottom: (tab ? 96 : insets.bottom) + space.xl,",
      "quoted_text": "paddingBottom: (tab ? 96 : insets.bottom) + space.xl,"
    },
    "observed": "Tab screens opt out of automatic insets and reserve a fixed 96 pt for the floating tab bar, so a control can rest visible under the translucent bar: at the largest size a tap on the scrolled-to \"Sign out\" on You hit the tab bar and opened People; at default size \"Save story\" first appears under the bar on Create.",
    "expected": "G2.3: at the largest accessibility size nothing is unreachable; a control that is visible is tappable.",
    "fix": "Use the tab bar's real height (useBottomTabBarHeight-equivalent for NativeTabs or contentInsetAdjustmentBehavior 'automatic' with the native tab bar inset) instead of the 96 pt literal, so scroll content ends above the bar.",
    "fix_size": "M",
    "verify": {
      "method": "screenshot",
      "how": "Open e2e/artifacts/screens/large-text/91-sign-out-tap-hit-tab-bar.png (People opened after tapping Sign out) and grep -n \"paddingBottom: (tab ? 96\" src/ui/components.tsx",
      "confirms_if": "the screenshot shows People after a Sign out tap and the literal 96 is present",
      "fixed_if": "bottom inset comes from the tab bar/safe area and a regenerated large-text pack taps Sign out successfully"
    },
    "extra": {
      "measured": "1 tap landed on the tab bar (91); fixed 96 pt inset",
      "threshold": "0 unreachable controls (G2.3)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-21",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T5",
      "T13"
    ],
    "user_story": [
      "US-MANAGE-06",
      "US-CLAIM-06"
    ],
    "route": "/person/[id], /person/[id]/give, /you",
    "state": "populated",
    "files": [
      "src/app/person/[id]/index.tsx:193",
      "src/app/person/[id]/index.tsx:174",
      "src/app/person/[id]/index.tsx:271",
      "src/ui/Waiting.tsx:21"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/17-person-scrolled-more.png#region=50,1000,1156,1725"
      ],
      "command": "grep -n \"Make owner\\|Yes, hand over\\|their profile\\|wants you to look after\" \"src/app/person/[id]/index.tsx\" src/ui/Waiting.tsx",
      "output_excerpt": "index.tsx:174 text: 'Yes, hand over'\nindex.tsx:193 label=\"Make owner\"\nindex.tsx:271 label={`Give ${heading} their profile`}\nWaiting.tsx:21 `${offer.fromName} wants you to look after ${offer.profileName}`",
      "quoted_text": "label=\"Make owner\""
    },
    "observed": "Transferring ownership is named 4 ways on one profile and its follow-ups: \"Make owner\" (ghost, beside \"Remove\"), \"Hand Dad to Sam?\" / \"Yes, hand over\", \"Give Dad their profile\" / \"Someone else\", and on the receiver's side \"wants you to look after\".",
    "expected": "D9 / checklist D: the same act has the same label, kind and position everywhere.",
    "fix": "Pick one verb (e.g. \"Hand over\") and use it for the button, the alert, the give sheet's 'Someone else' option and the incoming card; keep \"Give X their profile\" only for the claim case.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rn \"Make owner\\|hand over\\|look after\" src/app src/ui --include='*.tsx'",
      "confirms_if": "at least 3 different phrasings for the same transfer",
      "fixed_if": "one phrasing for ownership transfer"
    },
    "extra": {
      "measured": "4 labels for 1 act",
      "threshold": "1 label per act (label drift 0)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-22",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T1",
      "T11"
    ],
    "user_story": [
      "US-COMPOSE-01",
      "US-COMPOSE-06"
    ],
    "route": "/, /create, /person/[id]",
    "state": "populated",
    "files": [
      "src/app/(tabs)/_layout.tsx:18",
      "src/app/(tabs)/create.tsx:40",
      "src/app/(tabs)/index.tsx:35",
      "src/app/person/[id]/index.tsx:70"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/25-create.png#region=0,240,1206,420",
        "e2e/artifacts/screens/default/32-home-empty.png#region=380,1220,830,1370",
        "e2e/artifacts/screens/default/15-person.png#region=50,805,1156,950"
      ],
      "command": "grep -rnE \"Tell a story|Write a story|New story|Save story|Write down a story|Create<\" src/app src/ui --include='*.tsx'",
      "output_excerpt": "_layout.tsx:18 Create\ncreate.tsx:40 title=\"New story\" subtitle=\"Write down a memory about someone.\"\nindex.tsx:35 \"Write a story\"\nperson index:70 `Tell a story about ${heading}`; :75 `Write down a story ${heading} told`",
      "quoted_text": "<NativeTabs.Trigger.Label>Create</NativeTabs.Trigger.Label>"
    },
    "observed": "Starting a story is called \"Create\" (tab), \"New story\" (screen), \"Write a story\" (Home), \"Tell a story about Dad\" and \"Write down a story Dad told\" (Person): 5 labels for one act; the tab word \"Create\" does not say what is created.",
    "expected": "D9 / checklist D: one act, one label; ux-evaluation H-4 suggests labelling the tab \"Write\".",
    "fix": "Use \"Write\" for the tab and \"Write a story\" / \"Write a story about Dad\" everywhere else; keep \"Write down a story Dad told\" for tell-as.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -rnE \"Tell a story|Write a story|New story|Create<\" src/app --include='*.tsx'",
      "confirms_if": "more than one distinct verb phrase for starting a story",
      "fixed_if": "one phrase family (\"Write ...\")"
    },
    "extra": {
      "measured": "5 labels for 1 act",
      "threshold": "1 label per act"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-23",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T7"
    ],
    "user_story": [
      "US-EXPORT-01"
    ],
    "route": "/person/[id]/book (printed PDF)",
    "state": "populated",
    "files": [
      "src/domain/book.ts:25",
      "src/domain/book.ts:19"
    ],
    "evidence": {
      "level": "E0",
      "screenshots": [
        "e2e/artifacts/screens/default/19-book.png"
      ],
      "command": "grep -n \"font-size\" src/domain/book.ts",
      "output_excerpt": "19: body { ... font-size: 12pt; }\n25: .meta { color: #7a6f66; font-size: 10pt; font-style: italic; margin: 0 0 10pt; }",
      "quoted_text": ".meta { color: #7a6f66; font-size: 10pt; font-style: italic; margin: 0 0 10pt; }"
    },
    "observed": "In the printed book, the date and teller of each story are 10 pt grey (#7a6f66, 4.89:1) italic and the story text is 12 pt; print ignores Dynamic Type, so this is the only size an older reader gets.",
    "expected": "D9: meaningful text (dates, teller) readable by a 71-year-old; large-print guidance is 14 pt+ body, and metadata should not be the smallest, lightest, italic text.",
    "fix": "Set body to 14pt and .meta to 12pt upright in #5f554d (>= 7:1); keep h2 at 17pt or more.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"font-size\" src/domain/book.ts",
      "confirms_if": "body 12pt and .meta 10pt",
      "fixed_if": "body >= 14pt and .meta >= 12pt, not italic"
    },
    "extra": {
      "measured": "10 pt italic grey meta, 12 pt body",
      "threshold": ">= 12 pt meta, >= 14 pt body for print (D9, large-print norm)"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-24",
    "severity": 2,
    "gate_or_dimension": "D9",
    "scenario": [
      "T2",
      "T5"
    ],
    "user_story": [
      "US-CLAIM-06",
      "US-MANAGE-01"
    ],
    "route": "/ask/[id]",
    "state": "populated",
    "files": [
      "src/app/ask/[id].tsx:17"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/04-ask.png#region=50,437,1156,1170"
      ],
      "command": "grep -n \"<Screen title={who}>\" \"src/app/ask/[id].tsx\"",
      "output_excerpt": "17:    <Screen title={who}>",
      "quoted_text": "<Screen title={who}>"
    },
    "observed": "The ask sheet's only heading is the person's name (\"June Rivera\") over a Let me help / This is me control and an \"Ask\" button: nothing says who is being asked (the owner) or what happens next, so the five-second purpose is a profile page, not a request.",
    "expected": "D9 anchor 3 / five-second check: the screen's purpose and its one action are stated in words.",
    "fix": "Title it \"Ask about June Rivera\" with one line \"Alex looks after this profile and will see your note.\"-style copy supplied by the owner of the wording; label the button \"Send request\".",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"<Screen title=\" \"src/app/ask/[id].tsx\"",
      "confirms_if": "title={who} only",
      "fixed_if": "the title or a line under it names the request"
    },
    "extra": {
      "measured": "five-second match: no (reads as a profile)",
      "threshold": "five-second match yes"
    }
  },
  {
    "skill": "audit-visual-clarity",
    "severity_raise": "none",
    "verdict": "UNVERIFIED",
    "id": "VC-25",
    "severity": 1,
    "gate_or_dimension": "D9",
    "scenario": [
      "T5"
    ],
    "user_story": [
      "US-MANAGE-01"
    ],
    "route": "/you",
    "state": "populated",
    "files": [
      "src/ui/Waiting.tsx:41",
      "src/ui/Waiting.tsx:64"
    ],
    "evidence": {
      "level": "E1",
      "screenshots": [
        "e2e/artifacts/screens/default/12-you-waiting.png#region=99,702,800,810"
      ],
      "command": "grep -n \"label=\\\"No thanks\\\"\\|label=\\\"Decline\\\"\" src/ui/Waiting.tsx",
      "output_excerpt": "41: <Button small kind=\"ghost\" label=\"No thanks\" ...\n64: <Button small kind=\"ghost\" label=\"Decline\" ...",
      "quoted_text": "label=\"No thanks\""
    },
    "observed": "Refusing something waiting for you is \"No thanks\" on an offer card and \"Decline\" on a request card, in the same WAITING FOR YOU list (2 labels for 1 act).",
    "expected": "D9 / checklist D: the same kind of refusal has the same words.",
    "fix": "Use one word for both (\"No thanks\" or \"Decline\"); the choice of tone is audit-enjoyability's.",
    "fix_size": "S",
    "verify": {
      "method": "grep",
      "how": "grep -n \"No thanks\\|Decline\" src/ui/Waiting.tsx",
      "confirms_if": "both labels present",
      "fixed_if": "one label used for both cards"
    },
    "extra": {
      "measured": "2 labels for 1 act",
      "threshold": "1 label per act"
    }
  }
]```

Overflow (below the 25-finding cap, one line each):
- Person page shows its name twice: Stack title `title: heading` and a display heading (`src/app/person/[id]/index.tsx:57`, `:59`), sev 1.
- Story screen carries two 13 pt metadata lines that both say "by you" ("Jul 12, 2003 · Told by you" and "Added ... by you · Last edited ... by you", 3 lines in 21-story) (`src/ui/story.tsx:51`, `src/app/story/[id]/index.tsx:121`), sev 1.
- Off-token literals and a 7th font size (14 pt small Button label) (`src/ui/components.tsx:150`, `:304`, `:309`, `src/app/(tabs)/people.tsx:18`), sev 1.
- Home shows the sort Segmented with zero stories (32-home-empty) (`src/app/(tabs)/index.tsx:17`), sev 1.
- OccurredPicker Day field fixed `width: 96` beside Year will not stack at large text (`src/ui/OccurredPicker.tsx:90`), E0 only, sev 2 pending a large-text create shot.
- Loading states are a bare spinner with no words on every route (`src/app/story/[id]/index.tsx:30` and peers), appearance only, sev 1.
- "Make owner" (a hand-over that removes your own access) is a ghost accent link of the same weight as "Remove" (17-person-scrolled-more) (`src/app/person/[id]/index.tsx:193`), sev 1.

## 4. Not assessed, and why

- Large-text variant for screens 10-39 (29 states): pack partial; E0 from code only (VC-06, VC-20 apply app-wide by construction).
- G2.4 reading order and how VoiceOver announces nested mention links inside a paragraph: needs a device with VoiceOver or the Accessibility Inspector.
- Whether hitSlop-free targets are hit reliably by a person with a tremor: E2, people needed.
- D4/D9 at score 4: needs testers (E2).
- Printed book on paper: PDF not rendered in the pack; judged from `src/domain/book.ts` CSS (E0).
- Reader views ("Shared with you" story, reader deleted story): not in the pack; judged from code (`src/app/story/[id]/index.tsx:131-151`, `:48-53`), E0.
- Error and offline states: not in the pack; appearance not assessed.
- Squint test with `squint.sh` ran on 6 screens; others estimated from reduced PNGs (marked est.).

## 5. Handoffs

- -> audit-enjoyability: The give sheet title and button read "Give Dad their profile" (the relationship label used as a name, with "their"); wording/tone is yours (`src/app/person/[id]/give.tsx:26`, `src/app/person/[id]/index.tsx:271`).
- -> audit-enjoyability: The ask confirmation "Sent. You'll see their answer under You." is the acknowledgement moment; VC-02 removes only the timer (`src/app/ask/[id].tsx:36`).
- -> audit-enjoyability: The T1 END screen acknowledges nothing about the story just saved (`src/app/(tabs)/create.tsx:51`).
- -> audit-activation-loop: The T1 END screen names no next step (no "send this to Dad"/"write another") (`src/app/story/[id]/index.tsx:126`).
- -> audit-activation-loop: No "Add your memory" control exists on any story a person can read (`src/app/story/[id]/index.tsx:131`).
- -> audit-functionality: Swiping an edit sheet down discards typed changes with no prompt (text lost), now the only way out (VC-01) (`src/app/story/[id]/edit.tsx:35`).
- -> audit-functionality: Is "Only the people in this story can see it." true when managers of mentioned profiles can read it (G1.2) (`src/app/story/[id]/index.tsx:164`).
- -> audit-functionality: "waiting for them to accept" and "Coming soon" promise mechanisms; "Delete forever" alert wording (G4) (`src/app/person/[id]/index.tsx:280`, `src/app/story/[id]/index.tsx:86`, `src/app/story/[id]/index.tsx:77`).
- -> audit-fewest-taps: The composer date defaults to today (`src/app/(tabs)/create.tsx:36`).
- -> audit-fewest-taps: At large text the code step needs a scroll to reach the field after Send code; VC-16 covers legibility, the scroll count on the sign-in path is yours (`src/app/(auth)/sign-in.tsx:61`).
- -> audit-fewest-taps: "Make a book" is reachable only at the bottom of a person's page, not from You (`src/app/person/[id]/index.tsx:110`).

## 6. Proposals (E0, unscored)

- One `AudienceLine` component used by StoryCard, the story screen, the composer and the reader note, 16 pt, tappable to a reader list (US-HOME-04, US-AUD-07).
- A `Heading` text component that sets `accessibilityRole="header"` by default for display/title/heading variants (US-A11Y-02).
- A `useLargeText()` hook (fontScale > 1.35) that Row, Segmented and OccurredPicker use to stack (US-A11Y-01).
- Re-run `npm run screens` for large-text 10-39 once the sign-out tap is fixed, so G2.3 can move from Unverified to Pass/Fail on every screen (US-A11Y-01).
- Replace the "Create" tab icon label with "Write" and test it in a five-second check (US-COMPOSE-01).

## 7. Appendices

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
| surface | background | #FFFCF7 | #F7F1E8 | 1.10 | 3 | card edge vs page (if only cue) | FAIL |
| accentSoft | surface | #F3DFD3 | #FFFCF7 | 1.26 | 3 | chip fill vs card (if only cue) | FAIL |
| accent | accentSoft | #A4492A | #F3DFD3 | 4.57 | 3 | selected vs unselected chip fill | PASS |
| surface | surfaceSunken | #FFFCF7 | #EFE6D8 | 1.21 | 3 | selected segment vs Segmented track (if only cue) | FAIL |
| accentText @0.45 | accent @0.45 on background | #fbf7f2 | #d2a593 | 2.06 | exempt | disabled primary (logged only) | EXEMPT |
| accent @0.45 fill | background | #d2a593 | #F7F1E8 | 1.96 | - | disabled primary visual weight vs page (for squint test) | INFO |
| accentText @0.45 | accent @0.45 on surface | #fffdfb | #d6ab9b | 2.04 | exempt | disabled primary (logged only) | EXEMPT |
| accent @0.45 fill | surface | #d6ab9b | #FFFCF7 | 2.02 | - | disabled primary visual weight vs page (for squint test) | INFO |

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
| surface | background | #26201C | #1B1714 | 1.11 | 3 | card edge vs page (if only cue) | FAIL |
| accentSoft | surface | #3D2A20 | #26201C | 1.19 | 3 | chip fill vs card (if only cue) | FAIL |
| accent | accentSoft | #E08A64 | #3D2A20 | 5.15 | 3 | selected vs unselected chip fill | PASS |
| surface | surfaceSunken | #26201C | #14110F | 1.17 | 3 | selected segment vs Segmented track (if only cue) | FAIL |
| accentText @0.45 | accent @0.45 on background | #1b1714 | #744b38 | 2.38 | exempt | disabled primary (logged only) | EXEMPT |
| accent @0.45 fill | background | #744b38 | #1B1714 | 2.38 | - | disabled primary visual weight vs page (for squint test) | INFO |
| accentText @0.45 | accent @0.45 on surface | #211c18 | #7a503c | 2.44 | exempt | disabled primary (logged only) | EXEMPT |
| accent @0.45 fill | surface | #7a503c | #26201C | 2.33 | - | disabled primary visual weight vs page (for squint test) | INFO |

### print (src/domain/book.ts on #FFFFFF)

| rule | colour | ratio | font-size | threshold | result |
|---|---|---|---|---|---|
| body | #2b2622 | 14.97 | 12pt | 4.5 | PASS |
| .cover h1 | (inherits) | - | 34pt | 4.5 | INFO |
| .cover p | #7a6f66 | 4.89 | - | 4.5 | PASS |
| .story h2 | (inherits) | - | 17pt | 4.5 | INFO |
| .meta | #7a6f66 | 4.89 | 10pt | 4.5 | PASS |

### Appendix B. Off-token grep and font sizes

```
$ grep -rnE "#[0-9A-Fa-f]{3,8}\b|rgba?\(|fontSize: *[^,}]+|(padding|margin|gap)[A-Za-z]*: *[0-9]" src/app src/ui --include='*.tsx' | grep -v __tests__
src/app/(tabs)/people.tsx:18:        <View style={{ flex: 1, gap: 2 }}>
src/ui/components.tsx:150:      <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 14 : 16 }}>{label}</Text>
src/ui/components.tsx:304:    paddingVertical: 6,
src/ui/components.tsx:309:  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
src/ui/StoryComposer.tsx:165:          <Card style={{ padding: space.sm, gap: 0 }}>
```

Not matched by the grep but off-token: `src/ui/components.tsx:78` `paddingBottom: (tab ? 96 : insets.bottom)`. Font sizes rendered: theme 32 (display), 22 (title), 17 (heading, body), 16 (ui), 13 (caption), 12 (overline) + literal 14 (small Button) = 7 distinct. Fixed widths: `src/ui/OccurredPicker.tsx:90` `width: 96`. `numberOfLines`: `src/ui/story.tsx:81` (card preview, 4 lines, body text: acceptable truncation of a preview).

### Appendix C. Component pass

| Component | Visible min height / width | hitSlop | Text variant (pt) | accessibilityRole | Label source | Selected / disabled / error beyond colour? |
|---|---|---|---|---|---|---|
| Text (`components.tsx:22`) | n/a | n/a | ui 16 default | none | children | n/a |
| Screen (`:38`) | n/a | n/a | display 32 title, ui 16 subtitle | title: header | title | n/a |
| Card (`:96`) | content | none | children | button when onPress | accessibilityLabel replaces children (VC-07) | pressed opacity only |
| Button (`:118`) | 48 (small 36, VC-05) | 6 | 16 / 14 literal, weight 600 | button | label text | disabled: opacity 0.45 + accessibilityState (VC-18) |
| Chip (`:155`) | 30 (VC-03) | none | caption 13 | button, or text when no onPress | label text | selected: colour only (VC-11) |
| Segmented (`:182`) | 34 per option (VC-04); row never stacks (VC-06) | none | caption 13 | tablist / tab | label prop / option text | selected: weight 600 vs 400 + fill (passes narrowly) |
| Field (`:218`) | input ~46 (16/22 + 2 x 12 padding) | n/a | overline 12 caps label (VC-17), ui 16 input | TextInput default | accessibilityLabel = label | error: danger border + caption error text (pass); edge 1.26:1 (VC-10) |
| SectionHeader (`:258`) | n/a | n/a | overline 12 caps | none (VC-08) | title | n/a |
| EmptyState (`:269`) | n/a | n/a | title 22, ui 16 | none | children | n/a |
| Row (`:282`) | n/a | n/a | n/a | none | n/a | never stacks at large text (E0) |
| MentionText (`story.tsx:12`) | one text line (~26) (VC-09) | none | body 17, weight 600, mention colour | link when openable | text | openable vs not: identical look (VC-09) |
| StoryMeta (`story.tsx:48`) | n/a | n/a | caption 13 (VC-14) | none | "c. 1962 · Told by Dad" (VC-07) | n/a |
| StoryCard (`story.tsx:56`) | content | none | caption/title/body | button | "Story: <title>" (VC-07) | deleted: sunken fill + italic sentence (pass) |
| StoryList (`story.tsx:93`) | n/a | n/a | n/a | n/a | n/a | "Load more" secondary button |
| OfferCard / RequestCard (`Waiting.tsx:16`, `:47`) | small buttons 36 | 6 | heading 17, caption 13 | button | label text | n/a |
| WaitingList / WaitingBanner (`Waiting.tsx:71`, `:99`) | Card | none | overline 12 caps "WAITING FOR YOU" | banner: button | "1 waiting for you" | n/a |
| StoryComposer (`StoryComposer.tsx:34`) | body input min 200 | n/a | overline 12 caps labels, body 17 | input labelled "Story" | accessibilityLabel | mention error: danger caption text (pass); teller chips colour only (VC-11) |
| OccurredPicker (`OccurredPicker.tsx:35`) | Day box width 96 fixed | n/a | overline 12 caps, caption 13 summary | via Segmented/Chip/Field | field labels | "Around then" adds ✓ (pass); month chips colour only (VC-11) |

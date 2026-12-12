# audit-visual-clarity: seeded checks

Known suspects as of commit `278e818` (reviewed against the working tree on 2026-12-12). **They are leads, not findings.** Line numbers drift: re-locate each with the grep given, cite the line you actually found, and file only what the code and the evidence pack show today. If a lead is already fixed, record it under Metrics as "seeded check: resolved".

Inside the tables below, `\|` in a grep pattern is basic-regex alternation (copy it as is); no cell contains a shell pipe.

Screens in the pack are 3x (1206 px wide = 402 pt). Write PNG regions in pixels; divide by 3 to state points.

## A. Components (`src/ui/components.tsx`): file at the component, list call sites

| # | Lead | Locate with | Gate / Dim | Default sev |
|---|---|---|---|---|
| A1 | `buttonSmall` `minHeight: 36`; `hitSlop={6}` on Button does not count (section 6, "Reading and tapping") | `grep -n "buttonSmall\|hitSlop" src/ui/components.tsx`; call sites `grep -rn "\bsmall\b" src/app src/ui --include='*.tsx' --exclude=components.tsx` | G2.1 | 4 |
| A2 | `chip` `minHeight: 30`, no hitSlop, label `variant="caption"` (13 pt). Interactive call sites: person chips in `src/app/story/[id]/index.tsx` (`<Chip`), month chips in `src/ui/OccurredPicker.tsx`, teller chips in `src/ui/StoryComposer.tsx` | `grep -n "chip:" -A3 src/ui/components.tsx`; `grep -rn "<Chip" src` | G2.1 (+ D9: names at 13 pt) | 4 |
| A3 | `segment` (each Segmented option) `minHeight: 34`, 13 pt labels. Call sites: Home, Person (x2), ask, give, OccurredPicker | `grep -n "segmented" -A3 src/ui/components.tsx`; `grep -rn "<Segmented" src` | G2.1 | 4 |
| A4 | Field label and SectionHeader render `variant="overline"` (12 pt) and `label.toUpperCase()`, e.g. "SHARE WITH (THEIR STORIES EMAIL)" | `grep -n "overline\|toUpperCase" src/ui/components.tsx` | D9 | 2 (3 if raised for over-65) |
| A5 | Field input boundary is `t.border` on `t.surface`; run `contrast.mjs` and check whether any other cue (fill difference, label) marks the input | `grep -n "borderColor: error" src/ui/components.tsx` | G2.2 / WCAG 1.4.11 (record as G2.2 boundary) | 3 |
| A6 | Button label sizes hard-coded `fontSize: small ? 14 : 16` outside `theme.type` | `grep -n "fontSize: small" src/ui/components.tsx` | token conformance, D9 | 1 |
| A7 | Chip selected state: background swap only, plus `accessibilityState`. Is "selected" visible without colour (check, weight, outline)? Segmented: selected option is `surface` on a `surfaceSunken` track (contrast row `surface \| surfaceSunken`) plus weight 600 vs 400; decide whether the weight change alone is a sufficient non-colour cue | read the Chip / Segmented render; `node .claude/skills/audit-visual-clarity/contrast.mjs` then read the "selected segment" rows (`grep "selected segment"`) | G2.5 | 3 |
| A8 | Field error: border turns `t.danger`; is there also error text? (`error ?` branch) | `grep -n "error ?" src/ui/components.tsx` | G2.5 | pass if text present |
| A9 | Inline mention links in story text (`MentionText`, `src/ui/story.tsx`): an openable name is a `<Text onPress>` with `accessibilityRole="link"`, a non-openable one is the same colour and weight with no `onPress`. Two checks: (1) nothing visible tells a tappable name from a non-tappable one ("control look does not say what it does", D9); (2) the target is one line of 17 pt text (lineHeight 26), no padding (D9 anchor 1: "a meaningful text link has no padded target"; G2.1) | `grep -n "accessibilityRole={canOpen" src/ui/story.tsx` | G2.1 / G2.5 | 3 |

## B. Screens

| # | Lead | Locate with | Gate / Dim |
|---|---|---|---|
| B1 | Story screen SharingCard: disabled `Share` primary (opacity 0.45 accent fill) is the heaviest blob below the title; Edit, History, Delete stacked full width, Delete in `kind="danger"`. Squint `21-story` / `22-story-scrolled` from the pack, and the fallback `e2e/artifacts/05-story-saved.png` (the just-saved state, not in the pack) | `grep -n "testID=\"share-story\"\|kind=\"danger\"\|label=\"Edit\"" "src/app/story/[id]/index.tsx"` | hierarchy (D9 "one main action") |
| B2 | Two date lines for one story: `StoryMeta` ("... · Told by you") and "Added ... by you", both caption muted | `grep -n "Told by" src/ui/story.tsx`; `grep -n "Added {" "src/app/story/[id]/index.tsx" src/ui/story.tsx` | D9 (13 pt meaningful text, redundant metadata) |
| B3 | Person screen: `Stack.Screen` title and a `variant="display"` heading show the same `heading` | `grep -n "title: heading\|variant=\"display\">{heading}" "src/app/person/[id]/index.tsx"` | hierarchy (duplicate title) |
| B4 | Person screen: up to two full-width buttons, two Segmented controls, then the list; "Make a book" shown when the list is empty ("No stories yet.") | `grep -n "make-book\|No stories yet\|<Segmented" "src/app/person/[id]/index.tsx"` | density; screen-heights to the first story card across `15-person` ... `18-person-bottom`, default and large-text |
| B5 | Story person chips: a chip that opens `/person/[id]` and a chip that opens `/ask/[id]` look identical | `grep -n "pathname: '/ask/\[id\]'" "src/app/story/[id]/index.tsx"` | control look does not say what it does (Gestalt similarity) |
| B6 | `ask/[id].tsx` auto-navigates back 800 ms after sending | `grep -rn "setTimeout" src/app src/ui` | G2.6, sev 4; raise `over-65-recurring` only if the ask screen is in Walter's path every session, else none. File the timer only; what the sent confirmation should say is the acknowledgement moment (`-> audit-enjoyability` handoff). Pack: `04-ask`, `05-ask-sent` |
| B7 | `OccurredPicker` Day field in a `width: 96` box | `grep -n "width: 96" src/ui/OccurredPicker.tsx` | G2.3 at large text |
| B8 | Deleted story card: "Tap to see history" is the only affordance, in caption muted. Not in the pack; fallback `e2e/artifacts/11-deleted.png` (default only) | `grep -n "Tap to see history" src/ui/story.tsx` | D9 |
| B9 | "Shared with you" is caption (13 pt) accent text on cards | `grep -n "Shared with you" src/ui/story.tsx` | D4 / D9 |
| B10 | Home: the sort Segmented renders even when there are zero stories; first fixation on the empty state should be "Write a story" | `grep -n "<Segmented\|Write a story" "src/app/(tabs)/index.tsx"` | hierarchy |
| B11 | Welcome: "Sign out" ghost button directly under "Start"; does it compete with the way forward? | `grep -n "Sign out" "src/app/(auth)/welcome.tsx"` | hierarchy |
| B12 | Capitals in source strings: "WAITING FOR YOU" (Waiting.tsx), "WHO IS TELLING IT?" (StoryComposer.tsx), "WHEN DID IT HAPPEN?" (OccurredPicker.tsx) | `grep -rn ">\s*[A-Z][A-Z ?']\{6,\}\s*<\|^\s*[A-Z][A-Z ?']\{6,\}$" src/ui src/app` | D9 |
| B13 | G2.7: sign-in code field (`30-code` in the pack) | `grep -n "oneTimeCode\|one-time-code\|maxLength\|onChangeText" "src/app/(auth)/sign-in.tsx"` (pass expected: the handler strips non-digits before `.slice(0, 6)` and there is no `maxLength`; re-check that is still so) | G2.7 |
| B14 | Printed book (`19-book` shows the preview; the PDF is `src/domain/book.ts`): body 12 pt, `.meta` (date, teller) 10 pt italic grey `#7a6f66`. Print does not follow Dynamic Type, so the printed page is the only size an older reader gets | `grep -n "font-size" src/domain/book.ts`; the print table in `contrast.mjs` output | D9 (meaningful text under 15 pt; judge against print norms, state the pt) |

## C. Who can see this (D4), per route that shows story content

For Home cards, Person story list, Story screen, History, Book preview, Ask:

1. Is there a sentence in words about the audience on the same surface as the content? Locate: `grep -rn "can see\|Shared with\|Only " src/app src/ui --include='*.tsx'`.
2. Its variant and size (must be at least 15 pt: `ui` 16 or `body` 17; `caption` 13 and `overline` 12 fail).
3. Is it next to the content (same card), or only in a lower card after the action buttons?
4. Can a reader (access `reader`) answer "who sees this?" from the screen alone? The `reader` branch is in `src/ui/story.tsx`.
5. Whether the sentence is *true* is not yours: hand off to `audit-functionality` (G1.2).

## D. Label drift: same act, same words

Collect with:

```bash
grep -rnoE "label=\{?[\"'\`][^\"'\`]+" src/app src/ui --include='*.tsx' | sort -t: -k3
grep -rnE "Tell a story|Write a story|New story|Save story|Add your memory|Write down a story" src/app src/ui --include='*.tsx'
```

Pairs to check: Edit / History / Delete on the story screen vs the history screen (label, `kind`, order); "Tell a story" vs "Write a story" vs "New story" vs the Create tab title vs "Save story"; "Make owner" vs "Give" vs "Offer"; "No thanks" vs "Decline" vs "Withdraw" for the same kind of refusal; "Add your memory" wherever responding exists (section 6, H4). Each drifting pair is one row in the Label-drift metric; file one finding per act, not per screen.

## E. VoiceOver from code (E0)

```bash
grep -rn "<Pressable" src/app src/ui --include='*.tsx'        # each needs a Text child or accessibilityLabel
grep -rn "accessibilityRole=\"header\"" src/app src/ui     # headings: display title in Screen, SectionHeader?
grep -rn "accessibilityLabel" src/ui/story.tsx             # mention read as a name; fuzzy date in words
grep -n "Trigger.Label\|Trigger.Icon" "src/app/(tabs)/_layout.tsx"   # NativeTabs: each tab needs a Label, not only an sf Icon
grep -n "title:" src/app/_layout.tsx                                   # Stack titles; title: '' means the display heading is the only title
grep -rn "onPress" src/ui/story.tsx                                    # Text-with-onPress links (MentionText) are not Pressables
```

Card `accessibilityLabel` replaces its children for VoiceOver: check that "Story: <title>" still conveys teller, date and audience, or that they are lost. Real traversal order: "Not assessed (needs device)" unless run with the simulator's Accessibility Inspector.

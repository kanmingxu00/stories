# audit-fewest-taps: checklist

Companion to `SKILL.md`. Line numbers were checked against commit `278e818`; **re-check each one
with the grep given before citing it**, because lines move. Paths with `(`, `)` or `[` must be quoted
in the shell.

## A. Path seeds per task

`Flow` = the Maestro segment to run through `flow-ops.mjs`. `PNGs` = evidence-pack files (names from
`e2e/flows/screens.yaml`; confirm in `e2e/artifacts/screens/index.md`).

| Task | Entry and controls (code) | Flow | PNGs |
|---|---|---|---|
| IC-1 First story, fresh install | `src/app/(auth)/sign-in.tsx:44-56` email, `:56` "Email me a code", `:61-72` code + "Sign in"; `src/app/(auth)/welcome.tsx:79-89` name (Return submits, `:86`); Home empty state `src/app/(tabs)/index.tsx:31-36` "Write a story" → `/create` with no params; composer `src/ui/StoryComposer.tsx:185` body, `:175-177` "+ Add … as a new person", `:237` Save `e2e/flows/screens.yaml` block "A brand-new account" (lines 200-252 today; it inlines the same steps as `common/sign_in.yaml` and `common/onboard.yaml`); composer typing from the `screens.yaml` block between `takeScreenshot: 25-create` and `28-create-scrolled` (lines 159-184 today). `screens.yaml` is still changing: find blocks by their screenshot names (`grep -n takeScreenshot e2e/flows/screens.yaml`) | `default/30-code`, `31-welcome`, `32-home-empty`, `34-create-empty`, `25-create`, `26-create-mention-picker`, `27-create-ready`, `28-create-scrolled` (+ `large-text/` same names) |
| IC-2 Story about Dad from People | `src/app/(tabs)/people.tsx:16` row → `src/app/person/[id]/index.tsx:70` "Tell a story about {heading}" → `/create?about=` (`create.tsx:34-35` pre-fills `@Dad `) → Save `StoryComposer.tsx:237` | `e2e/flows/tour.yaml:103-134`; `e2e/flows/main.yaml:54-87` (from the person page) | `14-people`, `15-person`, `25-create`, `27-create-ready`, `28-create-scrolled` |
| IC-3 Share with a cousin who has an account | Story `src/app/story/[id]/index.tsx:106-118` people chips; `SharingCard` `:154-207`, email field `:178-188`, Share `:189-203` | `e2e/flows/tour.yaml:236-258` (the seed has no cousin account; Rhea exists only in the tour) | `21-story`, `22-story-scrolled` |
| IC-4 Give Dad his profile | `src/app/person/[id]/index.tsx:113` `GiveCard` → `:263-274` "Give {heading} their profile" → `src/app/person/[id]/give.tsx:27-52` | `e2e/flows/main.yaml:277-297`; `e2e/flows/tour.yaml:408-427` | `15-person` … `18-person-bottom`, `20-give` |
| IC-5 Ask for a profile seen in a story | Chip `src/app/story/[id]/index.tsx:110-116` → `src/app/ask/[id].tsx:18-43` | `e2e/flows/screens.yaml:13-44`; `e2e/flows/tour.yaml:360-385` | `03-story-coowner-sam`, `04-ask`, `05-ask-sent` |
| IC-6 Read what is new and stop | `src/app/(tabs)/index.tsx:16-38`; `src/ui/story.tsx:92-124` (`StoryList`, "Load more" `:114-119`) | `e2e/flows/screens.yaml` 10-11 block | `10-home`, `11-home-scrolled` |
| IC-7 Make a book | Person page `src/app/person/[id]/index.tsx:110`; book screen `src/app/person/[id]/book.tsx:99` "Save or share as PDF"; You `src/app/(tabs)/you.tsx:19-46` | `e2e/flows/main.yaml:259-276`; `e2e/flows/screens.yaml` 15-19 block | `15-person` … `19-book`, `12-you-waiting`, `13-you-scrolled`, `35-you-new` |
| IC-8 Answer what is waiting | `src/ui/Waiting.tsx:99-107` (Home banner → `/you`), `WaitingList` `:71-96`, `OfferCard` Accept `:35-40`, `RequestCard` "Let them help" `:58-63` | Offer: `e2e/flows/main.yaml:300-308` + `common/accept_waiting.yaml` (no PNG: the seed has no offer, E0). Ask: `e2e/flows/screens.yaml` blocks `10-home` → `12-you-waiting` (Sam's ask, made earlier in the same flow) | `10-home`, `12-you-waiting`, `13-you-scrolled` |
| IC-9 Add your memory | `grep -rn -i "memory" src/app src/ui` (today only the create subtitle) | none | none → `blocked`, hand off to audit-activation-loop |
| IC-10 Dad's own story (tell-as) | `src/app/person/[id]/index.tsx` "Write down a story {heading} told" (`grep -nF 'story ${heading} told'`; shown only for a ghost) → `/create?teller=` (`create.tsx:27`, body **not** pre-filled) → teller chips `StoryComposer.tsx:143-155` ("In … words.") → mention someone else → Save | `e2e/flows/main.yaml` block "A story Dad told" (~88-130; `grep -n "story Dad told" e2e/flows/main.yaml`); `e2e/flows/tour.yaml` ~136-160 | `15-person` (button), `25-create`; end state E0 |
| IC-11 Restore an earlier version | Story `CoownerControls` `History (n)` (`grep -n "History (" "src/app/story/[id]/index.tsx"`) → `src/app/story/[id]/history.tsx` "Restore this version" (`grep -n "Restore this version"`, no confirmation) | `e2e/flows/tour.yaml` ~215-232 (`grep -n "Restore this version" e2e/flows/tour.yaml`) | `21-story`, `22-story-scrolled`, `23-history` |
| IC-12 Delete, then undo | Story `CoownerControls` Delete + Alert "Delete story" (protected) → `DeletedStoryView` "Restore" (`grep -n "label=\"Restore\"" "src/app/story/[id]/index.tsx"`). Compare counts both ways for G3.7; whether the deleted card is findable later (Home card "Deleted story", `src/ui/story.tsx`) is part of the undo path | `e2e/flows/main.yaml` ~243-257, `e2e/flows/tour.yaml` ~332-355 (`grep -n "Delete story" e2e/flows/*.yaml`) | `22-story-scrolled` (Delete position); deleted state not in the pack (fallback `e2e/artifacts/11-deleted.png` if present) |
| IC-13 Who looks after Grandma (T13) | People row → person page `AccessCard` "Owner: …" / "Manager: …" (`grep -n "Owner:\|Manager:" "src/app/person/[id]/index.tsx"`); You "People you look after" (`you.tsx`). Successor: `grep -rni "successor" src/app src/ui` (expected none: the screen must say plainly it is not built; truth of that is FN's G4.2) | `e2e/flows/main.yaml` (`grep -n "Manager: Sam" e2e/flows/main.yaml`) | `14-people`, `15-person` … `18-person-bottom`, `12-you-waiting` |

## B. Normalisation rules (flow → human path)

| Flow step | Human path | Why |
|---|---|---|
| `common/focus.yaml:5` first `tapOn` | 1 T (or 0 if the field has `autoFocus`) | real focus tap |
| `common/focus.yaml:7-14` conditional re-tap | drop | Expo Go swallows a first tap; harness only |
| `common/go.yaml:4` `openLink` (+ optional "Open" `:5`) | replace with the real tab tap (1 T) or row tap, plus backs if a pushed screen hides the tab bar | deep links are not a path a person takes |
| `common/tab.yaml:6-13` back loop | count the backs the screen stack needs (read `src/app/_layout.tsx` for which routes are pushed or modal) | loop length is data-dependent |
| `common/sign_in.yaml:17-20` `runScript` + `:25` `inputText ${output.code}` (and the same pair inlined in `screens.yaml`) | 1 T on the iOS one-time-code suggestion (`textContentType="oneTimeCode"`, `sign-in.tsx:67`) + 1 M; note R for the email | the person does not type the code |
| `inputText ${EMAIL}` / `${NEW_EMAIL}` / `${B_EMAIL}` / `${C_EMAIL}` / `${D_EMAIL}` | 22 K (`sam.rivera@example.com`) + 1 M recall, even when the env resolves to a shorter seed address like `sam@example.com` | fixed fictional length, so counts compare across flows |
| Focus + typing the optional Title (`main.yaml:55-59`, `tour.yaml:107-111`) | drop from the human path; keep in flow-observed | optional content, not a cost (C3 covers its position) |
| `main.yaml:64` `eraseText: 20` and the retyped `" with @Da"` + pick at `:69-70` | drop the erase; the pre-filled `@Dad ` already satisfies the mention rule | a person would not erase the pre-fill |
| `common/dismiss_composer_keyboard.yaml` (scroll up, focus title, Return) | flow-observed 3 actions; human 1 H (tap blank space, `components.tsx:74`) + 1 M | the flow works around Maestro; people may not discover tap-outside |
| `common/dismiss_keyboard.yaml` `pressKey: Enter` | 1 H | real |
| `pressKey: Enter` that submits a form (`onboard.yaml:14`, `screens.yaml` after `display-name`; `welcome.tsx:86` `onSubmitEditing`) | 1 T-equivalent (it replaces the Start tap), not an H | Return is the submit here |
| `swipe` from `50%,12%` to `50%,90%` (`screens.yaml`, after `20-give` and `24-edit`) | 1 back (sheet dismiss), not an S | the sheets have no close button |
| `scroll`, `scrollUntilVisible`, any other `swipe` | ≥1 S per screenful between start and target, counted from the PNGs at default **and** large text | scrollUntilVisible may hide several gestures |
| `tapOn: point "9%,9%"` | 1 T, counted as a back | real |
| waits, asserts, screenshots, recording | drop | harness |

## C. Concrete checks

Each line: what to measure, the grep that shows "before", and the shape of a fix. Answer every one
in the report (finding, "no finding" with reason, or handoff).

- **C1. Save below the fold, behind the keyboard.** `grep -n "OccurredPicker value\|submit-story" src/ui/StoryComposer.tsx` → `:230`, `:237`: Save is the last element, after the date block. Every save costs a dismiss + ≥1 S (`main.yaml:75-79`, `:110-125`, `:217-222`; `tour.yaml:123-127`). Count S at large text (`large-text/27-create-ready.png`, `28-create-scrolled.png`). Fix: a keyboard accessory (`InputAccessoryView`) or sticky footer holding Save inside `StoryComposer`, so one component change serves both call sites. A header button is not enough on its own: `create` is a NativeTabs tab with no header (`(tabs)` has `headerShown: false`, `src/app/_layout.tsx:76`); only `story/[id]/edit` (modal, `_layout.tsx:83`) has one. About −1 H −1 S −1 M per story. One finding at the component; call sites `src/app/(tabs)/create.tsx:41`, `src/app/story/[id]/edit.tsx:36`. Guard: a Maestro assertion that `submit-story` is visible right after picking a mention, with no scroll.
- **C2. No autofocus on the body when `?about=` pre-fills `@Dad `.** `grep -n "autoFocus" src/ui/StoryComposer.tsx` → no output; `create.tsx:34` sets `plain`. +1 T and +1 M on every "Tell a story about" path. Fix: `autoFocus` on the body when `initial.plain` is non-empty (cursor already at end, `StoryComposer.tsx:58`).
- **C3. Optional Title before the body.** `grep -n 'story-title' src/ui/StoryComposer.tsx` → `:157`, above `:185`. An extra decision (M) before writing, and the flows focus it first. Fix: move Title below the body or behind "Add a title". Count Hick n before the first keystroke with and without.
- **C4. Teller chips and date controls always expanded.** `StoryComposer.tsx:141-155` (chips: one per profile) and `OccurredPicker.tsx:63-122` (4-way precision, year field, month chips, "Around then"). Count Hick n on `25-create.png` before the first keystroke. Fix: a one-line summary ("Told by Me · Today", tap to change). The teller choice is not a protected step, but showing it collapsed must still state who is telling it.
- **C5. Occurred date defaults to today.** `create.tsx:36` (`occurredFromTimestamp(new Date()…)`), `OccurredPicker.tsx:34`. A 1985 memory is saved as today unless the writer notices (0 extra taps, a false record). Recorded decision: `docs/decisions.md:40`, `US-DATE-05`, and D2 anchor 3 ("today's date already set"). File with `extra.owner_decision: true`; options to put to the owner: "no date until set", or default precision "unknown"/"year" with a visible "When? (optional)" line. Count the correction cost today: from Save-ready to 1985 at year precision (`main.yaml:111-119` pattern: S + T "Year" + T year field + 4 K + H).
- **C6. Add person lands on the person page.** `src/app/person/new.tsx:13-18` (`router.dismiss(); router.push('/person/' + id)`). From People, writing about a new person = Add (T) + Name (autofocus `:22`) + label (T + K) + Note (`:30`, optional) + "Add person" (T) + "Tell a story about" (T). Is Note needed at creation? Does the Return key chain fields (`grep -n "onSubmitEditing\|returnKeyType" src/app/person/new.tsx` → none)? Fix candidates: offer "Write about {name}" as the next step, drop Note from creation (it exists in `DetailsEditor`, `person/[id]/index.tsx:237-261`), chain Return. PNGs: `33-people-empty`, `29-person-new`.
- **C7. First run to first story.** `welcome.tsx:77-91` → Home empty state `index.tsx:31-36` "Write a story" → `/create` with **no** person. In the composer the person types `@`, a name, taps "+ Add … as a new person" (`StoryComposer.tsx:175-177`). Count from `31-welcome.png`, `32-home-empty.png`, `34-create-empty.png`. Compare with D2 anchor 3 ("asks about a named person and opens a composer with that person … already set") and the IC-1 budget. Whether the empty state *should* ask a question about a named person is activation-loop's (D1); the count and the pre-fill are yours.
- **C8. Code needs a "Sign in" tap.** `sign-in.tsx:65` (`onChangeText` trims to 6 digits), `:70` `onSubmitEditing`, `:72` "Sign in" button. The code field is `keyboardType="number-pad"` (`:66`), which has no Return key on iOS, so `:70` cannot fire from the keyboard; nothing submits when the 6th digit arrives: +1 T on every sign-in. Walter hits it on T2 and on each new device. No `over-65-recurring` raise: the session persists (`src/lib/supabase.ts:26`), so it is not every session. Fix: call `verify` when the code reaches 6 digits (keep the button for retry). The code itself is protected.
- **C9. Sharing by typed email when the person is on screen.** `story/[id]/index.tsx:178-188` (Field "Share with (their Stories email)") while `:106-118` shows the story's people. ~22 K + recall per share. Fix (faster, still one person, one story, one tap per recipient): suggestion chips for accounts the sharer already knows to be on Stories (managers of profiles in the story, people already sharing a story with them). **Privacy check:** suggesting by account must not reveal that an email has an account (G1.3, US-INVITE-05); list only accounts already visible to this user, and hand server enforcement of that list to audit-functionality. If no safe source exists, file as a Proposal, not a finding.
- **C10. "Add as manager" by email only.** `person/[id]/index.tsx:209-229`. Same shape and same privacy check as C9.
- **C11. Make a book below the stories.** `person/[id]/index.tsx:110` sits after two `Segmented` (`:84-102`) and the paged `StoryList` (`:103-109`, "Load more" `src/ui/story.tsx:114-119`). Count S at default and large text (`15-person` … `18-person-bottom`; `main.yaml:266-270` uses `scrollUntilVisible`). Grows with every story. Fix: put "Make a book" with the primary actions at `:68-79`, or in the header.
- **C12. No book or export from You.** `grep -n "router.push" "src/app/(tabs)/you.tsx"` → only `:25` (Your profile). T7 budget: 3 T from You. Count the real path (You → back to People tab → person → scroll → Make a book). Fix: a "Make a book" row per looked-after person in the "People you look after" card (`you.tsx:29-34`). Honest-copy questions about what the book does not contain are audit-functionality's (G4).
- **C13. Give below everything else.** `person/[id]/index.tsx:113` after the stories and Make a book; `main.yaml:280-283` scrolls. Count S at both sizes (`18-person-bottom`).
- **C14. Waiting banner routes away before Accept.** `src/ui/Waiting.tsx:104` (`router.push('/you')`) → find the card in `WaitingList` → Accept `:35-40` (offer) or "Let them help" `:58-63` (ask). IC-8 = 2 T + 1 screen change + search M (+ S if You is long, `12-you-waiting`, `13-you-scrolled`). Fix (faster): render the waiting cards (`OfferCard`, `RequestCard`) inline on Home with their title, detail and note text unchanged. Accepting or approving is a consent decision: it stays one explicit tap, never automatic. Whether the banner's count wording ("1 thing is waiting for you", `:105`) feels like pressure is audit-enjoyability's (G3): hand off, do not file.
- **C15. Asking for a profile only through a name chip.** `story/[id]/index.tsx:110-116` (chip → `/ask/[id]` when `!canOpen`). Record 2 T + 1 M (discoverability) for IC-5; then on `ask/[id].tsx` the kind segment (`:18-26`, default "Let me help" `:12`), optional note `:27-33`, Ask `:38-43`. Hand the chip's look and label to audit-visual-clarity, and the 800 ms auto-back (`:42`) to audit-visual-clarity (G2.6).
- **C16. Give screen decisions.** `give.tsx`: who-for segment `:27-35` (default `claim`, `:16`), email `:36-45` (no autofocus: `grep -n autoFocus "src/app/person/[id]/give.tsx"`), keep-me switch `:46-49` (default on, `:18`), Send `:52`, "Nothing changes until they accept" `:54`. Count Hick n and T + K. The recipient choice, the switch default and the explanation are protected; autofocus on email is fair game.
- **C17. Sort and filter before content.** Home `src/app/(tabs)/index.tsx:17-25`; person page `person/[id]/index.tsx:84-102`. Hick n added on every visit before the first story. Fix: move below the list's first item or behind a "Sort" control. (Do not count the stories themselves as choices.)
- **C18. Reaching the end of Home.** `src/ui/story.tsx:114-119` "Load more" is a tap per page. IC-6 counts T + S to the last item on `10-home`/`11-home-scrolled`. Whether the list *ends* and says so (G3.3, D6) is audit-enjoyability's: hand off.
- **C19. Add your memory.** `grep -rn -i "add your memory\|addMemory" src` → none expected. Mark IC-9 `blocked`, hand off to audit-activation-loop, count nothing.
- **C20. Return-key chaining and keyboard types.** `grep -rn "onSubmitEditing\|returnKeyType\|autoComplete" src/app src/ui`. Single-line fields whose Return does nothing cost an extra T + H to reach the next field (`person/new.tsx`, `ask/[id].tsx`, `story/[id]/index.tsx:178`). Email fields without `autoComplete="email"` lose the keyboard's suggestion (compare `give.tsx:42` with `story/[id]/index.tsx:178-188` and `person/[id]/index.tsx:211-219`).

## D. Rejected-proposal examples (never file these)

| Idea | Why rejected |
|---|---|
| Skip the "Hand Dad to Sam?" Alert when Sam is already a manager | removes the hand-over confirmation (`person/[id]/index.tsx:168`) |
| Pre-select "Someone else" or pre-fill the email on Give | merges the explicit recipient choice into a default |
| "Share with everyone in this story" in one tap | bulk send (G1.6, G3.5); widens an audience implicitly (G1.5) |
| Import contacts to suggest people to share with | address-book upload (G1.6, decision B1) |
| Let a story save with no one mentioned, add the person later | breaks US-COMPOSE-02 |
| Auto-accept an offer when the invitee signs in with that email | removes a consent decision (US-CLAIM-06) |
| Magic link instead of the code, or remember the device forever | removes the emailed code; "forever" also fails G4 |
| Remove the delete confirmation because restore exists | removes a protected Alert (`story/[id]/index.tsx:221`) |

## E. Worked encoding (illustrative only; recount from the current code and PNGs)

IC-2 human path from the People tab (`tour.yaml:103-134`, normalised):

| # | Step | Control (file:line) | Ops | Hick n |
|---|---|---|---|---|
| 1 | Tap Dad | `src/app/(tabs)/people.tsx:16` | M T | rows on `14-people` |
| 2 | Tap "Tell a story about Dad" | `src/app/person/[id]/index.tsx:70` | M T | actions on `15-person` |
| 3 | Tap the body (no autofocus) | `src/ui/StoryComposer.tsx:185` | M T | fields + chips on `25-create` |
| 4 | Type the story | — | +text | — |
| 5 | Dismiss the keyboard | `src/ui/components.tsx:74` | M H | — |
| 6 | Scroll to Save | `27-create-ready` → `28-create-scrolled` | S (more at large text) | — |
| 7 | Tap Save | `src/ui/StoryComposer.tsx:237` | T | — |

`klm_before = 4T 0K 1S 1H 4M +text | 3 screens, 0 backs` against "≤4 T from People incl. Save":
the tap count is within, but the S and H the budget does not allow put it `over`. With C1 (Save
reachable with the keyboard up) and C2 (autofocus): `klm_after = 3T 0K 0S 0H 2M +text`. Protected
steps before and after: the mention rule (satisfied by the pre-fill) = 1 → 1.

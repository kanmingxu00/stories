# Spec: Writing (composer, drafts, ask / give / add a person)

> **Build order and shared rules: `docs/design/round-5/plan.md`.** Where this file and the plan differ, the plan wins. Reconciled with the other round-5 specs and the confirmed bugs.

Base: `main` @ 652007d. Everything here was read from code, the last-in-order SQL definitions and the screens pack. Not run: the migration SQL below and anything on a simulator. The body functions in section 4.2 were run in Node against `src/domain/mentions.ts` (`writing/t.ts`, all pass, with the one exception noted there). The migration has been read against the live function definitions but **never executed**; its pgTAP file is the first thing to run.

## 0. The design in one paragraph

Open Write, tap who it is about, type or speak, tap Save. "@" is never needed and never taught. Save is pinned to the bottom of the screen and rides the keyboard while typing. Every word is kept on the phone as it is written, per account, through app kill, bad signal and refusals, until it is saved, deleted by the writer, or the account signs out or is erased. Trying Save again never makes a second story. Nothing changes about who can see a story.

### Decisions taken

| # | Decision | Why |
|---|---|---|
| D1 | People are chosen with chips under "Who is it about?". On Save, the app links the first place the person's name appears in the text. If the name isn't there, it adds a last line: "About Dad." | The server's rule (at least one mention, in the body) and everything built on it (visibility, history, restore, removal count) stay untouched. The added line is ordinary, visible text, so what is stored is what is shown |
| D2 | Typing "@" still works for people who know it. Suggestions move to a row on top of the keyboard | They can never sit under the keyboard. No layout jump |
| D3 | Several unfinished stories can exist. Starting a new one never replaces another | "Write a story about Grandma" today silently wipes a half-written story (`create.tsx`, `seed.n + 1` remounts) |
| D4 | No background "send later". A failed save stays on screen and on the phone; the writer taps Save again | Sending later could make a story visible when its writer isn't looking. US-OFFLINE-03 stays Later |
| D5 | Retry safety is a per-draft key checked by the server | The client can't tell "never arrived" from "arrived, reply lost" |
| D6 | Order on screen: about, story, then title, teller, date | The words come first; the rest is optional |

### Decisions in docs/decisions.md this touches (none is reversed)

- 2026-12-13 ACT-10, connections are listed "after the people you look after, under 'People you're connected with'": kept word for word in the people picker (3.3). The "@" row on the keyboard has no room for that heading or for saying what choosing them allows, so it doesn't list connections; its "Someone else" chip opens the picker, which does (3.4).
- 2026-12-12 TAP-02, no date until one is added: kept.
- 2026-12-13 TAP-R4-02, the Write tab never holds a memory composer: kept. Write only *lists* unfinished memories and opens their sheet.
- 2026-10-31, session in AsyncStorage: drafts use the same storage and have the same at-rest protection. Not encrypted by the app. Revisit both together before production.
- 2026-12-13 authorship and 2026-11-26 (B6): the teller's side widens. A non-teller editing a story is no longer offered their own connections (SEC-2).
- No decision blocks this design.

---

## 1. Write tab, top to bottom (`src/app/(tabs)/create.tsx`)

Default text size. `testID`s in brackets; existing ones keep their names.

1. **Heading** "Write a story". The subtitle is removed.
2. **Restored line**, only when this composer opened an earlier draft [`draft-restored`]: "Here's the story you started." with a ghost button "Start a new one" [`draft-start-new`]. It goes away on Save or "Start a new one"; no timer.
3. **Voice line**, only when the teller isn't the writer [`composer-voice`]: "In Dad's words, written down by you."
4. **Starter question**, when there is one [`composer-prompt`], unchanged.
5. **"Who is it about?"** (overline, header role). A wrapping row (`flexWrap`, not a sideways scroller, so nobody is hidden):
   - on open: anyone already chosen, then up to 5 others: the writer ("Me") first if someone else is telling it, then `listProfiles` order. The teller is never shown.
   - chosen chips are selected, with the check mark [`about-selected-0`, `-1`, ...]. Tap to choose, tap again to take off. **Chips never move or vanish while the composer is open**: one taken off stays in its place, unselected, so a slip is undone with the same tap (someone in an edited story whom you don't look after couldn't be found again otherwise). People chosen in the picker are added just before "Someone else". **The selected chips and the people mentioned in what is saved are always the same set** (REL-2): whoever was picked and then deleted from the text is still a selected chip, visible and removable, and nobody is ever saved who is not a selected chip.
   - a chip's label is what the writer calls them, from `profiles`, connections or `knownNames`, never the wording found in the story text. **If two chips would read the same, each adds the full name: "Grandma · Rosa Diaz"** (REL-2).
   - last, a chip "Someone else" [`about-more`], opens the picker (3.3). With nobody but yourself in the list its label is "Choose someone".
6. **"Story"** field [`story-body`]. `minHeight` 200, grows. Placeholder: "Type, or tap the microphone and speak." Under it, once a draft is on the phone, muted caption [`draft-kept`]: "Kept on this phone until you save it."
   *(Wave 3: the Photos block of `spec-photos.md` 2.1 goes here, between Story and Title.)*
7. **"Title (optional)"** [`story-title`], placeholder unchanged, `maxLength` 120.
8. **Teller line** [`composer-teller`]: "Told by you" / "Told by Dad" with a ghost button "Change" [`teller-change`], which replaces the line with today's "Who is telling it?" chips. Not shown at all when there is only one possible teller and it is the writer. For `tellerFixed`, the line without "Change".
9. **Date**: `OccurredPicker` (section 1.3).
10. **Not finished yet**, only when this composer has no words in it and other drafts exist (section 2.4).
11. **Pinned footer** (outside the scroll view): audience sentence [`composer-audience`], any problem line, and the full-width primary button [`submit-story`] "Save story".

### 1.1 Save is always reachable

- `StoryComposer` renders `Screen` itself and passes the footer to `Screen`'s existing `footer` prop. New composer prop: `screen: { tab?: boolean; title?: string }`. Callers stop wrapping it in `Screen`.
- New `ActionFooter` in `src/ui/components.tsx`: opaque `t.background`, hairline `t.border` on top, `paddingHorizontal: space.lg`, `paddingTop: space.md`, `gap: space.sm`, `paddingBottom: (tab ? Math.max(insets.bottom, TAB_BAR_FALLBACK) : insets.bottom) + space.sm`. Opaque because glass over text caused `default/27-create-ready.png`.
- When `Screen` gets a `footer`, its scroll content uses `paddingBottom: space.xl` (the footer has the inset). Its keyboard inset still works: React Native measures the overlap from the scroll view's own frame. Other callers of `Screen` pass no footer today, so nothing else moves.
- Keyboard up: the footer is behind the keyboard and the keyboard bar [`composer-keyboard-bar`] shows, on all four text fields (story, title, year, day): left "Done" [`composer-keyboard-done`], ghost, `Keyboard.dismiss()`; right "Save story" [`submit-story-keyboard`]. `OccurredPicker` takes a new optional prop `inputAccessoryViewID` and passes it to its two fields; the number pad has no other way out.
- The footer and keyboard bar labels use `maxFontSizeMultiplier={1.5}` (as Cancel does), so they never crowd out the story. `Button` gets an optional `maxFontSizeMultiplier` prop.

### 1.2 When Save is available

- Disabled only while there are no words in the story, or while saving (label "Saving…").
- With words but nobody chosen, Save is enabled. Tapping it opens the picker titled "Who is this story about?". Choosing someone returns to the composer with the chip selected; the writer taps Save again. **Never save automatically after the choice**: choosing decides who can read it.
- Other client-side problems show as one danger-coloured line above Save [`composer-problem`, `accessibilityLiveRegion="polite"`], and Save does not call the server. Copy: "That story is too long." / the existing date sentences.
- `validateDraft`'s `mentions` sentence becomes "Choose who this story is about." The red "Mention at least one other person with @ to post." is deleted. The server keeps its own sentence (tests pin it; the app can no longer reach it).

### 1.3 Dates

Behaviour unchanged. Three small changes in `OccurredPicker`:
- Closed, no date: ghost button "Add when it happened (optional)", aligned with the page edge (`marginLeft: -space.lg`), same `testID`.
- The one-line and live values use `spokenOccurred`: "When: around 1962", "When: the 1960s", never "c. 1962". Lists and story pages are not changed here.
- Number-pad fields get the keyboard bar.

---

## 2. Drafts

### 2.1 What is kept, and when

- Kept: title, text, chosen people, teller, date, starter-question key, and the save key. A draft exists only once title or story has a non-space character. Choosing people alone keeps nothing. If the writer empties both fields, the draft is removed.
- Written 400 ms after the last change, **and at least every 2 seconds while changes keep coming** (someone dictating without a pause would otherwise have nothing kept for minutes). Also at once on: `AppState` leaving `active`, the screen losing focus, unmount, and just before a save is sent.
- If the phone refuses the write: replace the "Kept on this phone" caption with danger text "This phone couldn't keep a copy. Save your story before you leave." and keep trying on each change.

### 2.2 Storage: `src/drafts/store.ts` (new)

AsyncStorage (already a dependency; iOS leaves it out of backups by default, `RNCAsyncStorage.mm:521`, so "on this phone" is literally true). Load the module lazily exactly as `src/auth/pendingInvite.ts` does, so tests don't need native code.

Key: `stories.draft.v1/<userId>/<draftId>`. `draftId` is `new:<saveKey>`, `memory:<rootStoryId>` or `edit:<storyId>`.

```ts
export type Draft = {
  v: 1;
  id: string;
  savedAt: number;
  saveKey: string;                 // uuid; section 4.1. Unused for edit:
  tellerProfileId: string | null;
  title: string;
  plain: string;
  mentions: DraftMention[];        // only ever non-empty for edits and memories
  about: AboutPerson[];            // section 4.2
  occurred: OccurredDate | null;
  prompt?: string;                 // key, never text
  storyTitle?: string;             // memory/edit: for the list
  baseVersionId?: string;          // edit: the version it started from
};
export function begin(userId: string): Promise<void>;  // signed in: allow writes; delete every other account's drafts; clear a closing date
export function sweep(): Promise<void>;                   // app start: delete drafts whose closing date has passed
export function closing(userId: string, closesAfter: string): Promise<void>;
export function pause(): void;                            // before signing out: nothing more is written
export function list(userId: string): Promise<Draft[]>;           // newest first; unreadable or wrong-shape entries are skipped, not deleted
export function get(userId: string, id: string): Promise<Draft | null>;
export function put(userId: string, draft: Draft): Promise<void>; // no-op after pause() or wipe() until begin()
export function remove(userId: string, id: string): Promise<void>;
export function wipe(userId: string): Promise<void>;   // stops writes first, then deletes
export function subscribe(listener: () => void): () => void;
```
`closing` keeps its date under `stories.draft.closing/<userId>`; `begin` and `wipe` remove that key too.

All operations run through one promise queue (the `serial` pattern in `pendingInvite.ts`), so a late write can't land after a remove or wipe.

`src/drafts/useDraft.ts` (new): `useDraft(userId, draftId)` returns `{ loading, initial: Draft | null, change(snapshot), flush(), finish(), kept, failed }`. `finish()` cancels the timer, marks the hook finished (unmount no longer flushes) and awaits `remove`. Composers render only after `loading` is false; show the existing `ActivityIndicator`.

`saveKey` is a v4 UUID from `Math.random` (`src/drafts/newKey.ts`). Hermes has no `crypto.randomUUID`; the key isn't a secret (it is only looked up within the caller's own account), so no dependency is added.

Drafts are never logged, never put in a link or route parameter, and never sent anywhere except by Save.

### 2.3 Wiping

| Event | What happens |
|---|---|
| Sign out from You | If any draft exists, the alert "Sign out?" gets the message "Stories you've started but not saved will be deleted from this phone." Buttons unchanged. On yes: `pause()`, `auth.signOut()`, and only once that has succeeded `wipe(userId)` |
| Sign out from Welcome or the closing screen | The same helper. No drafts can exist at Welcome. On the closing screen the alert above appears only if there are drafts; otherwise it signs out at once, as today |
| Closing the account | Drafts are **kept**, out of sight, for the 14 days: the close screen promises that keeping the account restores everything (US-SELF-07). "Keep my account" brings them back. `SessionProvider` calls `closing(userId, closesAfter)` when status becomes `closing`; once that date passes, `sweep()` at the next app start deletes them. No copy changes on the close screen |
| Another account signs in | `begin()` deletes every draft that isn't theirs, before the tabs mount |
| Session ends by itself (expired or revoked token) | Drafts are kept, unseen, and come back when the *same* account signs in. Otherwise a token problem would destroy someone's words |

`useSignOut()` and the offline-proof `auth.signOut` are built without drafts in wave 1 (batch 1D); wave 2 adds the draft wipe. Put this in one helper, `useSignOut()` in `src/auth/useSignOut.ts`, and use it in all three places; a jest scan fails if `auth.signOut(` appears anywhere else in `src/app` or `src/ui`. 

**Sign-out with no signal always works (REL-5; replaces the earlier "Couldn't sign out" alert).** Someone handing the phone over must be signed out, signal or not. With an expired token auth-js returns an error after about 25 s and keeps the session, also with `scope: 'local'`. So `createSupabaseAuth.signOut` stops auto-refresh, tries the normal sign-out for at most 5 s, then removes the stored session key itself, tells listeners the user is null, and resolves. The server's refresh token then lives until it expires; accepted and recorded.
- `useSignOut` calls `pause()`, `auth.signOut()`, then `wipe(userId)`. It rejects only if the phone can't remove the stored session (a storage failure): then `begin(userId)` again and alert "Couldn't sign out" / "Try again. Nothing was deleted."
- The button reads "Signing out…" and is disabled while waiting.

`SessionProvider`: in an effect on status, `ready` -> `begin(userId)`, `closing` -> `closing(userId, closesAfter)`; `sweep()` once at start. Hold status at `loading` until `begin` has resolved **once per user id** (it never rejects; errors are swallowed). Never go back to `loading` for the same user: `Navigator` renders nothing then, which would unmount an open composer.

### 2.4 Restoring

- **Write tab, no link parameters**: when the screen first mounts, opens the newest `new:` draft if there is one, with the restored line. Otherwise empty. After a save it is always empty, with any others in the list; an older draft never opens by itself then.
- **Write tab, opened by a link** (about / teller / prompt): always a fresh composer. Whatever was there is flushed first and stays in the list. If the current composer has no words, it is simply replaced. No autofocus when the "Not finished yet" list has something in it: the keyboard would hide the very story the writer may have come back for.
- **A link arriving while a save is running**: the new composer opens, and the finished save removes only its own draft. It must not reset or navigate away from the newer composer (today `onSubmit` always bumps the seed). Compare the seed number captured when Save was tapped.
- **"Start a new one"**: flush, fresh composer; the old one is in the list just below.
- **Memory and edit sheets**: restore their own draft by story id, with the line "Here's what you started." and no "Start a new one".
- **List** [`draft-list`], at the bottom of an empty Write screen. Header "Not finished yet". One row per draft, newest first, all kinds, no number and no age. Row is a button [`draft-open-<n>`]:
  - first line: the title, else the first 60 characters of the text at a word break with "…"
  - second line, muted: "About Dad" (names joined with commas and "and"), or "Your memory of Saturday mornings in the kitchen", or "Changes to Fishing at the lake". An untitled original reads "Your memory of a story" / "Changes to a story".
  - a small ghost "Delete" [`draft-delete-<n>`, label "Delete the unfinished story <first line>"]. Alert: "Delete this?" / "It's only on this phone, so it can't be brought back." / "Keep it" (cancel) / "Delete".
  - Opening `new:` swaps it into the composer; `memory:` pushes `/story/[id]/memory`; `edit:` pushes `/story/[id]/edit`.
- **Someone chosen is no longer available** (new stories only: not in profiles, not a connection, once both lists have loaded): drop them and show in `composer-problem`: "Someone you'd chosen isn't available any more. Check who it's about." If the teller can no longer be used, the writer becomes the teller and the line reads "Check who is telling this story and who it's about.", because that changes whose words they are. For edits nobody is dropped; the server allows people already in the story.
- **The story behind a memory or edit draft can't be opened any more**: the "can't open" screen keeps its text and, below it, shows "What you wrote" with title and text in a selectable `Text`, and "Delete it" (same alert). So the words can still be copied.

### 2.5 Leaving

One hook, `src/ui/useLeaveGuard.ts`, wrapping `usePreventRemove`; it covers Cancel, swipe down and back. It replaces the inline code in `memory.tsx`. It returns `leaveNow()`, which clears the guard before a deliberate exit.

| Screen | Guarded when | Alert |
|---|---|---|
| Memory, edit | Something changed from how the story or empty sheet started, including people, teller, date and (wave 3) photos. With photos chosen the body reads "Your story stays on this phone, and only you can see it. Photos and their words aren't kept." *(corrected 2026-12-26 to what was built: "your words" could be read as the photos' words, which are lost)* | "Keep what you wrote?" / "It stays on this phone, and only you can see it." / "Keep writing" (cancel) / "Keep for later" (leaves; draft stays) / "Delete it" (destructive; `finish()`, leaves) |
| Memory, edit, when only people, teller or date changed (nothing kept) | title and text are as they started | "Leave without saving?" / "Your changes won't be kept." / "Stay" (cancel) / "Leave" (destructive) |
| Any composer while saving | `busy` | "Still saving" / "One moment." / "OK" (stays; ends within 20 s, or 40 s for an edit, which checks first) |
| Add a person | any field has text | "Leave without adding them?" / "What you typed won't be kept." / "Stay" / "Leave" |
| Ask | note has text and not sent | "Leave without sending?" / same body and buttons |
| Hand over | email has text and not sent | "Leave without sending?" / same body and buttons |
| Write tab | never | Changing tabs unmounts nothing and the draft is already kept, so asking would be noise |

For an edit, "words" means title or text differ from the saved story; the draft is stored in that case, and also when only people, teller or date changed *and* text differs. Date-only edits aren't stored.

---

**Coming from another screen (REL-1).** A person or story page sits above the tabs, and pushing `/create` from there stacks a second set of tabs with a second composer. Every "Write…" button goes through `openWrite()` (`src/ui/openWrite.ts`, wave 1), which returns to the existing tabs first.

## 3. The other pieces

### 3.1 Memory sheet (`story/[id]/memory.tsx`)

Header: Cancel. Then "Add your memory" (subtitle removed), "Adding to: <title>" [`composer-adding-to`], restored line, **Story**, Title, With: <people> (fixed), teller line, date, footer: `memoryAudience` and "Add memory". No about chips and no "@" suggestions: mentions in a memory never add anyone (server rule), and the people are the original's.

### 3.2 Edit sheet (`story/[id]/edit.tsx`)

Same order as Write. Button "Save changes". Keep `baseVersionId` and the starting title, text, people, teller and date from the moment the sheet opened (or from the draft). Never read them from the live query: it refetches when the app comes back to the front, which would hide the other person's change. `openBody` (4.2) turns the saved text into plain words plus chips, but only when that composes back to exactly the same stored text; otherwise it shows "@Dad" in the text as today. A person who is in the text as "@Dad" also shows as a selected chip; taking the chip off turns "@Dad" into "Dad". Memories always use plain `deserialize` and fixed people.

Save with nothing changed just closes the sheet (today: the error "Nothing has changed.").

**Someone else changed it meanwhile (US-OFFLINE-05).** Before `editStory`, fetch the story again (`client.fetchQuery`, `staleTime: 0`):
- same `currentVersionId` as `baseVersionId`: save.
- different, and its teller, title, body and date equal ours (trimmed the way `app.clean` does; dates compared field by field, since the server may reorder keys): our earlier try got through. Treat as saved.
- different otherwise: alert "This story has changed" / "<Name> changed it while you were writing. If you save, yours is shown and theirs stays in History." / "Keep writing" (cancel) / "Save mine". `<Name>` is `lastEditorName`, else "Someone"; if `lastEditedByMe`: "You changed it somewhere else while you were writing. If you save, this one is shown and the other stays in History."
- deleted: "This story has been deleted, so it can't be changed." The draft stays.
- not found: the server's sentence. The draft stays.
- fetch fails or takes 20 s: the network message in 3.5.

There is a gap of milliseconds between check and save. Nothing can be lost in it, because every version is kept, so the server isn't changed for this.

### 3.3 People picker (`src/ui/PersonPicker.tsx`, new)

React Native `Modal`, `presentationStyle="pageSheet"`, `onRequestClose` closes. Works from the tab and from the two sheets. Call `Keyboard.dismiss()` before opening it. Swiping down also calls `onRequestClose` (checked in RN 0.88's `RCTModalHostViewComponentView.mm`). Wrap its content in its own `SafeAreaProvider`.

Top to bottom: "Cancel" (left, 44 pt) [`picker-cancel`]; title "Who is this story about?" (header); field "Name" [`picker-name`], placeholder "Find or add someone", **not** auto-focused; then full-width rows, left aligned, at least 48 pt, closing on one tap:
0. *(NEW-5: only when the typed name, or a whole word of the story, equals a name in `usePeopleInMyStories()`, and nobody in the writer's own lists has that name.)* "Already in a story you can read": row "Dad" / "In a story told by Alex". Tapping it chooses nobody, because the writer has no access to that page. The sheet then says: "Dad is already in a story you can read. To add to it, add your memory. Or make your own page for Dad. For now, only you will see that page." Buttons "Add your memory" (keeps this draft, opens that story's memory sheet), "Make my own page for Dad", "Cancel". It says nothing about who will see the story.
1. "In your story": people (either kind) whose label or full name appears as a whole word in the text, in upper or lower case (dictation writes "my dad"), with or without "@", and who aren't chosen. This is what makes dictation work: say "Grandma used to...", tap Save, tap Grandma.
2. "People you look after": label, with the full name muted below if different. "Me" appears here when someone else tells it. [`picker-person-<n>`]
3. "People you're connected with" [`mention-connections-label`] (same rules as today: own page only, never listed twice). Every connection row, here **and under "In your story"**, has its own muted second line: "You're connected. They'll be able to read this story and change it." (true: a mention makes them a co-owner, decision ACT-10). It must be read before the tap that gives access.
4. When the field has text and no exact match: "Add “Aunt Lou” as a new person" [`picker-add`].

A person is shown once, in the first section they fit. Typing filters all sections, case-insensitive, on label and full name. Nobody at all: "Type a name to add the first person." and the field *is* focused. **When editing, connections are left out unless the editor is on the teller's side** (SEC-2: the server refuses them; `initialTellerIsMine` from `canShare` or a profile role on the teller). Connections failed to load: leave the section out. Profiles failed: `LoadError what="your people"`.

Adding sends the typed word as both `name` and `label` (NEW-3), so "Dad" stays what the writer calls him when the real name is filled in later. Adding uses `addPersonOnce(name)` in `src/ui/addPerson.ts`: call `createProfile`; if it fails with `network` or `unknown`, remember that name. On the next try for a remembered name, refetch profiles first and use a person with exactly that name who wasn't there before. So a lost reply doesn't create two Aunt Lous. Error line in the sheet: "Couldn't add them. Check your connection and try again." (network), else the server's sentence. `person/new.tsx` uses the same helper.

### 3.4 "@" while typing

`activeMentionQuery` stays. While it is active, the keyboard bar shows, above Done and Save, one sideways row of chips: up to 5 matching people you look after ("Dad · Walter Rivera"), then "+ Add “Aunt Lou” as a new person" when there's no exact match (of a connection either), then "Someone else", which opens the picker with the typed name filled in. Connections are chosen only there, where it says what they will be able to do. Whichever way the person is chosen, the typed "@Pri" is replaced as below. `keyboardShouldPersistTaps="always"`. Choosing replaces "@Da" with "Dad " (no "@") and selects the chip. `insertMention` always writes "@", so this needs a small new function beside it. The card above the field is removed. Not in memories. The bar gets taller when the row appears; `RCTInputAccessoryContentView` resizes with its content, but check on a phone that the last line of text stays visible.

### 3.5 Saving: errors and no signal

The composer stays exactly as it was, still editable, in every failure.

| Case | Line above Save |
|---|---|
| `network`, or no answer in 20 s | "Couldn't save yet. Everything you wrote is kept on this phone. Check your connection, then tap Save story again." (last words follow the button label) |
| `unknown` | "Something went wrong and it isn't saved yet. Everything you wrote is kept on this phone. Try again in a moment." |
| `invalid`, `forbidden`, `not_found` | the server's sentence, then "What you wrote is kept on this phone." |
| `closing` | nothing; the app moves to the closing screen as today |

Say "is kept" only if the last `put` succeeded; otherwise "Stay on this screen so you don't lose it."

- `src/api/supabase.ts`: `call` takes an optional timeout; `create_story`, `add_memory`, `edit_story`, `create_profile` and the `get_story` before an edit use 20 s. **`.abortSignal()` alone is not enough**: supabase-js refreshes an expired token before it starts the request and ignores the signal meanwhile (run: still no answer 7 s after aborting). So use both: `Promise.race` against a 20 s timer that throws `ApiError('network', …)`, and `AbortController` + `.abortSignal()`, so a request that hasn't started never goes out late. Clear the timer when the call ends. Extend the network test to `/fetch|network|abort/i`.
- A `useRef` lock blocks a second submit in the same frame (two Save buttons exist); `busy` state alone doesn't.
- On success: `await finish()`, then navigate as today. If the app dies between the server's answer and `finish()`, the draft returns; saving it again returns the same story (4.1).
- Write must work without the people list. If `profiles` has no data, render the composer with teller `me.selfProfileId` and, in place of the chips, `LoadError what="your people"` with "Try again". Words are never blocked by a list.

### 3.6 Dictation

- `onChangeText` stores the text exactly as given. No trimming, replacing or auto-linking while typing.
- `selection` is `undefined` except for the single render after an "@" choice (as today). Setting it at other times ends iOS dictation.
- No remount of the field while focused: chips, caption and footer changes must not alter its `key` or position in the tree.
- Autosave doesn't touch component state except the first "kept" change.
- No recording, no transcription service, no permission prompt: it is the keyboard's own microphone.

### 3.7 Ask, Hand over, Add a person

- Leave guards (2.5). At large text, no autofocus (3.8).
- Network failure copy: ask and hand over "Couldn't send. Check your connection and try again."; add a person as in 3.3. Other errors: the server's sentence. All get `accessibilityLiveRegion="polite"`.
- Add a person: "What you call them (optional)", placeholder "Dad"; "Note (optional)", placeholder "Born in Ohio. Loved to bake." After adding, it opens a fresh Write screen with them chosen, as today; an unfinished story stays in the list.
- Everything else, including the wording of what is and isn't sent, is unchanged.

### 3.8 Large text and VoiceOver

- `useStacked()` true (scale above 1.35):
  - no autofocus on any of these screens. Autofocus is what scrolled "Adding to" (`large-text/06`) and "Hand over..." (`large-text/20`) out of view.
  - the audience sentence moves from the footer to the end of the scroll content, so the footer is only the problem line and Save. If Save is tapped it is still one screen away, and the picker repeats the rule for connections.
  - row buttons stack using the existing `Row stack`.
- Otherwise autofocus as today: about someone, told by someone else, memory. Never when a draft was restored.
- VoiceOver order equals screen order; footer last. Chips: button, `selected`, label is the name; hint for the first unselected: "Adds them to this story". Selecting announces nothing extra. Restored and problem lines are polite live regions; "Kept on this phone" is **not** (it would talk over dictation).
- After the picker closes, move VoiceOver focus to the chosen chip (`AccessibilityInfo.sendAccessibilityEvent(ref, 'focus')`; `setAccessibilityFocus` is deprecated in RN 0.88).
- All colours come from existing tokens; dark mode needs nothing new.

---

## 4. Data and API

### 4.1 Migration: `supabase/migrations/20261225010100_save_once.sql`

Built in wave 1, batch 1A, as `20261225010100_save_once.sql`. Server first, then client: old calls without the new argument keep working.

Sources of the bodies below (last definitions): `api.create_story` 20261126010000, `api.add_memory` 20261212050300. **`spec-photos.md` replaces the same two functions** (`20261225020000_photos.sql`, adding `p_photos`), and its `drop function` lines name the old signatures. Built after this one, as numbered, it must drop the signatures made here and create one version with both `p_key` and `p_photos`, keep the `app.saved_before` call and the `save_key` insert, and give `app.saved_before` the photos too (compare them, and pass them to `edit_story`). Two signatures side by side would make calls ambiguous and undo the retry safety.

```sql
-- Trying Save again never makes a second story (US-OFFLINE-06). The app sends
-- the same random key with every try of one draft; the key is looked up only
-- among the caller's own stories. Who can see or change a story is unchanged.
alter table app.stories add column save_key uuid;
create unique index stories_save_key on app.stories (created_by, save_key) where save_key is not null;

-- The caller's story already saved with this key, or null. If the words were
-- changed between tries, the change is saved as an ordinary edit, with every
-- check api.edit_story makes.
create function app.saved_before(
  p_actor uuid, p_key uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if p_key is null then return null; end if;
  -- One try at a time per key, so two at once can't both insert.
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text || p_key::text, 0));
  select id into sid from app.stories where created_by = p_actor and save_key = p_key;
  if sid is null then return null; end if;
  -- Same words as the caller's own last save, or as now: nothing to do. (Their
  -- own last, so a repeat never undoes an edit someone else made since, and
  -- going back to earlier words is still saved.)
  if exists (
    select 1 from app.story_versions v
    where v.story_id = sid and v.kind = 'content'
      and v.id in (
        (app.latest_content(sid)).id,
        (select m.id from app.story_versions m
         where m.story_id = sid and m.kind = 'content' and m.editor_id = p_actor
         order by m.number desc limit 1)
      )
      and v.teller_profile_id = p_teller and v.title = app.clean(p_title)
      and v.body = app.clean(p_body) and v.occurred is not distinct from p_occurred
  ) then return sid; end if;
  perform api.edit_story(sid, p_teller, p_title, p_body, p_occurred);
  return sid;
end $$;

-- As 20261126010000, plus p_key. Dropped first: a second signature would make
-- calls with four named arguments ambiguous.
drop function api.create_story(uuid, text, text, jsonb);
create function api.create_story(p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_key uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  sid uuid := app.saved_before(me, p_key, p_teller, p_title, p_body, p_occurred);
  others uuid[];
begin
  if sid is not null then return sid; end if;
  others := app.validate_draft(me, p_teller, p_title, p_body, p_occurred);
  insert into app.stories (created_by, occurred_sort, save_key)
  values (me, app.occurred_sort(p_occurred), p_key) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred);
  perform app.set_story_people(sid, p_teller, others);
  perform app.audit(me, 'story.created', null, sid);
  return sid;
end $$;

-- As 20261212050300, plus p_key.
drop function api.add_memory(uuid, uuid, text, text, jsonb);
create function api.add_memory(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_key uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  root app.stories;
  sid uuid := app.saved_before(me, p_key, p_teller, p_title, p_body, p_occurred);
begin
  if sid is not null then return sid; end if;
  -- ... the existing body from "if app.story_access(me, p_story) is null" to the end,
  -- unchanged except this insert:
  --   insert into app.stories (created_by, occurred_sort, reply_to, is_memory, save_key)
  --   values (me, app.occurred_sort(p_occurred), root.id, true, p_key) returning id into sid;
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.finish_account_closures() to service_role;
revoke execute on function api.create_story(uuid, text, text, jsonb, uuid),
  api.add_memory(uuid, uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function api.create_story(uuid, text, text, jsonb, uuid),
  api.add_memory(uuid, uuid, text, text, jsonb, uuid) to authenticated;
```

Notes for the builder:
- Existing rows keep `save_key` null. No backfill. Reversible: drop the two functions, the helper and the column, and recreate the old signatures.
- `save_key` is not returned by any `api.*` function; don't add it to `app.story_json`.
- A deleted story with the same words returns its id (the app shows the deleted state). With changed words, `edit_story` refuses with "Restore this story before editing it." and the draft stays. If the story was permanently deleted, the key is gone and Save makes a new story, which is what the writer asked for.
- Account closure sets `created_by` to null; the key then matches nobody.
- `e2e/supabase/migrations` is a git-ignored copy that `e2e/scripts/db.sh` refreshes; never edit it.

### 4.2 Client contract

`StoryDraft` gains `saveKey?: string`; `supabase.ts` sends `p_key: d.saveKey ?? null` for `create_story` and `add_memory`. `editStory` unchanged.

**`src/domain/mentions.ts` must change too (REL-2).** `serialize` looks names up by text alone, so two people shown as "@Mom" both become the first. `openBody` round-trips the usual case (run: "@[Mom](A) called @[Mom](B)" is safe), but the plain "@" view, which memories always use, is not. When a display belongs to more than one id, `deserialize` returns one entry per occurrence, in order, and `serialize` gives the k-th occurrence of that display to the k-th entry (extra ones to the last). Entries whose text is gone are dropped before serialising. Test: equal displays, A-B-A order, delete and pick again, load and save unchanged for edits and memories.

New `src/domain/people.ts`, pure. The tested source is `docs/design/round-5/writing/people.ts`; copy it and change the import to `./mentions`:

- `AboutPerson = { profileId; display; names?: string[]; mine?: string; tailName?: string }`. `display` is what the writer calls them (label, else name; full name when someone else tells it, as `pickProfile` does now). `names` = [label, full name], set only when chosen in this session, not by `openBody`, so opening and saving an old story never adds links. Work out `display` and `names` when composing, from the current teller, not when the chip is tapped: switching the teller from "Me" to Grandma must turn "Dad" into "Walter Rivera".
- `mine` = the label, only when the writer is the teller. It also links "my dad" in any case, keeping the words as spoken, so dictated stories don't all end in "About Dad." Without "my" the match stays case-sensitive: "I will" must never become Will, nor "her dad" become Dad.
- `tailName` = the ordinary name, set after `openBody` for people found in the main text (whose `display` may be "dad" or "my girl"), used if their word is later deleted and the last line is added.
- `composeBody(plain, mentions, about)`: trims; empty text gives `''`; serialises existing "@" mentions, and "@Dad" typed out in full by hand when Dad is chosen; for each person not yet linked, longest name first, links the first whole-word match outside existing tokens; anyone left goes in a final paragraph `About @[Dad](p:…), @[Grandma](p:…) and @[Uncle Ray](p:…).`
- `openBody(body)`: the reverse, with the guarantee `composeBody(openBody(body)) === body`, falling back to today's "@" view when a simpler one wouldn't round-trip. One exception, the same as today: a saved story with a plain, unlinked "@Dad" beside a linked one gets both linked.
- `composeBody` uses regular-expression lookbehind, new to this codebase; run one jest case's worth on a phone in Expo Go (Hermes) before building on it.

Pass every `display` and `name` through `sanitizeDisplay` first. Leave the teller out of `about` when composing, but keep their chip choice, so switching the teller back restores it. The word limit is checked on the composed text, as the server does.

Known and accepted: someone called "June" can be linked to "in June". It is only ever someone the writer chose, the result is visible, and the story's people are right either way.

### 4.3 Privacy check

Who can read: unchanged. The same mentions reach the server, from a clearer choice. A chip is needed for someone to be in a new story; a name that is only typed never adds anyone. Opened from a person's page, that person is already chosen, as today, and visibly so. `save_key` gives no new way to learn or change anything: it is scoped to `created_by = me`, and changes go through `api.edit_story`.

---

## 5. Files

New: `src/drafts/store.ts`, `src/drafts/useDraft.ts`, `src/drafts/newKey.ts`, `src/domain/people.ts`, `src/ui/PersonPicker.tsx`, `src/ui/useLeaveGuard.ts`, `src/ui/addPerson.ts`, `src/ui/DraftList.tsx`, `src/auth/useSignOut.ts`, the migration, `supabase/tests/database/save_once.test.sql`, `e2e/flows/drafts.yaml`.

Changed: `src/ui/StoryComposer.tsx`, `src/ui/OccurredPicker.tsx`, `src/ui/components.tsx` (`ActionFooter`, `Screen` padding, `Button` font cap, `Chip` `testID`), `src/app/(tabs)/create.tsx`, `src/app/(tabs)/you.tsx`, `src/app/(auth)/welcome.tsx`, `src/app/_layout.tsx`, `src/app/story/[id]/edit.tsx`, `src/app/story/[id]/memory.tsx`, `src/app/ask/[id].tsx`, `src/app/person/[id]/give.tsx`, `src/app/person/new.tsx`, `src/auth/SessionProvider.tsx`, `src/domain/mentions.ts` (insert a name without "@"), `src/api/contract.ts`, `src/api/supabase.ts`, `src/domain/draft.ts`, flows and docs below.

No new dependencies.

Suggested PRs, each shippable: (1) migration + `saveKey` + timeouts; (2) footer, order, people chips and picker; (3) drafts, guards, sign-out; (4) edit conflict, sheets' copy.

---

## 6. Tests

### Catalogue changes (`docs/user-stories.md`) first, or `trace.sh` fails

- New **US-OFFLINE-06 Trying Save again never makes two stories**: given a save whose answer was lost, when I save the same draft again, then there is one story; if I changed the words in between, the story has my latest words and one more version.
- US-OFFLINE-02, US-OFFLINE-05, US-A11Y-05, US-GHOST-05: status Built, with the behaviour above. US-OFFLINE-02: "removed on sign-out, *and once the account has been erased*".
- US-COMPOSE-05: "type, pick one person, save". US-MENTION-01: add that "@" is optional.
- Then `./e2e/scripts/trace.sh --write`.

### pgTAP `save_once.test.sql` (US-OFFLINE-06)

1. same key, same words, twice: same id, one story, one version, one `story.created` audit row.
2. same key, new words: same id, two versions, latest words current.
3. key repeated with the first words after a co-owner edited: same id, their edit still current. Words A, then B, then A again, all with one key: A is current.
4. another account using the same key gets its own story and learns nothing.
5. same for `add_memory`: one memory; its people are still the original's.
6. no key, twice: two stories. Exactly one `create_story` and one `add_memory` exist in schema `api`. Four-argument call still works.
7. a repeat after losing the role on the only mentioned person, words changed: refused by `edit_story`'s own checks.
8. `anon` can't execute either function; `authenticated` can't execute `app.saved_before`.
Existing database tests must pass unchanged.

### tests/e2e

- `composing.e2e.ts`: "US-OFFLINE-06: saving the same draft twice, one after the other and at the same time (`Promise.all`), makes one story"; "US-OFFLINE-06: words changed before trying again end up in the one story"; "US-A11Y-05: a story with no name in it, saved with someone chosen, reads 'About Dad.' and is on Dad's page" (build the body with `composeBody`).
- `memories.e2e.ts`: "US-OFFLINE-06: adding the same memory twice adds one".

### jest

- `domain/people.test.ts`: the cases in `r5/writing/t.ts`, plus every body in `supabase/seed.sql` round-trips.
- `drafts/store.test.ts` (US-OFFLINE-02): round trip; per account; `begin` removes others'; `put` after `wipe` writes nothing; late write after `remove` doesn't resurrect; damaged JSON is skipped; changes every 100 ms for 5 s are written at least twice.
- `StoryComposer.test.tsx`: US-A11Y-05 tap a chip, type without "@", body is linked; name absent gives the About line; US-COMPOSE-02 Save with nobody chosen opens the picker and doesn't submit, and choosing doesn't submit; US-COMPOSE-05 footer Save exists outside the scroll view, Done and Save on the bar for all four fields; two presses in one frame submit once; US-OFFLINE-01 network failure keeps text and shows the sentence; US-A11Y-01 with `fontScale` 3 no `autoFocus` and the audience is in the scroll content; `selection` undefined after plain typing.
- `CreateDrafts.test.tsx` (US-OFFLINE-02): restores after remount; a link about someone else starts fresh and lists the old one; "Start a new one" loses nothing; save removes the draft; failed save doesn't.
- `EditStory.test.tsx` (US-OFFLINE-05): every branch of 3.2; a background refetch doesn't move `baseVersionId`; unchanged Save closes; a chip taken off stays and can be put back.
- `LeaveGuard.test.tsx`: table 2.5. `SignOut.test.tsx` (US-AUTH-03, US-SELF-07): drafts go only after `signOut` resolves, offline included, and stay if the phone couldn't remove the session; nothing is written in between; drafts survive closing and "Keep my account", and `sweep` deletes them after the date; the source scan. `supabase.ts` tests (wave 1): `signOut` with an expired session and no network resolves within 6 s, removes the stored key and reports null; a call whose token refresh hangs still fails as `network` at 20 s (fake timers).
- Update: `StoryComposer.test.tsx` (teller chips need "Change" first; "@" list is in the keyboard bar; "About:" is gone), `AddMemory.test.tsx` (new alert copy), `CreatePrompt.test.tsx` (body starts `''`, Dad's chip selected; mock `useMeOrThrow`), `MemoryFixes`, `polish`, `largeText`. Composer tests now need the `react-native-safe-area-context` mock.

### Maestro

- `common/dismiss_composer_keyboard.yaml` becomes: tap `composer-keyboard-done`, wait for animation. Every composer flow gets simpler and no longer depends on where the title is.
- `common/focus.yaml`: add an optional `DIR` (default `DOWN`). Title now sits below the story: flows that fill title then story must fill story first (`main`, `tour`, `after-save`, `invite`, `screens`).
- Remove the waits for "Mention at least one other person with @ to post." and the `eraseText: 20` before the story. Replace `visible: "About:"` with `id: "about-selected-0"`. In `invite.yaml`, tap "Someone else" on the keyboard bar, wait for `mention-connections-label` in the picker, then tap Priya's row. `modal-cancel.yaml` sends without a note, so its flow is unchanged.
- `scrollUntilVisible submit-story` steps still pass; the button is always on screen.
- New `drafts.yaml` (US-OFFLINE-02, US-A11Y-05): Write, tap chip Dad, type without "@", wait 1 s, `stopApp`, reopen **without** `clearState`, open Write, see `draft-restored` and the text, Save, see "Saved to Dad's stories."; start another, sign out, see the warning, sign in, Write is empty.
- `memory-sheet.yaml`: add: type, Cancel, "Keep for later", open again, text is there, Cancel, "Delete it".
- Screens pack: add `51-draft-restored`, `52-draft-list`, `53-person-picker`, `54-save-offline` (skip 54 if the run can't cut the network), and check 06, 20, 26, 27 at large text.

### By hand on a real iPhone before release

Dictate three sentences with the keyboard microphone into Write and the memory sheet, letting autosave run: dictation must not stop. Kill the app within a second of speaking. Turn on airplane mode, Save, turn it off, Save: one story. Repeat at the largest text size and with VoiceOver.

---

## 7. Docs to update

`docs/decisions.md`, new entry under the build date: D1 to D6, the wipe table, "drafts are on the device only, unencrypted by the app, excluded from backup", and the 20 s limit. `docs/permissions.md`: no change.

## 8. Left out on purpose

- Sending automatically when signal returns (D4), and drafts on a second phone (would put unfinished words on the server).
- Recording and transcription (US-MEDIA-05/06), photos, seasons and ages in dates.
- Suggesting people while typing (US-MENTION-07). The picker's "In your story" covers most of it without interrupting.
- Showing "their version" side by side on an edit conflict; History has it.
- Storing people separately from the text. Cleaner in theory, but it would mean re-creating validation, restore, history, removal count and memory rules, all security-critical, to avoid one honest line of text.
- Changing the server's own "with @" sentence: the app can't reach it any more.
- Reminders, badges or ages on unfinished stories.
- Opening the app with no signal at all stops at "Can't load your account" with Try again (REL-5 fixes the wrong sign-in screen, not this) (`_layout.tsx`). Drafts are safe behind it but can't be reached until there is signal. Fixing that needs a cached account and belongs with US-OFFLINE-04.

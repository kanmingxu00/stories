# Spec: reading surfaces (story page, person page, feed card, Home, You)

> **Build order and shared rules: `docs/design/round-5/plan.md`.** Where this file and the plan differ, the plan wins. Reconciled with the other round-5 specs and the confirmed bugs.

Written against main 652007d. All names are the fictional Rivera family. Not built; nothing in the repo was changed. Reviewed against the code and the local database; section 14 lists what that review checked and changed.

## 1. The design in one paragraph

A story page becomes: who told it, its title, one line saying who can see it, the words, the people, "Add your memory", the memories. Nothing else. **Share** and **More** sit in the top bar. Share opens a sheet that names who can see the story and lets the teller's side add someone. More opens the standard iOS menu with Edit story, History and Delete story. A reader has neither: they get the story, who shared it, and one quiet way to remove it from their list. A person page becomes the person, one main action, two quiet ones, and their stories; everything administrative moves to **Settings**, a pushed screen. The long audience paragraph above every list goes away. In its place each card carries one short, specific, true line: "You and Sam can see this."

Where each thing goes:

| Today | New place | Taps from the page |
|---|---|---|
| Story: who can see it (paragraph) | One line under the title; full list in the share sheet | 0 / 1 |
| Story: share by email, invite link, cancel link, remove a reader | Share sheet | 1 to reach it |
| Story: Edit, History, Delete | More menu | 1 to reach it |
| Story, reader: Remove from my stories | Stays on the page, last thing, now asks first | 0 |
| Story: Keep off my page, Add your memory | Stay on the page | 0 |
| Person: Write about / Write down / Make a book | Stay on the page | 0 |
| Person: Hand over, pending offer, what you call them, who looks after, name and note, remembered | Settings screen | 1 to reach it |
| You: Make a book per person | That person's page (the row opens it) | 1 to reach it |
| Home: search field | Round search button beside the title, plus the Search tab | 0 |

## 2. The audience line (used on story page, cards, memories, Search)

### 2.1 Rules

The server returns `seenBy` (section 8). The client turns it into one sentence. Add to `src/domain/audience.ts`, which already has `list`; this function was run against all the cases below:

```ts
export type SeenBy = {
  /** helpsYou: also looks after the viewer's own page, which `pages` leaves out. */
  people: { name: string; pages: string[]; helpsYou: boolean; readOnly: boolean }[];
  others: { name: string; kind: 'listed' | 'shared' | 'person' | 'page' }[];
};

export function audienceLine(seenBy: SeenBy | null | undefined): string {
  if (!seenBy) return "The people in it, whoever looks after them, and anyone it's shared with can see this.";
  const known = seenBy.others.filter((o) => o.kind === 'person' || o.kind === 'shared');
  const pages = seenBy.others.filter((o) => o.kind === 'page');
  // Someone whose page the viewer can't open may have helpers the viewer can't be told about.
  const mayHaveHelpers = seenBy.others.some((o) => o.kind !== 'page');
  const all = ['You', ...[...seenBy.people, ...known].map((p) => (p.name === 'Someone' ? 'someone' : p.name))];
  const names = [...new Set(all)];
  // Two people can share a name (two Sams, or two "Someone"s): never let that hide one of them (G1.2).
  const sameName = names.length < all.length;
  if (names.length > 3 || sameName || (pages.length > 0 && mayHaveHelpers)) {
    return `${names.slice(0, 3).join(', ')} and others can see this.`;
  }
  const upTo = names.join(', ');
  if (pages.length === 1 && pages[0].name !== 'Someone') return `${upTo} and whoever looks after ${pages[0].name}'s page can see this.`;
  if (pages.length > 0) return `${upTo} and whoever looks after the other people in it can see this.`;
  if (mayHaveHelpers) return `${upTo} and anyone helping them can see this.`;
  return names.length === 1 ? 'Only you can see this.' : `${list(names)} can see this.`;
}
```

`SeenBy` lives in `src/api/contract.ts`; import it from there.

| Viewer and story | Line |
|---|---|
| Nobody else has access to any page in it | Only you can see this. |
| Alex, "Fishing at the lake" | You and Sam can see this. |
| Sam, the same story (he can't open Alex's page) | You, Alex and anyone helping them can see this. |
| Sam, "Saturday mornings in the kitchen" | You, Alex and whoever looks after June Rivera's page can see this. |
| Sam, "The spring the river came up" | You, Alex and whoever looks after the other people in it can see this. |
| Alex, a story about Priya (connected) | You, Priya Shah and anyone helping them can see this. |
| Alex, "Fishing at the lake", shared with Rhea | You, Sam, Rhea Shah and anyone helping them can see this. |
| More than three names, or a mix | You, Sam, Ray and others can see this. |
| Two people the viewer sees as "Sam" | You, Sam and others can see this. |
| Priya, in Alex's story about Dad and her, not connected | You, Alex Rivera and others can see this. |
| `seenBy` missing (older server) | The people in it, whoever looks after them, and anyone it's shared with can see this. |

Never a number, never "seen by" (it sounds like a read receipt). It is never narrower than the server's rule (G1.2): "anyone helping them", "whoever looks after" and "others" cover people the viewer may not be told about.

**Readers** (`access === 'reader'`) are not told the audience (decision 2026-11-26). Their line is "Shared with you" on a card and "Sam Rivera shared this with you." on the story page, or "This was shared with you." when `sharedByName` is null.

**Deleted stories** have no line.

### 2.2 What is removed

- `listAudience` and the `list-audience` text in `StoryList` (src/ui/story.tsx) and `StoryResults` (people.tsx).
- `cardAudience` (VoiceOver now reads the same line as the screen).
- `memoryAudienceForList` under "Memories": each memory card carries its own line instead. `memoryAudience` stays in the composer.
- `shareHint` (its rule moves into the share sheet, section 4, item 4).
- `memoryAudienceWithoutOriginal`: the share sheet's rows say it from the server's list instead. Its two sentences and their tests (FN-R4-01) go; keep one ShareSheet test for a memory whose original is erased.
- Keep `audienceSentence`: the composer and edit screen still use it, and they are outside this spec.

## 3. Story page (`src/app/story/[id]/index.tsx`)

### 3.1 Top bar

Set from `StoryScreen` with one `<Stack.Screen options={{ headerRight }} />` for every state (see "Clear them explicitly" below). New component `src/ui/HeaderActions.tsx`: a row of text buttons (17 pt, accent colour, min 44 x 44, `space.lg` apart, `maxFontSizeMultiplier={1.5}`, `accessibilityShowsLargeContentViewer` and `accessibilityLargeContentTitle` set to the label), styled like `CancelButton` in `src/ui/modal.tsx`. Words, not icons.

- **Share** (`testID="story-share"`, label "Share this story"): only when `story.canShare`.
- **More** (`testID="story-more"`, label "More for this story"): on a live story, for co-owners (`access === 'coowner'`).
- **A reader** has no header buttons: they can't share, and a menu holding one item is a detour.
- Deleted story: no header buttons. The deleted view changes only as section 3.5 says.
- **Clear them explicitly.** expo-router's `Stack.Screen` only calls `setOptions`; it does not undo it on unmount (`expo-router/build/views/Screen.js`). After Delete, `LiveStoryView` unmounts and Share and More would stay on a deleted story. So `StoryScreen` renders one `Stack.Screen` for every state, with `headerRight: undefined` while loading, on errors, for a deleted story and for a reader.

### 3.2 Content, top to bottom

1. `SavedNote` or `MemorySavedNote`, exactly as today.
2. `MemoryOf`, on a memory, as today.
3. **Teller row** (`testID="story-teller"`): Avatar 40, then two lines.
   - Line 1, `ui` weight 700: "Told by Dad" / "Told by you".
   - Line 2, `caption` muted: parts joined with " · ": "written down by you" (from `writtenDownBy`) and the date ("Apr 1964"). First letter capitalised: "Written down by you · Apr 1964". No line 2 if both are missing. Do not show "no date yet" here.
   - Tapping opens the teller's page, only when `canOpen` (your own included; hint "Opens their page" / "Opens your page"). Otherwise it is plain text: a name that opens a request form when touched by accident is a surprise. Asking stays behind the chip that says so (item 7).
   - Replaces `StoryMeta`. Delete `StoryMeta` and move its test to the new `StoryTeller` component in src/ui/story.tsx.
4. **Title**, `display`, header role. Omitted if empty.
5. **Audience line** (`testID="story-audience"`), `ui`, min height 44, `space.xs` above the body.
   - Co-owner: accent colour, a button that opens the share sheet. Label: the line itself; hint "Shows everyone who can see it".
   - Reader: muted plain text, not a button.
6. **Body**: `MentionText` with a new `variant` prop, passing `reading`. New type in theme.ts: `reading: { fontFamily: serif, fontSize: 19, lineHeight: 30 }`, and `maxFontScale.reading = 2.8` (about 53 pt, the same ceiling as body text). Cards keep `body`. Inner mention `Text` uses the same variant.
7. **People**: the existing chips, without the teller when the teller row opens their page or the teller is you. A teller whose page you can't open keeps the "Ask about Walter Rivera" chip, the only way to ask. "You" stays plain text. Omit the row if empty.
8. **On your page** (only when I am in it and not its teller; same condition as today): keep `testID="keep-off-my-page"`, `keep-off-page` and `show-on-my-page`. No card: a hairline (`t.border`) above, then
   - on the page: text "This story is on your page. You can keep it off for everyone who views your page. It stays everywhere else." then secondary small button "Keep off my page";
   - kept off: "This story is off your page, for you and anyone who views it. It stays everywhere else." then "Show on my page".
   Text comes before the button, so VoiceOver hears the consequence first. This reverses the button-first order the jest test pins today; that order is not in decisions.md. It stays above "Add your memory" and never sits next to Delete.
   **For a reader (NEW-8)**, under the people row: a ghost small button **Is one of these people you?** (`is-this-you`), when the story has someone the reader can't open other than a writer who told it as themselves. One such person: opens `/ask/[id]?kind=claim`. Several: `showMenu` with their names and "None of these". On `/ask/[id]` nothing is preselected unless `kind` was given, Send stays disabled until one is chosen, and the question reads "What are you asking?" with "This is me" / "Let me help look after them". The chip "Ask about June Rivera" stays (2026-11-26: anyone who can see a person may ask). The server sends no "already belongs to someone" flag: that would say who has an account (US-PRIVACY-03); its refusal sentence is shown instead.
9. **Add your memory** (primary, `testID="add-memory"`), same condition as today.
10. **Memories** (not on a memory): header "Memories", then the cards. Each card ends with its audience line in `caption` muted; readers' own rule applies (`access`).
11. **Provenance**, `caption` muted, last on the page. The string is unchanged: "Added Dec 15, 2026 by you · Last edited Dec 15, 2026 by Sam".
12. **Remove from my stories**, readers only (`testID="leave-story"`, ghost small button). Section 3.3.

Gone from the page: `ReaderNote`, `SharingCard`, `CoownerControls`, the `story-actions` row.

### 3.3 More menu

`ActionSheetIOS.showActionSheetWithOptions` from react-native. No dependency, native VoiceOver, follows dark mode by itself (app.json is `automatic`; leave `userInterfaceStyle` out). Pass `tintColor: t.accent` so the items aren't system blue; destructive ones stay red. Do not pass `anchor`: that turns it into a popover without a Cancel row. New helper `src/ui/menu.ts`: `showMenu(items: { label: string; destructive?: boolean; onPress: () => void }[], tintColor)`, which appends "Cancel", passes `cancelButtonIndex` and `destructiveButtonIndex`, and maps the index back. It ignores a second call within 600 ms: React Native would stack a second sheet on the first after a double tap.

| Viewer | Items in order |
|---|---|
| Can change it (`canChangeStory`) | Edit story · History · Delete story (destructive) · Cancel |
| Co-owner who can't change it (someone else's memory) | History · Cancel |

- **Edit story** and **History** go to the existing routes. History has no number in the label.
- **Delete story** shows the existing alert with `deleteWarning` and the buttons "Cancel" / "Delete story".
- **Remove from my stories** (on the page, not in the menu: leaving must take no more steps than it has to, G3.7) now asks first, because a reader cannot undo it alone. Alert title "Remove this story?", body "You won't be able to open it again unless someone shares it with you again.", buttons "Cancel" / "Remove" (destructive). Then `unshareStory` with my own profile and `router.back()`. If the reader reached it only by looking after someone else, the server's own refusal is shown, as today.

### 3.4 States

- Loading, not found and network errors: unchanged (`ActivityIndicator`, `CantOpen` with Try again). No header buttons until the story has loaded.
- Offline with a cached story: it stays readable. Actions fail with the existing message "Can't reach the server. Check your connection."
- Memories fail to load: existing `LoadError`.

### 3.5 Deleted story: permanent delete (SEC-6, SEC-7)

The server says which case it is (`purgeBlocked`, `purgeWaits`, `erasesAt`, `erasesByMe`).

| Case | Screen |
|---|---|
| Can erase, nobody else looks after anyone in it | "Delete permanently", alert body: today's `purgeWarning` |
| Can erase, someone else does | "Delete permanently", alert body `purgeWaitWarning`: "It will be erased in 30 days, on January 24, 2027, for everyone in Stories. Whoever else looks after someone in it will be told, and can read it in History until then. Only you can stop it." |
| Waiting, started by me | "This story will be erased on January 24, 2027." and a secondary button "Keep this story" (`cancel-purge`), which goes back to the plain deleted view. "Restore" also works and stops it |
| Waiting, started by someone else | "Sam is erasing this story on January 24, 2027. Until then you can read it in History." No Restore, no button that would seem to stop it |
| `purgeBlocked: 'people'` | today's sentence about three or more people |
| `purgeBlocked: 'remembered'` | "This story is about someone who has died, so one person can't erase it. It stays deleted." |

The other side is told once, in "Waiting for you": "Sam is erasing "Fishing at the lake" on January 24, 2027." with "Read it in History" and "OK" (dismisses it). Untitled: "a story about Dad".

History (SEC-5): versions made before someone was in the story aren't sent to them. Numbers may have gaps, nothing says how many are missing, and the count is never shown.

## 4. Share sheet (new route `src/app/story/[id]/share.tsx`)

*(Built 2026-12-25. Two additions since: while the list of readers loads it says "Checking who else it's shared with…", and readers already known are named meanwhile, so it never looks as if there were none.)*

Register in `_layout.tsx`: `<Stack.Screen name="story/[id]/share" options={modalOptions('', 'Done')} />`. `modalOptions` and `CancelButton` gain a second argument, the word to show (default "Cancel"). The testID stays `modal-cancel`. Nothing here needs saving, so the word is "Done".

Top to bottom:

1. Title (Screen title): **Who can see this**. Subtitle: the story's title, omitted if empty.
2. **The people in it, and whoever looks after them** (SectionHeader), then one line, muted: "They can read it, change it and delete it." For a memory: "They can read it. Only whoever told it, and anyone who looks after their page, can change or delete it." *(Corrected 2026-12-26: a helper of the teller's page can too.)*
   Rows, each `accessible` as one element, name in `ui` weight 600 with a `caption` muted reason below:
   - "You"
   - each `seenBy.people` with `readOnly: false`: "Sam" / "Looks after Dad's page" (several: "Looks after Dad's page and Grandma's page"). With `helpsYou`, "your page" comes first: "Looks after your page and Dad's page" 
   - each `others` of kind `person`: "Priya Shah" / "In this story"
   - each `others` of kind `page`: "June Rivera, if they use Stories, and whoever looks after their page", no reason line. It says the person may be reading without saying whether they have an account. Name "Someone": "Someone else in it, and whoever looks after their page"
   - `listed` adds no row
   - people with `readOnly: true` add no row here; section 3 covers them
   - if any `listed` or `person`: closing line, muted: "Anyone who helps look after their pages can see it too."
3. **Also shared with** (only when `useStoryAudience` returns someone): "They can read it, but not change or delete it. So can anyone who helps look after their page." Then name + "Remove" (secondary small, label "Remove Rhea"), as today, no confirmation.
4. **Share with someone** (only when `canShare && !isMemory`):
   - "Send a link to one person. They can read this story once they've signed up or signed in."
   - Directly under it, muted, covering both ways of sharing: "They, and anyone who helps look after their page, can read it. They can't change or delete it." Do not drop the helpers: sharing must name the whole new reach *before* the tap (G1.5), and section 3 isn't on screen until someone has been added.
   - Primary button **Send a link** (`testID="invite-link"`): the existing `createStoryInviteWithCode` and iOS share sheet, same message.
   - Existing open links ("Link made today, works until Jan 14, 2027" + "Cancel link") and "Joined with a link: Priya", unchanged.
   - Heading (`heading`): "Or use their Stories email". The existing Field (`share-email`), label "Their Stories email", no hint; button "Share" (`share-story`) and Return behave as today.
   The link goes first because it works for people with and without an account; the email only works for people who have one.
5. If `!canShare` and it is a co-owner's normal story: muted "Only whoever looks after Dad's page can share this with more people." (the teller's name). For a memory: "A memory can't be shared further."

Move `SharingCard`'s logic here. `InviteLinks` keeps its data code; drop its caption (now the first sentence of section 4) and rename its button from "Invite with a link" to "Send a link".

States:
- Loading the story: spinner. `CantOpen` if it can't be opened.
- `useStoryAudience` fails: today's sentence "Couldn't load who else it's shared with." with Try again, in place of section 3.
- `useStoryInvites(id, story.canShare)` fails: `<LoadError what="links" />`. Today this fails silently.
- `seenBy` missing: the fallback line from 2.1 replaces the rows.
- Reader opens the route by link: title, then `readerNote(sharedByName)`, nothing else.
- Deleted story: "This story has been deleted." and nothing else.

## 5. Person page (`src/app/person/[id]/index.tsx`)

### 5.1 Structure

Top bar right: **Settings** (`testID="person-settings"`, label "Settings for Dad's page", or "Settings for your page"), same `HeaderActions`. Shown to everyone who can open the page.

1. `ArrivalNote`, as today.
2. Header: avatar, name, full name, remembered line, note, as today. Then the "Looked after by you and Sam" line (`profile-roles`), accent, which now opens Settings. Hint: "Opens settings for this page". Remove `accessOpen` and the inline card.
3. **Notice** (`testID="page-notice"`), owner only, one accent line that opens Settings. First that applies:
   - pending claim offer: "Offered to Dad. Waiting for an answer."
   - pending owner offer: "You asked someone to look after Dad. Waiting for an answer."
   - `lastOfferAnswer`: the existing `refusedLine`.
   - `lastHelperAnswer`: the existing `refusedLine`. On your own page pass "your page", not the heading, or it reads "helping look after You" (true today too; fix it in `AccessCard` as well).
4. Actions (`profile-actions`):
   - **Write a story about Dad**: primary, full width. Not on your own page.
   - Below, one `Row stack` of two secondary small buttons, each `flex: 1`, equal height: **Write down a story Dad told** (ghost pages only, wording unchanged; it may wrap to two centred lines inside its half) and **Make a book** (`make-book`, always; full width when alone). Never natural-width pills that wrap one per line (VIS-7). "A story Dad told" was considered and rejected: it reads like a link to a story.
   This is the "one action row" of the 2026-12-12 decision under one main button.
5. Stories header with "Sort and filter", options, summary, list: unchanged, minus the audience paragraph.
6. Nothing below the list except its end line.

### 5.2 Page settings (new route `src/app/person/[id]/settings.tsx`, pushed, not modal)

Register `person/[id]/settings` with `title: ''`. The screen draws its own title, "Settings for Dad's page" / "Settings for your page", because a native title neither grows with Dynamic Type nor wraps (G2.3). Pushed because it opens the hand-over sheet. Top to bottom:

1. **What you call them** (not on your own page): Field, hint "Only you see this." When the text differs from the saved label, a small primary "Save" appears below. This replaces saving on blur, which can lose text when leaving the screen. Return also saves. **Leaving with unsaved text** here or in Name and note asks first, with `usePreventRemove` as `story/[id]/memory.tsx` does: "Leave without saving?" / "What you typed won't be kept." / "Stay" / "Leave". If the writing spec's `useLeaveGuard` has landed, use that. A half-typed helper email does not ask. Clear the guard before `dismissTo` in item 3.
   Next, the home-quiet choice of `spec-returning.md` section 3 (built: "Don't bring up Dad on Home").
2. **Name and note**: `DetailsEditor`; its closed button reads "Edit name and note". "Change photo" / "Remove photo" sit above that button, outside the editor, and only when the page has a photo; adding the first one is on the person's page. *(Corrected 2026-12-26: they are their own section, not inside the editor.)*
3. **Who looks after this page**: `WhoLooksAfter` in `src/ui/PageSettings.tsx` (this spec calls it `AccessCard`), same copy and testIDs. *(Corrected 2026-12-26: "Hand over" isn't offered for a helper on your own page, because the server always refuses it, US-SELF-08.)* After stepping down: `router.dismissTo('/people')` instead of `router.back()`, since the page behind is no longer theirs. (Run with expo-router's test renderer: from `/person/1/settings` it leaves only the tabs, on `people`.)
4. **Hand over** (`HandOver`, this spec's `GiveCard`): same conditions, copy and testIDs (`give-profile`, Cancel offer).
5. **Remembered** (`RememberControl`): same condition and copy.

Move these components from index.tsx to `src/ui/PageSettings.tsx`. Loading and error states match the person page. On failure, Save shows the server's sentence under the field and keeps the text.

## 6. Feed card (`StoryCard`)

Order: teller row (as today), title, body (4 lines), **footer**.

Footer, one `caption` muted text, not separately tappable: the audience line without its full stop, plus " · Edited" if edited: "You and Sam can see this · Edited".
Readers keep "Shared with you" in accent weight 600, then "Edited" muted as today.
Deleted cards: unchanged.

VoiceOver label (`storyCardLabel`): replace `cardAudience` with the audience line. Example: "Story: Fishing at the lake. July 12, 2003, told by you. You and Sam can see this. Edited."
`MemoryCard`: append the audience line to its label too.

## 7. Home and You

### 7.1 Home header

- Title row: "Stories" (`display`) on the left, a round 44 pt search button on the right (`testID="home-search"`, label "Search people and stories", `magnifyingglass` with expo-symbols, already a dependency; `surfaceSunken` fill, `inputBorder` edge, `t.text` glyph). It does what the field did: opens Search with the field focused. The Search tab stays, with its word.
- Remove the subtitle "Memories of the people in your life." and the wide search field.
- `Screen` gains `titleAction?: ReactNode`, drawn on the title's row; the title gets `flexShrink: 1`. The button does not stack at large text.
- Everything below is unchanged: waiting banner, About you, next step, feed. The first card starts about 170 pt higher.
- Empty and error states unchanged.

### 7.2 You

1. Waiting for you: unchanged.
2. The account card: unchanged (name, email, "Your page"). "Change your name" is not in it; it goes under Account.
3. **People you look after** and **People you help look after**: SectionHeaders with the same rows as the Search tab. Move `PersonRow` and `PeopleSection` from people.tsx to `src/ui/PersonRow.tsx`. The first list leaves out yourself, as today. Each row opens that page, where Make a book is on the first screen. Remove `BookRow`.
4. **Account** (SectionHeader), in this order: "Change your name" and "Save a copy of your stories" (both wave 3), "Have a code?" (ghost, `you-have-a-code`, opens `/invite/code`; NEW-7), "Sign out" (secondary), "Close my account" (ghost).

## 8. Data and API

### 8.1 New field

`StoryBase` in contract.ts:

```ts
/** Who can read this now, as far as the viewer may know. Null for readers and deleted stories. */
seenBy?: SeenBy | null;
```

Every function that returns a story gets it, because all of them go through `app.story_json`: `get_story`, `list_stories`, `list_memories`, `search_stories`. No function gains a parameter and no access rule changes. `lookedAfterBy` stays for the edit screen.

### 8.2 Migration: part of `20261225010400_story_life.sql` (wave 1, batch 1C)

Batch 1C replaces `app.story_json` once, with `seenBy` and the changes for SEC-6, SEC-7 and SEC-8. **Shares can now belong to one account (SEC-3):** in the `people` part below, a page reached only through a share counts an account only when the share has no `account_id`, or names that account. Add `a.account_id` to `pages` and the condition `(k.share_account is null or k.share_account = pa.account_id)` to the join; the same condition is needed when deciding whether a page "may have helpers".

Run on the local seeded database inside transactions that were rolled back: every `kind`, the empty and reader cases, a connection, a connection whose account is closing, a helper of the viewer's own page, the refusal for `authenticated`, and, with the key added to `app.story_json`, a deleted story (null), a memory (its original's readers are absent), `list_stories`, `search_stories` and `list_memories`. pgTAP must cover them all.

```sql
create function app.story_seen_by(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with pages as (
    select sp.profile_id, false as shared from app.story_people sp where sp.story_id = p_story
    union all
    select a.profile_id, true from app.story_audience a
    where a.story_id = p_story
      and not exists (select 1 from app.story_people sp where sp.story_id = p_story and sp.profile_id = a.profile_id)
  ),
  c as (select body, teller_profile_id, teller_display from app.latest_content(p_story)),
  known as (
    select p.profile_id, p.shared,
           app.role_for(p_viewer, p.profile_id) is not null as can_open,
           exists (select 1 from app.accounts v where v.id = p_viewer and v.self_profile_id = p.profile_id) as mine,
           app.visible_name(p_viewer, p.profile_id, c.body,
             case when p.profile_id = c.teller_profile_id then c.teller_display end) as name
    from pages p cross join c
  ),
  -- Named accounts: only through pages the viewer can open, whose owner and
  -- helpers api.get_profile already shows them.
  people as (
    select pa.account_id, coalesce(app.account_name(pa.account_id), 'Someone') as name,
           bool_and(k.shared) as read_only,
           bool_or(k.mine) as helps_you,
           coalesce(jsonb_agg(k.name order by k.shared, k.name) filter (where not k.mine), '[]'::jsonb) as pages,
           min(pa.granted_at) as since
    from known k join app.profile_access pa on pa.profile_id = k.profile_id
    where k.can_open and pa.account_id <> p_viewer
    group by pa.account_id
  ),
  -- The one account story_json already ties to a page: a writer who told the
  -- story as themselves (createdByName with writerIsTeller). Not while closing.
  writer as (
    select a.id, a.self_profile_id
    from app.stories s join app.accounts a on a.id = s.created_by, c
    where s.id = p_story and a.self_profile_id = c.teller_profile_id and a.closing_at is null
  ),
  -- Pages the viewer can't open. 'page' never says whether anyone has an
  -- account; the other kinds repeat only what the viewer is already told.
  others as (
    select k.name, case
        when k.shared then 'shared'
        when exists (select 1 from writer w join people pe on pe.account_id = w.id where w.self_profile_id = k.profile_id)
          or exists (select 1 from people pe join app.accounts a on a.id = pe.account_id
                     where a.self_profile_id = k.profile_id and app.is_connected_self(p_viewer, k.profile_id)) then 'listed'
        when exists (select 1 from writer w where w.self_profile_id = k.profile_id)
          or app.is_connected_self(p_viewer, k.profile_id) then 'person'
        else 'page' end as kind
    from known k where not k.can_open
  )
  select case when app.story_access(p_viewer, p_story) = 'coowner' then jsonb_build_object(
    'people', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'pages', pages, 'helpsYou', helps_you, 'readOnly', read_only)
                                         order by since, name) from people), '[]'::jsonb),
    'others', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'kind', kind)
                                         order by kind, name) from others), '[]'::jsonb)
  ) end
$$;
revoke execute on function app.story_seen_by(uuid, uuid) from public, anon, authenticated;
```

Then `create or replace function app.story_json(p_viewer uuid, p_story uuid)`: **copy the last definition by filename order at build time** (today `20261213030102_authorship.sql`, line 138) and add one key:

```sql
'seenBy', case when s.is_deleted then null else app.story_seen_by(p_viewer, s.id) end,
```

End with the usual revoke on schema `app`. Forward-only, no table change, no backfill. Old clients ignore the key; the new client falls back when it is missing, so the order of release does not matter.

**The photos migration (wave 2) also replaces `app.story_json`.** It must start from batch 1C's body and keep every key. Never paste either draft's full copy over the other. A later copy that forgets `seenBy` silently brings the fallback sentence back; the pgTAP test below catches it.

What it discloses:
- Named accounts come only from pages the viewer can open, where `get_profile` already names them.
- `page` rows say nothing about whether anyone has an account (US-PRIVACY-03).
- `person` appears for a connection, whose page `list_connections` already gives, and for the writer when they told the story themselves, which `createdByName` with `writerIsTeller` already says.
- `shared` names are what `story_audience` already returns to the same viewers.
- `listed` (this page belongs to an account named in `people`) appears only in those same two cases. An earlier draft used it for any named account. That told a helper that, say, "Priya", who also looks after Dad, is the account behind the page "Priya Shah", and it still tied the page to an account shown as "Someone" while closing. Both break G1.3 and the closing rules of 2026-12-13. Such a page now comes back as `page`.
- `helpsYou` is what your own page already shows you.

Cost: one extra subquery per story, at most 50 a page. Locally about 0.17 ms per story, roughly doubling `story_json`, so under 10 ms for a full page of 50; not measured at scale.

### 8.3 Client cache

No new hooks. `seenBy` sits in the `stories` and `story` queries, which sharing, helper, hand-over and label mutations already invalidate. `useAcceptStoryInvite*` likewise.

## 9. Large text, VoiceOver, dark mode

**Large text (AX5).** Header words cap at 1.5x, so Back, Share and More fit a 375 pt width; press and hold shows them large. The teller row stacks (avatar above text) with `useStacked()`. The audience line wraps freely and is never truncated. The person-page secondary buttons stack. Share sheet rows with a button use `Row stack`. The body stops growing at about 53 pt.

**VoiceOver order, story page:** Back, Share this story, More for this story, saved note, "Told by Dad. Written down by you, April 1964" (one element, a button only when it opens a page; use `spokenOccurred`), title (heading), audience line, body, people, on-your-page text and button, Add your memory, Memories (heading), each memory, provenance, Remove from my stories (readers).
**Person page:** Back, title, Settings, name (heading), full name, remembered, note, looked after by, notice, actions, Stories (heading), Sort and filter, cards.
**Share sheet:** Done, title (heading), each section heading followed by its rows.
After the sheet closes, focus returns to the control that opened it (native behaviour; check by hand).

**Dark mode.** Only existing palette tokens. New pairs to assert at 4.5:1 or better in both schemes: `accent` on `background`, `textMuted` on `surface`; and `inputBorder` on `background` at 3:1 for the search button.

**Colour is never the only signal:** the tappable audience line has a button role, and the header Share opens the same sheet.

## 10. Tests

### pgTAP: `supabase/tests/database/story_seen_by.test.sql`
- US-AUD-07: Alex sees Sam with pages `["Dad"]`, `readOnly` false; alone, both arrays are empty.
- US-AUD-07: Sam's view of a story by Alex about Dad has Alex in `people` and Alex's page as `listed`.
- US-PRIVACY-03: an account named in `people` whose own page is only mentioned, and which the viewer isn't connected with, comes back as `page`, not `listed`.
- US-SELF-07: while the writer's account is closing, their page is `page` and nothing ties it to "Someone".
- US-AUD-07: a helper of the viewer's own page has `helpsYou` true and that page is not in `pages`.
- US-MEMORY-01: a memory lists its own people, and the original's readers-by-share are absent.
- US-PRIVACY-03: a page nobody has as their own and a page a stranger has as their own both come back as `page`, with identical keys.
- US-CONNECT-02: a connection's page is `person`; once that account is closing it is `page`.
- US-AUD-03: after sharing, `shared` appears; after unsharing it is gone.
- US-AUD-04: `seenBy` is null for a reader. US-DELETE-14: null for a deleted story.
- US-HOME-04: `list_stories`, `search_stories`, `list_memories` and `get_story` all carry the key.
- US-PRIVACY-04: `authenticated` can't call `app.story_seen_by`.

### tests/e2e: `sharing.e2e.ts`, reusing the cast of the "AUD, DELETE" block (no new sign-ups)
- `US-AUD-07: everyone named in seenBy can read the story, and everyone who can read it is named or covered`. Loop over Alex, Sam, Ray, June.
- `US-HOME-04: the feed card carries the same audience as the story`.
Then run `./e2e/scripts/trace.sh --write`.

### jest
- `audience.test.ts` US-AUD-07: every row of the table in 2.1; two people with the same name are never folded into one; no output contains a digit or "seen by".
- `story.test.tsx` US-HOME-04: replace the once-per-list tests. The card shows its line, VoiceOver reads the same line, a reader sees only "Shared with you", and no list paragraph appears.
- New `StoryPage.test.tsx`: the page has no email field, Edit, History, Delete or Cancel link (US-AUD-08); header Share only with `canShare`; menu items for both kinds of co-owner, and no header buttons for a reader or after the story is deleted while open (US-VERSION-03, US-DELETE-01, US-MEMORY-01), spying on `ActionSheetIOS.showActionSheetWithOptions`; the reader's remove asks first (US-AUD-08); order is teller, title, audience, body, on-your-page, add-memory, memories, provenance (US-A11Y-02).
- New `ShareSheet.test.tsx`: rows and reasons (US-AUD-07); the reach sentence names helpers before anyone is added (US-AUD-08); link before email (US-INVITE-01); no share controls for a memory, a non-teller or a reader (US-AUD-09); both failure states (US-OFFLINE-01).
- New `PageSettings.test.tsx`: take over the settings assertions from PersonScreen, PersonRoles, PersonAccessReturn, MemorialMarker and polish; Save appears only when changed and keeps text on failure, and leaving with unsaved text asks (US-GHOST-04); stepping down leaves for /people (US-MANAGE-04).
- `PersonScreen` / `ProfileHeader`: actions above stories, nothing below them, the notice for each state (US-CLAIM-06), the roles line opens settings (US-MANAGE-01).
- `PeopleYou`: rows open pages and there is no per-row book button (US-MANAGE-06).
- `HomeFeed`: home-search keeps its name and behaviour (US-HOME-01).
- `largeText`: replace the Edit/History row test and the TAP-R2-02 order test with the person-page pair and the teller row (US-A11Y-01).
- `KeepOffMyPage`: text before button, before add-memory, no card (US-CONSENT-03).
- `typeAndContrast`: the pairs in section 9 (US-A11Y-03).

### Maestro
Add `e2e/flows/common/story_menu.yaml` (env `ITEM`): tap `story-more`, wait, tap the text `ITEM`.

| Flow | Change |
|---|---|
| common/onboard, main, tour | wait for `id: home-search` instead of "Memories of the people in your life." |
| main, tour, after-save, modal-cancel, screens | `edit-story` becomes story_menu "Edit story"; "Delete" becomes story_menu "Delete story", then "Delete story" in the alert; `History \(n\)` becomes ".*Last edited.*" on the page (scroll down to it; it is near the end), or story_menu "History" |
| after-save, modal-cancel | wait for `id: story-more` where they waited for `edit-story`; tour asserts a reader has no `story-more` |
| tour | tap `story-share` before `share-email`; the reader's `leave-story` stays (tapping it now shows an alert); Rhea's tap on "Walter Rivera" becomes "Ask about Walter Rivera" |
| main, tour, person-actions, claim-arrival, modal-cancel, screens | tap `person-settings` before `give-profile`, `access-email` or "Cancel offer" |
| person-actions | drop "give is on the first screen"; assert it is one tap away in Settings |
| people-you | tap Dad's row on You, then `make-book` |
| invite, screens, tour | on the story page "Shared with you" becomes ".* shared this with you\." |
| screens | new shots: `55-story-share`, `56-story-menu`, `57-person-settings`; `41-invite-links` moves to the sheet; retire `18-person-bottom`; add them to the index table in `e2e/scripts/screens.sh`, which writes index.md |

New flow `reading.yaml` (US-HOME-04, US-AUD-07, US-MANAGE-06): Alex opens "Fishing at the lake", sees "You and Sam can see this.", taps it, sees "Looks after Dad's page", Done, More, History, back; opens Dad, Settings, "Who looks after this page". Changes nothing.

### By hand on a device or simulator
AX5 in light and dark on story, share sheet, person, settings and Home; the action sheet at AX5; VoiceOver through section 9; Delete's alert appearing after the menu closes; Share and More gone after deleting; the iOS share sheet opening on top of the share sheet; stepping down landing on Search with the native tab bar.

## 11. Build order (four PRs)

1. Migration, contract, `audienceLine`, cards and lists.
2. Story page, menu, share sheet.
3. Person page and settings.
4. Home header, You, screenshot pack, docs.

Each PR updates its own tests and flows. Docs: a dated entry in decisions.md (below), US-HOME-04 and US-AUD-07 statuses in user-stories.md, and `seenBy` in permissions.md.

> **Reading first.** Story and person pages show the story and the person; sharing, editing and settings sit one tap away (Share, More, Settings). Each story says who can see it in one short line built from `seenBy`, which names only people the viewer may already know about and covers the rest in words. Readers are still not told the audience. A link is offered before an email when sharing. A reader is asked before removing a story from their list.

## 12. Decisions checked

No dated decision is reversed. Readers still aren't told the audience (2026-11-26); search stays at the top of Home and the person page keeps its order of avatar, who looks after them, actions, stories (2026-12-12); links stay visible and cancellable with a confirmation (2026-12-13); "Keep off my page" stays on the story; Owner and Manager appear only in alerts. Three audit fixes that are not in decisions.md are superseded: TAP-R2-02 (Edit and History inline), TAP-R4-08 (helpers unfold under the header) and VC-R2-03 (audience once per list). VC-R2-03 objected to a repeated generic sentence; the new line differs by story.

## 13. Left out on purpose

- Bookmarks, "I remember this", read receipts, any count.
- Tapping a card's audience line: a small target inside a larger one. The story page has it.
- Names of who can see it for readers: blocked by the 2026-11-26 decision.
- Changing the composer's audience sentence, and photos: other areas. Photos (wave 3): photo 1 between the audience line and the words, the others after the words.
- A custom bottom sheet: the system menu and modal already do the job.
- A shorter "A story Dad told" label, hiding Make a book on empty pages, and a redesigned account card on You: each added risk or a rule for little gain.
- An "Edit" shortcut on just-saved stories: More is one tap.
- Joining two pages, removal requests, story audiences by circle.

## 14. What the review checked

- Ran: `story_seen_by`, alone and inside `app.story_json`, in rolled-back transactions; `audienceLine` on the table in 2.1; `router.dismissTo('/people')` from the pushed settings screen (with JS tabs, not the native tab bar).
- Read in node_modules: `ActionSheetIOS` (works in Expo Go; `anchor` and tint behaviour), `Stack.Screen` (options persist), the Large Content Viewer props (present, and typed).
- Not run: anything on a simulator, and any change to the repo's jest, pgTAP or Maestro files (none was made).

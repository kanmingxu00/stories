# Spec: Returning and Keeping

> **Build order and shared rules: `docs/design/round-5/plan.md`.** Where this file and the plan differ, the plan wins. Reconciled with the other round-5 specs and the confirmed bugs.

Base: `main` 652007d. Everything here is decided. Where another round-5 spec touches the same file, see section 10.

## 1. What we build, and why this set

| Part | Stories | Why it earns its place |
|---|---|---|
| A. One gentle card on Home: a question for this week, or a story from this month in an earlier year | US-PROMPT-01, -02, -03, -04, -05; US-RESURF-01, -02 (day and month), -03 (reading half) | Today a populated Home has one ghost link, "Write a story about Grandma". There is no reason to open the app on a quiet week and nothing to ask Dad at lunch. This is the retention feature. |
| B. "Don't bring up Grandma on Home" | US-RESURF-04 | Part A must not hurt someone who is grieving. It ships with A or A does not ship. |
| C. Save a copy: everything I can read, as one file made on the phone | US-EXPORT-01, -02, -04 (account closing only) | People will not put a parent's stories somewhere they can't get them out of. |
| D. Change your name | US-SELF-03 | A typo at sign-up is permanent today. Very small. |

Life dates (e) are **not** built. See section 9.

**Must land first for A: drafts.** Today a `/create?about=…` link replaces the composer and silently wipes a half-written story (`create.tsx`, `n: s.n + 1` changes the composer's key). `NextStep` already does this; a card with a big button every week would do it far more often. Ship Part A only after the drafts part of `spec-writing.md` (its D3). If that slips, ship this guard with A: `create.tsx` keeps the composer's `onDirtyChange` value, and a link that arrives while it is dirty does not reseed until the writer answers `You have a story you haven't saved` / `Starting a new one clears it.` / `Keep writing` (cancel, drops the link) / `Start a new one` (destructive). B, C and D don't depend on this.

**One card, never a stack.** The question and the older story share one place above the feed. The older story goes first, at most one per calendar month; once read, put away, or on show for 7 days, the question takes the place. Nothing counts, nags, expires with a warning or mentions what was not done.

No dated decision blocks this design. Three points it respects:
- 2026-12-12: Home stays one newest-first feed. The card sits above the list, never inside it, and the feed's order is unchanged.
- VC-R4-10 (audit finding, not an owner decision): at most two modules above the feed. Kept.
- C1 (2026-11-25): the weekly *notification*. Not built; C1's one-question-a-week rhythm is.

One planned catalogue line changes. US-PROMPT-02 says the question opens a draft **told as Dad**, with me mentioned. We open it **told by me, about Dad**. Reasons: the writer often already knows the answer; the existing starter question works this way; and a draft told as Dad can't be saved until another person is mentioned, a dead end for a 70-year-old. "Me / Dad" is still one tap in "Who is telling it?", and "Write down a story Dad told" stays on Dad's page. Update the catalogue text (section 8).

## 2. Part A: the card on Home

### 2.1 Structure of Home, top to bottom

1. Title (unchanged here; `spec-reading.md` 7.1 changes it)
2. Search button (same)
3. `WaitingBanner` (unchanged)
4. `AboutYou` (unchanged)
5. **The one place** (`next` in `src/app/(tabs)/index.tsx`), chosen in this order:
   1. No stories in the feed: nothing. The empty state's `StarterQuestion` is unchanged.
   2. `nobodyYet` (no person but me): `<StarterQuestion compact />` with today's conditions, unchanged.
   3. Both the banner and About you are showing: nothing.
   4. Otherwise `<ThisWeek quietWhenBusy={bannerShown || aboutYouShown} />` (new, `src/ui/ThisWeek.tsx`), which shows the first that applies: the older story (2.2), this week's question (2.3), else `<NextStep />` but only when `quietWhenBusy` is false (today's rule for it).
6. The feed (unchanged)

Accepted change: one waiting item or one About you card no longer hides the card. Two modules is the limit; a request that waits for weeks must not switch the question off.

### 2.2 An older story

Card (`testID="older-story"`), same shape as About you:

```
This month in 1998                       caption, muted
No more training wheels                  title variant, accessibilityRole="header"
Told by you · about Dad                  caption, muted
Dad ran behind my bike for what felt…    MentionText, numberOfLines={2}, no openable ids
[ Read it ]   Not this one               secondary small, ghost small
```

Heading (`olderHeading(occurred, today)`, `src/domain/returning.ts`):

| Date of the story | Heading |
|---|---|
| Day known, same day and month as today, not "about" | `On this day in 2003` |
| Any other day or month in this month | `This month in 1998` |
| Marked "about" (circa), day or month | `This month, around 1964` |
| Year, decade, range, or no date | never shown |

- Title line is `storyHeading(story)`, so an untitled story shows its first words. When the story has no title, leave out the two-line body: it would repeat it.
- Third line: `Told by ${tellerName(story)}`, then `, written down by ${writtenDownBy(story)}` when that isn't null (US-HOME-07: voice and authorship are never confused), then ` · about …` built as `storyByline` builds its names. Export that name-joining from `story.tsx` as `aboutLine(story)` and use it in both; don't add the date again.
- **Read it**: mark this month done, then `router.push('/story/<id>')`. "Add your memory" is already on that page, so the card doesn't repeat it. We say "Read it", not "Read it again": the reader may never have opened it.
- **Not this one**: `Alert.alert`
  - Title: `Put this story away?`
  - Body: `Home won't bring it up again. It stays everywhere else, and only you see this change.`
  - Buttons: `Not this story`; `Nothing about Grandma` (only when there is someone to name, see below); `Cancel`.
  - `Not this story` calls `dontBringBack(storyId)`. `Nothing about Grandma` calls `setHomeQuiet(personId, true)`. On success either marks the month done **before** the story lists refresh (see hooks in section 6), or the server's next pick would flash up in the same place. On failure the card stays, with `Couldn't save that. Try again.` in danger text under the buttons.
  - Person named: among the story's people that are in `useProfiles()` and are not me, first a remembered one, else the first non-teller, else the first. None: leave the button out. This choice is about the named person only; Part B on a page handles anyone else.

Which story: the server picks one (2.6). It must be one I can read now, not deleted, not a memory, added more than 30 days ago, dated in this month of an earlier year, not kept off anyone's page, not put away by me, and with nobody in it whom Home is quiet about for me.

How long: until Read it, put away, or 7 days after this device first showed it. Then nothing older until the next calendar month.

### 2.3 This week's question

Card (`testID="week-question"`):

```
A question for this week                 caption, muted
What was Dad's first job?                heading variant, accessibilityRole="header"
[ Write it down ]                        primary small, testID week-question-write
Ask this question   Another question     two ghost small, testIDs week-question-ask / -another
```

Buttons sit in `<Row stack style={{ flexWrap: 'wrap' }}>`.

- **Write it down**: `writeAbout(personId, questionId)`, so `/create?about=<id>&prompt=<question id>`. The composer opens told by me with Dad already chosen (`@Dad ` typed today; his chip once `spec-writing.md` lands), the cursor in the story, and the question above it in the existing `composer-prompt` line. The question is never put into the story text.
- After that story saves, that question is marked answered (2.5). For the rest of the week the place falls back to `NextStep`. No "answered" badge and no thank-you card; the story page already says "Saved to Dad's stories."
- **Ask this question**: we often don't know whether someone has died, because marking it is optional. So no button ever says "Ask Grandma" unprompted.
  - Not remembered: the three buttons are replaced, in the card, by muted `Who are you asking?` and small buttons `Dad` (`week-question-ask-them`), `Someone else` (`week-question-ask-other`) and ghost `Cancel`. An inline choice, not an alert, so the share sheet is never presented over an alert that is closing.
  - Remembered: straight to the share sheet with the "someone else" message.
  - Then React Native `Share.share({ message })`. Nothing is sent by us, no number or address is stored, no link and no mention of the app. Sharing or cancelling brings the three buttons back and changes nothing else.
  - VoiceOver labels: `Ask Dad` and `Ask someone else about Dad`.
  - To them: `I have a question for you. ${ask} I'd love to write down your answer.`
  - To someone else: `I've been thinking about ${name}. ${about} I'd love to write down what you remember.`
  - If `Share.share` rejects: `Couldn't open sharing. Try again.` in danger text on the card.
- **Another question**: shows the next of this week's four, returning to the first after the fourth. It may be about someone else. Move VoiceOver focus to the question text (`AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus')`, in an effect after the new text renders; the app's `Text` props don't declare `ref`, so put the ref on a wrapping `View accessible accessibilityRole="header"`).
- Name: `label ?? name`, as everywhere on Home.

### 2.4 The questions

`src/domain/questions.ts`. Ids are stable keys: never rename or reuse one, because links and device state hold them. `{N}` is the name. `ask` is used only when the message goes to the person themselves.

```ts
export type Question = { id: string; about: string; ask: string };
```

**One wording for everyone.** Every `about` line reads naturally whether the person is living or has died. A separate past tense would only protect people someone remembered to mark; an unmarked grandmother would still get "What always makes Grandma laugh?". This also removes a branch.

| id | about | ask |
|---|---|---|
| `funniest` | What is the funniest thing that ever happened to {N}? | What is the funniest thing that ever happened to you? |
| `laugh` | When did you and {N} laugh the hardest? | When did we laugh the hardest? |
| `home` | What was the home {N} grew up in like? | What was the home you grew up in like? |
| `cooking` | What food makes you think of {N}? | What food takes you back to when you were small? |
| `first-job` | What was {N}'s first job? | What was your first job? |
| `song` | What song makes you think of {N}? | What song takes you back? |
| `trouble` | What did {N} get in trouble for as a child? | What did you get in trouble for as a child? |
| `trip` | What is the best trip {N} ever took? | What is the best trip you ever took? |
| `kept` | What did {N} keep for years, and why? | What have you kept for years, and why? |
| `best-friend` | Who was {N}'s best friend at school? | Who was your best friend at school? |
| `sunday` | What was an ordinary Sunday like when {N} was small? | What was an ordinary Sunday like when you were small? |
| `name` | How did {N} get that name? | How did you get your name? |
| `taught` | Who taught {N} something that stuck? | Who taught you something that stuck? |
| `dream` | What did {N} dream of being as a child? | What did you dream of being as a child? |
| `games` | What games did {N} play as a child? | What games did you play as a child? |
| `advice` | What is the best advice {N} ever gave you? | What is the best advice you were ever given? |

They avoid pronouns (the app doesn't know them), health, money, death, and relationships the app can't know, so each fits a friend as well as a grandparent (US-PROMPT-08 in spirit).

`PromptKey` in `NextStory.tsx` becomes `'starter' | QuestionId`. `promptText(key, name)` keeps its signature and resolves by key only, as now; an unknown key shows no prompt, and a question key with no person shows no prompt. `starterPrompt` is unchanged, including on an empty Home.

### 2.5 Choosing the week's questions (pure functions, `src/domain/returning.ts`)

State is kept **on this device, per account**, under AsyncStorage key `stories.returning.<accountId>`:

```ts
export type ReturningState = {
  week?: { start: string; hand: { p: string; q: string }[]; at: number; answered: boolean };
  asked: string[];                 // "<profileId>:<questionId>", oldest first, at most 500
  month?: { key: string; storyId: string; firstShown: string; done: boolean };
};
```

Why not the server: it is only about not repeating a question. On a new phone a question may come round again, which harms nobody. What must survive a new phone (Part B) is on the server.

- `weekStart(now)`: local date of the most recent Monday, `YYYY-MM-DD`. `monthKey(now)`: `YYYY-MM`.
- `newHand(people, asked)`: `people` = `useProfiles()` minus me and minus anyone Home is quiet about.
  1. Order: person asked about least recently first (last index in `asked`; never asked = first), then fewer stories, then list order.
  2. Deal 4 cards, going round that order. Each takes the first question in table order that is not already in this hand and not in `asked` for that person.
  3. A person with no question left has their `asked` entries removed and is dealt again.
  4. Nobody: empty hand, so no card.
- `currentHand(state, people, now)`: keep the stored hand if `week.start` is this week, dropping entries whose person is no longer in `people`. If that empties it, or the week is new, deal again. Read the place as `at % hand.length`, since dropping entries can leave `at` past the end. A person's remembered state is read at render, never stored.
- An entry joins `asked` when it is shown. For a new week, the hand and its first `asked` entry are stored in **one** write; two writes would deal again in between and change the question on screen.
- `markAnswered(personId, questionId)`: adds it to `asked`; sets `week.answered` only if that pair is in this week's stored hand. An unfinished story from an earlier week, saved now, must not put away this week's question.
- A question answered for Dad is not asked about Dad again until all 16 have been, on this device.
- `showOlder(state, now)`: false only when `month.key` is this month **and** either `done` is true or `now - firstShown > 7 days`. A record from an earlier month never counts. The first show writes `{ key, storyId, firstShown: now, done: false }`. If the server picks a different story later in the same month, `firstShown` is kept. The story is fetched only while `showOlder` is true.

Hook `useReturning(accountId)` in `src/ui/returning.ts`: a React Query entry `['returning', accountId]` with `queryFn` reading and safely parsing storage (bad JSON means `{ asked: [] }`), `staleTime: Infinity`, `gcTime: Infinity`, `networkMode: 'always'`. Writers first `await client.ensureQueryData(...)` for this key (Write can be opened before Home has read it, and writing over an unread state would lose it), then update the cache with `setQueryData` and then storage; a failed write is ignored. `ThisWeek` and `create.tsx` share it, which is how saving marks the week answered: through `src/ui/afterSave.ts` (a no-op hook `useAfterSave()` that the composer screen already calls after `createStory` succeeds; built in wave 2, filled in here): `if (about && isQuestionId(prompt)) markAnswered(about.id, prompt)`, using the prompt key of the draft that was saved, not the latest link. Writes happen in effects or handlers, never during render.

### 2.6 States

| State | What shows |
|---|---|
| Loading | Nothing in the place until profiles, quiet list, device state and the older story (when it is being fetched) have settled. No spinner, no `NextStep` flash. |
| The older story fails to load | Skip it, use the question. No error: it is an extra. |
| The quiet list fails to load | Nothing in the place. We never risk naming someone the reader asked us not to. |
| Offline | As the two rows above. With data already cached, the question works, including Ask. |
| Large text | Buttons stack through `Row stack`; `NextStep` rules are unchanged. The older story's title uses the capped `title` variant; its body stays two lines. |
| VoiceOver | Order: caption, heading, line, body, buttons. The card is not one big button. Heading words come from `olderHeading`; use `spokenOccurred` nowhere here. |
| Dark | Existing palette only. |
| New week while open | Recomputed on render; Home re-renders when stories refetch on returning to the app. |

### 2.7 Care for people who have died

- Remembered people are asked *about*, never asked themselves, and no wording assumes anyone is alive (2.3, 2.4).
- For someone who died recently, Home is quiet by default (section 3).
- "On this day" is only ever the date of a story. The app can't know that a story is about a funeral, which is why "Not this one" is on the card itself and works for the story or the person.
- No heading says "remember when", "it's been N years" or "don't forget".

## 3. Part B: "Don't bring up Grandma on Home"

A choice only I have and only I see. It covers the question, the older story, and `NextStep` (`nextPerson` skips these people; so does `ThisWeek`). New stories about them still appear in the feed, and their page is unchanged. The first-run `StarterQuestion` also skips them; if nobody is left, or the quiet list failed to load, it uses its general wording. While the list loads and there is someone to name, it shows nothing, so a name never appears and then vanishes.

**Default when I have made no choice:** quiet if the person is marked remembered and either the year they died is this year or last year, or no year was given and they were marked in the last 90 days. An explicit choice always wins, in both directions, and has no end date.

On the person page, for anyone but me, directly after the "What you call them" field, wherever that is (`spec-reading.md` 5.2 moves it to Page settings) (`src/ui/HomeQuiet.tsx`):

- Not quiet: ghost small button `Don't bring up Grandma on Home` (`testID="home-quiet-on"`). Alert:
  - Title: `Don't bring up Grandma on Home?`
  - Body: `Home won't ask about Grandma or bring back older stories. New stories still show, and only you see this change.`
  - Buttons: `Cancel`, `Don't bring up`.
- Quiet (chosen or by default): muted text `Home doesn't bring up Grandma.` and ghost small button `Bring up Grandma again` (`testID="home-quiet-off"`), no alert.
- While saving, the button is disabled. Failure: the API message in danger text beneath.
- Quiet list loading or failed: render nothing.

## 4. Part C: save a copy

### 4.1 Ways in

- You tab, under Account, after "Change your name": secondary button `Save a copy of your stories` (`testID="save-copy"`), to `/save-copy`.
- Close your account, directly after "You have 14 days to change your mind.": text `Save a copy first if you want one. While your account is closing, you can't.` and secondary small button `Save a copy`. (True: the server refuses every other call while closing; keeping the account brings it back.)

### 4.2 Screen `/save-copy` (`src/app/save-copy.tsx`, registered with `modalOptions('')` in the `ready` guard)

1. Title: `Save a copy`
2. Text: `Every story you can read, and the people you look after, in one file. It opens in any web browser, without Stories.`
3. Card, heading `What isn't in it`:
   - `Deleted stories and earlier versions of a story.`
   - `Anyone's email, what you call people, and who each story is shared with.`
4. Text: `Anyone who has the file can read it, so keep it somewhere safe.`
5. Primary button `Make my copy` (`testID="make-copy"`)

Photos ship in this round, so there is a third card line, on screen and in the file: `Photos. A person's book has them, if you look after that person.` (There is no save button on a photo.) *(Corrected 2026-12-26. Someone who only reads a story can't make that person's book, so the shorter line was untrue for them. The screen as built also says: `It can include stories shared with you. A saved copy can't be taken back.`)*

| State | Screen |
|---|---|
| Working | Button disabled, label `Gathering your stories…`. No percentage and no counts. |
| Ready | iOS share sheet with the file. No announcement: the sheet takes VoiceOver focus and would cut it off. |
| Sheet closed (saved or not; iOS doesn't say) | Text `Your copy was made. If you didn't save it, you can make it again.` (`testID="copy-made"`), button label back to `Make my copy`, plus secondary `Done` that goes back. |
| No connection or server error | `Couldn't gather your stories. Check your connection. Nothing was saved.` with live region; button label `Try again`. |
| File can't be written | `Couldn't make the file. Your phone may be out of space.`; button `Try again`. |
| Sharing unavailable | `Sharing isn't available on this device.` |
| No people and no stories | Still works. The file says `No stories yet.` |
| Closed while working | Stop after the current page of stories; never open the sheet from a closed screen (a `cancelled` ref set on unmount). |

### 4.3 What is allowed in

Everything comes through calls the app already makes, so the server decides: `me()`, `listProfiles()`, `listStories({ sort: 'occurred', direction: 'asc', limit: 50 })`. **No new export endpoint.** Nothing the person can't already read can get in.

- Stories shared with me to read are included and labelled. US-EXPORT-01 says "every story I can see", and the book already works this way.
- `gatherCopy(api, isCancelled, pageSize = 50)` in `src/domain/copy.ts` follows `nextCursor` until it is null. There is **no page limit**: `book.tsx` stops silently at 40 pages, which would be a false claim here. If a cursor repeats, throw. De-duplicate by story id. Skip `isDeleted`. Any failed page fails the whole copy; never write a partial file.
- Then `inBookOrder`.
- Fetch directly with `useApis()`, not from cache, so the copy is current.
- Names: for a person in `listProfiles()`, their real `name` (a file that says "Dad" is useless to a cousin); otherwise the story's `displayName`. Story text is as written.

### 4.4 The file: `Stories copy 2026-12-25.html` (local date)

One HTML file that a person can read and a program can parse. No zip, no second file.

Readable part, produced by `copyHtml(copy)` (pure, every piece of user text through `escapeHtml`):

1. `<h1>Stories</h1>`, then `A copy made by Alex on December 25, 2026.`
2. `<h2>About this copy</h2>`: the two "What isn't in it" lines, and `It holds what Alex could read in Stories on that day.`
3. `<h2>People</h2>`: name; `Remembered · passed away in 1999`, or `Remembered`, when set (the wording of `rememberedLine`; move that function to `src/domain/remembered.ts` and re-export it from `Remembered.tsx`, so domain code doesn't import UI); note.
4. `<h2>Stories</h2>`, in the order they happened, undated last. Each: `<h3>` `storyHeading`; date **in words** (`spokenOccurred`, first letter capital, or `No date yet`); `Told by …`; `Written down by …` when `writerIsTeller === false`; `About …`; `A memory added to “…”` when the original is in the copy, else `A memory added to another story`; `Shared with Alex to read` for readers; paragraphs; `Added on …`.

Head: `<meta charset="utf-8">`, viewport, `<title>`, inline CSS reusing the book's type and colours with `max-width: 40rem`, and `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`. No script that runs, no remote file, no link back.

Data part, last in the body: `<script type="application/json" id="stories-data">`, `JSON.stringify` with `<` written as `\u003c`, and U+2028 and U+2029 escaped:

```ts
type CopyFile = {
  format: 'stories-copy'; version: 1; madeAt: string; madeBy: string;
  people: { key: string; name: string; note: string; isYou: boolean; remembered: boolean; passedYear: number | null }[];
  stories: {
    key: string; title: string; text: string;      // toPlainText(body)
    happened: { words: string; date: OccurredDate } | null;
    toldBy: string; writtenDownBy: string | null; about: string[];
    addedAt: string; lastEditedAt: string;
    memoryOf: string | null;                        // a story key in this file
    sharedWithYou: boolean;
  }[];
};
```

Keys are `person-1`, `story-1`, … in file order. No database ids, account ids, emails, tokens or nicknames. Add `peopleKeys: string[]` to a story for those of its people that are in `people`, so an importer can link them later.

Writing: `npx expo install expo-file-system` (`~58.0.13`). Today it exists only at `node_modules/expo/node_modules/expo-file-system`, so an import from `src/` does not resolve without this. It is part of `expo`, so Expo Go already has the native side; free.

`src/ui/saveFile.ts`, so tests mock one module. Checked against the installed 58.0.13 and expo-sharing 58:
1. `const dir = new Directory(Paths.cache, 'save-copy')`. `if (dir.exists) dir.delete()` (`delete()` throws when the path is missing), which also clears a file left by an app that was killed while sharing. `dir.create()`.
2. `const file = new File(dir, name)`; `file.create()` is synchronous; `await file.write(html)`: `write` returns a promise in SDK 58, and sharing before it resolves would hand over an empty file.
3. `await Sharing.shareAsync(file.uri, { mimeType: 'text/html', UTI: 'public.html', dialogTitle: 'Save a copy' })`. On iOS it resolves when the sheet closes, saved or not. The type's own extension is `html`, matching the name, so expo-sharing makes no second copy of the file.
4. `finally`: `if (dir.exists) dir.delete()`, its own errors ignored, so no readable copy of the family's stories stays in the app's cache.

This answers the format question in US-EXPORT-02 with "(c) both in one", as a single file. It is reversible: `version` allows a zip once photos need one.

## 5. Part D: change your name

You tab, under Account, directly above "Save a copy of your stories": ghost small `Change your name` (`testID="change-name"`). Account actions then read, in order: Change your name, Save a copy of your stories, Have a code?, Sign out, Close my account.

Tapping it replaces that button with a card (`src/ui/ChangeName.tsx`, same pattern as `DetailsEditor`):

- `Field` label `Your name`, current name filled in, `maxLength={80}`, `autoFocus`, `autoComplete="name"`, `returnKeyType="done"` submits (`testID="my-name"`).
- Caption, depending on whether my page's name equals my account name now:
  - Same: `Others see this name. Your page will use it too.`
  - Different: `Others see this when you share a story or help with a page. Your page is called Alex Rivera. You can change that on your page.`
- `Save` (small; `Saving…` while pending; disabled when blank or unchanged) and ghost `Cancel`.
- Error: server message in danger text; the field stays open with what was typed.
- Success: the field closes, the card shows the new name, announce `Your name is changed`.

Rule: the account name always changes; my page's name changes only if it was the same before. Sign-up asks for one name and sets both, so most people think of it as one. Someone who claimed a page called "Walter Rivera" keeps that page name. Existing test US-SELF-02 (editing the page doesn't change the account name) stays true.

Old names: a saved `teller_display` on old versions is not rewritten. It is history and is shown only for closing or closed accounts.

Invalidate on success: `me`, `profiles`, `['profile']`, `stories`, `['story']`, `['history']`, `book`, `waiting`, `['connections']`.

## 6. Data model and API

One new migration: `supabase/migrations/20261225030000_returning.sql` (wave 3, batch 3C). It **only adds** tables and functions and replaces no existing function, so it can't undo another branch's change to `story_json`, `profile_json` or `list_stories`. Nothing to backfill. Rollback is dropping the six functions and two tables.

```sql
-- What Home may bring up, per account. Private to that account; changes no access.
create table app.home_people (
  account_id uuid not null references app.accounts (id) on delete cascade,
  profile_id uuid not null references app.profiles (id) on delete cascade,
  quiet boolean not null,
  updated_at timestamptz not null default now(),
  primary key (account_id, profile_id)
);
create index home_people_profile on app.home_people (profile_id);
create table app.home_stories_off (
  account_id uuid not null references app.accounts (id) on delete cascade,
  story_id uuid not null references app.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, story_id)
);
create index home_stories_off_story on app.home_stories_off (story_id);
alter table app.home_people enable row level security;
alter table app.home_stories_off enable row level security;

-- An explicit choice wins; otherwise quiet about someone who died recently.
create function app.home_is_quiet(p_account uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select h.quiet from app.home_people h where h.account_id = p_account and h.profile_id = p_profile),
    (select p.remembered_at is not null and case
        when p.passed_year is not null then p.passed_year >= extract(year from now())::int - 1
        else p.remembered_at > now() - interval '90 days' end
     from app.profiles p where p.id = p_profile),
    false)
$$;

-- The people on my list Home is quiet about. Never says why, or about anyone else.
create function api.home_quiet() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return coalesce((
    select jsonb_agg(pa.profile_id order by pa.profile_id)
    from app.profile_access pa
    where pa.account_id = me and app.home_is_quiet(me, pa.profile_id)), '[]'::jsonb);
end $$;

create function api.set_home_quiet(p_profile uuid, p_quiet boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if p_profile is null or app.role_for(me, p_profile) is null then
    perform app.not_found('This person isn''t available.');
  end if;
  if p_quiet is null then perform app.invalid('Choose whether Home brings them up.'); end if;
  insert into app.home_people (account_id, profile_id, quiet) values (me, p_profile, p_quiet)
  on conflict (account_id, profile_id) do update set quiet = excluded.quiet, updated_at = now();
end $$;

create function api.dont_bring_back(p_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if p_story is null or app.story_access(me, p_story) is null then
    perform app.not_found('This story isn''t available.');
  end if;
  insert into app.home_stories_off (account_id, story_id) values (me, p_story) on conflict do nothing;
end $$;

-- One older story from this month in an earlier year, or null.
create function api.story_from_this_month(p_today date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  -- The phone's day, unless its clock is wrong.
  d date := case when p_today between current_date - 1 and current_date + 1 then p_today else current_date end;
  pick uuid;
begin
  -- My stories first, then dates: never reads the versions of other people's stories.
  with mine as materialized (
    select sp.story_id from app.profile_access pa
    join app.story_people sp on sp.profile_id = pa.profile_id where pa.account_id = me
    union
    select a.story_id from app.profile_access pa
    join app.story_audience a on a.profile_id = pa.profile_id where pa.account_id = me
  )
  select s.id into pick
  from mine
  join app.stories s on s.id = mine.story_id
  cross join lateral app.latest_content(s.id) c
  where not s.is_deleted and not s.is_memory
    and s.created_at < now() - interval '30 days'
    -- occurred_sort is YYYYMMDD of the current version, with 1 for an unknown month or day.
    and (s.occurred_sort / 100) % 100 = extract(month from d)::int
    and s.occurred_sort / 10000 < extract(year from d)::int
    and c.occurred #> '{from,month}' is not null
    and not (c.occurred ? 'to')
    and not coalesce((c.occurred ->> 'decade')::boolean, false)
    and not exists (select 1 from app.story_hidden_from_profile h where h.story_id = s.id)
    and not exists (select 1 from app.home_stories_off o where o.account_id = me and o.story_id = s.id)
    and not exists (
      select 1 from app.story_people sp where sp.story_id = s.id and app.home_is_quiet(me, sp.profile_id))
  order by
    coalesce((c.occurred #>> '{from,day}')::int = extract(day from d)::int
      and not coalesce((c.occurred ->> 'circa')::boolean, false), false) desc,
    md5(s.id::text || extract(year from d)::text)  -- steady within a year, different next year
  limit 1;
  return case when pick is null then null else app.story_json(me, pick) end;
end $$;

-- My name. My page's name follows only while the two are the same.
create function api.set_my_name(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  clean text := app.clean(p_name);
  acc app.accounts;
begin
  if clean = '' then perform app.invalid('Add your name.'); end if;
  if char_length(clean) > 80 then perform app.invalid('That name is too long.'); end if;
  select * into acc from app.accounts where id = me for update;
  if acc.display_name is distinct from clean then
    update app.profiles set name = clean where id = acc.self_profile_id and name = acc.display_name;
    if found then perform app.audit(me, 'profile.updated', acc.self_profile_id); end if;
    update app.accounts set display_name = clean where id = me;
    perform app.audit(me, 'account.renamed', acc.self_profile_id);
  end if;
  return api.me();
end $$;

revoke all on app.home_people, app.home_stories_off from public, anon, authenticated;
revoke execute on function app.home_is_quiet(uuid, uuid) from public, anon, authenticated;
revoke execute on function api.home_quiet(), api.set_home_quiet(uuid, boolean), api.dont_bring_back(uuid),
  api.story_from_this_month(date), api.set_my_name(text) from public, anon;
grant execute on function api.home_quiet(), api.set_home_quiet(uuid, boolean), api.dont_bring_back(uuid),
  api.story_from_this_month(date), api.set_my_name(text) to authenticated;
```

Checked read-only on the local seed (2026-12-25): the rewritten month query, without the two new tables and the 30-day rule, returns April, June and July stories for Alex and for Sam and leaves out the 1962 "about" year and the 1990s decade; `occurred_sort` matches the current version for every live story. The migration itself has **not** been created or run: run `supabase test db` before review.

Notes:
- `app.current_account()` already refuses signed-out, not-onboarded and closing accounts.
- Quiet choices aren't audited: they change no access and are private.
- Finishing an account closure deletes the `accounts` row, so both tables clear by cascade. Erasing a page or story cascades too.
- The older story skips one that *anyone* kept off a page. Nobody is told, and the reader still has it in the feed.
- Scale: it reads only the caller's own stories. The first draft filtered `app.stories` with `exists` clauses beside a per-row function call, which could read every family's stories each time Home opens.
- A quiet choice is kept if I stop looking after that person, because I may still read stories about them. It says nothing to anyone else.

Contract (`src/api/contract.ts`), implementation (`supabase.ts`), hooks (`hooks.ts`):

```ts
/** People on my list Home doesn't bring up (chosen by me, or because they died recently). */
homeQuiet(): Promise<string[]>;                                    // home_quiet
setHomeQuiet(profileId: string, quiet: boolean): Promise<void>;    // set_home_quiet {p_profile,p_quiet}
dontBringBack(storyId: string): Promise<void>;                     // dont_bring_back {p_story}
/** today: this phone's local date, YYYY-MM-DD. */
storyFromThisMonth(today: string): Promise<LiveStory | null>;      // story_from_this_month {p_today}
setMyName(name: string): Promise<Me>;                              // set_my_name {p_name}
```

- `useHomeQuiet()` key `['home-quiet']`. `useStoryFromThisMonth(today, enabled)` key `[...keys.stories(), 'this-month', today]`: under `['stories']`, so edits, deletes and unsharing refresh it.
- `useSetHomeQuiet` invalidates `['home-quiet']` and `[...keys.stories(), 'this-month']`; `useDontBringBack` only the second. Not all of `keys.stories()`: the feed doesn't change, so it shouldn't reload.
- Both take an optional `beforeRefresh` callback, awaited in `onSuccess` before invalidating. The card passes "mark the month done". `useInvalidating` can't be used as it is: `mutateAsync` resolves only after its refetches, so marking afterwards is too late.
- `useSetRemembered` also invalidates `['home-quiet']`; so does `everything()` (offers and requests change my list).
- `useSetMyName`: section 5.

## 7. Tests

### pgTAP: `supabase/tests/database/returning.test.sql`
Build dates from `current_date` (this month, 20 years ago) and backdate `app.stories.created_at` as the test owner. On 29 February use day 28 for the not-today case.

- US-RESURF-01: owner, helper and reader each get the story; a stranger gets null. Null for: deleted, memory, added 29 days ago, this year, another month, kept off a page. Null after the reader is unshared.
- US-RESURF-02: year-only, decade, range and undated are never returned; circa month is; a same-day story beats a same-month one.
- US-RESURF-04: `dont_bring_back` hides it for the caller only; a stranger gets `P0002`. `set_home_quiet(true)` hides every story with that person for the caller only; a stranger gets `P0002`; null gets `22023`. Defaults: remembered with this or last year is quiet; 1999 is not; no year and just marked is; no year and marked 91 days ago is not; explicit `false` beats the default. `home_quiet` never lists someone not on my list.
- US-SELF-03: account and page names change together when equal; only the account name when different; blank, line-breaks-only and 81 characters are `22023` and change nothing; same name writes no audit row; one `account.renamed` row otherwise, plus one `profile.updated` only when the page name changed.
- All five `api` functions: `anon` can't execute; a closing account is refused with hint `account_closing`; both tables unreachable by `authenticated`; closing an account clears its rows.

### tests/e2e
- `auth.e2e.ts`: replace the `US-SELF-03 (gap)` todo with a real `US-SELF-03` test: rename; `me().displayName`, `createdByName` as another reader sees it, and `getProfile().managers` show the new name. Keep an `it.todo('US-AUTH-06 (gap): …')` for changing email.
- New `returning.e2e.ts` (two users): `US-RESURF-04` choice is per account and survives a new session; stranger is `not_found`. `US-RESURF-01` a story added today is not returned (backdated cases belong to pgTAP).
- New in `isolation.e2e.ts`: `US-EXPORT-01` run `gatherCopy` as each of owner, reader and stranger; the owner's has every readable story across more than one page (`pageSize` 2), the reader's only the shared one, the stranger's none; no email, UUID or nickname appears in the file; deleted text is absent.
- Run `./e2e/scripts/trace.sh --write`.

### jest
- `src/domain/__tests__/questions.test.ts`: ids unique; every `about` has `{N}` and no `ask` does; each under 70 characters with a 10-letter name, ends in `?`; no `he|she|his|her|him`; `starter` is not an id.
- `returning.test.ts`: Monday boundaries and New Year; hand of 4 with 1, 2 and 5 people; one write for a new week; `at` past the end after someone is dropped; `markAnswered` for a question not in this week's hand; no repeat within a hand or, across weeks, until that person's list runs out; removed and quiet people dropped; `olderHeading` table; 7-day and month limits; bad stored JSON.
- `ThisWeek.test.tsx`: US-PROMPT-01 one question, same after re-render, no digits, none of "streak|missed|waiting|still|yet"; US-PROMPT-02 opens `/create` with person and key; US-PROMPT-03 exact messages, no `://`; US-PROMPT-04 cycles four; US-PROMPT-05 a remembered person is never offered as the one to ask; anyone else gets the inline choice, and Cancel brings the buttons back; US-RESURF-01/-03 older story first, question after Read it; US-RESURF-04 alert choices, failure keeps the card, success never shows a second older story; nothing while loading or when the quiet list fails; stacks at large text.
- `HomeEmpty.test.tsx`: update the VC-R4-10 block. One module showing: the card shows, `NextStep` doesn't. Both: neither. Existing starter tests stay.
- `CreatePrompt.test.tsx`: question key shows the question; unknown key shows none; saving marks the week answered; saving without a question doesn't; an unfinished story survives "Write it down" (drafts, or the guard in section 1).
- `copy.test.ts`: US-EXPORT-01/-02 all pages gathered; repeated cursor and failing second page throw; `</script>`, `<img onerror>` and quotes are inert in both parts; JSON parses back equal; dates in words; undated last; memory link; no ids.
- `SaveCopy.test.tsx`: every state in 4.2; no sheet after unmount; file deleted when sharing throws.
- `ChangeName.test.tsx` (US-SELF-03), `HomeQuiet.test.tsx` (US-RESURF-04), `CloseAccount.test.tsx` (US-EXPORT-04 link).
- `pageWording.test.ts` must still pass: no on-screen "profile".

### Maestro
- New `e2e/flows/returning.yaml`, seeded Rivera data, Alex: `week-question` visible; tap Another question; tap Write it down; `composer-prompt` visible; write and save; back on Home `week-question` is gone. Then You, scroll to `change-name`, "Alexandra", saved and shown; Save a copy, Make my copy, share sheet appears, dismiss, `copy-made` visible. Assert the card by id, not by question text.
- `screens.yaml`: add `66-week-question` (Home as Alex), `67-save-copy`, `68-change-name`, `69-older-story`, `70-home-quiet` (51 to 65 are used by the other round-5 specs). For 69, add `e2e/scripts/make-older.sh`, run by `screens.sh` after the seed (e2e database only): for "No more training wheels", set the latest version's `occurred` to the current month of 1998, `stories.occurred_sort` to match (`app.occurred_sort(...)`), and `stories.created_at` 60 days back. All three are needed. That moves the story to the end of the feed, so check the flow's scrolls. The older story then shows first; take 69, tap Not this one, Not this story, then take 66. Add the rows to the index table in `screens.sh`.
- `screens.yaml` and other flows that scroll past the top of Home need re-running: the card adds height.

## 8. Build order and docs

Wave 3. Batch 3C builds A, B and D with the one migration; batch 3D builds C. They share no file: 3C puts both buttons on You, and the `/save-copy` route file already exists from wave 1.

Docs in the same PR:
- `docs/decisions.md`, dated entry: one card on Home; the older story before the question; recent-death default (this or last year, else 90 days); answers told by me by default; questions worded so they fit someone who has died, marked or not; device-only question memory; copy is one HTML file with data inside; stories shared with me are included; the name rule.
- `docs/user-stories.md`: US-SELF-03, US-PROMPT-01 to -05, US-RESURF-01, -02, -04, US-EXPORT-01, -02 to Built. US-PROMPT-02's text changes as in section 1. US-PROMPT-03: "Text the question" becomes "Ask this question". US-PROMPT-05: a question comes round again only after all 16, per device. US-RESURF-02: year and decade stories are not resurfaced. US-RESURF-03: reading is on the card, adding a memory is on the story. US-EXPORT-04: Partly built (closing only). US-EXPORT-03 stays as the book.
- `docs/permissions.md`: "Choose what my own Home brings up": owner and manager yes, stranger no; "Put a story away from my own Home": anyone who can read it.
- README: the new dependency needs `npm install`; Expo Go already includes it.

## 9. Left out, and why

| Left out | Reason |
|---|---|
| Life dates on a page (US-SELF-04), age-based dates (US-DATE-07) | They'd add a form and a "1928 – 1999" line but no reason to come back. They tempt birthday and death-day reminders, which is still an open question (US-RESURF-05). The year someone died already exists. Revisit with photos, as one "face and lifespan" change. |
| Notifications, email, widget | Out of scope for this round. |
| "From the 1960s" cards for year and decade dates | "This month" has a natural reason to appear today; a decade card is a random pick. The question covers those months. |
| Storing the question with the story (US-PROMPT-09) | Needs a column and changes to `create_story`, `story_json` and every version path, for little return now. |
| My own question (US-PROMPT-07), questions about connections (US-PROMPT-08) | A person can just write or text it. Connections aren't on my list, so the card would need a second source of people. Friends I have added already get questions. |
| Answering from a link without an account (US-PROMPT-06) | A new public way in; open owner question. |
| Add your memory on the older-story card | It is on the next screen. Three actions on one card is the limit. |
| A list of put-away stories, with undo | The story is untouched everywhere else. Undo for a person exists on their page. |
| A zip, JSON-only or per-person file; importing a copy | One file any phone opens beats a format choice. "Make a book" is the per-person version. |
| Offering a copy before handing over a page | The book is on the same page. Worth doing later. |
| Version history in the copy | It can hold words someone took out. The file says it isn't there. |
| Changing email (US-AUTH-06) | Needs confirmation emails and a security design. |

## 10. Shared files

`src/app/(tabs)/index.tsx`, `you.tsx`, `person/[id]/index.tsx`, `_layout.tsx`, `contract.ts`, `hooks.ts` and `supabase.ts` are likely touched by other round-5 work. This spec adds one component or one block to each and keeps logic in new files. `spec-reading.md` changes the Home header, the You layout and moves page settings; land it before this one and use its places, as noted in 2.1, 3 and 5. `spec-writing.md` changes `create.tsx` and the composer; land its drafts before Part A. Otherwise keep the intent: at most two modules above the feed, the card last of them, "Save a copy" and "Change your name" both reachable in one tap from You.

# Spec: Photos (photos on a story, a face on a person's page)

> **Build order and shared rules: `docs/design/round-5/plan.md`.** Where this file and the plan differ, the plan wins. Reconciled with the other round-5 specs and the confirmed bugs.

> **Built differently, 2026-12-26.** This spec planned links that last 5 minutes. They were not built. The app asks for each file with the account's own sign-in, and the server checks `api.can_read_photo` **at every open**, so access ends at once; no account can make a signed link. The places below that said otherwise are corrected and marked. `docs/architecture.md` ("Photos: a second door") describes what is built.

Base: `main` @ 652007d. Covers US-MEDIA-01, -02, -03, -04 (the description comes free with the caption), US-DELETE-13, and US-SELF-04 (photo part only).

**What was run.** Two versions of the migration, each after all 30 existing migrations, in throwaway Postgres containers (the local stack's image, no network, now removed): the one in section 9, and the one that also carries the Writing spec's `p_key` (section 9.1). Both applied cleanly and all 13 existing pgTAP files (418 checks) still passed. The 49 checks in section 10.1 passed on both, and the retry checks in 9.1 passed on the second. Only the eight functions named in the header changed. Those containers had **stand-in `storage.objects` / `storage.buckets` tables**, because Storage is switched off in both local stacks. Read in source, not run: Storage's upload needs only the insert policy (its `INSERT` has no `RETURNING`), a batch of signed links reports a hidden file and a missing one with the same words, `postgres` is granted everything on `storage.objects`, and the local gateway accepts the secret key in `apikey` alone. **Not run:** the real Storage service, the sweep's HTTP call, the TypeScript, anything on a simulator. Section 11 step 1 closes the first two gaps before any app code is written.

## 1. The design in one paragraph

A story can hold up to 4 photos, each with optional words. The first sits between the title and the story, so a card in the feed looks like a picture with a memory under it; the rest follow the story, one under another, each full width. Nothing to swipe. Tap one to see it full screen and pinch to zoom. A person's page can carry one square face, which then replaces their initials wherever the viewer is allowed to open that page. A photo leaves the phone only when the writer taps Save, without its place or time, and can be opened by exactly the people who can open the story at that moment.

### Decisions

| # | Decision | Why |
|---|---|---|
| D1 | 4 photos per story | Enough for a day or an album page; still one calm scroll and one upload of about 3 MB. Raising it later is one constant and one check. |
| D2 | One field is both caption and VoiceOver description | Two fields for "caption" and "alt text" would leave one empty. "Who's in it, and where?" gets words that serve everyone. |
| D3 | Photos are stacked, never a carousel | Carousels hide pictures behind a gesture and dots that older people miss, and need a VoiceOver workaround. |
| D4 | Photos upload on Save, not when chosen | Choosing is not sharing. Nothing leaves the phone if the writer changes their mind. The cost is a visible wait on Save. |
| D5 | Two files per photo, made on the phone: `card` (1080 px, for feed, page and book) and `full` (2048 px, for full screen) | Supabase's image resizing is a paid feature. |
| D6 | No links. The server is asked every time a picture is downloaded *(replaces "Signed links last 5 minutes", 2026-12-26)* | Whoever makes a signed link names its lifetime, and it then works for anyone who has it. Asking each time ends access at once. Section 7. |
| D7 | Photos opened in the app are cached in memory only, never on the phone's disk | So a photo someone lost access to doesn't stay in the app's cache. Cost: they load again after a restart. The picker and the resizer do leave working copies of the *writer's own* chosen pictures (location included) in the app's private cache folder until iOS clears it. They never leave the phone, and the originals are in that person's library anyway. A finished book is a PDF in the same folder, as today. |
| D8 | A face is shown only to people who can open that page. Everyone else keeps seeing initials | "Nothing may widen who can see": a reader of one story about Dad was never given Dad's page. |
| D9 | Owner or helper can set, change and remove a face; there is no history of faces | Same rule as name and note today. A replaced face is erased, not kept. |
| D10 | A co-owner may add or remove photos on a story, exactly as they may edit its words; on a memory only its teller's side may | Existing rule (`app.lock_story`). |
| D11 | Seeing a photo never lets you use it elsewhere | The server ties a photo to one story for life. Without this, anyone in a story could re-share its picture to a new audience. |
| D12 | Being in a picture gives nobody any rights | US-MEDIA-07 stays open. Only mentions count, as today. |

### docs/decisions.md

Nothing dated is reversed and **no decision blocks this design**. Three points touch existing text:

- *Architecture "As built": clients can only call `api.*`.* Files can't pass through Postgres, so Storage becomes a second door. It is guarded by two policies which only call `api.can_read_photo` / `api.can_add_photo`, so the rules still live in `api.*`. Record this in decisions.md and architecture.md.
- *2026-10-30 "Every edit appends an immutable version".* It means a photo taken off a story stays in History for the people in the story. The only way to erase one photo is to erase the whole story, which for three or more people isn't possible yet. That is a real gap for "I picked the wrong picture", and it follows open question (b) in that entry (purging single versions). This spec says so on screen and doesn't decide it.
- *2026-12-13 account closure: "Nothing about who can read a story changes".* Photos follow: they stay with the stories.

---

## 2. Writing: `StoryComposer` (Write, Edit story, Add your memory)

### 2.1 Placement

Between the Story field (with its "Kept on this phone" caption) and Title (`spec-writing.md` section 1).

**No photos yet:** one ghost button **Add photos** (`testID="add-photos"`), the same style as "Add when it happened". No heading, no hint. Text-only stories stay as light as today.

**With photos** (`testID="composer-photos"`):

1. Heading (`overline`, header role): **Photos**
2. One block per photo, in the order chosen:
   - the picture: 96 x 96, `radius.md`, cropped to fill; on the right a `Field` labelled **Who's in it, and where? (optional)**, or with more than one photo **Photo 2: who's in it, and where? (optional)** (`Field` always speaks its label, so without the number VoiceOver can't tell four fields apart). Placeholder `Grandma and Ray on the porch`, `maxLength` 200, `testID="photo-caption-1"` (1 to 4), the composer's `inputAccessoryViewID` so Save stays above the keyboard. It needs `multiline` to wrap (a single-line iOS field scrolls sideways and hides the start), with `submitBehavior="blurAndSubmit"` so Return closes the keyboard, and `style={[type.ui, { minHeight: 52 }]}` because `Field`'s multiline default is 180 pt tall
   - under the field, a ghost small button **Remove photo**, `testID="photo-remove-1"`, accessibility label `Remove photo 1`
   - when `useStacked()`: the picture goes above the field, full width with its own shape
3. Fewer than 4: the ghost button **Add more photos** (`add-photos`). At 4: muted text **That's 4 photos, the most a story can hold.** instead.
4. Muted caption (`photos-note`): **Whoever can see the story can see its photos. Where and when they were taken is removed first.**
5. Only when editing, once a photo that was already saved is removed: **Photos you take off stay in History for the people in the story.**

The first photo is the one the feed shows. No reordering: to change it, remove and add again. "Remove photo" needs no confirmation; nothing saved changes until Save.

### 2.2 Choosing

`Add photos` opens the iOS photo picker straight away (`launchImageLibraryAsync`): images only, several at once, numbered in tap order, limited to the places left. The picker runs outside the app and needs no permission question. Then each photo is prepared (section 6). While that happens the button reads **Getting your photos…** and is disabled.

- Cancelled: nothing changes.
- One can't be prepared: the good ones are added, and a danger line says **One photo couldn't be used. Try another one.** (several: **Some photos couldn't be used. Try other ones.**)
- The picker itself fails: it rejects the whole choice when any one picture can't be fetched, typically one kept only in iCloud with no signal. Nothing is added: **Those photos couldn't be opened. Check your connection and try again, or choose them one at a time.**

A photo doesn't replace words. The server still asks for a story and a mention.

### 2.3 Saving

Photos upload first, one at a time, then the story is saved with their ids. So a story never appears half made. Both Save buttons show:

- **Saving photo 1 of 3…** (only when more than one is new; **Saving your photo…** for one)
- then **Saving…**, as today

Ids of uploaded photos are kept in the composer, so trying again sends only what is missing. The screen stays exactly as it was after any failure.

| Case | Line above Save (`accessibilityLiveRegion="polite"`) |
|---|---|
| A photo fails: no signal, or no answer in 60 s | **Your photos didn't upload, so the story isn't saved yet. Check your connection, then tap Save story again.** (last words follow the button label) |
| A photo fails: anything else | **A photo didn't upload, so the story isn't saved yet. Tap Save story to try again.** |
| Story fails after the photos | today's message |
| `start_photo` or save answers `invalid` | the server's sentence |

If the story save says a photo "isn't available any more" (chosen, uploaded, then left for over a day), forget all uploaded ids so the next tap uploads again.

Offline there is no queue: photos wait in the open composer and are sent on the next tap. The leave guard (`spec-writing.md` 2.5) also asks when only photos or their words changed, with "Leave without saving?"; when there are words too, its body says photos aren't kept.

Both Save buttons, **Add photos**, **Remove photo** and the caption fields are disabled while saving, so what is uploaded is what is saved.

---

## 3. Reading

One component does all of it: `src/ui/Photo.tsx`.

`<Photo photo size="card|full" index total onPress? />` draws a box with the photo's own proportions (from the saved width and height, clamped between 3:4 and 16:9 with `contentFit="cover"` on a **card**; true proportions with `contentFit="contain"` elsewhere, height at most 1.4 x width), `radius.md`, `surfaceSunken` behind it. The space is reserved before the picture arrives, so nothing jumps. No fade.

| State | Shows |
|---|---|
| Loading | the empty box, no spinner |
| Failed (no signal, link refused) | muted centred text **Photo didn't load.** On the story page and full screen also a small secondary **Try again**. In cards there is no button (the card is one button); pull to refresh tries again |
| Dark mode | the picture is never dimmed or tinted |

### 3.1 Feed card (Home, Search, person page)

Header, **first photo**, title, body (4 lines), then the rest as today. More than one: a muted caption right under the picture, **and 2 more photos** / **and 1 more photo**. It says what tapping opens. The caption itself isn't shown on a card.

The card stays one button. `storyCardLabel` gains one sentence after the "told by" part: **With a photo: Grandma and Ray on the porch.** Without words: **With a photo.** Several: **With 3 photos. First: Grandma and Ray on the porch.** or **With 3 photos.**

Deleted stories and memories listed under a story: a deleted card is unchanged. `MemoryCard` shows its first photo between the name and the title, and its label gains the same sentence.

### 3.2 Story page

Teller row, title, audience line, **photo 1**, its words, body, **photos 2 to 4** each with its words, then people and the rest (`spec-reading.md` 3.2).

- Words: `caption`, muted, `space.xs` under the picture.
- The picture is a button (`story-photo-1`), role `imagebutton`, label **Photo: Grandma and Ray on the porch**, or **Photo 1 of 3, no description yet** (**Photo, no description yet** when alone), hint **Opens it full screen**. The words under it are hidden from VoiceOver so they aren't read twice.

### 3.3 Full screen: `src/app/story/[id]/photo.tsx?n=1`

Registered with `presentation: 'fullScreenModal', headerShown: false` in the `ready` guard. It reads the photo from `useStory(id)`, so it obeys the same access; with no such photo it goes back.

Top to bottom: **Close** (top left, 44 pt, `modal-cancel`, white on a black 60% pill); the `full` picture in a native `ScrollView` with `maximumZoomScale={4}`, `minimumZoomScale={1}`, `centerContent`; the words at the bottom, `body`, white on black 60%, scrolling inside at most 40% of the height at large text; the picture is fitted into, and zooms in, the space above them, so they never cover it. Black background in both colour schemes; `StatusBar style="light"`. The `full` picture is drawn on top of `card` (already in memory) as a **second `Image` in the same box**, so it opens at once. Don't use expo-image's `placeholder` for this: on iOS it is always cached on disk, which breaks D7. Give `full` `allowDownscaling={false}`; by default expo-image shrinks a picture to the size of its view, and zooming in would show a blur. If `full` fails, `card` stays and nothing is said; the error text and **Try again** appear only if both fail. One photo per screen, no swiping between them.

### 3.4 History

Each version shows its photos after its title, 72 x 72 squares in a wrapping row, each with the image role and the label from 3.2 but no button. Restoring a version brings back its photos and their words. A photo's words stand beside its square (hidden from VoiceOver, whose label has them), so a version that only changed photos or their words looks different from its neighbour and no extra line is needed.

### 3.5 Deleted and erased

A deleted story shows no photos anywhere except History, which only the people in it can open. Copy changes in `src/domain/audience.ts`:

- `deleteWarning`: first sentence becomes **Its words and photos will be hidden.** The rest is unchanged.
- `purgeWarning` (nobody else looks after anyone in it): **This erases the story, its photos and every version of it now, for everyone in Stories. It can't be undone.**
- `purgeWaitWarning` (someone else does; `spec-reading.md` 3.5): its first sentence becomes **The story and its photos will be erased in 30 days, on January 24, 2027, for everyone in Stories.** During the 30 days photos follow the deleted story: only through History.

This is true at the moment it is said: the server refuses the next open. The file itself goes within about 5 minutes; section 7. *(Corrected 2026-12-26.)*

---

## 4. A face on a person's page

`Avatar` gains `photo?: string | null` (a photo id). With one, it draws the `card` file as a circle at the same sizes (32, 40, 80). While loading, or if it fails, it shows today's initials: no gap, no error. It stays hidden from VoiceOver, because the name is always beside it.

| Place | Whose face |
|---|---|
| Feed card, memory card | the teller (`StoryPerson.face`) |
| Search and People rows | `ProfileSummary.face` |
| "About you" on Home | whoever the line names first: the teller's face, or initials when the line names the writer |
| Person page header, 80 | `ProfileDetail.face` |

A viewer who can't open that person's page gets no id from the server and sees initials, as today. That includes readers, "Ask about June Rivera", and the "Is that you?" card.

**Add.** On the person page, only while there is no face, under the avatar row: ghost small **Add a photo of Dad** (`add-face`; own page: **Add a photo of you**). Muted caption beneath: **Everyone who can open this page will see it.** On a remembered page nothing is different.

**Change or remove.** On the page's Settings screen, in "Name and note" (`spec-reading.md` 5.2), above Name: the avatar (80), **Change photo** (`change-face`, secondary small) and **Remove photo** (`remove-face`, ghost small, accessibility label **Remove photo of Dad**, or **Remove photo of you**, so it starts with the words on it). They act at once, not on the card's Save. The avatar in the header isn't a button: a hidden tap target helps nobody.

Choosing opens the picker with iOS's own square crop (`allowsEditing: true`), one image. Buttons read **Saving your photo…** meanwhile, for either. Removing asks first, because the old face isn't kept: **Remove Dad's photo?** / **Their initials will show instead.** (own page: **Your initials will show instead.**) / **Cancel** / **Remove** (destructive).

Errors, danger text under the buttons: no signal **The photo didn't upload. Check your connection and try again.**; otherwise the server's sentence. The old face stays until the new one is saved.

**Large text:** the existing `Row stack` applies; the buttons go full width.

---

## 5. The book (PDF)

`BookStory` gains `photos: { src: string; caption: string }[]` and `Book` gains `face?: string`; `src` is a `data:image/jpeg;base64,…` string made by the screen, so `bookHtml` stays pure.

- Cover: the face, 60 mm round, above the name, when there is one.
- Each story: heading, meta, first photo, words, text, other photos with their words. Order as on the story page.
- CSS to add:

```css
.face { width: 60mm; height: 60mm; border-radius: 50%; object-fit: cover; display: block; margin: 0 auto 10mm; }
figure { margin: 0 0 10pt; page-break-inside: avoid; text-align: center; }
figure img { max-width: 100%; max-height: 110mm; border-radius: 2mm; }
figcaption { color: #5f554d; font-size: 12pt; margin-top: 3pt; }
```
- `img` always has `alt="<words>"`; words are escaped with `escapeHtml`. `src` is accepted only if it starts with `data:image/jpeg;base64,`, otherwise the figure is left out.

It uses the `card` file (about 160 dpi at full text width, sharper for portrait pictures: fine for a home printer). `full` would make the page five times heavier, and the whole book is one HTML string in memory. Files are fetched when the button is tapped, one after another. *(Corrected 2026-12-26.)* **Not with `fetch`**: on iPhone it keeps the picture, and the sign-in sent with it, in the phone's disk cache. Each is a foreground download task (`File.createDownloadTask` with `sessionType: 'foreground'`, `src/photos/photoData.ts`) into a temporary file that is read and then deleted. There are no links to renew. Button: **Gathering photos…**, then **Making the book…** as today.

If a photo can't be fetched after one more try, **no book is made silently without it**: danger text **Some photos didn't load, so the book isn't made yet. Check your connection and try again.** and a secondary button **Make it without photos** (`book-without-photos`).

---

## 6. On the phone: preparing a photo (`src/photos/`)

New dependencies, both in Expo Go, installed with `npx expo install expo-image-picker expo-image-manipulator` (58.0.10 and 58.0.16 per `bundledNativeModules.json`). `app.json` plugin, for real builds later:

```json
["expo-image-picker", { "photosPermission": "Stories adds the photos you choose to your stories.", "cameraPermission": false, "microphonePermission": false }]
```

`src/photos/prepare.ts`:

```ts
export type LocalPhoto = { width: number; height: number; card: ArrayBuffer; full: ArrayBuffer | null; previewUri: string };

const JPEG_LIMIT = 3 * 1024 * 1024; // the bucket's limit too

async function save(image: ImageRef, quality: number) {
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  return { uri: out.uri, bytes: stripJpegMetadata(await (await fetch(out.uri)).arrayBuffer()) };
}

/** Fits the picture in a square of `edge` px. Never enlarges it. */
const fit = (source: string | ImageRef, edge: number) =>
  ImageManipulator.manipulate(source, { maxWidth: edge, maxHeight: edge }).renderAsync();

export async function preparePhoto(uri: string): Promise<LocalPhoto> {
  // Shrunk while it is decoded, so a 48-megapixel picture never fills memory.
  // The camera's rotation is applied too: width and height are as seen.
  const large = await fit(uri, 2048);
  const card = await save(await fit(large, 1080), 0.75);
  let full = await save(large, 0.8);
  if (full.bytes.byteLength > JPEG_LIMIT) full = await save(large, 0.55);
  if (full.bytes.byteLength > JPEG_LIMIT) throw new Error('Photo too large');
  return { width: large.width, height: large.height, card: card.bytes, full: full.bytes, previewUri: card.uri };
}
/** A face: one 512 px file. */
export async function prepareFace(uri: string): Promise<LocalPhoto>; // same, card only at 512, full: null
```

`src/photos/pick.ts`: `pickPhotos(places)` and `pickFace()`, wrapping `launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, orderedSelection: true, selectionLimit: places, quality: 1, exif: false, base64: false, preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Current })` and `({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false })`. `Current` matters: with `quality: 1` it makes the picker copy the file as it is. In the default mode the picker decodes every chosen picture at full size, and four 48-megapixel ones can run an older iPhone out of memory before our code starts. Prepare one photo at a time for the same reason. `pickPhotos` catches a rejected launch and reports it as the "couldn't be opened" case in 2.2.

**Metadata.** Drawing the picture again and saving it as a new JPEG already drops EXIF. `src/photos/stripJpegMetadata.ts` then guarantees it whatever the native code does, and can be tested without a phone. It walks the segments after `FFD8` until `FFDA` (start of scan) and works from a **keep list**: the picture's own segments (`DB`, `C0` to `CF`, `DD`), `APP0`, `APP14`, and `APP2` only when it starts with `ICC_PROFILE` (the colours). Everything else goes: EXIF, GPS, XMP, IPTC, comments, maker notes, depth or HDR extras. Inside a scan `FF` is only ever followed by `00` or `D0` to `D7`, so any other marker ends it: another segment (treated as above) or `FFD9`, the end. It stops at that **first** `FFD9` and drops anything after it, because some files carry a second picture there with its own location. Bytes that don't start with `FFD8`, that have no `FFD9`, or whose segment length runs past the end, throw: that photo "couldn't be used".

The server can't open a picture in SQL, so stripping is enforced by the app only. Someone with a modified app could upload their own photo with its location in it. They couldn't do it to anyone else's. Closing that needs a server that decodes images; left out.

---

## 7. Who can open a photo, and when

Files: `photos/<photo id>/card.jpg` and `/full.jpg` in a private bucket. The id is a random UUID made by the server. The app asks Storage for the file with the account's own sign-in; Storage applies the caller's `select` policy, which calls `api.can_read_photo`, at every open. *(Corrected 2026-12-26: no signed links.)*

| Moment | Who can open it | Notes |
|---|---|---|
| Uploaded, not saved | nobody, not even the uploader | the composer shows its own copy |
| Story saved | everyone with `coowner` access | |
| Shared, invite accepted | plus those readers, for the photos in the current version | |
| Reader removed, or leaves; helper removed; page handed over | stop at once | it is the same function that decides the story (`app.story_access`) |
| Photo taken off in an edit | readers stop at once; people in the story keep it through History, **but only those who may see a version that has it** (SEC-5) | someone added later can't open a photo removed before they were added |
| Kept off my page | unchanged | the story leaves that page, not its people. The page doesn't list it, so its photos aren't there either |
| Story deleted | readers stop at once; people in it only through History | |
| Restored | as before the delete | |
| Permanently deleted, or erased with a page | stop at once for everyone | rows go by cascade, files by the sweep |
| Memory | the memory's own people, never the original's readers | memories already follow `story_people` |
| Account closing | it can open none; others are unaffected | |
| Account closed | photos on its stories stay; unsaved ones are erased; its id is on no file | |
| Page erased but kept as a name | its face is erased | |
| Face | whoever has a role on that page now | |

**Nothing is handed out that outlasts access.** *(Corrected 2026-12-26; this said a link works for 5 minutes.)* The read rule allows only opening a file while signed in, so making a signed link, listing and copying are refused for every account. A picture already on someone's screen, or a screenshot of it, can't be taken back, and the app doesn't pretend otherwise.

Hidden and non-existent photos give the same answer: Storage says "Either the object does not exist or you do not have access to it", and `can_read_photo` returns false for both.

**Limits enforced by the server:** JPEG only and 3 MB a file (bucket settings, on upload; checked again when saving), 4 per version, words up to 200 characters, 60 started per account per hour, upload within an hour of starting, no overwriting and no deleting by the app (there are no such policies). Storage checks the declared type, not the bytes; a lying client only gets a file served as `image/jpeg` that doesn't draw.

**Clean-up.** `app.sweep_photos()` runs every 5 minutes and compares: any file whose photo row is gone is deleted through the Storage API, again each run until it is gone. There is no queue to lose and no list of deletion paths to keep complete. It also drops photos never saved within 24 hours.

---

## 8. App contract

> *Corrected 2026-12-26.* `photoUrls`, `createSignedUrls`, the batching and the 4-minute refresh below were replaced. The contract has `photoRequest(id, size)`, which returns an address and the sign-in to open it with (`src/api/contract.ts`), and `src/photos/usePhotoUrl.ts` uses it. Read the code, not this section, for the client side.

`src/api/contract.ts`:

```ts
export type Photo = { id: string; caption: string; width: number; height: number };
export type PhotoSize = 'card' | 'full';
/** Files ready to upload: JPEG, no metadata. full: null for a face. */
export type PhotoFiles = { width: number; height: number; card: ArrayBuffer; full: ArrayBuffer | null };

// StoryBase (so both live and deleted; [] when deleted)
photos?: Photo[];
// StoryVersion
photos?: Photo[];
// StoryPerson, ProfileSummary: only for a viewer who can open that page
face?: string | null;
// StoryDraft. Left out on an edit: photos stay as they are. []: none.
photos?: { id: string; caption: string }[];

// StoriesApi
/** Uploads one photo; nobody can see it until it is saved with a story or as a face. Returns its id. */
uploadPhoto(files: PhotoFiles): Promise<string>;
/** Links that work for 5 minutes, keyed `${id}/${size}`. A photo you can't open is simply missing. */
photoUrls(wanted: { id: string; size: PhotoSize }[]): Promise<Record<string, string>>;
/** Owner or helper. null removes it. */
setFace(profileId: string, photoId: string | null): Promise<void>;
```

`photos` and `face` are optional so existing fixtures keep compiling; read them as `?? []` / `?? null`.

`src/api/supabase.ts`:

```ts
const files = client.storage.from('photos');

uploadPhoto: async ({ width, height, card, full }) => {
  const id = await call<string>('start_photo', { p_width: width, p_height: height });
  for (const [size, bytes] of [['card', card], ['full', full]] as const) {
    if (!bytes) continue;
    const { error } = await files.upload(`${id}/${size}.jpg`, bytes, { contentType: 'image/jpeg', cacheControl: '0' });
    if (error) throw toApiError(error);
  }
  return id;
},
photoUrls: async (wanted) => {
  if (wanted.length === 0) return {};
  const { data, error } = await files.createSignedUrls(wanted.map((w) => `${w.id}/${w.size}.jpg`), 300);
  if (error) throw toApiError(error);
  return Object.fromEntries((data ?? []).flatMap((d) => (d.signedUrl && !d.error && d.path ? [[d.path.replace(/\.jpg$/, ''), d.signedUrl]] : [])));
},
setFace: (profileId, photoId) => call('set_face', { p_profile: profileId, p_photo: photoId }),
```

`create_story`, `add_memory` and `edit_story` send `p_photos: d.photos ?? null`. A new story sends `photos` only if this composer has held a photo since it opened (then `[]` if they were all removed), and nothing otherwise; 9.1 says why. If one of the two files fails, the whole photo is started again with a new id; the leftover is swept. Pass `AbortSignal.timeout`-style 60 s limits through a wrapper promise that rejects with `ApiError('network', …)`. `toApiError` maps a Storage error with no status to `network`: extend its test `!error.code && /fetch|network/i` to look at `error.name === 'StorageUnknownError'` too.

`src/photos/usePhotoUrl.ts`: `usePhotoUrl(id, size)`:
- a small batcher collects requests for 10 ms, removes duplicates and makes one `photoUrls` call (groups of at most 100). A feed of 20 cards is one call, not 40;
- React Query key `['photo', id, size]`, `staleTime` 4 min, `gcTime` 5 min, `retry` 1. While the query is fetching, the photo counts as loading, so a link from an earlier visit is never tried after it ran out. A missing link is `null` = failed;
- **a picture already on screen stays.** `Photo` keeps the link that loaded (set in `onLoad`) and goes on using it, whatever happens to the query. Links are refetched when the app comes back to the front; without this rule every photo on a page left open for five minutes would blank or flicker. It is dropped when the photo id changes, or when a refetch says the photo can't be opened any more (`null`);
- `expo-image` gets `source={{ uri, cacheKey: `${id}/${size}` }}` and `cachePolicy="memory"`. Files never change under an id, so the key is safe and a renewed link doesn't download again;
- on image error, refetch the link once; then show the failed state. Pull to refresh and **Try again** clear that state and invalidate `['photo']`.

`SessionProvider`: where it calls `client.clear()`, also `void Image.clearMemoryCache()`.

`hooks.ts`: `useUploadPhoto()` (no invalidation), `useSetFace()` (invalidates `profileKeys(id)`). Editing, restoring and deleting already refresh stories, history and books.

Composer props, so it stays testable: `pickPhotos?: (places: number) => Promise<{ photos: LocalPhoto[]; failed: number }>` and `uploadPhoto?: (p: LocalPhoto) => Promise<string>`; without them the photo section isn't shown. `ComposerInitial` gains `photos?: Photo[]`. One hook `usePhotoSource()` in `src/photos/` supplies both props to the three screens. An edit always sends `photos`, including `[]`, but only when the photo section is shown; without the two props it leaves `photos` out, so a composer that can't show photos can't remove them.

---

## 9. Migration: `supabase/migrations/20261225020000_photos.sql`

**Read this first.** Wave 1 replaces most of the functions below again, so neither this SQL nor `photos_migration_with_save_once.sql` can be applied as it stands: it would undo security fixes. Start from `photos_migration_with_save_once.sql`, and for each replaced function copy the **last definition after wave 1** and add only the photo lines (diff the ready file against 652007d to see them):

| Function | Wave 1 source to copy |
|---|---|
| `app.saved_before`, `api.create_story`, `api.add_memory` | `20261225010100_save_once.sql` (the ready file already matches it) |
| `app.erase_page_now` | `20261225010300_sharing_follows_the_person.sql` |
| `app.story_json`, `api.story_history`, `api.restore_version` | `20261225010400_story_life.sql` |
| `api.edit_story`, `app.profile_json` | unchanged by wave 1 |

Two rules to add:
- `api.can_read_photo`, co-owner branch: replace `return true` with "some version of the story that has this photo passes `app.can_see_version(me, version id)`". Without it, someone added to a story could open a picture removed before they were added (SEC-5). pgTAP: that case, and the teller's side still sees all.
- Restoring a version you may not see is refused before its photos are looked at.

Rerun the md5 comparison: only the functions above may change, and all wave 1 pgTAP files must still pass. In `photos.test.sql` a purge by one of two sides now waits 30 days, so the erase checks must use a story nobody else looks after, or run `app.finish_story_purges()` on a backdated one.

Also at `docs/design/round-5/photos_migration.sql`. The replaced functions are the last definitions by filename order at 652007d with only the photo lines added.

```sql
-- Photos (US-MEDIA-01 to -04, US-DELETE-13, US-SELF-04 photo part).
--
-- * app.photos: one row per picture. It belongs to one story, or is one page's
--   face, or is still waiting to be saved. It never moves between stories.
-- * app.story_version_photos: which photos, in which order and with which
--   words, each version of a story has.
-- * Bucket "photos" is private. Files: <photo id>/card.jpg, <photo id>/full.jpg.
--   The app may add a file only for a photo it just started, may read one only
--   while api.can_read_photo says so, and may never change or delete one.
-- * app.sweep_photos (pg_cron, every 5 minutes) removes files whose photo row
--   is gone, whatever removed it, and photos never saved within a day.
--
-- Needs [storage] enabled = true. Replaces the last definitions of
-- api.create_story, api.add_memory, api.edit_story, api.restore_version,
-- api.story_history, app.story_json, app.profile_json, app.erase_page_now.

create table app.photos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  made_by uuid references app.accounts (id) on delete set null,
  story_id uuid references app.stories (id) on delete cascade,
  profile_id uuid references app.profiles (id) on delete cascade,
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  check (story_id is null or profile_id is null)
);
create unique index photos_one_face on app.photos (profile_id) where profile_id is not null;
create index photos_by_story on app.photos (story_id) where story_id is not null;
create index photos_by_maker on app.photos (made_by, created_at);
alter table app.photos enable row level security;

create table app.story_version_photos (
  version_id uuid not null references app.story_versions (id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  photo_id uuid not null references app.photos (id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 200),
  primary key (version_id, position),
  unique (version_id, photo_id)
);
create index story_version_photos_by_photo on app.story_version_photos (photo_id);
alter table app.story_version_photos enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function app.face_of(p_profile uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from app.photos where profile_id = p_profile
$$;

-- A version's photos as the app shows them.
create function app.version_photos(p_version uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'caption', vp.caption, 'width', p.width, 'height', p.height) order by vp.position), '[]'::jsonb)
  from app.story_version_photos vp join app.photos p on p.id = vp.photo_id
  where vp.version_id = p_version
$$;

-- The same photos as [{id, caption}], for comparing and copying.
create function app.photo_list(p_version uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', vp.photo_id, 'caption', vp.caption) order by vp.position), '[]'::jsonb)
  from app.story_version_photos vp where vp.version_id = p_version
$$;

-- Every named file is there, is a JPEG and is within 3 MB. The bucket checks
-- type and size on upload; this checks again before anything is saved.
create function app.photo_uploaded(p_photo uuid, p_sizes text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = cardinality(p_sizes)
  from storage.objects o
  where o.bucket_id = 'photos'
    and o.name = any (select p_photo::text || '/' || z || '.jpg' from unnest(p_sizes) z)
    and o.metadata ->> 'mimetype' = 'image/jpeg'
    and (o.metadata ->> 'size')::bigint between 1 and 3145728
$$;

-- Checks the photos sent with a story and returns them as [{id, caption}].
-- A photo must already be in this story, or be one the caller just added and
-- has not used anywhere: seeing a photo never lets anyone put it elsewhere.
create function app.check_photos(p_actor uuid, p_story uuid, p_photos jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  pid uuid;
  words text;
  ph app.photos;
  seen uuid[] := '{}';
  result jsonb := '[]'::jsonb;
  gone constant text := 'One of these photos isn''t available any more. Remove it and add it again.';
begin
  if p_photos is null or p_photos = 'null'::jsonb then return result; end if;
  if jsonb_typeof(p_photos) <> 'array' then perform app.invalid('Those photos couldn''t be read.'); end if;
  if jsonb_array_length(p_photos) > 4 then perform app.invalid('A story can hold up to 4 photos.'); end if;
  for item in select e.value from jsonb_array_elements(p_photos) with ordinality e order by e.ordinality loop
    if jsonb_typeof(item) <> 'object'
       or coalesce(item ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform app.invalid('Those photos couldn''t be read.');
    end if;
    pid := (item ->> 'id')::uuid;
    words := coalesce(app.clean(item ->> 'caption'), '');
    if char_length(words) > 200 then perform app.invalid('Those words about a photo are too long.'); end if;
    if pid = any (seen) then perform app.invalid('The same photo is there twice.'); end if;
    seen := seen || pid;
    select * into ph from app.photos where id = pid for update;
    if ph.id is null then perform app.invalid(gone); end if;
    if ph.story_id is not null and ph.story_id = p_story then
      null;
    elsif ph.story_id is null and ph.profile_id is null and ph.made_by = p_actor then
      if not app.photo_uploaded(pid, array['card', 'full']) then
        perform app.invalid('A photo didn''t finish uploading. Try again.');
      end if;
    else
      perform app.invalid(gone);
    end if;
    result := result || jsonb_build_object('id', pid, 'caption', words);
  end loop;
  return result;
end $$;

-- Files keep no link to who uploaded them, so erasing an account is never
-- blocked by, or leaves its id on, a file.
create function app.disown_photo_files(p_photos uuid[]) returns void
language sql security definer set search_path = '' as $$
  update storage.objects set owner = null, owner_id = null
  where bucket_id = 'photos'
    and name = any (select id::text || '/' || z || '.jpg' from unnest(p_photos) id, unnest(array['card', 'full']) z)
$$;

-- Puts checked photos on a version.
create function app.keep_photos(p_story uuid, p_version uuid, p_photos jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare fresh uuid[];
begin
  with taken as (
    update app.photos set story_id = p_story
    where story_id is null and profile_id is null
      and id in (select (e ->> 'id')::uuid from jsonb_array_elements(p_photos) e)
    returning id)
  select coalesce(array_agg(id), '{}') into fresh from taken;
  if cardinality(fresh) > 0 then perform app.disown_photo_files(fresh); end if;
  insert into app.story_version_photos (version_id, position, photo_id, caption)
  select p_version, e.ordinality, (e.value ->> 'id')::uuid, e.value ->> 'caption'
  from jsonb_array_elements(p_photos) with ordinality e;
end $$;

-- ---------------------------------------------------------------------------
-- API
-- ---------------------------------------------------------------------------

-- Before uploading: makes the photo and returns its id. The app then uploads
-- <id>/card.jpg and <id>/full.jpg within the hour.
create function api.start_photo(p_width int, p_height int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  pid uuid;
begin
  if p_width is null or p_height is null or p_width not between 1 and 10000 or p_height not between 1 and 10000 then
    perform app.invalid('That photo couldn''t be read. Try another one.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('photo:' || me::text, 0));
  if (select count(*) from app.photos where made_by = me and created_at > now() - interval '1 hour') >= 60 then
    perform app.invalid('That''s a lot of photos at once. Wait an hour, then add more.');
  end if;
  insert into app.photos (made_by, width, height) values (me, p_width, p_height) returning id into pid;
  return pid;
end $$;

-- Owner or helper: the page's face. null takes it off. The old one is erased.
create function api.set_face(p_profile uuid, p_photo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  ph app.photos;
begin
  if app.role_for(me, p_profile) is null then perform app.not_found('This person isn''t available.'); end if;
  perform 1 from app.profiles where id = p_profile for update;
  if p_photo is not null then
    select * into ph from app.photos where id = p_photo for update;
    if ph.id is null or ph.made_by is distinct from me or ph.story_id is not null or ph.profile_id is not null
       or not app.photo_uploaded(p_photo, array['card']) then
      perform app.invalid('That photo didn''t finish uploading. Try again.');
    end if;
  end if;
  delete from app.photos where profile_id = p_profile;
  if p_photo is null then
    perform app.audit(me, 'profile.photo_removed', p_profile);
    return;
  end if;
  update app.photos set profile_id = p_profile where id = p_photo;
  perform app.disown_photo_files(array[p_photo]);
  perform app.audit(me, 'profile.photo_set', p_profile);
end $$;

-- Storage asks these two for every file (policies below). They live in api, not
-- app, because every migration ends by revoking execute on schema app. Called
-- directly they answer only true or false about the caller, and false is the
-- same for a hidden photo and one that never existed.
create function api.can_read_photo(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  ph app.photos;
  access text;
begin
  if me is null or p_path !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(card|full)\.jpg$' then return false; end if;
  if not exists (select 1 from app.accounts where id = me and closing_at is null) then return false; end if;
  select * into ph from app.photos where id = split_part(p_path, '/', 1)::uuid;
  if ph.profile_id is not null then return app.role_for(me, ph.profile_id) is not null; end if;
  if ph.story_id is null then return false; end if;
  access := app.story_access(me, ph.story_id);
  -- The people in it see every version (History), deleted or not.
  if access = 'coowner' then return true; end if;
  -- Someone it was shared with sees only what the story shows today.
  if access = 'reader' then
    return exists (
      select 1 from app.stories s
      join app.story_version_photos vp on vp.version_id = (app.latest_content(s.id)).id
      where s.id = ph.story_id and not s.is_deleted and vp.photo_id = ph.id);
  end if;
  return false;
end $$;

create function api.can_add_photo(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or p_path !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(card|full)\.jpg$' then return false; end if;
  return exists (
    select 1 from app.photos p join app.accounts a on a.id = p.made_by
    where p.id = split_part(p_path, '/', 1)::uuid and p.made_by = me and a.closing_at is null
      and p.story_id is null and p.profile_id is null and p.created_at > now() - interval '1 hour');
end $$;

-- New arguments need new functions: with both kept, a call without photos
-- would match two.
drop function api.create_story(uuid, text, text, jsonb);
drop function api.add_memory(uuid, uuid, text, text, jsonb);
drop function api.edit_story(uuid, uuid, text, text, jsonb);

create or replace function api.create_story(p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_photos jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  others uuid[] := app.validate_draft(me, p_teller, p_title, p_body, p_occurred);
  sid uuid;
  vid uuid;
  photos jsonb := app.check_photos(me, null, p_photos);
begin
  insert into app.stories (created_by, occurred_sort) values (me, app.occurred_sort(p_occurred)) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred)
  returning id into vid;
  perform app.keep_photos(sid, vid, photos);
  perform app.set_story_people(sid, p_teller, others);
  perform app.audit(me, 'story.created', null, sid);
  return sid;
end $$;

create or replace function api.add_memory(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_photos jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  root app.stories;
  sid uuid;
  vid uuid;
  photos jsonb;
begin
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  select o.* into root from app.stories s join app.stories o on o.id = coalesce(s.reply_to, s.id)
  where s.id = p_story;
  if root.id is null or app.story_access(me, root.id) is null then
    perform app.not_found('This story isn''t available.');
  end if;
  -- Hold the original still while its people are copied.
  perform 1 from app.stories where id = root.id for update;
  if root.is_deleted then perform app.invalid('This story has been deleted, so it can''t take new memories.'); end if;
  -- Only if the story it answered was erased: memories don't take memories of their own.
  if root.is_memory then perform app.invalid('This memory can''t take memories of its own.'); end if;
  perform app.validate_memory(me, array(select profile_id from app.story_people where story_id = root.id),
    p_teller, p_title, p_body, p_occurred);
  photos := app.check_photos(me, null, p_photos);
  insert into app.stories (created_by, occurred_sort, reply_to, is_memory)
  values (me, app.occurred_sort(p_occurred), root.id, true) returning id into sid;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (sid, 1, me, 'content', p_teller, app.teller_display_for(me, p_teller), app.clean(p_title), app.clean(p_body), p_occurred)
  returning id into vid;
  perform app.keep_photos(sid, vid, photos);
  perform app.set_story_people(sid, p_teller, '{}');
  perform app.audit(me, 'story.memory_added', null, sid);
  return sid;
end $$;

create or replace function api.edit_story(p_story uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb, p_photos jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  prev app.story_versions := app.latest_content(p_story);
  others uuid[] := '{}';
  vid uuid;
  photos jsonb;
begin
  if s.is_deleted then perform app.invalid('Restore this story before editing it.'); end if;
  if s.is_memory then
    perform app.validate_memory(
      me, app.memory_people(p_story) || prev.teller_profile_id, p_teller, p_title, p_body, p_occurred,
      prev.teller_profile_id, app.mentioned_ids(prev.body)
    );
  else
    others := app.validate_draft(
      me, p_teller, p_title, p_body, p_occurred,
      prev.teller_profile_id, array_append(app.mentioned_ids(prev.body), prev.teller_profile_id)
    );
  end if;
  -- Left out: the photos stay as they are. An empty list takes them all off.
  photos := case when p_photos is null or p_photos = 'null'::jsonb then app.photo_list(prev.id) else app.check_photos(me, p_story, p_photos) end;
  if prev.teller_profile_id = p_teller and prev.title = app.clean(p_title)
     and prev.body = app.clean(p_body) and prev.occurred is not distinct from p_occurred
     and app.photo_list(prev.id) = photos then
    perform app.invalid('Nothing has changed.');
  end if;
  -- Keep the saved teller name unless the teller changes.
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred)
  values (p_story, s.current_version + 1, me, 'content', p_teller,
    case when p_teller = prev.teller_profile_id then prev.teller_display else app.teller_display_for(me, p_teller) end, app.clean(p_title), app.clean(p_body), p_occurred)
  returning id into vid;
  perform app.keep_photos(p_story, vid, photos);
  update app.stories set current_version = s.current_version + 1, occurred_sort = app.occurred_sort(p_occurred),
    updated_at = now() where id = p_story;
  perform app.set_story_people(p_story, p_teller, others);
  perform app.audit(me, 'story.edited', null, p_story);
end $$;

create or replace function api.restore_version(p_story uuid, p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  src app.story_versions;
  cur app.story_versions;
  vid uuid;
begin
  select * into src from app.story_versions where id = p_version and story_id = p_story;
  if src.id is null or src.kind <> 'content' then perform app.invalid('That version has no content to restore.'); end if;
  select * into cur from app.story_versions where story_id = p_story and number = s.current_version;
  -- Only a teller and mentions the restorer could choose, or that are in the
  -- current content already.
  if s.is_memory then
    perform app.validate_memory(
      me, app.memory_people(p_story) || (app.latest_content(p_story)).teller_profile_id,
      src.teller_profile_id, src.title, src.body, src.occurred,
      (app.latest_content(p_story)).teller_profile_id, app.mentioned_ids((app.latest_content(p_story)).body)
    );
  else
    perform app.validate_draft(
      me, src.teller_profile_id, src.title, src.body, src.occurred,
      (app.latest_content(p_story)).teller_profile_id,
      array_append(app.mentioned_ids((app.latest_content(p_story)).body), (app.latest_content(p_story)).teller_profile_id)
    );
  end if;
  if cur.kind = 'content' and cur.teller_profile_id = src.teller_profile_id and cur.title = src.title
     and cur.body = src.body and cur.occurred is not distinct from src.occurred
     and app.photo_list(cur.id) = app.photo_list(src.id) then
    perform app.invalid('This is already the current version.');
  end if;
  insert into app.story_versions (story_id, number, editor_id, kind, teller_profile_id, teller_display, title, body, occurred, restored_from)
  values (p_story, s.current_version + 1, me, 'content', src.teller_profile_id, src.teller_display, src.title, src.body, src.occurred, src.id)
  returning id into vid;
  perform app.keep_photos(p_story, vid, app.photo_list(src.id));
  update app.stories set current_version = s.current_version + 1, is_deleted = false,
    occurred_sort = app.occurred_sort(src.occurred), updated_at = now() where id = p_story;
  perform app.set_story_people(
    p_story, src.teller_profile_id,
    array(select id from unnest(app.mentioned_ids(src.body)) id where id <> src.teller_profile_id)
  );
  perform app.audit(me, 'story.restored', null, p_story);
end $$;

create or replace function api.story_history(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  if app.story_access(me, p_story) is null then perform app.not_found('This story isn''t available.'); end if;
  -- Readers see the current version only.
  if app.story_access(me, p_story) = 'reader' then perform app.deny('Only the people in a story can see its history.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', v.id,
      'number', v.number,
      'kind', v.kind,
      'createdAt', v.created_at,
      'editorName', app.account_name(v.editor_id),
      'editedByMe', v.editor_id = me,
      'title', v.title,
      'body', v.body,
      'occurred', v.occurred,
      'photos', app.version_photos(v.id),
      'tellerProfileId', v.teller_profile_id,
      'tellerName', case when v.teller_profile_id is not null then app.visible_name(me, v.teller_profile_id, v.body, v.teller_display) end,
      'tellerIsMe', exists (select 1 from app.accounts a where a.id = me and a.self_profile_id = v.teller_profile_id),
      'restoredFromNumber', (select r.number from app.story_versions r where r.id = v.restored_from)
    ) order by v.number desc)
    from app.story_versions v where v.story_id = p_story
  ), '[]'::jsonb);
end $$;

create or replace function app.story_json(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (select * from app.stories where id = p_story),
  c as (select * from app.latest_content(p_story)),
  last as (
    select v.* from app.story_versions v where v.story_id = p_story order by v.number desc limit 1
  )
  select jsonb_build_object(
    'id', s.id,
    'createdAt', s.created_at,
    'createdByName', app.account_name(s.created_by),
    'createdByMe', s.created_by = p_viewer,
    'writerIsTeller', exists (
      select 1 from app.accounts a where a.id = s.created_by and a.self_profile_id = c.teller_profile_id),
    'isDeleted', s.is_deleted,
    'versionCount', s.current_version,
    'lastEditedAt', last.created_at,
    'lastEditorName', app.account_name(last.editor_id),
    'lastEditedByMe', last.editor_id = p_viewer,
    'title', case when s.is_deleted then null else c.title end,
    'body', case when s.is_deleted then null else c.body end,
    'occurred', case when s.is_deleted then null else c.occurred end,
    'tellerProfileId', case when s.is_deleted then null else c.teller_profile_id end,
    'currentVersionId', c.id,
    'photos', case when s.is_deleted then '[]'::jsonb else app.version_photos(c.id) end,
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sp.profile_id,
        'displayName', app.visible_name(p_viewer, sp.profile_id, c.body, case when sp.is_teller then c.teller_display end),
        'isTeller', sp.is_teller,
        'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = sp.profile_id),
        'canOpen', app.role_for(p_viewer, sp.profile_id) is not null,
        -- Their face, only for someone who can open their page.
        'face', case when app.role_for(p_viewer, sp.profile_id) is not null then app.face_of(sp.profile_id) end
      ) order by sp.is_teller desc)
      from app.story_people sp where sp.story_id = s.id
    ), '[]'::jsonb),
    'access', app.story_access(p_viewer, s.id),
    -- The teller's side may widen the audience (B6); a memory is never shared further.
    'canShare', not s.is_deleted and not s.is_memory and app.role_for(p_viewer, c.teller_profile_id) is not null,
    'canPurge', s.is_deleted and app.may_change_story(p_viewer, s.id) and app.removal_count(s.id) <= 2,
    'isMemory', s.is_memory,
    -- The original, only for a viewer who can open it.
    'replyTo', case when s.reply_to is not null and app.story_access(p_viewer, s.reply_to) is not null
      then s.reply_to end
  )
  from s, c, last
$$;

create or replace function app.profile_json(p_viewer uuid, p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'bio', p.bio,
    'label', (select label from app.relationship_labels where account_id = p_viewer and profile_id = p.id),
    'role', pa.role,
    'isGhost', not exists (select 1 from app.accounts a where a.self_profile_id = p.id),
    'isSelf', exists (select 1 from app.accounts a where a.id = p_viewer and a.self_profile_id = p.id),
    'storyCount', (select count(*) from app.story_people sp where sp.profile_id = p.id),
    'isRemembered', p.remembered_at is not null,
    'passedYear', p.passed_year,
    'face', app.face_of(p.id)
  )
  from app.profiles p
  join app.profile_access pa on pa.profile_id = p.id and pa.account_id = p_viewer
  where p.id = p_profile
$$;

create or replace function app.erase_page_now(p_actor uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor_self uuid := (select self_profile_id from app.accounts where id = p_actor);
  gone uuid[];
  left_behind uuid[];
  s uuid;
begin
  select coalesce(array_agg(i.story_id), '{}') into gone
  from app.story_involvement i
  where i.profile_id = p_profile
    and not exists (
      select 1 from app.story_people sp join app.profile_access pa on pa.profile_id = sp.profile_id
      where sp.story_id = i.story_id and pa.account_id <> p_actor)
    and not exists (
      select 1 from app.story_audience au join app.profile_access pa on pa.profile_id = au.profile_id
      where au.story_id = i.story_id and pa.account_id <> p_actor)
    and not exists (
      select 1 from app.story_involvement j
      where j.story_id = i.story_id and j.profile_id <> p_profile and j.profile_id is distinct from actor_self
        and exists (select 1 from app.profile_access pa where pa.profile_id = j.profile_id));
  select coalesce(array_agg(distinct j.profile_id), '{}') into left_behind
  from app.story_involvement j
  where j.story_id = any (gone) and j.profile_id <> p_profile;

  foreach s in array gone loop
    delete from app.stories where id = s;
    perform app.audit(p_actor, 'story.purged', null, s);
  end loop;

  update app.profile_offers set status = 'cancelled', decided_at = now()
  where profile_id = p_profile and status = 'pending';
  update app.profile_requests set status = 'declined', decided_at = now(), decided_by = p_actor, closed_reason = 'closed'
  where profile_id = p_profile and status = 'pending';
  update app.accounts set self_profile_id = null where self_profile_id = p_profile;
  if exists (select 1 from app.story_involvement where profile_id = p_profile) then
    delete from app.relationship_labels where profile_id = p_profile;
    delete from app.profile_access where profile_id = p_profile;
    update app.profiles set bio = '' where id = p_profile;
    -- The page stays only as a name, so its face goes too.
    delete from app.photos where profile_id = p_profile;
  else
    delete from app.profiles where id = p_profile;
  end if;

  delete from app.profiles p
  where p.id = any (left_behind)
    and not exists (select 1 from app.story_involvement i where i.profile_id = p.id)
    and not exists (select 1 from app.profile_access pa where pa.profile_id = p.id)
    and not exists (select 1 from app.accounts a where a.self_profile_id = p.id);
  perform app.audit(p_actor, 'profile.erased', p_profile);
end $$;

-- ---------------------------------------------------------------------------
-- Private bucket and its two policies. No update or delete policy: a saved
-- photo can't be swapped, and only the sweep removes files.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and api.can_read_photo(name));
create policy photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and api.can_add_photo(name));

-- ---------------------------------------------------------------------------
-- Clean-up
-- ---------------------------------------------------------------------------

-- Erasing an account drops its unsaved photos and its id on their files.
create function app.accounts_release_photos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare waiting uuid[];
begin
  select coalesce(array_agg(id), '{}') into waiting
  from app.photos where made_by = old.id and story_id is null and profile_id is null;
  perform app.disown_photo_files(waiting);
  delete from app.photos where id = any (waiting);
  return old;
end $$;
create trigger accounts_release_photos before delete on app.accounts
  for each row execute function app.accounts_release_photos();

-- Files are deleted through the Storage API (deleting the row in SQL would
-- leave the file behind). A file whose photo is gone is asked for again every
-- run until it is gone. Returns how many were asked for, or -1 when the two
-- secrets are missing.
create function app.sweep_photos() returns int
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  key text;
  f record;
  n int := 0;
begin
  delete from app.photos
  where story_id is null and profile_id is null and created_at < now() - interval '24 hours';
  select decrypted_secret into base from vault.decrypted_secrets where name = 'photos_api_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'photos_service_key';
  if base is null or key is null then
    raise warning 'Photo files are not being erased: set photos_api_url and photos_service_key in Vault.';
    return -1;
  end if;
  for f in
    select o.name from storage.objects o
    where o.bucket_id = 'photos'
      and not exists (select 1 from app.photos p where p.id::text = split_part(o.name, '/', 1))
    order by random() limit 200
  loop
    perform net.http_delete(
      url := base || '/storage/v1/object/photos/' || f.name,
      headers := jsonb_build_object('apikey', key),
      timeout_milliseconds := 10000);
    n := n + 1;
  end loop;
  return n;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('sweep-photos', '*/5 * * * *', 'select app.sweep_photos()');
  end if;
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;
grant execute on function app.finish_account_closures() to service_role;
```

### 9.1 Merging with the other round-5 specs

Two of them change the same functions. Whichever migration has the **latest filename must contain everyone's changes**.

- **Writing (`20261225010100_save_once.sql`)** adds `p_key` to `create_story` and `add_memory`. If it is in, which is the planned order, **don't use the SQL above. Use `docs/design/round-5/photos_migration_with_save_once.sql`** under the same filename. It was run on top of that spec's migration. It differs only here:
  - it drops the two `p_key` signatures and the old `app.saved_before`;
  - both functions end `(…, p_occurred, p_key uuid default null, p_photos jsonb default null)`, look the key up first, and only then call `app.check_photos(me, null, p_photos)`. The other way round, a repeat would be refused, because its photos already belong to the story;
  - `app.saved_before` takes `p_photos`. A repeat with the same words and photos changes nothing; one with different photos is saved as an edit; **null leaves the photos alone**. That last case is real: the first try saves everything but its answer is lost, the app is closed, and the draft comes back without its photos. Sending `[]` there would take the saved photos off the story, so the app sends nothing (section 8).
  If that spec's SQL has changed since, carry the change over by hand.
- **Writing, drafts:** photos **and their words** aren't kept in a draft (AsyncStorage is for the story's text). When a composer has photos, the "Kept on this phone until you save it." line becomes **Your story is kept on this phone until you save. Photos and their words aren't, so add them just before you save.** *(Corrected 2026-12-26 to what was built. "The words" could be read as the photos' words, which are lost too.)* The footer and problem line of that spec replace my "line above Save" position; the wording here stays, except that the story *is* kept: a failed photo shows the lines in 2.3. Its two "nothing changed" and "This story has changed" comparisons for an edit must include the photos and their words, or adding only a photo would close the sheet without saving it.
- **Reading (`…_story_seen_by.sql`)** adds `seenBy` to `app.story_json`. Keep both additions. On its story page the order is title, audience line, photo 1, words, body, other photos. Its page settings screen takes "Change photo / Remove photo" from "Edit details".
- **Returning ("Save a copy")**: its line about photos reads **Photos. A person's book has them, if you look after that person.** *(Corrected 2026-12-26: only someone who looks after a person can make their book.)*

---

## 10. Tests

Every test title starts with its US-ID; run `./e2e/scripts/trace.sh --write` after adding e2e tests.

### 10.1 pgTAP: `supabase/tests/database/photos.test.sql`

Ready to use with either migration at `docs/design/round-5/photos.test.sql`: 49 checks as real client roles through the two policies. It covers unsaved, half-uploaded, fifth photo, wrong file name, no started photo, share, unshare, edit, reader versus History, restore, memory versus reader, delete, purge, re-use in another story or as a face, face for owner / helper / reader / removed helper, closing and closed accounts, an erased page that stays as a name, an edit that leaves photos out, the sweep, and grants. With `p_key`, also copy the retry checks from `docs/design/round-5/pt/key.test.sql`. Add one: US-CONSENT-03, keeping a story off your page changes nobody's access to its photo.

### 10.2 `tests/e2e/photos.e2e.ts` (real Storage; three users: Alex, Sam, Robin)

`tests/e2e/support/stack.ts` gains `jpeg()`, the bytes of `e2e/fixtures/lake.jpg` after stripping, and `sweep()`, which runs `select app.sweep_photos()` through `docker exec` as the audit tests do.

- US-MEDIA-01: a story saved with two photos comes back with order, words and size; both links load as `image/jpeg`; a fifth is refused as `invalid`.
- US-MEDIA-01: a PNG and a file over 3 MB are refused by Storage.
- US-MEDIA-02: Robin's `photoUrls` for Alex's photo is empty, the same as for a made-up id; downloading the path directly fails with the same status and message; `/object/public/…` fails; `list()` shows Robin nothing.
- US-MEDIA-02: after sharing, Robin's link loads; after unsharing, a new link is refused. Decode the link's token and check `exp - iat` is 300 (no 5-minute wait).
- US-MEDIA-02: nobody can overwrite or remove a file, the uploader included.
- US-MEDIA-02: Sam can't put Alex's photo in his own story.
- US-MEDIA-03: replace a photo; History has the old one, Robin's feed doesn't; restore brings it back.
- US-DELETE-13: purge a story nobody else looks after, then its photos are refused at once; after `sweep()`, within 10 s, `list` with the service key shows no file. *(Corrected 2026-12-26.)*
- US-SELF-04: a helper sets Dad's face; the owner sees it; a reader's story has `face: null`; replacing it erases the old file.
- US-SELF-07: closing and finishing an account whose photo is on a shared story works, and the others still open it.

### 10.3 jest

- `src/photos/__tests__/stripJpegMetadata.test.ts` (US-MEDIA-01): the fixture has GPS EXIF, XMP, IPTC and a comment; after stripping no `Exif`, `GPS`, `http://ns.adobe.com` or comment bytes remain, the colour profile and the picture data are identical, an `APP2` that isn't a colour profile and bytes after the end are gone, doing it twice changes nothing; truncated and non-JPEG input throws.
- `src/photos/__tests__/usePhotoUrl.test.tsx`: 40 requests make one call; a link being refetched isn't used; a picture that has loaded stays through a refetch and goes when the answer is "missing"; one refetch on image error.
- `StoryComposer.test.tsx`: no photo section without the props; add, words, remove, 4-photo text; progress labels; a failed upload keeps everything and the retry uploads only what's missing; edit sends `[]` after removing the last, and leaves `photos` out without the props; a new story with no photos leaves them out; a picker that rejects shows its message; the History sentence; `dirty` with only a photo.
- `story.test.tsx`: card order and every VoiceOver sentence in 3.1; story page order and labels in 3.2; failed state.
- `Avatar.test.tsx`: face, initials while loading and after an error, hidden from VoiceOver.
- `ProfileHeader.test.tsx` / `PersonScreen.test.tsx`: add, change, remove with its question, errors.
- `book.test.ts`: figures and order, escaped words, face, a non-data `src` left out. Book screen: a failed photo stops the book and offers "Make it without photos".
- `largeText.test.tsx`: composer photo block stacks. `pageWording.test.ts` passes unchanged. `audience.test.ts`: the two new sentences.

### 10.4 Maestro

- `e2e/flows/photos.yaml` (US-MEDIA-01, US-SELF-04): `addMedia: ../fixtures/lake.jpg`, write a story, `add-photos`, choose the newest picture in the real iOS picker (`tapOn` label `Photo, .*` index 0, then `Add`), type words, save, check the feed card label, open the photo full screen, Close, then add a face through the crop screen (`Choose`). Keep it out of `main.yaml`, so a change in Apple's picker can't break the main run.
- `screens.yaml` doesn't use the picker. `e2e/scripts/add-photos.sh`, called after the seed, uploads the fixtures with the local `SECRET_KEY` and inserts the rows with `psql`: two photos on "Fishing at the lake" and a face for Grandma. New screens: `60-home-photo`, `61-story-photo`, `62-photo-full`, `63-create-photos`, `64-person-face`, `65-person-add-face`; the existing `23-history` and `24-edit` then show photos too. Add them to the table in `screens.sh`. They start at 60 because two other round-5 specs use 51 to 54.
- Fixtures: `e2e/fixtures/lake.jpg`, `porch.jpg`, `face.jpg`. **Drawn** pictures (a lake, a porch, a simple face), never photos of people. `lake.jpg` carries made-up EXIF with GPS 0,0.
- Once by hand on a real iPhone: pick a photo taken with location on, save it, download it from Studio and check with `mdls` or `exiftool` that no place is left; pick one HEIC, one portrait shot, one panorama, one stored only in iCloud (with and without signal), and four 48-megapixel ones together. Leave a story with a photo open for six minutes, lock and unlock: the photo is still there. Make a book with about 100 photos on the oldest iPhone supported; if it fails, use only each story's first photo above a tested number and say so on the screen.

---

## 11. Building it, in order

1. **Storage first, before any app code.** Set `[storage] enabled = true` in `supabase/config.toml` **and** `e2e/supabase/config.toml` (one line each), and `[storage.vector] enabled = false` in both (nothing here uses it). Local and free. An existing local stack must be restarted: `npx supabase stop && npm run db:start && npm run db:reset`; the image is downloaded once. Then apply the migration to the real Storage tables and check three things the stand-in couldn't: `create policy` on `storage.objects` is allowed for the migration role, the `update storage.objects set owner = null` in `disown_photo_files` works, and `auth.users` rows can be deleted afterwards. From reading Storage's migrations all three should work: `postgres` has full rights on the table and `objects` no longer has a foreign key to `auth.users`. If the owner update is refused anyway, stop and bring it back: without it a closed account's id stays on its files.
2. **Keys for the sweep.** `supabase/scripts/photo-keys.sh [--workdir e2e]` reads `SECRET_KEY` from `supabase status -o json` and stores two Vault secrets with `psql`: `photos_service_key`, and `photos_api_url` = `http://api.supabase.internal:8000` (Kong's name inside the stack's Docker network). It must replace earlier values and never print the key. Call it from `e2e/scripts/db.sh` after the reset and from `npm run db:reset`. Nothing is committed. Without it photos still work and access still ends at once; only files aren't erased, with a warning in the database log.
3. Migration, pgTAP, `npm run test:db`.
4. Contract, `supabase.ts`, `photos.e2e.ts`.
5. `src/photos/`, `Photo`, `Avatar`, story card and page, full screen, history.
6. Composer. 7. Faces. 8. Book. 9. Maestro, screens, docs.

Wave 2, batch 2A: 1 to 4, plus `src/photos/`, `Photo` and `Avatar`. Wave 3: reading and faces (3A), composer (3B), book (3D). Maestro and docs in wave 4. **Old app, new server:** calls without `p_photos` still work and an edit from an old app keeps the photos. **New app, old server:** don't ship, because every save would fail. **Undo:** drop the new objects and recreate the eight earlier functions; the files are lost, so back up the bucket first.

**Docs to change:** decisions.md (new dated section with D1 to D12 and the three points in section 1), architecture.md ("As built": Storage and its two rules, the sweep, the check at every open), permissions.md (rows "See its photos", "Set the face", and "Readers see only the current version's photos"), user-stories.md (MEDIA-01 to -04 and DELETE-13 built; SELF-04 photo part built, dates planned; F09, F40), README (Storage, the keys script, "photos on your phone need the LAN address too").

**Future migrations:** the two rule functions are in `api` because every migration ends with "revoke execute on all functions in schema app"; in `app` the next migration would silently make every photo unreadable. Leave them there.

---

## 12. Left out on purpose

| Left out | Why |
|---|---|
| Taking a photo in the app | Needs a permission question and a choice each time. The Camera app does it, and the picture is then first in the picker. The best next step, for photographing old prints. |
| Cropping, filters, reordering, "make first" | Remove and add again is enough for 4. |
| Life dates on a page | The other half of US-SELF-04; own design. |
| Erasing one photo from History | Needs the owner's answer to open question (b), 2026-10-30. |
| Tagging people in photos | US-MEDIA-07 is open and would change who can see a story. |
| Saving a photo out of the app | Needs another dependency. The book carries photos out. |
| Sending later, sending in the background | A story could become visible when nobody is looking. |
| Searching the words on photos | Worth adding with the next change to `search_stories`. |
| Moving a face when someone takes over a page made for them | Their sign-up page is deleted, and its face with it. Moving it would show it to that page's helpers without asking. |
| Video, storage quotas, prices | Decided or open elsewhere. |

## 13. Needs a real owner before real people's photos are stored

- Where it is hosted and what it costs: storage and downloads are the first part of Stories that grows with use. Rough size: 0.8 MB a photo for both files.
- How long hosting backups keep a deleted photo. The app says nothing about backups, and must not until this is known.
- Photos of children, and what to do when someone objects to a picture they are in. Both are open in decisions.md, and pictures make them more pressing.

# Stories

A social network centered on shared experiences and a durable archive of the people in our lives.

## Product thesis
Every story involves its author and at least one other person. A person need not register to be represented. A casual social feed can gradually become a collaborative biography and family archive.

**Status:** full local stack. iPhone app (Expo) + Supabase (Postgres, Auth, Storage) running on your Mac via Docker. Nothing is deployed, nothing is backed up, and there is no record of it being tried on a real iPhone, so don't keep the only copy of a real story in it.

What works: signing in with an emailed code; pages for people without an account; stories that are always about someone, with photos and a date as rough as you like; History and restore; unfinished stories kept on the phone; sharing one story by email, link or code; adding your memory to someone's story; asking someone to help with a page, handing it over, or "this is me"; search; one question a week and older stories on Home; a person's book as a PDF; a copy of everything you can read; permanent delete (at once if only you look after the people in the story, otherwise after 30 days' notice); closing your account.

Read `CLAUDE.md` and `docs/`: `architecture.md`, `decisions.md` (also what is waiting on the owner), `permissions.md`, `user-stories.md`, `by-hand-iphone-checks.md`, and the latest round in `audits/`.

## Run locally
Requirements: macOS, Node 22.13+, 24.3+ or 26+, Xcode with an iOS Simulator runtime, and Docker (we use [OrbStack](https://orbstack.dev)).

```bash
npm install
npm run db:start                 # local Supabase: migrations + fictional demo family + the key that lets it erase photo files
cp .env.example .env.local       # then paste the publishable key from `npx supabase status`
npm run ios                      # opens the app in Expo Go on the iOS Simulator
```

Sign in with any email. Codes don't leave your Mac: open **Mailpit** at http://127.0.0.1:54324 to read them.
Demo accounts in the seed: `alex@example.com` (owns Dad, Grandma, Uncle Ray) and `sam@example.com` (manages Dad).
Database admin UI (Studio): http://127.0.0.1:54323. Reset everything: `npm run db:reset`.

Use `npm run db:start` and `db:reset`, not the plain `supabase` commands: they also store the local Storage key (`supabase/scripts/photo-keys.sh`). Without it photos work, but the files of erased ones stay.

### After pulling a newer version
Your stories stay. `db:reset` isn't for this: it erases every story and photo and puts the demo family back.

```bash
npm install
npx supabase db dump --local --data-only -f ~/stories-backup.sql  # a copy of the words, just in case; keep it out of the repo. Photo files aren't in it
npx supabase stop                                                 # keeps the data; without it a newly added service (Storage, for photos) doesn't start
npm run db:start                                                  # starts it again and applies the new migrations
```

If `db:start` stops with `relation "storage.objects" does not exist`, the stack hadn't been stopped first: run the last two lines again. Nothing is lost.

### On your iPhone
1. Install **Expo Go**; put the phone on the same Wi-Fi as the Mac.
2. In `.env.local`, replace `127.0.0.1` with your Mac's LAN IP (`ipconfig getifaddr en0`).
3. `npm start` and scan the QR code with the Camera app. The first time, let Expo Go find devices on your network. Read sign-in codes in Mailpit on the Mac.

- If the app can't reach the server, open `http://<your Mac's LAN IP>:54321` in Safari on the phone. If that doesn't load either, it is the network or the Mac's firewall. The address changes when the Mac joins another network.
- Photos come from the same address, so nothing else is needed for them.
- `stories://` invite links need an installed build of the app and don't open in Expo Go. Type the code from the message instead: "Someone sent me a code" on the first screen.
- Use invented people. The checks only a real phone can do are in `docs/by-hand-iphone-checks.md`.

## Checks
```bash
npm run check     # typecheck + lint + story-ID check (trace.sh) + unit/component tests
npm run test:db   # database permission tests (pgTAP), needs db:start
npm run e2e:db    # start/reset the isolated e2e stack (ports 553xx, empty database)
npm run e2e:api   # full-stack API tests against it: email-code sign-up via Mailpit, 3 users
npm run test:e2e  # user-story suite against it: every API behaviour, as owner, manager, stranger, signed-out
npm run e2e       # UI end to end on the iOS Simulator with Maestro (~6 min)
npm run e2e:tour  # record the narrated-by-chapter tour clips into e2e/artifacts/ (~8 min)
./e2e/scripts/cache-check.sh   # does the phone keep sign-ins, stories or photos it shouldn't? (Simulator, ~5 min)
npm run screens   # a picture of every screen: default, largest text, dark
```

Only `npm run check` needs nothing running. To run the database tests without the shared stack being touched, use a throwaway database (about 15 seconds; the local stack must be up, because its sign-in tables are copied):

```bash
./supabase/scripts/pgtest.sh mytest "$PWD"                                         # every pgTAP file
./supabase/scripts/pgtest.sh mytest "$PWD" supabase/tests/database/photos.test.sql # one file
./e2e/scripts/flow.sh e2e/flows/drafts.yaml                                         # one Simulator flow, on the e2e stack
```

### User-story tests
`npm run test:e2e` (after `npm run e2e:db`) runs `tests/e2e/`: one file per area, each test named with the ID of the story in `docs/user-stories.md` that it checks (`US-AUTH-01: …`) and listed in `tests/e2e/coverage.md`. It drives the app's real client code (`src/api`) with emailed sign-in codes, like `e2e:api`, and covers what the API does today, including refusals for managers, unrelated accounts and signed-out visitors. `it.todo` entries mark gaps found in the built behaviour. The tests of the audit trail, erasing and photo files read or run things in the database through `docker exec` into the e2e stack's database container.

Every test file signs people in with codes. The e2e stack allows 300 in 5 minutes (`e2e/supabase/config.toml`), so the whole suite fits; the everyday stack keeps the default of 30. To run part of it, name the files: `npm run test:e2e -- sharing photos`. No database reset is needed between runs.

`./e2e/scripts/trace.sh` checks that every test names a story that exists; `--write` regenerates `coverage.md`.

### End-to-end tests
`npm run e2e` resets a separate Supabase stack (its own database, ports 553xx and Mailpit at http://127.0.0.1:55324, so dev data is never touched), starts Metro on :8082 pointed at it, and drives the real app in Expo Go with [Maestro](https://maestro.mobile.dev) (`curl -Ls https://get.maestro.mobile.dev | bash`; needs Java: `brew install openjdk`).

The scenario (`e2e/flows/main.yaml`) signs up two new accounts with real emailed codes, then covers ghost profiles, mention-required stories, a story told by Dad about a person created inline, isolation between accounts, adding a manager, co-editing, delete/restore and handing a profile over. Results land in `e2e/artifacts/`: numbered checkpoint screenshots, `run.mp4`, `report.xml`, `metro.log`.

The other flows in `e2e/flows/` (drafts, reading, invites, the memory sheet, answering an offer, and more) run one at a time with `flow.sh`. Three have something special: `photos.yaml` chooses a drawn picture in the real iOS photo picker, and then `check-photos.sh` looks in the uploaded files for any trace of where or when it was taken; `long-story.yaml` runs at the largest text size; `returning.yaml` closes the app and opens it again to see that Home keeps this week's question.

`npm run screens` takes a picture of every screen three times (default, largest text, dark) into `e2e/artifacts/screens/`, with `index.md` saying who is signed in and what each shows. It adds to the fictional family first: photos (`add-photos.sh`), a story for Home to bring back this month (`make-older.sh`) and two invites (`make-invite.sh`).

`cache-check.sh` signs in, reads, writes with a photo, makes a book, closes the app while sharing it and signs out, and looks at the app's files after each step (US-PRIVACY-11). It runs in Expo Go, and clears Expo Go's data on the Simulator first. To check an installed app, which has its own native code for this, build one against the e2e stack (needs Xcode and CocoaPods; `ios/` is git-ignored, and `expo prebuild` changes a script in `package.json` that should be put back):

```bash
npx expo prebuild -p ios
EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY=<from: npx supabase status --workdir e2e> \
  xcodebuild -workspace ios/Stories.xcworkspace -scheme Stories -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/stories-build build
APP=/tmp/stories-build/Build/Products/Release-iphonesimulator/Stories.app ./e2e/scripts/cache-check.sh
```

Simulator quirks the flows handle (see `e2e/flows/common/`): the first tap after a screen loads can be swallowed, so `focus.yaml` re-taps until the field is focused; `hideKeyboard` doesn't work on iOS 27, so `dismiss_keyboard.yaml` presses Return. If text never appears, turn off the simulator's hardware keyboard.

## Layout
```
supabase/migrations/   Schema (app.*) and public API functions (api.*)
supabase/tests/        pgTAP: who may do what, and every rule the database keeps
supabase/scripts/      Throwaway test database, local Storage key
supabase/seed.sql      Fictional demo family, created through the API
src/api/               StoriesApi contract, Supabase implementation, React Query hooks
src/auth/              Session state and routing gates
src/app/               Expo Router screens
src/domain/            Pure helpers: mentions, fuzzy dates, draft validation, questions, book, copy
src/drafts/            Unfinished stories, kept on this phone
src/lib/               Supabase client; deleting what the phone keeps of requests
modules/no-url-cache/  Native code for an installed app: iOS stores no requests
src/photos/            Choosing, shrinking, sending and opening photos
src/ui/                Design system and shared components
tests/integration/     Full-stack API tests (e2e stack)
tests/e2e/             User-story suite, one file per area; coverage.md maps IDs to tests
e2e/                   Isolated e2e Supabase config, Maestro flows, runner scripts
docs/                  Product, decisions, permissions, user stories; audits/ has one file per round
```

# Stories

A social network centered on shared experiences and a durable archive of the people in our lives.

## Product thesis
Every story involves its author and at least one other person. A person need not register to be represented. A casual social feed can gradually become a collaborative biography and family archive.

**Status:** full local stack. iPhone app (Expo) + Supabase (Postgres, Auth) running on your Mac via Docker. Email-code sign-up/sign-in, onboarding, ghost profiles, mention-required stories, versioning, sharing with managers and handing profiles over. Nothing is deployed. See `CLAUDE.md` and `docs/` (especially `docs/architecture.md`, `docs/decisions.md`, `docs/permissions.md`).

## Run locally
Requirements: macOS, Node 20+, Xcode with an iOS Simulator runtime, and Docker (we use [OrbStack](https://orbstack.dev)).

```bash
npm install
npm run db:start                 # local Supabase: migrations + fictional demo family
cp .env.example .env.local       # then paste the publishable key from `npx supabase status`
npm run ios                      # opens the app in Expo Go on the iOS Simulator
```

Sign in with any email. Codes don't leave your Mac: open **Mailpit** at http://127.0.0.1:54324 to read them.
Demo accounts in the seed: `alex@example.com` (owns Dad, Grandma, Uncle Ray) and `sam@example.com` (manages Dad).
Database admin UI (Studio): http://127.0.0.1:54323. Reset everything: `npm run db:reset`.

### On your iPhone
1. Install **Expo Go**; put the phone on the same Wi-Fi as the Mac.
2. In `.env.local`, replace `127.0.0.1` with your Mac's LAN IP (`ipconfig getifaddr en0`).
3. `npm start` and scan the QR code. Read sign-in codes in Mailpit on the Mac.

## Checks
```bash
npm run check     # typecheck + lint + unit/component tests
npm run test:db   # database permission tests (pgTAP), needs db:start
npm run e2e:db    # start/reset the isolated e2e stack (ports 553xx, empty database)
npm run e2e:api   # full-stack API tests against it: email-code sign-up via Mailpit, 3 users
npm run test:e2e  # user-story suite against it: every API behaviour, as owner, manager, stranger, signed-out
npm run e2e       # UI end to end on the iOS Simulator with Maestro (~6 min)
npm run e2e:tour  # record the narrated-by-chapter tour clips into e2e/artifacts/ (~8 min)
```

### User-story tests
`npm run test:e2e` (after `npm run e2e:db`) runs `tests/e2e/`: one file per area, each test named with a provisional story ID (`US-AUTH-01: …`) and listed in `tests/e2e/coverage.md`. It drives the app's real client code (`src/api`) with emailed sign-in codes, like `e2e:api`, and covers what the API does today, including refusals for managers, unrelated accounts and signed-out visitors. `it.todo` entries mark gaps found in the built behaviour. The two audit-trail tests read the database through `docker exec` into the e2e stack's database container.

The suite requests about 20 sign-in codes; local Supabase Auth allows 30 per 5 minutes, so wait a few minutes before running it twice in a row or straight after `e2e:api`. No database reset is needed between runs.

### End-to-end tests
`npm run e2e` resets a separate Supabase stack (its own database, ports 553xx and Mailpit at http://127.0.0.1:55324, so dev data is never touched), starts Metro on :8082 pointed at it, and drives the real app in Expo Go with [Maestro](https://maestro.mobile.dev) (`curl -Ls https://get.maestro.mobile.dev | bash`; needs Java: `brew install openjdk`).

The scenario (`e2e/flows/main.yaml`) signs up two new accounts with real emailed codes, then covers ghost profiles, mention-required stories, a story told by Dad about a person created inline, isolation between accounts, adding a manager, co-editing, delete/restore and handing a profile over. Results land in `e2e/artifacts/`: numbered checkpoint screenshots, `run.mp4`, `report.xml`, `metro.log`.

Simulator quirks the flows handle (see `e2e/flows/common/`): the first tap after a screen loads can be swallowed, so `focus.yaml` re-taps until the field is focused; `hideKeyboard` doesn't work on iOS 27, so `dismiss_keyboard.yaml` presses Return. If text never appears, turn off the simulator's hardware keyboard.

## Layout
```
supabase/migrations/   Schema (app.*) and public API functions (api.*)
supabase/tests/        pgTAP permission matrix
supabase/seed.sql      Fictional demo family, created through the API
src/api/               StoriesApi contract, Supabase implementation, React Query hooks
src/auth/              Session state and routing gates
src/app/               Expo Router screens
src/domain/            Pure helpers: mentions, fuzzy dates, draft validation
src/ui/                Design system and shared components
tests/integration/     Full-stack API tests (e2e stack)
tests/e2e/             User-story suite, one file per area; coverage.md maps IDs to tests
e2e/                   Isolated e2e Supabase config, Maestro flows, runner scripts
```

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
npm run check             # typecheck + lint + unit/component tests
npm run test:db           # database permission tests (pgTAP), needs db:start
npm run test:integration  # full stack: email-code sign-up via Mailpit, API as 3 users
```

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
tests/integration/     End-to-end API tests against local Supabase
```

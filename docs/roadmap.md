# Roadmap — proposed execution order

*State on 2026-12-26: slices 0, 1 and 2 are done. Slice 3 is done except reporting and blocking. Slice 4 is done except backups and tests with real people. Everything runs on a Mac; nothing is hosted or in the App Store.*

## Slice 0: running app
- Initialize Expo TypeScript app with Expo Router.
- Home / People / Create / You screens and consistent visual tokens.
- Lint, typecheck, minimal tests, README and iPhone testing steps.
- Use local fixtures only; no external accounts or paid resources.

## Slice 1: local product loop
- Create local person profiles; write text stories; tag another person; list story feed and person timelines.
- Validate form, empty states, and navigation.

## Slice 2: persistent MVP
- Supabase migrations, RLS tests, auth, story CRUD and person access.
- Keep development credentials outside git; use explicit owner-provided project config.

## Slice 3: collaboration
- Invitations, profile claims, revocable permissions, abuse reporting and audit trail.
- *Done: invitations with a link or code, claims and hand-overs, helpers, sharing with readers, memories, closing an account, audit trail (write only). Not started: report and block.*

## Slice 4: archive quality
- Photo uploads, portable export, backups/restore instructions, usability tests.
- *Done: photos, a book, a copy of your stories. Not started: backups (nothing is hosted), usability tests, checks on a real iPhone (`docs/by-hand-iphone-checks.md`).*

## Next, in this order
1. The checks on a real iPhone, and the fixes they ask for.
2. What only the owner can decide or do (`docs/decisions.md`, 2026-12-26): hosting and its costs, backups, minimum age, children, a privacy policy and a support contact.
3. Report and block. The App Store asks for both in an app where people see what others wrote.
4. Real invite links (`https://`), which need a domain.
5. Then a small circle of real people, and only after that new features: removal requests (US-DELETE-05), reading the versions you were in after being edited out (US-VERSION-11), joining two pages of one person (US-CLAIM-08), and encrypted storage on the phone (US-AUTH-07).

## Definition of done per slice
A runnable build, passing available checks, documented manual test steps, no secrets, reviewable PR, and list of outstanding risks.

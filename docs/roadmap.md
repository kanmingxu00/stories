# Roadmap — proposed execution order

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

## Slice 4: archive quality
- Photo uploads, portable export, backups/restore instructions, usability tests.

## Definition of done per slice
A runnable build, passing available checks, documented manual test steps, no secrets, reviewable PR, and list of outstanding risks.

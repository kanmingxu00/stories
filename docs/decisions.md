# Architecture and product decision log

2026-10-30: Initial proposal: Expo/React Native/TypeScript, Supabase/Postgres/RLS, managed profiles separate from logins, private-first. These are working decisions pending implementation validation. Record future changes with date, rationale, alternatives and migration impact.

2026-10-30: Account/profile ownership model (owner input).
- A *profile* (person) is separate from an *account* (login). Accounts never "are" profiles; accounts hold access grants to profiles.
- Roles per profile: `owner` (exactly one account) and `manager` (zero or more accounts). Multiple managers are expected so a ghost profile survives any one account going inactive, and so stewardship passes easily between generations.
- The owner decides who may manage the profile (grant/revoke managers). Managers can act on the profile's stories but cannot change who manages it.
- Ghost profile: created by an account, which becomes its owner. It has no login of its own.
- Claim/handoff: when the represented person claims their profile, ownership transfers to their account in full ("it's his account now"). The previous owner loses ownership; any access they keep is whatever the new owner grants. The new owner can transfer ownership back. Transfers are server-side, audited, and done via a single-use, expiring invite.
- Claiming one profile does not change ownership of other ghost profiles. Example: I own ghost profiles Dad and Grandma. Dad claims his profile; I still own Grandma until her profile is separately handed off.
- Stories: a story is jointly owned by every profile involved in it (teller/author profile plus everyone mentioned). Any account with owner/manager access to any involved profile may edit or delete it ("owners manage bidirectionally").
- Every story must mention at least one profile other than the teller.
- Alternatives considered: account == profile (common social model; rejected because ghost profiles and handoff become migrations); single-steward ghost profiles (rejected: fragile if steward disappears).
- Joint ownership means any involved party can delete a shared memory; mitigated by versioning below.

2026-10-30: Story versioning and deletion (owner input).
- Every edit appends an immutable version. Deletion is itself a version (a tombstone).
- Viewers without owner/manager access see only the latest version; if it is a tombstone they see "This story has been deleted."
- Owners/managers of involved profiles see the full version history and can restore any prior version.
- Permanent delete is a separate, explicitly confirmed second step after deletion; it purges content. The deleter's consent to erase is respected.
- Open questions: (a) whole-story purge vs "remove me from this story" (scrub self from all versions) and whether whole-story purge needs co-owner agreement; (b) purging individual versions; (c) access after a mention is removed (proposal: a profile sees only versions it appears in); (d) owner succession when an owner is inactive/deceased; (e) merging duplicate ghost profiles; (f) mention approval/hiding for claimed profiles; (g) purge vs backup retention window must be documented honestly.
- MVP visibility: only owners/managers of involved profiles can see a story; no friends/public audience yet.

2026-10-30: Deletion with 3+ profiles, succession, and account vs profile (owner input).
- Vocabulary: *account* = a human's private login; never shared, never inherited. *Profile* = a represented person; may be a ghost (no account has linked it as "me") or claimed. UI says "profile"; "ghost account" in conversation means ghost profile.
- Account holds: credentials/security, settings, its access grants (profiles owned/managed), optional successor, optional "this is me" link to one profile.
- Profile holds: name, photo, dates, bio, stories told by / mentioning it, exactly one owner, zero or more managers, claim status. Relationship labels ("Dad") belong to the viewer's account, not the profile.
- Managers may tell stories *as* a profile they manage, and edit/delete stories involving it; only the owner changes who manages it.
- Deletion, 2 profiles involved: delete (tombstone, hidden) then a separately confirmed permanent delete. One party can wipe.
- Deletion, 3+ profiles involved: a delete is a *removal request* on behalf of a profile. The story is hidden immediately; remaining parties are notified and have 3 days to rewrite it without the requester. If rewritten, it is reinstated and the requester is scrubbed from prior versions; otherwise it is permanently deleted. The requester cannot simply untag themselves. Parties are counted as profiles, not accounts. Open: one-time deadline extension.
- Moderation (reports, "this is about me" from untagged people, AI bullying detection) deferred; spam-report resistance is a known difficulty.
- Succession: optional, one successor per account, inheriting every profile the account owns. Owner can hand everything to the successor at any time. Automatic takeover only after very long inactivity (working value: 5 years, with escalating warnings; any login cancels). Candidate early path: successor attests death, owner notified, waiting period. NEEDS market research (cf. Google Inactive Account Manager, Apple/Facebook Legacy Contact) before implementation.
- Known gap: dormant owner with no successor freezes management of their profiles (managers still function). Candidate fallback: longest-serving manager may request ownership after the dormancy period.
- UX requirement: owners of many profiles must clearly see "profiles you own" vs "you help manage", and an inheritance preview.

2026-10-31: Local MVP implementation choices.
- Expo SDK 58, Expo Router with native tabs, React Compiler on. Local persistence via AsyncStorage; no backend.
- Domain logic is pure TypeScript (`src/domain`) and mirrors the planned server: commands check policy before mutating and write audit events. UI checks are display-only.
- Occurred date is required and defaults to the creation date; fuzzy precision (day/month/year/decade, circa, optional range in the model). Fuzzy dates sort by earliest point. Age-based entry is P2.
- Mentions are stored inline as `@[display](p:id)`. Display text is what the writer chose ("Mom" in Dad's voice); relationship labels are per-viewer.
- Story visibility uses the latest content version's involved profiles (proposal (c) above, simplified).
- Co-owner edits: a co-owner may keep a teller/mentions they couldn't choose themselves, but any changed teller or added mention must be one they own/manage.
- Known gap: you can only mention profiles you own or manage, so you can't yet mention another real user's claimed profile (e.g. a sibling). Needs a connection/visibility concept before multi-user.
- Demo account switcher in the You tab stands in for sign-in so permission behaviour can be tested by hand.

2026-10-31: Local full stack (owner asked for local-only, scale-minded, easy to port).
- Supabase locally via Docker (OrbStack). No hosted project, no paid services.
- Public API = Postgres functions in schema `api`; tables in unexposed schema `app`. Chosen over RLS-on-tables-with-direct-CRUD because every write needs multi-row invariants (versions, story_people, audit, single owner) and a narrow, versionable contract is easier to port. Alternative considered: separate API service (Edge Functions/Node) — rejected for now as extra moving parts with no current benefit; the client contract allows adding one later.
- "Scaled and decoupled" interpreted as: stateless API, client/server decoupled by an explicit contract, indexed keyset pagination, no microservices (per CLAUDE.md).
- Auth: email 6-digit code (passwordless) for sign-up and sign-in; onboarding creates the account and its self profile atomically. Sign in with Apple / passkeys later (need Apple Developer account).
- Session tokens stored in AsyncStorage (Supabase's documented default for Expo). Consider expo-secure-store before production.
- Managers are added and profiles handed over by Stories email. This reveals whether an email has an account to profile owners; acceptable for now, revisit with invitations (Slice 3).
- The local in-memory domain model was removed; the database is the single source of truth, tested by pgTAP (permission matrix) and full-stack integration tests. Client keeps only instant-feedback validation.
- Errors: 42501 -> forbidden, 22023 -> invalid, P0002 -> not found (never reveals whether a hidden story/profile exists).

2026-11-25: User-story end-to-end suite (`tests/e2e/`, `npm run test:e2e`).
- A second API-level suite beside `tests/integration/`, organised by product area rather than as one scenario, so each behaviour of the built API has a named test and a refusal case per kind of user. It reuses the isolated e2e stack and the real client code; the Maestro flow in `e2e/` stays the UI-level check. Alternative considered: growing `api.itest.ts` — rejected because one long scenario hides which behaviour broke.
- Test names carry provisional story IDs, listed in `tests/e2e/coverage.md`. The story catalogue is written separately; IDs are reconciled with it afterwards. `it.todo` is used only for gaps in built behaviour.
- Each file signs up its own two to four users instead of sharing a cast, so files stay independent and the database needs no reset; the cost is a budget of about 20 emailed codes per run against local Auth's limit of 30 per 5 minutes. The e2e stack's rate limits were left at their defaults.
- The audit trail has no client-facing read, so its two tests read `app.audit_events` with `psql` inside the e2e database container (`docker exec`). This is the suite's only step outside the public API; replace it when an audit read API exists.

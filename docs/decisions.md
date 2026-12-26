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

2026-11-25: Access, claiming, deletion and stewardship rules (owner delegated: "make the best calls according to market research"). These close the gaps the e2e suite surfaced (see tests/e2e/coverage.md todos). All are policy decisions; none is implemented yet. Each is reversible until data exists under it, except where marked.
Precedents looked at: Apple Legacy Contact, Google Inactive Account Manager, Facebook legacy contact / memorialisation / tag removal, Google Photos shared albums and partner sharing, WikiTree profile managers and orphaned profiles, FamilySearch living-person privacy, Find a Grave transfer guidelines.

1. Access is offered, not pushed. Manager grants and ownership transfers are pending until the recipient accepts; they can decline, and a manager can leave at any time. The owner is told the outcome. The offer response is identical whether or not the email has an account (closes the existence leak noted 2026-10-31). Precedent: Apple lets a named legacy contact decline or remove themselves; Google Photos partner sharing starts only on acceptance. Counter-example: Facebook's legacy contact cannot accept or decline, but that role is dormant until death; ours is live access to other people's stories.
2. Claiming is complete. When the represented person accepts a handoff, the profile becomes claimed, their account's "this is me" points at it, and their previous self profile is merged into it (stories and mentions re-pointed, old id kept as a redirect, audited). Precedent: WikiTree gives living people control over their own profile; Find a Grave's family-precedence rule for the recently dead is a proposal, not confirmed policy, so it is weak support. Merge is hard to undo: needs a confirmation step showing what will be merged.
3. A linked self profile cannot be handed over. Ownership of "this is me" changes only through succession (7) or account deletion (6).
4. The 3+ profile rule counts everyone who has ever appeared in the story, across all versions, not just the latest. Editing someone out no longer turns a three-person story into a two-person one for deletion purposes.
5. Being edited out does not erase you. A profile removed from a story keeps read access to the versions it appeared in (confirms proposal (c), 2026-10-30) and its owner/managers are notified. Restore is checked like an edit: you may only restore a version whose teller and mentions you could have chosen, or that were already present in the current version. Precedent: Facebook lets a tagged person remove their own tag but not delete the other person's post; leaving a Google Photos shared album removes only what you added. Principle: you control your presence, not other people's memory.
6. No profile is left without an owner. Deleting an account requires a choice per owned profile: hand over (accepted, per 1), pass to the named successor, or, if neither, ownership passes to the longest-serving manager. With no manager, the profile becomes "unstewarded": frozen, visible to those who already could see it, and any account whose own profile shares a story with it may request stewardship; granted after a 30-day notice to the others. For their own self profile the leaver chooses delete or keep as a remembered profile under a steward. Precedent: Facebook offers memorialise-or-delete; WikiTree lets non-living profiles be adopted but deletes living ones with no reachable manager; Find a Grave takes over inactive managers' memorials and lets relatives request them. Unstewarded profiles of people not marked as passed away are deleted after 12 months if nobody requests them (living people should not be kept without a responsible human). Deletion is irreversible: warn at 9 and 11 months.
7. Succession (answers "NEEDS market research", 2026-10-30). One successor per account, who must accept. Two triggers: (a) inactivity, default 24 months, owner-settable 12 to 60, with notices to the owner at 6, 3 and 1 months and any sign-in cancelling it; (b) the successor reports a death, the owner is notified on every channel and has 90 days to cancel by signing in. No document checks at MVP. The earlier working value of 5 years is replaced: Google's tool offers 3 to 18 months and tries to reach the owner first, and Google deletes untouched accounts after about 2 years. Managers keep working throughout, so a long window does not freeze a profile.
8. Deleted means withheld by the server. getStory and listStories return a tombstone with no title or body to everyone. Owners/managers reach prior content only through the history call, and only until permanent delete. Permanent delete of a two-profile story stays one-sided (owner input 2026-10-30) but the other side is notified and the purge runs after 30 days, during which the deleter can undo and the other side can export their copy. They cannot veto.
9. Names follow access. A reader who cannot open a mentioned profile sees the writer's display text ("Mom"), unlinked, never the profile's full name. Relationship labels are removed when the access they were set under ends. Precedent: FamilySearch shows a tag on a living person only to users who can already see that person.
10. A profile can be marked as passed away by its owner (date optional, fuzzy). It then shows as remembered, cannot be claimed, and is exempt from the 12-month rule in 6.
Not decided here (still the owner's): minors; tag approval before a story about a claimed profile becomes visible; purge vs backup retention wording; paid tiers.

2026-11-25 (later): Decision priorities, and a second set of calls (owner input: "always make the best decision depending on market research; most important priority is getting new users, second is retaining them").
How these were weighed: market evidence first, then (1) new-user acquisition, (2) retention. Unchanged constraints from CLAUDE.md: server-enforced privacy and consent, no dark patterns, no "forever" promise, no paid services or billing without explicit approval. Legal questions (minors, statutory deletion wording) are flagged, not decided. All of this is a proposal in a reviewable PR; nothing is implemented.

A. Fixes to the earlier 2026-11-25 calls (holes found while writing docs/user-stories.md, section 9.4)
A1. A claim can be undone for 14 days by the claimant or the previous owner: profiles un-merge, ownership returns, audited. This is the only exception to "a linked self profile cannot be handed over".
A2. The claim confirmation lists any story whose only two people are the two profiles being merged. Those stories survive the merge, stay readable, and are marked "needs another person": the next edit must add one. The every-story-has-another-person rule is never bypassed for new stories.
A3. During the 30-day purge window only the deleter can undo. Everyone else can read their export copy but cannot restore. No veto by restore.
A4. Stories involving a profile marked as passed away cannot be permanently deleted by one party. Any owner/manager can still hide (tombstone) one; purge needs every involved profile's side to agree. The archive of a dead person is the product's core asset and its strongest reason to invite family.
A5. Smaller points: "hand everything to my successor now" excludes the self profile; an inactive owner with no successor is treated like account deletion with no choices made (longest-serving manager, else unstewarded); when several accounts request an unstewarded profile during the notice, the earliest becomes owner and the others managers; when an unstewarded living profile is deleted at 12 months its stories remain and show the person as plain text; a tombstone shows owners/managers who deleted it, when, who was involved and the purge date, nothing else; a reader who cannot open a profile receives no profile id; the passed-away marker can be removed by the owner, and on a claimed profile is set only through succession.

B. Growth calls (acquisition first)
B1. The mention is the invitation. Anyone can be written about without an account (already true); the writer can attach an email or share a link, and that person receives "a story about you" with one tap to read it. Precedent: early Facebook staff call photo tagging and its notification emails the company's strongest growth mechanism (that the emails also reached non-members comes from a secondary account and is not confirmed). Guardrail from the same history: no address-book upload, ever; Path's cost it an FTC fine and lasting distrust. Invites are sent one at a time by the user.
B2. Read before sign-up. An invited person opens the one story they were sent after confirming their email with a code, with no profile setup. Onboarding starts only when they act (add a memory, write, claim). The link is single-story, revocable and expiring. Precedent: Ancestry lets an invited guest view a tree without paying; deferred registration is standard growth practice.
B3. Two people with accounts connect by mutual acceptance of an invite link or a mention. A connection allows one thing: mentioning each other's claimed profile. No cap on connections; commentators blame Path's friend cap for slowing its growth, and Path itself raised and later removed it.
B4. Mentions publish first; objection comes after. The mentioned person is notified, can hide the story from their own timeline, and can use the removal flow. Optional "review before it appears on my timeline" setting, off by default. Precedent: Facebook's tag review is opt-in. Pre-approval would stall the first story on the slowest person.
B5. A read-only reader role exists. Readers can read, mark "I remember this" and add their own memory; they cannot edit or delete. Owners/managers keep today's powers. Precedent: Ancestry's guest / contributor / editor roles. This also removes the "everyone who can read can delete" risk, which blocks sharing widely.
B6. Audience. First story defaults to "people in the story"; after that the default is the audience last used. The teller's side can widen; any involved profile's owner can narrow. Circles are live lists, and the composer always shows who will see the story.
B7. Added memories and "I remember this" carry the original story's audience. No free-form comment threads at MVP: the reply to a story is a memory.

C. Retention calls
C1. One weekly notification at most by default: the question of the week. Event notifications only for "a story about you / your people" and "someone added a memory". Precedent: Storyworth and Remento both run on one prompt a week.
C2. Later slice: a home-screen widget showing "this month in <year>" or the newest story about your people. Precedent: Locket's widget brings people back without push.
C3. Prompts cover friends as well as elders, so a 25-year-old has a reason to write this week.

D. Archive and money
D1. When a person is marked as passed away, their steward can admit readers (for example descendants) to every story about them that the steward can see. A descendant with no connection asks the steward; if the profile is unstewarded, the stewardship request route applies with a stated relationship.
D2. Never paywalled: reading, writing text stories, invitations, export, succession. Candidate paid products, none built or priced: a gift ("a year of questions for Mum" with a printed book), printed books, extra audio/video storage. Precedent: Storyworth sells the gift and the book while readers are unlimited and free, and stories stay downloadable. The gift is also an acquisition channel. No billing work without owner approval.

Still open: minimum age and profiles of children (legal); exact backup-retention wording (depends on the hosting actually chosen); prices.

2026-11-26: Rules hardening, first decisions implemented (migration `20261126000000_rules_hardening.sql`; 11 `tests/e2e` todos converted to real tests).
- Implemented from 2026-11-25: 3 (a self profile can't be handed over), 4 (purge counts everyone ever in the story: new insert-only `app.story_involvement`, backfilled from all versions), 5 (restore is checked like an edit), 8 (getStory/listStories return deleted stories with no title, body, date or teller; content only via history), 9 (labels end with the access they were set under; names follow access).
- Validation gaps closed: whitespace-only names/bodies (line breaks, tabs) count as empty and are trimmed; a date range can't end in the future; fractional dates and overlong onboarding names are "invalid" instead of unknown errors; handing over to a non-existent account id is "invalid".
- Names follow access, as built: a viewer sees their own label, else the profile name if they can open it, else the writer's text from the story ("Mom"), else (for a teller) the display name of the account that claimed that profile, else "Someone". Consequence to review: a story *told by* a ghost profile the viewer can no longer open reads "Told by Someone", because nothing in the story names its teller. Alternatives: store a teller display text when writing, or show the writer's account name.
- Not done yet from decision 9 / A5: withholding profile ids from viewers who can't open a profile. Every viewer today is a co-owner who may edit, and editing needs the ids in mention tokens; do this with the reader role (B5).
- Client: `Story` is now `LiveStory | DeletedStory`, so the app can't read content from a tombstone.

2026-11-26: Saved teller names and the read-only reader role (owner input: "story should save teller's name"; "we need to implement" the reader role). Migration `20261126010000_teller_names_and_readers.sql`; tests in `tests/e2e/sharing.e2e.ts`.
- Teller name: each content version stores `teller_display`, what the writer called the teller when writing (their label, else the profile name). Edits keep it unless the teller changes; restore copies it. Readers who can't open the teller see it instead of "Someone". Existing versions were backfilled from the editor's label or the profile name.
- Readers (B5): a story is shared with profiles (`app.story_audience`); whoever owns or manages an audience profile reads it. Readers see the current version in their feed, marked "Shared with you", with names following access (decision 9). They cannot edit, delete, restore, purge, share further, see history or see the audience (forbidden, not "not found", since they can see the story). A reader can leave.
- Who controls the audience (B6): the teller's side (owners/managers of the teller profile) widens; anyone in the story narrows. Sharing a deleted story is refused.
- For now sharing is by Stories email and lands on that account's own profile. Circles, "specific people" pickers, default audiences and invitations for people without accounts (B1, B2) come with the sharing designs. "I remember this" and added memories for readers (B5, B7) are not built yet.
- Like adding a manager, sharing by email reveals whether an email has an account (decision 1 is still to be built for both).

2026-11-26: Giving and asking for profiles; lighter sign-up; names are nicknames (owner input: "explain less when creating the account", "giving an account to someone else should be smooth", "when someone else is trying to take an account we should come up with a way", "do market research"; "told by Dad is just UI, like nicknames on Discord"). Migrations `20261126020000_offers_and_requests.sql`, `20261126030000_names_are_nicknames.sql`; tests `tests/e2e/handover.e2e.ts`.
Research (Nov 2026):
- Recipient accepts, nothing is pushed: WikiTree invitations stay pending until the person accepts and "takes possession" of their profile; Google Photos partner sharing starts on Accept.
- Invites work before an account exists: WikiTree invites relatives by email to join and manage their own profile.
- The giver can stay involved: MyHeritage and FamilySearch keep co-manager/co-owner roles alongside the owner.
- Requests go to the current owner, who decides: Geni "Request management of this profile"; Find a Grave asks relatives to contact the manager, who may decline; Google Business Profile: only the verified owner can transfer.
- Requests state a relationship: Find a Grave guidance and community norms; closer relatives get priority.
- Silence: Google lets a business-profile requester claim after 3 days with no answer. Rejected for people's profiles (abuse risk); unresponsive owners stay a succession matter.
Built:
- Offers (decision 1, for ownership): the owner offers a profile to an email as "it's you" (claim) or "look after them" (owner), with "keep me as a manager" on by default. One live offer per profile, 14-day expiry, cancellable, identical reply whether or not the email has an account. Nothing changes until the recipient accepts or declines.
- Claim during sign-up (decision 2, first case): a new user with a pending "it's you" offer is asked "<sender> added you as <name>. Is that you?" and "That's me" makes that profile their own: no duplicate profile is created.
- Claim for existing accounts: allowed when their own profile has no stories or other people attached (the bare sign-up profile is removed; stories shared with them follow them). Otherwise refused with a clear message, because merging two profiles (decision 2, A1, A2) is not built.
- Requests: anyone who can see a person in a story may ask "this is me" (claim) or "let me help" (manage), with an optional note. The owner approves or declines; the asker can withdraw. Someone who can't see the person is told "not available", as for something that doesn't exist.
- "Waiting for you": offers and requests in one place (You tab), with a banner on Home.
- Sign-up asks one thing, "Your name". Explanatory cards and field hints were removed from sign-in, sign-up, add-a-person, the story editor and the You tab.
- Names are nicknames: what you call someone changes only what you see. Everyone else sees the person's real name unless they have their own nickname. Story text is shown as written. This replaces the "names follow access" fallbacks (writer's text, saved teller name); `story_versions.teller_display` is kept but no longer shown. Consequence: people a story is shared with see the real names of everyone in it.
Not yet: manager grants still apply immediately (decision 1 says they should be offers too); undo a claim within 14 days (A1); notifications outside the app.

## 2026-11-30 — A person's book (PDF), and how the app could make money

- **Make a book**: on a person's page, their stories in the order they happened, laid out as a PDF and handed to the iOS share sheet. Built on the device with `expo-print`. It pages through the same `list_stories` API, so it only contains stories the viewer can already read. All text is HTML-escaped; mention tokens print as plain names.
- It doubles as a first **export**. A full-account export is still to do.
- **Monetization direction, proposed, not built** (any vendor or payment needs approval): no ads, because stories are about people who never agreed to targeting; printed books first, then an optional family plan for media storage. Writing, reading and export stay free.

## 2026-12-12 — Home is a feed, search and profiles; the owner decisions from the improvement audit

Owner input, 2026-12-12. These supersede the parts of earlier entries named below; the earlier text stays as history.

**Layout (Instagram-like patterns, no likes, follower counts or story tallies, G3).**
- Home is one newest-first feed with no tabs. A search button sits at the top. Filtering by "when it happened" moved off Home.
- The People tab is now Search: people by name, and stories by the words people see (`api.search_stories`; @mention markup is searched as the visible name, never as its hidden id).
- A person page reads like a profile: avatar, who looks after them, one action row, then their stories newest first with "When it happened" and "With you" one tap away.
- After "That's me", the "This is your page now" note is passed in app memory, never in the link, so a crafted `stories://` link can't make a page claim to be yours.

**Reaching people (supersedes the "invitations for people without accounts come later" line of 2026-11 B1/B2).**
- A story reaches someone without an account through a single-story invite link sent with the iOS share sheet. It works once, expires after 30 days, and stores only a hash of the token. The message carries no story text.
- Nothing is readable before sign-up and onboarding. Accepting adds the person as a reader, exactly as sharing by email would, and connects the two accounts. Invalid, used, expired or revoked links all get one neutral sentence.
- Gaps: there is no way to revoke a link yet, and the composer doesn't list connected people yet.
- Account holders hear about stories about them through one quiet "About you" card on Home (last 14 days, dismissable). There are no push notifications yet.

**Consent.**
- The person a story is about can "Keep off my page". It leaves that page for anyone who views it and stays everywhere else, and the teller is not told. A removal request comes later.
- Hand over and add-as-helper now go through offers the other person accepts; nothing changes until they do (supersedes the immediate grant of 2026-10-30). Approving a request from someone who already has a role is refused, and their matching requests close.
- If someone claiming a page already has stories on their own page, "That's me" is hidden: joining two pages isn't built.
- On that card the choices are "Not now", which puts the offer aside on this device for this account (amended 2026-12-13, TAP-R4-07: it was app memory only) and tells the sender nothing, and "Not me", a real refusal that the sender sees as "X said they're not Y". A "this is you" offer is always refused with "Not me"; hand-over and helper offers use "No thanks". The card says "Not me tells X. Not now tells nobody.", and "Not now" is the quieter button because it answers nobody (2026-12-13, VC-R4-08). A refused hand-over and a refused helper ask are told to the owner separately (`lastOfferAnswer` with the hand-over, `lastHelperAnswer` with the helpers). Letting someone help ends the owner's own waiting ask to them. Handing over warns that it replaces a waiting "this is you" offer.
- On screens, people "look after" or "help look after" a page. The words Owner and Manager appear only in confirmation alerts.

**Memories (narrows B7).** "Add your memory" replies are seen by the original story's people only (not its readers-by-share). They follow the original's people when those change, and can't be shared further.

**Dates (supersedes "Occurred date is required and defaults to the creation date", 2026-10-31).** A story has no date until someone adds one. Undated stories come last under "When it happened" in both directions, and last in the book.

**Wording and honesty.**
- Purge says it erases the story now, for everyone in Stories. It makes no claim about backups and doesn't say "forever".
- A declined request names the page, never who declined. A request closed because the person was marked remembered reads "This request is closed."; the server sends the asker only "closed", never the reason.
- A refused offer keeps showing the email the sender typed.
- The printed book body is 14 pt.
- You says "Closing your account isn't built yet." Account closure is still to build, and the app promises no contact channel until one exists.

**Implementation note.** Batches built in parallel each replaced `edit_story`, `restore_version`, `list_stories` and `get_profile`. `20261212050900_reconcile_decisions.sql` puts their changes back together, so the last migration to run no longer drops another's change.
- Memories, refined after review (`20261212060100_memory_fixes.sql`): a memory follows the original's people only while its teller can still open the original; once they can't (removed, or they left), it stays with its teller alone. Keeping a story off your page also keeps its memories off it, and that page changes for everyone who views it, helpers included (the copy now says so). A memory is never shareable or invited to; only the current teller's side can change who tells it; answering a memory adds to the original.
- Invite links can be seen and cancelled (2026-12-13, `20261213010100_manage_invites.sql`, US-INVITE-06). The teller's side sees each link that still works ("Link made today, works until …", never the token) with "Cancel link" behind a confirmation, and "Joined with a link: <name>" for the last 30 days. No count headline. A reader is told no; anyone else gets not_found. Cancelling a link that was already used, cancelled or expired changes nothing and says so in a plain sentence; nobody loses access by cancelling.
- Mentioning a connection (ACT-10, `20261213010200_mention_connections.sql`): a story may mention the own page of an account you're connected with, and they then read it as one of its people, under the same rules as any mention (so they can also edit it). Only their own page, never pages they look after for others; a connection is never offered or accepted as teller; memories keep their own mention rule. The composer lists them after the people you look after, under "People you're connected with".

## 2026-12-13 — Closing an account

Owner decisions made in chat on 2026-12-13 (US-SELF-07, audit JOY-04). Supersedes the 2026-11-25 item 6 details and the 2026-12-12 line "You says 'Closing your account isn't built yet.'". Built in `20261213010300_account_closure.sql`.

**Stories they wrote stay for the people in them.** Nothing about who can read a story changes. Each version keeps its saved teller name (`teller_display`). The closing account itself is erased.

**Pages they look after.**
- A page they own with at least one helper passes, when the account closes, to the helper who has helped longest (earliest grant), audited as `ownership.transferred`.
- A page they own with no helper blocks closing. The close screen lists those pages, and for each offers "Hand over" (the existing offer flow) or "Erase this page" after a confirmation. Their own page can't be handed over (US-SELF-08), so for it the screen offers "Ask someone to help" instead; once it has a helper it passes like any other page.
- Erasing a page (`api.erase_page`) erases the stories with it that no one else can see and that have nobody else in them who is still looked after, apart from the person's own page, as `purge_story` would. It errs on keeping: a story that involves other people's pages stays with them, and the page then stays only as a name in those stories, looked after by nobody, with its note cleared.
- Helper roles they hold on other people's pages simply end.
- If every helper of a page leaves during the 14 days, the page stays, looked after by nobody, rather than blocking the closure.

**Timing: 14 days to change your mind.**
- `api.request_account_closure()` works only when no page still needs a home (otherwise one plain refusal that names nothing). It sets `accounts.closing_at` and `closes_after = now() + 14 days`.
- While closing, the account is hidden from others: its name shows as "Someone" where an account name would show, and in stories as the teller name the story saved; it is left out of connections; it receives no offers (a new offer to its email gets the same answer as any email, and it can't see or accept it); its pending offers and requests end at once, and requests to its pages read "This request is closed.", never a refusal.
- While closing, the account can do nothing but keep the account or sign out (the server refuses every other call). Signing in shows "Your account is set to close on <date>" with "Keep my account" (`api.cancel_account_closure`) and "Sign out".
- `app.finish_account_closures()` erases accounts past `closes_after`: the page hand-off again, then access, labels, connections, its unused invite links (revoked), the account row and the login (`auth.users`). It is audited as `account.closed` with no actor, target or other personal data. It runs daily at 03:30 UTC with pg_cron (created by the migration where available, as in the local stack); it can't be called by app users (no grant on schema `app`; `service_role` only).
- Nothing in the app claims backups are erased, and nothing says "forever". Typed email confirmation is not required; a final confirmation alert is.
- *Clarified 2026-12-13, after the hardening (`20261213030101_closure_hardening.sql`), which this section now matches.* Your own page is never erased during the 14 days: "Erase this page" (`api.erase_page`) is for other pages only. For your own page with no helper, "Erase this page" on the close screen asks "Erase your page when your account closes?"; saying yes (`api.request_account_closure(true)`) lets closing start, and the page is erased only when the closure finishes. Keeping the account keeps the page. Invite links nobody has used end when closing is requested (not when the account is erased), so they get the same neutral answer as any used link. While closing, every place that names the account, including the invite-links list, shows "Someone". An email lookup (sharing, asking someone to help, offers) answers for a closing account exactly as for an email with no account, and a closing account can't be mentioned as a connection.
- *Clarified 2026-12-13 (MD-1, `20261213040101_closure_keeps_memories.sql`).* Memories follow the same rule as stories: finishing a closure never changes who can read a memory. A memory the closing person told as themselves keeps the people it had, even when their own page passes to a helper who can't open the original story. Only the closure's own changes of access are left out of the memory recompute (`app.finishing_closure`, a transaction-local flag); helpers removed, helpers stepping down and hand-overs outside a closure still move memories as before (2026-12-12 memory_fixes access/F1).

## 2026-12-13 — Round 4 owner decisions
- **Who changes a story or memory (FN-R4-03, FN-R4-04, MC-1).** Only a memory's writer (its teller's side: whoever owns or helps look after the page that tells it) may edit, delete, restore or erase it; the server refuses everyone else with "Only whoever told this memory can change it." (`app.lock_story`), and the app hides Edit, Delete and Restore for them. Everyone else in the original keeps "Keep off my page". The writer can always delete their own memory: for a memory, the removal-request count is its teller side plus the pages mentioned in the memory itself across its versions (`app.removal_count`), not the original's people it follows. For any story, only the current teller's side may change who tells it (`app.validate_draft`, the same rule `app.validate_memory` already had), so someone mentioned in a story, such as a connection, can edit its words but never make themselves its teller and with that share it. Migration `20261213030102_authorship.sql`.
- **Memories don't block "That's me" (ACT-R4-02).** Until joining two pages is built, memories don't count as "having stories" for a "this is you" offer (`selfHasStories`) or for taking the page (`app.adopt_self`). A person's earlier own page that tells memories is kept, still looked after by them, so those memories keep their teller; nothing is moved or deleted. Server only.

- **Invite links get a short code (ACT-R4-01, honest stopgap).** A `stories://` link opens nothing without the app, so the share message now says how to get in: "Here's a story for you in Stories. If you have the app, open this link: stories://invite/<token>. If not, get Stories, sign up, and type this code: K7QM-3XTP." No story text or names (G1.8), and no App Store or web address until one exists; a real https link on a Stories domain comes later, at TestFlight (needs a domain and hosting, not now, no deploy). The code is 8 characters with no 0/O/1/I/L, shown as `XXXX-XXXX`, stored only as a hash on the same `app.story_invites` row as the link, so the same rules apply: 30 days, one use (using either spends both), cancelled with the link. `api.create_story_invite_with_code` returns `{token, code}`; `api.create_story_invite` still returns only the token for older callers. `api.accept_story_invite_code` ignores case, dashes and spaces and gives one neutral sentence for every failure; failed tries are counted per account, and after 10 in an hour the next is refused with a plain sentence. The code can be typed from "Have a code?" on Welcome (kept on the device until the name step is done, like a link) and, quietly, on the empty Home. Built in `20261213030103_invite_code.sql`.

- On screen, a person's page is called "page", never "profile" (VC-R4-12): "Who looks after this page", "Your page", "You asked for Dad's page", "Dad's page is yours now". This supersedes the 2026-10-30 vocabulary line 'UI says "profile"'; that entry is left as written. *Profile* stays the word in code, the API and these docs. A jest scan (`src/ui/__tests__/pageWording.test.ts`) fails on any on-screen "profile" in src/app, src/ui or src/domain.

## 2026-12-25 — Round 5, access and erasing

Owner answers given on 2026-12-25 (docs/design/round-5/plan.md, "Owner answers"), and decisions already on record that are now built. Migrations `20261225010100` to `20261225010400`.

- **Only the teller's side, or the account that wrote the story, may add a person to it (owner answer 1; SEC-2).** Adding someone gives them, and whoever helps with their page, access to the story, so it is no longer open to everyone in it. It holds for editing and restoring, and includes pages the editor looks after and the editor's own page. Everyone else in the story can still change its words and remove mentions. This narrows the 2026-10-31 rule "add mentions while editing: only profiles they own or manage" and the 2026-12-13 line that someone mentioned "can edit" a story.
- **Signing in is by emailed code only (SEC-1).** An address has to be confirmed, and a session that only used a password is refused by the server.
- **A share follows the person, not the page's helpers (SEC-3, SEC-4).** When someone claims a page, the stories already shared with them stay readable by them and are not opened to the page's helpers. Such a share is bound to their account (`app.story_audience.account_id`), never passes to a new owner, and ends with the account. Finishing an account closure still changes nothing about who can read a memory.
- **History shows a version only to the people who were in it, and to the teller's side (SEC-5).** Two dated lines disagreed: 2026-10-30 says owners and managers see the full history; 2026-11-25 item 5 confirms that a profile sees only the versions it appears in. Item 5 is the later one and now applies to people *added* later: they aren't sent earlier versions, and aren't told that any are missing beyond a gap in the numbers. The current teller's side sees everything, so a change of teller never hides a writer's own drafts. Someone who claims a page, or starts helping with it, does see old versions that page was in. The other half of item 5, read access for people edited *out* of a story (US-VERSION-11), is still to build.
- **Permanent delete waits 30 days when someone else looks after a person in the story (SEC-6; decision item 8, 2026-11-25, now built).** It replaces the 2026-12-12 wording "erases the story now" for that case; with nobody else in it, the story is still erased at once. Everyone else who looks after a counted page and can still see the story is told, also if they start helping during the 30 days, until they put the notice away. They can read it in History until then, and cannot veto, extend or restore it. An account whose page was edited out makes it wait but isn't told, as it can't open the story (until US-VERSION-11). Only whoever started it can stop it, by keeping or restoring it (A3). Dates in server messages are in UTC. It also stops by itself when whoever started it no longer has a place in the story (a helper removed or stepping down, an account closed): they could not start it then, and otherwise nobody left could stop it. The story stays deleted. *Confirmed for the owner, 2026-12-25 (delegated):* this reads item 8 more narrowly than its words ("they cannot veto"), since an owner can stop a helper's erase by removing the helper, and an erase started shortly before closing an account doesn't finish. Chosen meanwhile because nothing is lost by it. Erased by `app.finish_story_purges`, daily with pg_cron, never callable by app users.
- **A story about someone who has died can't be erased by one person (SEC-7; A4, 2026-11-25, now built for single stories).** Until there is a way for the sides to agree, "every side agrees" means the one erasing looks after every page in it that anyone looks after. It stays deleted otherwise. A mark still counts for 30 days after its owner clears it, or clearing it would be a way round the rule; someone marked by mistake makes stories about them wait as long. Marking someone while an erase is waiting stops it, on the day it was due: until the daily job runs then, the notice still shows the date and the others can't restore the story. (Changed 2026-12-26: it stops at once, see batch 5B below.) *Confirmed for the owner, 2026-12-25 (delegated):* 30 days stays, and marking someone may stop an erase that has begun. An owner who clears the mark and waits can then start an erase, announced 30 days ahead; and marking gives the page's owner a veto. Both keep a story rather than lose it. A memory counts only its own people, so its writer can still erase it when the *original* mentions someone who has died (FN-R4-04). This answers US-MEMORIAL-06 for single stories. Erasing a whole page keeps today's rule (owner answer 2).
- **A deleted story no longer says who told it, and gives readers none of its people (SEC-8).** The one exception: a deleted memory still tells its own teller's side that it is theirs, which the app needs to offer them Restore, History and Delete permanently.
- **People are told who can see a story now (NEW-10).** `seenBy` is worked out by the server and never says less than its own rule. A page the viewer can't open never says whether anyone has an account (US-PRIVACY-03).
- **Signing out always works on the phone, even offline (REL-5).** The server's own refresh token then lives until it expires, because nothing could tell the server. "Too many tries" on a session refresh is treated as "can't reach the server", never as being signed out.
- **A password session can read nothing (SEC-1).** Besides offers, that covers `api.me`, `api.waiting` and stopping an account closure.
- **A claimed page takes the person's own full name (NEW-3)** from their earlier page when its name was only what the sender calls them.
- **Asking to look after a living person's page stays (owner answer 2),** with a second question before saying yes.
- **Save a copy (owner answer 3)** is one HTML file and may include stories shared with you; the screen says a saved copy can't be taken back.
- **Saving carries a key (REL-6).** A save tried again after a lost answer returns the story already saved instead of writing it twice.
- **The invite message is reworded (NEW-6),** replacing the 2026-12-13 text: "Here's a story for you in Stories. If you have the app, open this link: stories://invite/<token>. If not, get Stories, tap "Someone sent me a code", and type: K7QM-3XTP." The code can be typed before signing in.

## 2026-12-25 — Round 5, writing, reading, photos and coming back

What was built and decided on the way. Migrations `20261225020000_photos.sql` and `20261225030000_returning.sql`; the rest is in the app.

- **Photos have no links.** The design planned signed links that work for 5 minutes. Instead the server is asked every time a picture is downloaded, and no account can make a link. Whoever makes a signed link names its lifetime, and it then works for anyone who has it. The cost is that a picture needs a signed-in request each time; the app keeps opened pictures in memory only. So one already opened can show again without asking, until the story or page is loaded again, the account signs out or the app closes.
- **Photo rules.** Up to 4 on a story and one on a person's page. JPEG, made smaller and stripped of place and time on the phone, sent only when Save is tapped. One field of words is both caption and VoiceOver description. Being in a picture gives nobody any rights. Seeing one never lets you use it in another story. A photo taken off a story stays in its History for its people, like its words; a page's photo that is replaced is erased.
- **Files are erased by a job every 5 minutes,** through the Storage API with a key kept in the database's vault. Access ends at once either way. On a host, that key has to be set (`supabase/scripts/photo-keys.sh` does it for local stacks), or files of erased photos stay behind, unreadable.
- **A book is made without `fetch`.** On iPhone `fetch` would leave each picture, and the sign-in sent with it, in the phone's disk cache. A download task into a temporary file does not. A book that is missing a photo is never made silently.
- **Unfinished stories are kept on the phone only,** for the account that wrote them, not encrypted by the app, and left out of iPhone backups. They are never sent before Save. Signing out deletes them, and says so first. They survive a session that ends by itself, and the 14 days of closing an account. Photos and their words are not kept. Nothing is sent by itself when the signal returns: a story could become visible while nobody is looking.
- **Names without "@".** People are chosen from a list and their names go into the text as plain words. If a chosen person is not in the text, "About Dad." is put in front, which readers can see. The other choice, storing people apart from the text, would have meant rebuilding history, restore and the removal rules.
- **Save asks who the story is about; it doesn't refuse.** Choosing someone there never saves by itself.
- **A nickname typed while writing is not somebody's name for everyone (NEW-3).** After saving, the app asks once for their full name and says that others will see it.
- **Every story says who can see it, before and after saving.** Choosing a wider audience while writing is not built.
- **"What are you asking for?" has nothing chosen for you** when you ask about someone's page (NEW-8). There is no "this page already belongs to someone": that would tell who has an account.
- **Home has at most two things above the stories,** no numbers and no reminders. In one place it shows either an older story from this month (at most one a month) or one question for the week. Nothing about someone who died this year or last year, or who was marked in the last 90 days without a year, until you say so. What you put away is private and on the server for a person, so a new phone respects it.
- **Changing your name changes your page's name only if they were the same.** Most people think of them as one; someone who took over a page called "Walter Rivera" keeps it.
- **A saved copy leaves out** what you call people, who each story is shared with, anyone's email, deleted stories, earlier versions and photos, and says so on the screen and in the file. If one page of stories can't be loaded, no copy is made.
- **"Send a new code" is not a button.** "Use a different email" goes back a step, and sending again gives a new code.

## 2026-12-26 — Round 5, decided for the owner (delegated)

The owner asked for these to be decided without waiting. Each can be changed later without losing anything.

1. **An unfinished story may remember one yes or no: that it had photos.** Not the photos, their words, or how many. Without it, someone who comes back to a story finds the photos gone and nothing that says so. *State: built (`51d8cf7`, `9a03aa1`). A story opened again says "Photos aren't kept, so add them again." until one is added.*
2. **Signing out warns about photos that aren't saved, as it does about words.** *State: built (`51d8cf7`, `9a03aa1`), also for words the phone couldn't keep, and before closing an account. Since `2c11af5` also when only people were chosen.*
3. **The copy of your stories is one HTML file.** A person can read it in any browser, and the same content is inside it for a program, with a format name and a version number. No zip and no second file. *State: built.*

### Requests, stories and photos left in the phone's cache (batch 5A)

**What was wrong.** iOS keeps every request made with `fetch`, and its answer, in `Library/Caches/<app>/Cache.db` and `fsCachedData`. After ordinary use that held the emailed code, both sign-in tokens, the `Bearer` token of every call, and the words of every story read or written. It was still there after signing out and closing the app. It happened in Expo Go and in an installed app.

**What doesn't work.** `Cache-Control: no-store` or `no-cache` on the request, on the answer, or `private`: iOS stored all of them, also through `XMLHttpRequest`, as POST and GET, and for refusals. So nothing was changed on the server; a header there would only have looked like a fix.

**What was done.**
- *Installed app:* a small local module (`modules/no-url-cache`) gives `fetch`, `XMLHttpRequest` and everything that uses the shared cache a setup that stores nothing, before the first request. It first deletes what an earlier version stored. People stay signed in.
- *Expo Go,* which can't be given native code: `src/lib/diskTraces.ts` deletes the files at the start, 2 seconds after an answer, on leaving the app and on sign-out. Once deleted while the app runs, iOS goes on writing to files that no longer have a name or a place, so they don't come back until the next start. This also deletes what Expo Go cached for itself and other projects; it fetches that again. It runs in an installed app too, as a second line.
- *At the start and on sign-out* the app also deletes its working copies: photos chosen from the library, a book or saved copy that was being shared when the app was closed, and downloads cut off half way. The design had accepted that copies of the writer's own photos stay until iOS clears them (D7); they now go sooner. In Expo Go the photo picker and the printer put their files in a folder all projects share (`Library/Caches/ImagePicker` and `Print`), not in the app's own, so clearing them there also deletes other projects' files in those two folders.
- Another way to send requests, as uploads from a file, isn't stored either. It was not used: every request would first be written to a file, sign-in code and story included.

**Still on the phone, on purpose or not:**
- The sign-in, unfinished stories and a waiting invite, in the app's own storage and not encrypted by the app. Sign-out removes them. See "Encrypted storage on the phone" below.
- While someone is signed in: working copies of their own chosen photos, until the app is next opened or they sign out. While a share sheet is open: the book or copy in it.
- iOS's own picture of the last screen, taken when the app is left and shown in the app switcher (`Library/SplashBoard`). It can show a story. Not changed; covering the screen when the app is left would be a separate decision.
- In Expo Go, up to about two seconds of requests if iOS starts its cache file only with the first one, and, if the phone is stopped in that moment, until the next start.
- Deleting a file doesn't wipe the storage under it. iPhone's own encryption protects that.

**How it is checked.** `e2e/scripts/cache-check.sh` fails if a sign-in, an email address, a story's words, a request, a photo or a PDF is in the app's cache or temporary folders. It chooses a photo, closes the app with a book in the share sheet, and signs out with a photo not saved yet. While someone is signed in, it allows the working copies of their own photos. It fails on the app as it was, and passes now, in Expo Go and in an installed app on the Simulator. A real iPhone hasn't been looked at.

### Closing what the review of the docs found (batch 5B)

- **Marking someone as remembered stops a waiting permanent delete at once,** not on the day it was due (changes the 2026-12-25 line on SEC-7). The rule itself is the same, with the same exception for someone who looks after everyone in the story. It also stops when that person later stops looking after one of them. The trail names nobody as having stopped it, because nobody chose to. The daily job still checks for itself. Starting an erase and marking someone, or removing a helper, at the same moment wait for each other, so neither misses the other.
- **A memory told as yourself stays yours after "that's me".** The page you called your own until then keeps telling it, and remembers that it was yours and until when. Only what you wrote before that counts, and not once somebody else has that page as their own: then it says who wrote it down.
- **"This is me" is refused with the real reason, to the person themselves only.** Whoever answers the request hears that the other already has a page of their own that can't be joined yet, and nothing about stories or helpers on it.
- **A book says that stories kept off the page aren't in it, without telling on anyone.** "The teller is not told" (2026-12-12) would be broken by a line that appears only when there is such a story. So only your own book looks for them; for anybody else who has an account the line is always there. A page nobody has as their own says nothing.
- **A book names whoever wrote a story down, by name, even when that is you,** because others read it.

### Only the owner can decide or do these

Nothing below is done, and no agent should do it alone. The first five come before any real family's stories.

| What | Why it matters |
|---|---|
| Make the GitHub repository private | Its history describes how access works and what was wrong with it. |
| Hosting, email and Apple costs | Nothing is hosted. Real use needs a server, a service that sends the codes, and an Apple developer account. Photos are the first part that grows with use. |
| Backups, and how long they keep what was erased | There are none. The app says nothing about backups, and must not promise anything until this is known. |
| Minimum age for an account | The app doesn't ask. |
| Children's stories and photos | Whether parents may keep them, who may see them, and what happens when someone objects to a picture they are in. |
| Privacy policy and a support contact | The App Store asks for both, and people need someone to write to. |
| Report and block | Not built, and no design is agreed. The App Store asks for both in an app where people see what others wrote. |
| Erasing a single version or a single photo | Today a wrong photo or an address in an old version goes only with the whole story. |
| Encrypted storage on the phone | The sign-in and unfinished stories are kept as the system keeps app files, not in the keychain. |
| Invite links that start with `https://` | Needs a domain. Until then a link only opens for someone who has the app; everyone else types the code. |

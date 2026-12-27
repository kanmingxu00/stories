# Stories — Product specification (draft)

*Written 2026-10-30. Notes in italics say what is built, checked 2026-12-26. `docs/user-stories.md` has the detail.*

## Purpose
Preserve meaningful memories of parents, grandparents, friends, and other people; turn shared stories into a genuinely social network. The user wants a product personally useful before it has network effects. Social engagement may sustain the economics of long-term archiving.

## Distinctive constraint
Every published story must be associated with the author and at least one *other* person. The other person may have an unclaimed profile. Avoid requiring registration to be mentioned. Consider consent and abuse controls for public tagging.

## Primary use cases
1. Record a story about one's mother, father or grandmother, including people who have no login.
2. Write a quick funny story about a friend, optionally with photos.
3. Browse a person's memories as a collaborative biography.
4. Invite someone to claim their profile; retain authorship of contributed stories while respecting profile owners' privacy rights.
5. Export an archive in portable formats. *Built: a book of one person as a PDF with photos, and a copy of everything you can read as one web page, without photos.*

## MVP
- Four tabs: Home, Search, Write, You. *(First planned as Home, People, Create, You. Search finds both people and stories.)*
- Create/list person profiles (including unclaimed profiles); searchable picker.
- Compose a text story and associate at least one other person; show tagged stories on profile pages.
- Private-by-default visibility, explicitly controlled sharing. *Built, and each story says who can see it.*
- Basic auth, profile permissions and ownership claims in later slices. *Built.*
- Photos after text-only flows; audio/transcription later. *Photos are built: up to 4 on a story, and one on a person's page. Audio is not.*
- *Also built: unfinished stories are kept on the phone, one question a week and one older story a month on Home, no notifications.*
- Accessible, calm, warm, elegant mobile design; avoid engagement-dark-pattern defaults.

## Not MVP
Public discovery, ranking algorithms, DMs, video hosting, memorial verification, complex family trees, subscriptions, AI-generated biographies.

## Product questions requiring owner input
*Answered so far (`docs/decisions.md`): a new story is seen by the people in it and whoever looks after them, and the teller's side may share it further; what a claim changes; who may edit, erase and add people; remembered pages; the export is one HTML file. Still open: approving a mention before it shows, minors, contested claims, paid storage. What only the owner can decide or do is listed in decisions.md, 2026-12-26.*
- Social-first vs archive-first vs hybrid (working hypothesis: hybrid).
- Whether a story is private to author by default or shared with tagged participants after acceptance.
- Rules for tagging, objections, memorial profiles, minors, and contested claims.
- Who can edit/remove contributions and what a profile claim changes.
- Archive export format and paid storage limits.

## Validation
Test with a small circle and measure second-story creation, retention, time-to-first-story, and whether tagging invites meaningful collaboration. Do not assume viral growth.

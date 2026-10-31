# Stories — Product specification (draft)

## Purpose
Preserve meaningful memories of parents, grandparents, friends, and other people; turn shared stories into a genuinely social network. The user wants a product personally useful before it has network effects. Social engagement may sustain the economics of long-term archiving.

## Distinctive constraint
Every published story must be associated with the author and at least one *other* person. The other person may have an unclaimed profile. Avoid requiring registration to be mentioned. Consider consent and abuse controls for public tagging.

## Primary use cases
1. Record a story about one's mother, father or grandmother, including people who have no login.
2. Write a quick funny story about a friend, optionally with a photo.
3. Browse a person's memories as a collaborative biography.
4. Invite someone to claim their profile; retain authorship of contributed stories while respecting profile owners' privacy rights.
5. Export an archive in portable formats.

## MVP
- Four tabs: Home, People, Create, You.
- Create/list person profiles (including unclaimed profiles); searchable picker.
- Compose a text story and associate at least one other person; show tagged stories on profile pages.
- Private-by-default visibility, explicitly controlled sharing.
- Basic auth, profile permissions and ownership claims in later slices.
- Photos after text-only flows; audio/transcription later.
- Accessible, calm, warm, elegant mobile design; avoid engagement-dark-pattern defaults.

## Not MVP
Public discovery, ranking algorithms, DMs, video hosting, memorial verification, complex family trees, subscriptions, AI-generated biographies.

## Product questions requiring owner input
- Social-first vs archive-first vs hybrid (working hypothesis: hybrid).
- Whether a story is private to author by default or shared with tagged participants after acceptance.
- Rules for tagging, objections, memorial profiles, minors, and contested claims.
- Who can edit/remove contributions and what a profile claim changes.
- Archive export format and paid storage limits.

## Validation
Test with a small circle and measure second-story creation, retention, time-to-first-story, and whether tagging invites meaningful collaboration. Do not assume viral growth.

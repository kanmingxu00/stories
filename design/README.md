# Design

Screen explorations live on a claude.ai Design canvas (private to the owner):
**Stories — App Revamp**: https://claude.ai/artifact/F4yRsb1Ec5mSQomGrbMSgT

This folder is a snapshot of that canvas's source, so design history is versioned with the code. The canvas is the working copy: comment there, and re-snapshot here when a round of feedback settles.

`revamp/` (2026-11-03, first round, not yet reviewed):
- Feed directions: `Main.dc.html` (A · journal, made social), `FeedSocial.dc.html` (B · social cards), `FeedPeople.dc.html` (C · people first, on this day, story prompts)
- Sharing and visibility: `Audience.dc.html` (who can see this, interactive), `Circles.dc.html`, `CircleDetail.dc.html`, `StoryVisibility.dc.html` (per-story vs just-for-you controls)
- `canvas.json`: board layout

`home/` (2026-11-25, Home round 3, not yet reviewed), from a second canvas, **Stories — Home, round 2**: https://claude.ai/artifact/SDNVKRxy2bRFapD5vMd9Yu
- Direction: Feed C (people first) with A's story card. Revised against the findings in `docs/ux-evaluation.md` section 8 (H-1 to H-11); not re-scored and not checked on a device.
- `Main.dc.html` (a normal day, full scroll), `FirstWeek.dc.html` (nobody else has joined), `DayZero.dc.html` (before any story), `NothingNew.dc.html` (a quiet week)
- Not drawn: loading and no-connection states. The invite on the story card assumes the read-only reader role (decisions 2026-11-25, B2 and B5), which is not built.
- `canvas.json`: board layout

Files use the canvas's Design Component format (`.dc.html`). They render on the canvas, not standalone. Everyone in them is fictional.

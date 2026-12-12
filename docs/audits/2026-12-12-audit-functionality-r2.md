# audit-functionality — round 2 delta — 2026-12-12

- Branch: `improve/2026-12-12-wave3` (HEAD 78d5e90; waves 1-3, PRs #14, #15, #16). Round-1 base: `feat/quality-skills` (round-1 report `docs/audits/2026-12-12-audit-functionality.md`).
- Mode: `stories-improve` O7.2 / O9 round-2 delta. E0 code reading + E1 evidence pack (`e2e/artifacts/screens/{default,dark,large-text}`, `maestro-large-text.log`) + reused suite results from the orchestrator (npm run check 145 jest pass; test:db 64 pgTAP pass; e2e:api pass; test:e2e 128 pass; Maestro main + 5 guard flows pass). `trace.sh` re-run into `$SCRATCH/trace-r2` (read-only).
- Not run, by instruction: jest probes against the e2e DB (FN-04 and FN-11 `verify.how` copy a probe into `tests/e2e/` and hit the e2e stack). Those two are judged from the migration/code and from the merged suite tests that now cover the same behaviour (cited). No simulator, no offline drill.
- `git status --porcelain` before: `$SCRATCH/git-before-r2fn.txt`; the only change from this audit is this file.

## 1. Round-1 FN findings: status

| ID | Sev r1 | Status | Evidence (one line) |
|---|---|---|---|
| FN-01 | 4 | RESOLVED | `grep "Only the people in this story can see it."` prints nothing; `src/app/story/[id]/index.tsx:173` now shows `audienceSentence(story.lookedAfterBy)` ("The people in this story and whoever looks after them can see it, including …", `src/domain/audience.ts:13-16`), server field from `20261212000100_story_audience_truth.sql:15-27`; share hint names managers too (`audience.ts:18`); tested `tests/e2e/sharing.e2e.ts:142-147`. |
| FN-02 | 4 | RESOLVED | The literal grep still matches (`Waiting.tsx:144` filters pending for the "waiting" rows), but decided requests are now rendered as answers (`src/ui/Waiting.tsx:146-148`, `answerText` :59-70; RNTL `Waiting.test.tsx:71`). The promise on `ask/[id].tsx:42` is now true. A naming gap in the declined case is filed as FN-R2-01. |
| FN-03 | 2 | RESOLVED | `grep "waiting for them to accept"` prints nothing; offer card says "We don't send them anything. Let them know…" (`src/app/person/[id]/index.tsx:310`). |
| FN-04 | 3 | RESOLVED | `20261212000200_offers_and_paging.sql`: `app.end_pending_offers` called from `transfer_ownership` and `give_profile` (:91, :62), `offer_is_live` requires continuous ownership (:33-40), `live_offer_for_me` no longer update-then-raise (:55-63), `get_profile.pendingOffer` filtered by `from_account = me` (:218). Suite test `handover.e2e.ts:80-94` (transfer ends offer, cannot revive) passes in test:e2e 128. Probe not re-run (e2e DB off-limits). |
| FN-05 | 3 | RESOLVED | `grep "{story.createdByName ?? 'Someone'} shared this with you"` prints nothing; `readerNote(story.sharedByName)` (`story/[id]/index.tsx:137`), `app.story_shared_by` from `story_audience.added_by` (`story_audience_truth.sql:29-39`). |
| FN-06 | 3 | RESOLVED (backup wording: OWNER-DECISION) | `grep -rnF forever src/app src/ui` prints nothing; confirm button "Delete permanently", body `purgeWarning` ("…for everyone in Stories, now", `src/domain/audience.ts:35`); wording test `src/domain/__tests__/wording.test.ts:14`. 30-day window vs immediate purge and backup wording remain owner decisions. |
| FN-07 | 2 | RESOLVED | `src/ui/story.tsx:154` `if (!pages && error && refetch) return <LoadError …>` before the spinner; failed Load more shows Try again (:161-162); Home and Person pass `error`/`nextPageFailed`/`refetch` (`(tabs)/index.tsx:31-33`, `person/[id]/index.tsx:120-122`); RNTL `ErrorStates.test.tsx:105,114`. |
| FN-08 | 2 | RESOLVED | Error branches: People `people.tsx:47`, Create `create.tsx:36`, You `you.tsx:32`, WaitingList `Waiting.tsx:149`; no-match search "No one matches" `people.tsx:48` (RNTL `ErrorStates.test.tsx:139`). Detail screens (story/person/history) still lack Try again on a network failure: FN-R2-02. |
| FN-09 | 2 | RESOLVED | No `.catch(() => {})` on cancel; `cancel.error` rendered (`person/[id]/index.tsx:311`), `cancel.mutate` with pending label (:314-317). |
| FN-10 | 2 | RESOLVED | `keys.book` in `src/api/hooks.ts:27`; `keys.book()` in `storyKeys`/`profileKeys`/`everything`/`useUnshareStory` (:74-81, :188, :180); book uses `keys.book(id)` (`book.tsx:30`). |
| FN-11 | 2 | RESOLVED | `storyHeading` fallback (title, else first 6 words, else "A story from <date>") used in `bookHtml` `<h2>` and the list + VoiceOver label (`src/domain/book.ts:24-31,55`; `book.tsx:108-110`); unit tests `src/domain/__tests__/book.test.ts:40-52`. Probe not re-run (e2e DB off-limits). |
| FN-12 | 2 | OWNER-DECISION | Button renamed "Hand over" (`person/[id]/index.tsx:219`) but transfer and grant still apply at once with no acceptance; `it.todo` US-OWN-09 kept by design until decided (F23 row says so, `docs/user-stories.md:2181`). |
| FN-13 | 2 | RESOLVED | `trace.sh $SCRATCH/trace-r2`: 0 ORPHAN, 77 MATCH; `grep "\| US-AUTH-02 \| a wrong code is refused"` prints nothing (now US-AUTH-01, `coverage.md:26`); provisional IDs kept as "Was". |
| FN-14 | 1 | RESOLVED (then drifted again: FN-R2-04) | `Total 111/21` row gone; handover rows present (14 `handover` hits); but wave 3 added two US-MEMORIAL-01 tests without regenerating: `coverage.md:22` says 126 real while the suite has 128 (`profiles.e2e.ts:179,204`). |
| FN-15 | 1 | RESOLVED (F31 drift: FN-R2-04) | `docs/user-stories.md:2181` F23 now "Partly built …"; F31 (passed-away marker, built in wave 3) still "Planned" at `:2189`. |
| FN-16 | 1 | OWNER-DECISION | `respond_request` not redefined after `20261126020000_offers_and_requests.sql:295`; still approves silently when the asker already has a role. |
| FN-17 | 1 | RESOLVED | `list_stories` fetches `page_size + 1` and returns `nextCursor` only when the extra row exists (`20261212000200_offers_and_paging.sql:271,281-283`); suite test `timelines.e2e.ts:87` renamed and inverted ("no next cursor"). |

FN-18 was REFUTED in round 1 and is not carried.

## 2. New findings (round 2)

| ID | Sev | Gate/dim | Route | Where | Observed | Fix |
|---|---|---|---|---|---|---|
| FN-R2-01 | 2 | G4.2 / D10 | /you | `src/ui/Waiting.tsx:59-70,146`; `src/api/contract.ts:71-77` | A declined "let me help" answer always reads "They said no thanks to you helping look after them": the asker has no access to the profile, so `nameOf` finds nothing and `myRequests` carries no name. Two declined asks are indistinguishable. Pending rows ("You asked to help · waiting") name no one either. | Return `profileName` (as `api.waiting` already does for incoming requests via `app.display_name`) in `myRequests`; use it in both rows. |
| FN-R2-02 | 2 | D10 | /story/[id], /person/[id], /story/[id]/history | `story/[id]/index.tsx:40`; `person/[id]/index.tsx:39`; `history.tsx:25`; `src/api/hooks.ts:42,57,62` (`retry: false`); `src/ui/ErrorState.tsx:25-38` | Opening a story or person offline: `retry: false` fails at once and `CantOpen` shows "We can't open this" + "Can't reach the server. Check your connection." with only Back. `CantOpen` accepts `onRetry` (the book passes it) but these three screens don't; the title implies the item is gone. | Pass `onRetry={() => q.refetch()}` when `error.kind === 'network'`/`'unknown'` (or always); keep the not_found wording for refusals. |
| FN-R2-03 | 1 | G4.2 (content ambiguous) | /person/[id] | `person/[id]/index.tsx:50-51,88-117` | "With you" and sort live behind "Sort and filter"; after choosing "With you" and tapping Done, the filter stays applied while hidden, so "Stories" lists only shared stories with no cue. | Show the active filter in the header button ("Sort and filter · With you") or reset on Done. |
| FN-R2-04 | 1 | G1.1 (traceability) | n/a | `tests/e2e/coverage.md:22`; `tests/e2e/profiles.e2e.ts:179,204`; `docs/user-stories.md:2189` | Wave 3 drifted the regenerated docs: coverage.md totals 126 real / 20 todo vs 128 / 20 in the suite; trace.sh marks US-MEMORIAL-01 NOT-IN-COVERAGE; §8 F31 still Planned though the marker is built (`20261212020100_memorial_marker.sql`). | Regenerate coverage.md; set F31 to Partly built (year only, no full date; US-MEMORIAL-02..05 not built). Add a CI check that totals match. |
| FN-R2-05 | 2 | D10 / control unreachable (large text) | /create | `e2e/artifacts/screens/maestro-large-text.log` (last steps); `e2e/artifacts/screens/large-text/26-create-mention-picker.png`; `src/ui/StoryComposer.tsx:166,195-219,256-275` | At the largest text size, after picking a mention, scrolling up to the title failed with "main thread busy for 30.0s". The brief says the body input swallows the scroll gesture. The pack doesn't show that: in shot 26 the body holds one line (fixed `minHeight: 200`, not scaled), and the mention picker plus keyboard bar fill the screen. A hang, or an XCTest snapshot timeout on a large tree, fits the log better. For a real user, the keyboard bar has only Save (no Done), Return in the body adds a newline, and `keyboardDismissMode="interactive"` needs a drag on the outer ScrollView, which at this size is mostly covered by the picker and input. So reaching the title, date and audience line with the keyboard up is plausibly hard. Not confirmed at E1. | Simulator charter at AX5: type, pick a mention, then try to reach Title and When; time the main thread. If confirmed, add a "Done" (dismiss) button to the keyboard bar and cap the body height at large fontScale. |
| FN-R2-06 | 1 | G4.2 / G1.1 audit | /you (asker), /person/[id] | `supabase/migrations/20261212020100_memorial_marker.sql:108-113` | Marking a profile remembered auto-declines pending "this is me" requests with `decided_by = owner`. The asker then reads "They said no thanks to giving you …" (`Waiting.tsx:64-67`), though nobody answered them. Neither the auto-decline nor the claim-offer cancel writes an audit row (only `profile.remembered`). | Use a distinct status or a `reason` the asker sees ("This profile was marked as remembered, so it can't be claimed"); audit each closed request/offer. |
| FN-R2-07 | 1 | Cache freshness (checklist C) | /story/[id] | `src/api/hooks.ts:130-136` | `useGrantManager` invalidates only `['profile', id]`. The story screen's new `lookedAfterBy` ("…including Sam") stays stale for up to 30 s after adding a manager. The sentence is still not narrower than the truth (it says "whoever looks after them"), so this is not a G1.2 failure. | Use `profileKeys(profileId)` (it already includes `['story']`), as revoke does. |

### Finding JSON

```json
[
  {
    "id": "FN-R2-01", "skill": "audit-functionality", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "G4.2", "scenario": ["T13"], "user_story": ["US-NOTIF-02", "US-MANAGE-01"],
    "route": "/you", "state": "populated",
    "files": ["src/ui/Waiting.tsx:59", "src/ui/Waiting.tsx:146", "src/api/contract.ts:71", "supabase/migrations/20261212000200_offers_and_paging.sql:186"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [], "command": "sed -n 59,70p src/ui/Waiting.tsx; grep -n -A7 'export type MyRequest' src/api/contract.ts", "output_excerpt": "const who = name ?? 'them'; ... MyRequest = { id; kind; profileId; status; createdAt }", "quoted_text": "They said no thanks to you helping look after them"},
    "observed": "A declined request's answer can never name the person: the asker has no access, so useProfiles has no entry and myRequests carries no name. RNTL Waiting.test.tsx:71 asserts only /said no thanks/.",
    "expected": "The answer under You says who it is about (the ask screen named them), as FN-02's fix proposed ('June's owner said no').",
    "fix": "Add profileName (app.display_name(uid, r.profile_id), the name the asker saw in the story) to myRequests and use it in answerText and the pending row.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -n \"profileName\" supabase/migrations/*.sql | grep -i myrequests; grep -n -A6 'export type MyRequest' src/api/contract.ts | grep -c profileName", "confirms_if": "second command prints 0", "fixed_if": "MyRequest has profileName and a Waiting test asserts the declined row names the person"},
    "extra": {"class": "REAL-BUG", "layer": "api-client", "canonical_us_id": "US-NOTIF-02", "test_id": "", "regression_of": "FN-02 (fix incomplete)"}
  },
  {
    "id": "FN-R2-02", "skill": "audit-functionality", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D10", "scenario": ["T12"], "user_story": ["US-OFFLINE-01"],
    "route": "/story/[id]", "state": "error",
    "files": ["src/app/story/[id]/index.tsx:40", "src/app/person/[id]/index.tsx:39", "src/app/story/[id]/history.tsx:25", "src/api/hooks.ts:57", "src/ui/ErrorState.tsx:25"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [], "command": "grep -rn \"<CantOpen\" src/app; grep -n \"retry: false\" src/api/hooks.ts", "output_excerpt": "story, person, history: CantOpen body=... (no onRetry); book.tsx:54 passes onRetry", "quoted_text": "We can't open this"},
    "observed": "A network failure on a story, person or history screen shows 'We can't open this' with the network message and only Back; queries have retry:false, so there is no automatic retry either.",
    "expected": "D10 anchor: a network failure says so with one next step (Try again), distinct from 'not available'.",
    "fix": "Pass onRetry to CantOpen on these three screens (at least when error.kind is network/unknown).",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "for f in \"src/app/story/[id]/index.tsx\" \"src/app/person/[id]/index.tsx\" \"src/app/story/[id]/history.tsx\"; do grep -q \"onRetry\" \"$f\" || echo \"missing $f\"; done", "confirms_if": "prints 3 missing lines", "fixed_if": "prints nothing"},
    "extra": {"class": "REAL-BUG", "layer": "ui", "canonical_us_id": "US-OFFLINE-01", "test_id": ""}
  },
  {
    "id": "FN-R2-03", "skill": "audit-functionality", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "G4.2", "scenario": ["T8"], "user_story": ["US-BIO-02"],
    "route": "/person/[id]", "state": "populated",
    "files": ["src/app/person/[id]/index.tsx:50", "src/app/person/[id]/index.tsx:88"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [], "command": "sed -n 48,52p;86,117p src/app/person/[id]/index.tsx", "output_excerpt": "label={showOptions ? 'Done' : 'Sort and filter'}", "quoted_text": "Sort and filter"},
    "observed": "Choosing 'With you' then 'Done' hides the control while the filter stays applied; the list under 'Stories' silently omits stories without you.",
    "expected": "An applied filter is visible whenever it changes what the list shows.",
    "fix": "Show the active choice on the collapsed control or in the section title.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -nF \"label={showOptions ? 'Done' : 'Sort and filter'}\" \"src/app/person/[id]/index.tsx\"", "confirms_if": "prints a line", "fixed_if": "the collapsed label reflects filter/sort (no match)"},
    "extra": {"class": "REAL-BUG", "layer": "ui", "canonical_us_id": "US-BIO-02", "test_id": ""}
  },
  {
    "id": "FN-R2-04", "skill": "audit-functionality", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "G1.1", "scenario": [], "user_story": ["US-MEMORIAL-01"],
    "route": "n/a", "state": "populated",
    "files": ["tests/e2e/coverage.md:22", "tests/e2e/profiles.e2e.ts:179", "tests/e2e/profiles.e2e.ts:204", "docs/user-stories.md:2189"],
    "evidence": {"level": "E1", "screenshots": [], "flow_steps": [], "command": ".claude/skills/audit-functionality/trace.sh $SCRATCH/trace-r2; grep -nF '| **Total** |' tests/e2e/coverage.md; grep -nF '| F31 |' docs/user-stories.md", "output_excerpt": "1 NOT-IN-COVERAGE (US-MEMORIAL-01); | **Total** | | **126** | **20** | (suite: 128 pass, 20 todo); F31 ... | Planned |", "quoted_text": "| **Total** | | **126** | **20** |"},
    "observed": "Wave 3's memorial tests were added after coverage.md was regenerated; totals and §8 state drifted again.",
    "expected": "coverage.md generated from test names matches the suite; §8 reflects HEAD.",
    "fix": "Regenerate coverage.md; mark F31 Partly built; add a totals check to npm run check.",
    "fix_size": "S",
    "verify": {"method": "command", "how": ".claude/skills/audit-functionality/trace.sh /tmp/fn-trace-r2 | grep -c NOT-IN-COVERAGE; grep -nF '| F31 |' docs/user-stories.md | grep -c Planned", "confirms_if": "1 and 1", "fixed_if": "0 and 0, and coverage.md Total real equals the test:e2e passed count"},
    "extra": {"class": "GAP", "layer": "test", "canonical_us_id": "US-MEMORIAL-01", "test_id": "", "regression_of": "FN-14, FN-15"}
  },
  {
    "id": "FN-R2-05", "skill": "audit-functionality", "severity": 2, "severity_raise": "none",
    "gate_or_dimension": "D10", "scenario": ["T1"], "user_story": ["US-COMPOSE-01", "US-A11Y-01"],
    "route": "/create", "state": "populated",
    "files": ["src/ui/StoryComposer.tsx:166", "src/ui/StoryComposer.tsx:195", "src/ui/StoryComposer.tsx:256", "src/ui/components.tsx:71"],
    "evidence": {"level": "E1", "screenshots": ["e2e/artifacts/screens/large-text/26-create-mention-picker.png"], "flow_steps": ["e2e/flows/common/dismiss_composer_keyboard.yaml"], "command": "tail -25 e2e/artifacts/screens/maestro-large-text.log", "output_excerpt": "Scrolling UP until id: story-title is visible ... FAILED / Unable to perform work on main run loop, process main thread busy for 30.0s", "quoted_text": "process main thread busy for 30.0s"},
    "observed": "At the largest text size, scrolling back to Title failed with a 30 s main-thread stall. The screenshot shows a one-line body with the picker and keyboard bar filling the screen. That doesn't support 'the body swallows the scroll' and points to a hang or a driver snapshot timeout. The keyboard bar has no Done, and Return in the body adds a newline.",
    "expected": "Every composer field (Title, When, audience line) is reachable at every Dynamic Type size, and the app never stalls the main thread.",
    "fix": "First confirm by a simulator charter at AX5. If real: add Done (Keyboard.dismiss) to the keyboard bar, cap the body height at large fontScale with internal scroll, and profile the stall (selection/onSelectionChange loop or picker re-render).",
    "fix_size": "S",
    "verify": {"method": "manual", "how": "Simulator at AX5 (Accessibility Larger Text max): Create -> type 'Dad taught me @Da' -> pick Dad -> try to scroll to Title and to When with the keyboard up; then rerun npm run screens large-text", "confirms_if": "Title/When unreachable without leaving the screen, or UI freezes >1 s; or large-text run stops at the same step again", "fixed_if": "large-text run completes past 26 and the charter reaches Title and When"},
    "extra": {"class": "SPEC-QUESTION", "layer": "ui", "canonical_us_id": "US-A11Y-01", "test_id": "", "note": "verdict PLAUSIBLE: could be a TEST-ARTIFACT (XCTest snapshot of a large tree)"}
  },
  {
    "id": "FN-R2-06", "skill": "audit-functionality", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "G4.2", "scenario": ["T13"], "user_story": ["US-MEMORIAL-01", "US-CLAIM-07"],
    "route": "/you", "state": "populated",
    "files": ["supabase/migrations/20261212020100_memorial_marker.sql:108", "src/ui/Waiting.tsx:64"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [], "command": "sed -n 104,114p supabase/migrations/20261212020100_memorial_marker.sql", "output_excerpt": "update app.profile_requests set status = 'declined', decided_at = now(), decided_by = me ... perform app.audit(me, 'profile.remembered', p_profile);", "quoted_text": "They said no thanks to giving you"},
    "observed": "Marking someone remembered auto-declines pending 'this is me' requests as if the owner had said no; the asker reads 'They said no thanks…'. The closed requests and cancelled claim offers get no audit rows.",
    "expected": "On-screen answers say what happened; every state change of an offer/request is audited.",
    "fix": "Close with a reason the asker sees (or status 'withdrawn' with a system note) and audit each closure.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "sed -n 104,114p supabase/migrations/20261212020100_memorial_marker.sql | grep -c \"audit\"", "confirms_if": "prints 1 (only profile.remembered)", "fixed_if": "closures audited and the asker's text distinguishes 'marked as remembered' from 'said no'"},
    "extra": {"class": "REAL-BUG", "layer": "db", "canonical_us_id": "US-MEMORIAL-01", "test_id": ""}
  },
  {
    "id": "FN-R2-07", "skill": "audit-functionality", "severity": 1, "severity_raise": "none",
    "gate_or_dimension": "D10", "scenario": ["T1"], "user_story": ["US-AUD-07"],
    "route": "/story/[id]", "state": "populated",
    "files": ["src/api/hooks.ts:130"],
    "evidence": {"level": "E0", "screenshots": [], "flow_steps": [], "command": "grep -n -A6 'function useGrantManager' src/api/hooks.ts", "output_excerpt": "({ profileId }) => [keys.profile(profileId)],", "quoted_text": "({ profileId }) => [keys.profile(profileId)],"},
    "observed": "Adding a manager doesn't invalidate ['story'], so the 'including …' names on a story stay stale for up to 30 s (staleTime).",
    "expected": "Mutations invalidate every query whose data they change (checklist C).",
    "fix": "Use profileKeys(profileId) in useGrantManager.",
    "fix_size": "S",
    "verify": {"method": "grep", "how": "grep -n -A5 'function useGrantManager' src/api/hooks.ts | grep -c 'profileKeys'", "confirms_if": "0", "fixed_if": "1"},
    "extra": {"class": "REAL-BUG", "layer": "api-client", "canonical_us_id": "US-AUD-07", "test_id": ""}
  }
]
```

## 3. Large text in the composer: assessment

The brief describes the stop as "the story-body TextInput fills the screen and swallows the scroll gesture". The pack does not support that cause. In `large-text/26-create-mention-picker.png` the body holds one line. Its `minHeight: 200` is fixed points, not scaled. The mention picker (about 1,200 px) and the keyboard bar fill the visible area. Maestro failed with "process main thread busy for 30.0s", which is a stall, not a swallowed gesture. A real user is still plausibly affected:
- there is no Done on the keyboard bar;
- Return in the body adds a newline;
- interactive dismissal needs a drag on the outer ScrollView, which the picker and input mostly cover.

Filed as FN-R2-05 at severity 2, PLAUSIBLE, with a simulator charter as the deciding check. Not a blocker for this round's E1 scores, but it should be the first thing in the next simulator slot.

## 4. Scores (my lens, E1 cap 3)

| Gate / dim | Round 1 | Round 2 | Decided by |
|---|---|---|---|
| G1.1 Server decides access | Pass (SPEC-Q FN-12) | Pass (FN-12, FN-16 owner decisions) | Offer and paging rules moved server-side (`offers_and_paging.sql`); memorial claim refusal is a table trigger; no client-only guard found in changed files (`useIsRemembered` only hides a choice the server also refuses). |
| G1.2 Audience never narrower | Fail (FN-01) | Pass | `audienceSentence` + server `lookedAfterBy`; share hint names managers. |
| G1.3 Nothing reveals existence | Fail (known, recorded) | Fail (known, recorded; unchanged) | `api.is_remembered` uses the same visibility rule as `request_profile` (not_found otherwise); `respond_offer` decline before onboarding checks `live_offer_for_me` (email match), so no new leak. |
| G1.5 Widening explicit | Pass | Pass | Share still needs a typed email + Share/Return. |
| G1.8 No story text in notifications | Pass | Pass | Still no outbound channel. |
| G4 Honest claims | Fail (FN-02/03/05/06) | Pass with minor gaps (FN-R2-01, FN-R2-06) | All four round-1 claims fixed; the remaining misstatements are severity 1-2. |
| D7 Archive/export | 2 | 2 | FN-10/11 fixed; no copy/steward cue yet; purge/backup wording is an owner decision. |
| D10 Error/empty/loading/offline | 2 | 2 (upper) | Lists, People, Create, You, Waiting and Book now have error + Try again (10/12 data screens); story/person/history have no retry (FN-R2-02); offline drill and large-text composer unverified (FN-R2-05). |

## 5. Handoffs

- Composer keyboard bar without Done, and picker size at AX5 → `audit-visual-clarity` (layout); reachability stays here as FN-R2-05.
- The "Saved to X's stories." note stays on the story when you come back to it (`saved=1` param) → `audit-fewest-taps` / `audit-enjoyability` (not a functional defect).
- Welcome "Got it. We won't ask you about this again." is true only for that offer (the owner can send a new one) → `audit-enjoyability` for tone; no functional bug.

## Appendix: commands

```bash
git diff --stat feat/quality-skills..HEAD -- src supabase tests
grep -nF "Only the people in this story can see it." "src/app/story/[id]/index.tsx"          # FN-01: no output
grep -nF "see their answer under You." "src/app/ask/[id].tsx"                                 # FN-02: still promised, now rendered
grep -nF "waiting for them to accept" "src/app/person/[id]/index.tsx"                         # FN-03: no output
grep -rnF "forever" src/app src/ui                                                            # FN-06: no output
grep -n "'book'" src/api/hooks.ts                                                             # FN-10: keys.book
.claude/skills/audit-functionality/trace.sh $SCRATCH/trace-r2                                 # FN-13/14: 0 ORPHAN, 1 NOT-IN-COVERAGE
grep -nF '| **Total** |' tests/e2e/coverage.md                                                # 126 / 20 vs suite 128 / 20
grep -ln "function api.respond_request" supabase/migrations/*.sql                             # FN-16: only 20261126020000
tail -25 e2e/artifacts/screens/maestro-large-text.log                                         # FN-R2-05
```

---
name: audit-visual-clarity
description: Audit each Stories screen from code and the screens evidence pack (default, large-text, dark) for visual hierarchy and one primary action, type size and capitals, contrast computed from theme.ts, 44 pt targets, Dynamic Type clipping, VoiceOver names and roles, colour-only states, timed dismissals, code-entry ergonomics, consistent labels and whether "who can see this" is legible. Owns G2, D9 and D4 (legibility only). Use for any "is it clear / readable / accessible / does it look right" question about Stories. Report only; edits no app code.
---

# audit-visual-clarity

**Purpose.** Every screen has one obvious thing to do, is readable by a 71-year-old at the default and at the largest text size, and passes G2 by measurement, not opinion.

Read `.claude/skills/README.md` first. It defines ownership routing (section 1), evidence levels (2), severity (3), the finding JSON (4), output location (5), shared resources (6) and how verifiers work (7). This skill does not restate them; it only adds what is specific to visual clarity. Definitions come from `docs/ux-evaluation.md`; never invent a parallel scale, scenario list or ID scheme.

## Scope

**Owns** (finding prefix `VC-`):
- All of G2 (`docs/ux-evaluation.md` section 2, lines G2.1-G2.8): targets, contrast, Dynamic Type, VoiceOver names/roles/order, colour-only states, timers, code entry, gestures.
- D9 readability and older-user fit; D4 *legibility* (is "who can see this" on screen, in words, readable, near the content).
- Visual hierarchy and density, design-token conformance, component consistency, the same act named the same everywhere, controls whose look does not say what they do, how empty/error/loading states *look*.
- Legibility of the printed book (`src/domain/book.ts` CSS: pt sizes, grey metadata). Whether the book generates, exports or contains the right stories is `audit-functionality` (D7).

**Not in scope; put one line in `Handoffs` instead:**
- Tap, keystroke and scroll counts; where an action sits on a task path; defaults -> `audit-fewest-taps`.
- Whether an audience statement is *true*; whether a state exists or works; "forever" wording -> `audit-functionality`.
- Tone, warmth, guilt, the emotional peak or end -> `audit-enjoyability`.
- Whether a feature or loop edge exists -> `audit-activation-loop`.
- Writing fixes. Edit no file outside `docs/audits/` and the scratchpad.

## Files in this folder

- `contrast.mjs`: parses both palettes in `src/ui/theme.ts`, prints the WCAG contrast table (text pairs, boundaries, selected-segment fill, disabled composite), then the printed book's CSS colours and pt sizes from `src/domain/book.ts`. Resolves paths from the repo root, so it runs from any cwd.
- `squint.sh`: blurs a PNG via `sips` (python PIL is not installed) for the squint test. The output keeps the input's exact pixel size, so PNG regions are comparable.
- `checklist.md`: the seeded repo-specific leads (A components, B screens, C D4, D label drift, E VoiceOver), each with a grep to re-locate it. Leads are not findings.

## Inputs

| Input | Path |
|---|---|
| Framework | `docs/ux-evaluation.md`: section 2 G2 and D4/D9 rows; section 3 D4, D9, D10 anchors and severity; section 4 T1, T4, T8, T11; section 6 "Reading and tapping" and "Who can see this"; section 9 scorecard; section 8 worked Home example (for calibration only) |
| Stories | `docs/user-stories.md`: US-A11Y-01..-04, -07, -09; US-HOME-04; US-AUD-03, -07; US-COMPOSE-*; decisions in `docs/decisions.md` |
| Design system | `src/ui/theme.ts`, `src/ui/components.tsx` |
| Shared UI | `src/ui/story.tsx`, `src/ui/Waiting.tsx`, `src/ui/StoryComposer.tsx`, `src/ui/OccurredPicker.tsx`; navigation chrome in `src/app/_layout.tsx` (Stack titles) and `src/app/(tabs)/_layout.tsx` (NativeTabs labels/icons); printed book CSS in `src/domain/book.ts` |
| Screens | `src/app/(auth)/{sign-in,welcome}.tsx`, `src/app/(tabs)/{index,people,create,you}.tsx`, `src/app/person/new.tsx`, `src/app/person/[id]/{index,give,book}.tsx`, `src/app/story/[id]/{index,edit,history}.tsx`, `src/app/ask/[id].tsx` |
| Evidence pack | `e2e/artifacts/screens/index.md` and `e2e/artifacts/screens/{default,large-text,dark}/<NN>-<screen>.png` (from `npm run screens`, script `e2e/scripts/screens.sh`, flow `e2e/flows/screens.yaml`). PNGs are 3x: 1206 px wide = 402 pt |
| Fallback shots | `e2e/artifacts/*.png` (the older tour: `01-sign-in.png` ... `13-sam-owns-dad.png`, incl. `05-story-saved.png`, `11-deleted.png`, `11b-book.png`), default variant only. Use these for states the pack does not capture (a just-saved story, a deleted story card) |

## Step 0. Set up (once)

```bash
cd "$(git rev-parse --show-toplevel)"   # repo root; also correct inside a worktree
# Set SCRATCH to your session scratchpad (from your environment block) before running; mktemp is the fallback.
SCRATCH="${SCRATCH:-$(mktemp -d)}/vc" && mkdir -p "$SCRATCH" && echo "$SCRATCH"
git rev-parse --short HEAD; git branch --show-current; date +%F
ls e2e/artifacts/screens/index.md && stat -f "%Sm" e2e/artifacts/screens/index.md
for v in default large-text dark; do echo "$v: $(ls e2e/artifacts/screens/$v/*.png 2>/dev/null | wc -l | tr -d ' ') png"; done
git log -1 --format=%ci -- src
```

- `index.md` groups some rows (`15-person … 18-person-bottom`, `21-story, 22-story`, `27-create-ready, 28-create-scrolled`): the `-scrolled`/`-bottom` shots are the same route and state further down. Treat each group as one screen state, and use its shots for screen-heights (Step 3f).
- A variant folder that is missing or has fewer PNGs than `default` is partial: mark the missing screens x variant "Not assessed (pack incomplete)". Do not re-run with `VARIANTS=...` to fill a gap: `screens.sh` deletes the whole `e2e/artifacts/screens/` folder first.
- If the pack exists, use it read-only. Record its generation time in the header. If `index.md` is older than the last commit touching `src/` (`git log -1 --format=%ci -- src`), note "pack may be stale" and prefer code where they disagree.
- If the pack is missing **and you are not running under `stories-improve`**, run `npm run screens` once (it needs the booted simulator and Maestro; it takes several minutes; never run it in parallel with another simulator user). Under `stories-improve`, never run it: the orchestrator owns it.
- If it cannot run, fall back to `e2e/artifacts/*.png` for the default variant, cap evidence at E0 for anything without a PNG, and mark every large-text and dark check "Not assessed (no pack)".

Highest evidence level you may claim: **E1** (PNGs rendered from the running build). Code reading, grep and `contrast.mjs` are E0. Never E2/E3.

## Step 1. Token pass (E0, once)

```bash
node .claude/skills/audit-visual-clarity/contrast.mjs > "$SCRATCH/contrast.md"
grep -E "FAIL|LARGE-ONLY" "$SCRATCH/contrast.md"
```

- Thresholds: body text 4.5:1; text >= 18 pt or bold 3:1; a boundary or fill that is the *only* cue for a control's edge or state 3:1 (WCAG 1.4.11, filed as G2.2 boundary). Disabled (opacity 0.45, `components.tsx` Button) is logged, exempt from G2.2, but its fill ratio feeds the squint test.
- A FAIL on a boundary row is only a finding where that boundary is the sole cue. Check: Field inputs (`styles.input`, `borderColor`), Card edges on `background`, unselected Chip fill on `surface`.
- Off-token literals:

```bash
grep -rnE "#[0-9A-Fa-f]{3,8}\b|rgba?\(|fontSize: *[^,}]+|(padding|margin|gap)[A-Za-z]*: *[0-9]" src/app src/ui --include='*.tsx' | grep -v __tests__
```

- Distinct font sizes rendered: the sizes in `theme.type` plus every `fontSize:` literal from the grep above (e.g. `small ? 14 : 16` counts 14 and 16). Budget: at most 6.
- Paste the contrast table (both schemes) and the grep output as appendices.

## Step 2. Component pass (E0)

For each exported component in `src/ui/components.tsx` (`grep -n "^export function" src/ui/components.tsx`), and the shared ones in `src/ui/story.tsx` (including the inline mention links in `MentionText`: a `<Text onPress>`, not a Pressable), `Waiting.tsx`, `StoryComposer.tsx`, `OccurredPicker.tsx`, record one row:

`Component | visible minHeight / minWidth | hitSlop | text variant (pt) | accessibilityRole | accessibilityLabel source | selected / disabled / error shown by more than colour?`

- Any interactive element with visible height < 44 pt is **one** finding at the component (G2.1, severity 4). hitSlop does not count (section 6, "Reading and tapping"). List every call site in `extra.call_sites`. Call-site greps are in `checklist.md` section A.
- A state shown only by a fill or border colour change fails G2.5 (`accessibilityState` helps VoiceOver but not sighted colour-blind users).
- Then work through `checklist.md` section A.

## Step 3. Per screen and state

Take the screen list from `e2e/artifacts/screens/index.md` (route, state: populated, empty/new-user). Under `stories-improve` this step may be fanned out, one subagent per route; each returns its rows and candidate findings to you, and you dedupe by root cause.

For each screen, in this order:

**a) Five-second surrogate (E0).** Open the `default` PNG once *before* reading its code. Write three things: what the screen is for, the first thing noticed, the one tap you would make. Then compare with the intended purpose (from the code and the US stories). Result: match yes / partial / no.

**b) Squint test.**
```bash
.claude/skills/audit-visual-clarity/squint.sh e2e/artifacts/screens/default/<NN>-<screen>.png "$SCRATCH/squint"
```
Open the output (Read tool on the printed path) and list the top 3 blobs by visual weight (darkest, most saturated, largest). Squint #1 should be the intended primary action or the content itself. A disabled or destructive control ranking in the top 2 is a finding.

**c) Hierarchy from code.** Count, per state: enabled primary buttons (`<Button` with no `kind` or `kind="primary"`, i.e. filled accent; include `action=` props passed to `EmptyState`/`SectionHeader`) - target exactly 1; full-width buttons in the first viewport (first 874 pt, ~2622 px on the PNG); destructive buttons on view; more than 3 secondary actions of equal weight stacked together (density finding); a native header title repeated as a `variant="display"` title (redundant).

**d) Typography.** Map each `<Text>` to its variant and size (`theme.type`: display 32, title 22, heading 17, body 17, ui 16, caption 13, overline 12; a `<Text>` with no `variant` is `ui` 16, see `components.tsx` `variant = 'ui'`; `Button` labels are 16, or 14 when `small`). Meaningful information (dates, teller, audience, names, the only affordance) in `caption` or `overline`, or uppercased (`toUpperCase()` or capitals in the source string) is a D9 finding: the D9 anchor 3 asks for >= 15 pt and no capitals. More than 2 lines of metadata saying the same thing is a finding.

**e) D4 legibility.** On every surface with story content: is "who can see this" stated in words, at >= 15 pt, in the same card as the content? Can a reader (access `reader`) answer "who sees this?" from the screen alone? Use `checklist.md` section C. Truth of the statement is not yours (hand off).

**f) Large-text variant** (`large-text/<NN>-<screen>.png`). Count clipped, truncated (`…`) or overlapping items; give each a PNG region in px. Look in code for `width: N` (`grep -rn "width: [0-9]" src/app src/ui`), `numberOfLines` on meaningful text, and `Row`s that did not stack. Count screen-heights to the main content: the number of shots in the group (e.g. `15-person`, `16-person-scrolled`, ...) you pass before the main content (first story card, the composer body, the story text) first appears; 0 = visible in the first shot. Each shot is one viewport (2622 px). This is a legibility/density measure only: do not turn it into a scroll-count or tap proposal (that is `audit-fewest-taps`; hand off if it lies on a task path). Any clipping of meaningful text or an unreachable control fails G2.3.

**g) Dark variant** (`dark/<NN>-<screen>.png`). Card and input edges still perceivable; accent fills not glaring against `#1B1714`; nothing vanishes. Cross-check against the Step 1 dark table; a dark-only failure is filed as its own finding only if its fix differs from the light one.

**h) VoiceOver from code.** `checklist.md` section E. Tab labels come from `NativeTabs.Trigger.Label` in `src/app/(tabs)/_layout.tsx` (not `tabBarLabel`); Stack titles from `src/app/_layout.tsx` (several are `title: ''`, so the screen's own display heading is the only title). Every `Pressable` has a text child or `accessibilityLabel`; headings use `accessibilityRole="header"`; a mention is read as a name; a fuzzy date is read as words; `Card accessibilityLabel` does not drop the teller, date or audience. Actual traversal order: "Not assessed (needs device)" unless you ran it.

Then work through `checklist.md` section B for leads on this screen.

## Step 4. Timers and gestures

```bash
grep -rn "setTimeout\|setInterval" src/app src/ui --include='*.tsx'
grep -rn "Animated\|LayoutAnimation\|reanimated\|animation:\|useReducedMotion\|isReduceMotionEnabled" src/app src/ui --include='*.tsx'
grep -rn "PanResponder\|Gesture\|onLongPress\|Swipeable\|pinch" src/app src/ui --include='*.tsx'
grep -n "oneTimeCode\|one-time-code\|maxLength\|keyboardType\|onChangeText" "src/app/(auth)/sign-in.tsx"
```

- Any auto-dismiss or auto-navigate fails G2.6 (severity 4). The only allowed limits are code expiry and the removal-request deadline (US-A11Y-07).
- G2.6 Reduce Motion: custom animation (the second grep) with no `useReducedMotion`/`isReduceMotionEnabled` check fails. Native Stack/NativeTabs transitions follow the system setting and pass. No custom animation at all = Pass for this clause.
- A drag or multi-finger gesture with no one-tap alternative fails G2.8.
- G2.7 passes if the code field has `textContentType="oneTimeCode"` (iOS keyboard autofill) and a pasted code survives. Read the `onChangeText` handler: stripping non-digits *then* slicing to 6 (`c.replace(/\D/g, '').slice(0, 6)`) accepts "123 456"; a `maxLength={6}` on the input would truncate it before stripping and fails.

## Step 5. Consistency

Use `checklist.md` section D. The same act has the same label, button `kind` and position across screens. Chips that lead to different kinds of destination (profile vs `/ask`) must look different. Icon-only actions need visible words (D9 anchor 3). File one finding per act, listing every place it drifts.

## Step 6. Score and verdicts

- Per screen and overall: D9 and D4 on the 0-4 anchors in `docs/ux-evaluation.md` section 3, **capped at 3** (E0/E1). Quote the clause that decided each score.
- G2: Pass / Fail / Unverified **per line** (G2.1-G2.8). Unverified when the needed evidence is missing (e.g. G2.4 order without a device, G2.3 without the large-text pack). One Fail line makes G2 Fail.
- D10 *appearance* only (does the empty/error/loading state look designed, with a sentence and one next step); existence is functionality's. Do not score D10; note observations in Metrics.
- One finding per root cause, at the lowest level that fixes it: `theme.ts`, then `components.tsx`, then the screen. Severity per README section 3; G2 line failures are 4. Apply `severity_raise: "over-65-recurring"` only when the problem sits on Walter's T8 path (reading a story about himself, sign-in) and recurs every session.

## Measurements (all go in the Metrics section, every one with a number)

| Metric | Budget |
|---|---|
| Contrast pairs failing (light / dark), text and boundary separately | 0 text; 0 sole-cue boundaries |
| Interactive targets under 44 pt: count of components, count of call sites | 0 |
| Enabled primaries per screen state | exactly 1 (0 allowed only on read-only screens) |
| Full-width buttons in the first viewport, per screen | <= 2 |
| Squint #1 equals the intended primary or the content (yes/no per screen) | yes everywhere |
| Five-second match (yes / partial / no per screen) | yes |
| Meaningful text runs under 15 pt or in capitals (count, list) | 0 |
| Distinct font sizes | <= 6 |
| Off-token literals (count) | 0 outside `theme.ts` |
| Clipped/overlapping items per screen at large text | 0 |
| Screen-heights to main content at large text (shots passed before it first appears), per screen | <= 1 |
| Dark-mode boundary failures | 0 |
| Timer dismissals | 0 |
| Label-drift pairs | 0 |
| D4, D9 per screen; G2 per line | - |

## Finding format

Exactly README section 4. Visual-clarity specifics:

- `id`: `VC-01`, `VC-02`, ... most severe first. `skill`: `"audit-visual-clarity"`.
- `gate_or_dimension`: a G2 line (`"G2.1"`) or `"D9"`, `"D4"`; hierarchy, density and label drift are `"D9"` (anchor 3: "each module has one main action", "every action has visible words") unless a G-line applies.
- `scenario`: from T1, T4, T8, T11 (or others in section 4 when the screen is on their path). `user_story`: e.g. US-A11Y-01 (large text), -02 (VoiceOver), -03 (targets/contrast), -04 (code entry), -07 (timers), US-HOME-04 / US-AUD-07 (audience).
- `state`: `large-text` or `dark` when the finding exists only in that variant.
- `evidence.screenshots`: `e2e/artifacts/screens/<variant>/<NN>-<screen>.png#region=x1,y1,x2,y2` in PNG pixels. `evidence.command` + `output_excerpt` for every code measurement.
- `extra`: `{"measured": "30 pt", "threshold": "44 pt (G2.1)", "call_sites": ["src/app/story/[id]/index.tsx:107", "..."]}`. `measured` and `threshold` are mandatory and carry units (pt, ratio, count).
- `fix_size` (`S`/`M`/`L`), `severity_raise`, `route`, `state`, `scenario`, `user_story` and `verdict: "UNVERIFIED"` are required by README section 4; `stories-improve` drops a finding without `fix_size`.
- `verify.how` must be runnable as written, e.g. `grep -n "minHeight: 30" src/ui/components.tsx` with `confirms_if: "one line inside the chip style"` and `fixed_if: "chip minHeight >= 44 or no match"`; or `node .claude/skills/audit-visual-clarity/contrast.mjs | grep "^| border | surface |"` with `confirms_if: "ratio < 3 in a row"` (anchor the pattern: a bare `border | surface` also matches `surfaceSunken`).
- Quote paths that contain `(`, `)` or `[` in every command (`"src/app/(tabs)/index.tsx"`, `"src/app/story/[id]/index.tsx"`).
- Every `quoted_text` must match `grep -F` in a cited file (source strings such as `label.toUpperCase()`, not rendered capitals, unless the capitals are literal in source).
- Cap 25 findings; overflow as one-line titles.

## Report

Write `docs/audits/<YYYY-MM-DD>-audit-visual-clarity.md` (add `-2` if it exists; `mkdir -p docs/audits`). Sections, in order:

1. Header: date, git SHA, branch, evidence pack path and generation time (or "fallback: e2e/artifacts tour shots"), highest evidence level reached (E0 or E1), coverage: screens x variants assessed / total in `index.md`, scenarios walked / {T1, T4, T8, T11}.
2. Scorecard: the section 9 template's Gates row for G2 (with per-line results beneath) and Dimensions rows for D4 and D9 overall; then one short per-screen block: `Route | state | five-second | squint #1 | primaries | D4 | D9 | G2 lines failed`.
3. Metrics: the table above, filled.
4. Findings: the markdown table `ID | Sev | Gate/Dim | Scenario / US | Route | File:line | Observed | Expected | Fix | Verify`, then the fenced `json` array (source of truth).
5. Not assessed, and why (e.g. "G2.4 reading order: needs device", "dark variant: pack missing").
6. Handoffs: one line each, `-> audit-<owner>: <one sentence> (<file:line>)`.
7. Proposals: ideas, E0, unscored, each with the US-ID it serves.
8. Appendix A: contrast tables (light, dark, print). Appendix B: off-token grep output and font-size list. Appendix C: component pass table.

## Done when

- [ ] Report exists at `docs/audits/<date>-audit-visual-clarity.md` with all 8 sections; no app file changed (`git status --short -- src supabase` is empty of your edits).
- [ ] `contrast.mjs` ran; its light, dark and print tables are in Appendix A.
- [ ] Every component in `components.tsx` has a row in Appendix C.
- [ ] Every screen in `index.md` (or the fallback set) has a per-screen row with five-second, squint, primaries, D4, D9.
- [ ] Every `checklist.md` lead is either a finding, a handoff, or listed as "resolved"/"not reproduced" in Metrics.
- [ ] G2.1-G2.8 each have Pass, Fail or Unverified with evidence; D4 and D9 scored <= 3 with the deciding clause.
- [ ] Every finding has file:line, a screenshot region or a command, `extra.measured` and `extra.threshold`, and a `verify.how` another agent can run; every `quoted_text` passes `grep -F`.
- [ ] `findings.mjs validate` reports `"dropped": 0` and the VC check prints `ok <n>` (commands below).

```bash
R=docs/audits/<file>.md   # your report
# 1. The orchestrator's validator (README section 4 rules: prefix, files:line exist, E0/E1, screenshot or command,
#    quoted_text grep -F, verify.*, fix_size). It must print "dropped": 0.
node .claude/skills/stories-improve/findings.mjs validate "$R" --out "$SCRATCH/vc-findings.json" --dropped "$SCRATCH/vc-dropped.json"
# 2. The VC-specific fields. Prints "ok <n>".
node -e 'const a=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));for(const f of a){if(!f.extra||!f.extra.measured||!f.extra.threshold)throw new Error(f.id+" missing extra.measured/threshold");if(f.skill!=="audit-visual-clarity")throw new Error(f.id+" wrong skill")}console.log("ok",a.length)' "$SCRATCH/vc-findings.json"
```
- [ ] Nothing filed that the README routes to another skill; those are in Handoffs.

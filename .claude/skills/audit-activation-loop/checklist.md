# audit-activation-loop: probes and baselines

Run every command from `/Users/kanmingxu/projects/stories`.

The "Baseline" lines were true when this skill was written, at `278e818` plus working tree on 2026-12-11. They are hypotheses to re-check, not findings. Re-run each probe. If the code moved, cite the new lines. If a baseline no longer holds, the edge may have improved: say so in the report.

Before you cite any `api.*` function, list all its definitions and cite the latest one:

```bash
grep -n "function api\.[a-z_]*" supabase/migrations/*.sql | sort -t: -k1,1 -k2,2n
```

## 1. Loop edges

### (a) Install and sign-in code (US-AUTH-01, -02; G2.7)

```bash
grep -n "sendCode\|verifyCode\|verifyOtp" src/api/supabase.ts
sed -n 1,200p "src/app/(auth)/sign-in.tsx"
ls supabase/templates/
```

- Baseline: BUILT. Sign-in sends an email and asks for a 6-digit code (`src/api/supabase.ts:130` calls verifyOtp).
- Code-entry ergonomics belong to VC. How many taps it takes belongs to TAP.

### (b) Welcome and name (US-AUTH-05, -06; US-CLAIM-*)

```bash
sed -n 43,93p "src/app/(auth)/welcome.tsx"
```

- Baseline: BUILT. There is one field, "Your name" (`welcome.tsx:79-87`).
- Nothing on the welcome screen says what the app is for. That is a D1 input.
- If there is a pending "it's you" offer, the claim card at `welcome.tsx:51-75` shows first. That card belongs to edge (h).

### (c) First person added, ideally inside the composer (US-GHOST-01, -05; T1 criterion)

```bash
grep -n "Add .* as a new person\|createAndPick" src/ui/StoryComposer.tsx
grep -n "onCreatePerson\|about" "src/app/(tabs)/create.tsx"
sed -n 13,19p src/app/person/new.tsx
```

- Baseline: BUILT inside the composer: `StoryComposer.tsx:176` "+ Add “<name>” as a new person".
- Baseline: FRICTION on the People path. `person/new.tsx:16-17` calls ``router.dismiss(); router.push(`/person/${id}`)``, so it lands on the person page and not in the composer.
- The person page offers "Tell a story about <name>" (`person/[id]/index.tsx:70`). The journey break is yours. Its tap cost goes to TAP.

### (d) First story saved, the aha moment (US-COMPOSE-01, -02, -05)

```bash
grep -n "function api.create_story" supabase/migrations/*.sql
grep -nF "Mention at least one other person with @ to post." src/ui/StoryComposer.tsx
```

- Baseline: BUILT. The live definition is `20261126010000_teller_names_and_readers.sql:212`.
- Check whether the "about someone else" rule is first learned from the inline message, before Alex tries to save, or from an error (D2 anchor 2 against 3).
- What happens after save (the T1 END) is split. The named next step is yours (D5). Visual weight goes to VC, acknowledgement to JOY.

### (e) The story reaches the mentioned person, including one with no account (B1; US-INVITE-01..07)

```bash
grep -rn "No Stories account uses that email yet." supabase/migrations/
grep -n "Stories email" -r src/app
grep -rniE "invite|share sheet|Share\.share|expo-sharing" src/app src/ui | grep -v "^.*//"
ls supabase/functions 2>/dev/null; grep -rln "pg_net\|net\.http" supabase/migrations/
```

- Baseline: BROKEN for sharing, adding a manager and transferring. The server raises `No Stories account uses that email yet.` at:
  - `20261126010000_teller_names_and_readers.sql:310` (share_story, the live definition);
  - `20261031000100_api.sql:160` (grant_manager);
  - `20261126000000_rules_hardening.sql:243` (transfer_ownership, the live definition; `20261031000100_api.sql:192` is superseded).
- The UI asks for "Share with (their Stories email)" at `story/[id]/index.tsx:180` and "Their Stories email" at `person/[id]/index.tsx:213`. A new user cannot know these for relatives who have never signed up.
- `api.offer_profile` (`20261126020000_offers_and_requests.sql:141`) accepts any email. Nothing is sent: there is no `supabase/functions`, no pg_net, and `supabase/templates/` holds only `code.html`. So the offer reaches a non-user only if they happen to sign up with that email.
- Record the notification as UNBUILT here. FN owns the copy at `give.tsx:54` "Nothing changes until they accept." and `person/[id]/index.tsx:280` "waiting for them to accept".
- Severity 4. An invited read cannot happen. Apply the non-consenting raise for Walter.
- privacy_impact: needs-decision. The options are a share-sheet link, an email sent by Stories (needs a provider), or a code shown in person.

### (f) The person reads before sign-up, only that story (B2, G1.7; US-INVITE-03, US-CONSENT-05)

```bash
grep -n '"scheme"' app.json
grep -rliE "token|invite" src/app
ls src/app
grep -rn "useLinking\|Linking\.\|getInitialURL" src/
```

- Baseline: UNBUILT. The scheme `stories` exists (`app.json:8`), but no route accepts an invite token, and there is no signed-out story view. Every route except `(auth)` needs an account.
- G1.7 is "Pass (vacuous)". D3 cannot reach 3 without this edge.

### (g) The person responds from the story (B4, B7, G1.4; US-MEMORY-01, US-CONSENT-01, -03)

```bash
sed -n 131,152p "src/app/story/[id]/index.tsx"
grep -rniE "add your memory|I remember this|off my timeline|hide from|removal request" src/
grep -nF "Stories with three or more people need a removal request. Coming soon." "src/app/story/[id]/index.tsx"
```

- Baseline: UNBUILT. ReaderNote (`story/[id]/index.tsx:131-152`) offers only "Remove from my stories" (`:144`), which leaves a story that was shared with you.
- There is no "Add your memory" (B7). There is no "keep this off my timeline" and no removal request (B4). The deleted view says "Coming soon" (`:86`).
- A co-owner who is the subject (Walter after a claim) sees only the sharing card plus Edit, History and Delete (`CoownerControls`, `:210-234`). Delete is the only way to object, and it takes the story away from everyone.
- G1.4: Fail. Severity 4, with the non-consenting raise where the subject did not choose the app.
- privacy_impact: needs-decision for who sees a memory (B7 says it carries the original audience) and for the hide semantics.

### (h) The person claims the profile or is given it (T5; US-CLAIM-06, -07, -08, -11; decisions 2, A1)

```bash
sed -n 51,75p "src/app/(auth)/welcome.tsx"
grep -rn "keep_sender\|keepSender\|keepMe" src/app src/ui
grep -rniE "14 days|undo" "src/app/(auth)/welcome.tsx" src/ui/Waiting.tsx
grep -nF "merging is not built" tests/e2e/handover.e2e.ts
```

- Baseline: BUILT, at sign-up (welcome claim card) and for a signed-in account (Waiting `OfferCard` on Home and You). Test US-OFFER-02 is at `tests/e2e/handover.e2e.ts:39`.
- FRICTION for T5. The sign-up claim card (`welcome.tsx:51-75`) says "<from> added you as <name>" and "<n> stories so far. Is that you?". It does not say what Alex can still do (keep_sender), and it has no undo. The in-app offer card for a signed-in account does say it (`src/ui/Waiting.tsx:24`, "<from> stays on to help"), so the gap is on the new-user path only. A1, the 14-day undo, is not built (`docs/decisions.md` "Not yet:" line, ~138).
- An existing account with stories cannot claim: merging is not built (US-REQ-04, `handover.e2e.ts:172`).
- Being honestly absent is fine. Being implied is a G4 handoff to FN.

### (i) The person mentions someone new (B3; US-CONNECT-*)

```bash
grep -rniE "connect|connection" src/app src/api/contract.ts
grep -nF "Known gap: you can only mention profiles you own or manage" docs/decisions.md
```

- Baseline: FRICTION or UNBUILT. A new account can create its own ghost profiles and mention them. It cannot mention another account's claimed profile, because connections (B3) are not built (`docs/decisions.md:44`).

### (j) The second story starts from a point that already names a person (T11; US-PROMPT-02, US-COMPOSE-06, US-HOME-05)

```bash
grep -rn "'/create'" src/
sed -n 26,37p "src/app/(tabs)/index.tsx"
grep -rniE "prompt|question of the week|this week" src/app src/ui
```

- Baseline: FRICTION. "Tell a story about <name>" is on the person page (`person/[id]/index.tsx:70`) and pre-fills the mention (`create.tsx:28-35`).
- Home has nothing equivalent. Its only start is the empty state's generic "Write a story" (`(tabs)/index.tsx:35`), which shows only when there are no stories. The Create tab is always there but opens blank. There is no starter question.
- D5 sits at 1 or below: check whether Home after one story offers any next step at all (anchor 0).

## 2. Gates

| Gate | Probe | Baseline |
|---|---|---|
| G1.4 | Edge (g) probes | Fail |
| G1.6 | The G1.6 command below (expect no hits); check that every invite or share field takes one address | Pass |
| G1.7 | Edge (f) probes; also `grep -rn "access === 'reader'" src/app` to confirm a reader sees only stories shared with them (US-SHARE-07, `tests/e2e/sharing.e2e.ts:100`) | Pass (vacuous): no pre-sign-up view exists |

G1.6 command (kept out of the table, because the table's escaped `\|` would turn the ERE alternation into a literal pipe and the probe would never match):

```bash
grep -rniE "expo-contacts|Contacts\.|selectAll|bulk" src package.json
```

## 3. Traceability of loop stories

```bash
for p in INVITE CLAIM PROMPT MEMORY CONSENT; do
  echo "== $p"; grep -on "US-$p-[0-9]*" docs/user-stories.md | cut -d: -f2 | sort -u | while read id; do
    st=$(grep -A1 "^#### $id " docs/user-stories.md | sed -nE 's/.*Status: (Built|Planned|New|Open question).*/\1/p')
    t=$(grep -rlF "$id" tests/ e2e/flows/ 2>/dev/null | tr '\n' ' ')
    echo "$id | $st | ${t:-NO TEST}"
  done
done
```

- Baseline: none of these IDs appear in `tests/`. `tests/e2e/coverage.md` uses provisional IDs (SHARE, OFFER, REQ, TELLER), so map them by behaviour. US-OFFER-02 is the closest to a claim test.
- Report the list. A Built story with no test goes to FN as a traceability handoff. A Planned, New or Open-question story with no code is an UNBUILT edge here.

## 4. Screens to pull from the pack

Look up by state in `e2e/artifacts/screens/index.md`, because file numbers may change:

- sign-in;
- welcome (new user);
- claim card, if present (not captured at the time of writing; same fallback, `welcome.tsx:51-75`);
- Home in the empty or new-user state;
- composer, empty and with a mention;
- person/new;
- person page;
- Home with one or more stories;
- story as co-owner (`03-story-coowner-sam`, from `e2e/flows/screens.yaml`);
- story as reader (not in the pack at the time of writing; if absent, use E0 from `story/[id]/index.tsx:131-152` and list it under Not assessed);
- give;
- the "Waiting for you" banner and You.

Cite regions as `e2e/artifacts/screens/default/<file>.png#region=x0,y0,x1,y1`. The large-text variant is evidence only when a clipped control blocks a loop step outright. Otherwise hand it to VC.

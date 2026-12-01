# Stories — UX evaluation framework

Status: proposal for the owner, written 2026-11-25 against `main`, the story catalogue on `origin/docs/user-stories`, the decisions log on `origin/test/e2e-user-stories` (two 2026-11-25 entries) and the designs on `origin/design/revamp-canvas` plus the two newest Home screens. Nothing here is a product decision. Everyone named is fictional.

The framework answers one question about any screen, flow or release: **does this make it more likely that a new person writes a first story, brings in one other person, and comes back next week, without breaking the rules the product will not trade?**

Order of priorities, from the owner (decisions log, 2026-11-25 later entry): (1) getting new users, (2) retaining them. Not tradeable, from `CLAUDE.md` and `docs/product.md`: privacy and consent enforced by the server, accessibility, no engagement dark patterns, no promise of "forever".

## Contents

1. [Purpose, and how to use it](#1-purpose-and-how-to-use-it)
2. [Gates, dimensions and weights](#2-gates-dimensions-and-weights)
3. [Scoring rubric and severity scale](#3-scoring-rubric-and-severity-scale)
4. [Task scenarios](#4-task-scenarios)
5. [Metrics once there are real users](#5-metrics-once-there-are-real-users)
6. [Heuristic checklist for code review](#6-heuristic-checklist-for-code-review)
7. [Evaluation methods plan](#7-evaluation-methods-plan)
8. [Worked example: Home](#8-worked-example-home)
9. [Scorecard template and agent prompt](#9-scorecard-template-and-agent-prompt)
10. [Sources, and what this framework cannot tell you](#10-sources-and-what-this-framework-cannot-tell-you)

Appendix A. [Evaluation methods compared](#appendix-a-evaluation-methods-compared)
Appendix B. [Comparable products](#appendix-b-comparable-products)

## 1. Purpose, and how to use it

**What it is for.** To give two reviewers, human or agent, the same answer when they look at the same thing. It produces four outputs: a result for each gate, a 0–4 score for each dimension, a weighted score out of 100, and a list of findings with severities and fixes.

**What it can be applied to.** A single screen (a design file or a built screen), a flow (several screens that complete one task in section 4), or a release (every flow that changed).

**Evidence levels.** Every evaluation states the best evidence it had. A score is only as strong as its evidence.

| Level | What the reviewer looked at | Highest score allowed |
|---|---|---|
| E0 | Markup, a spec or a static picture | 3 |
| E1 | A running build, walked through by the reviewer | 3 |
| E2 | People watched doing the task (section 7) | 4 |
| E3 | Cohort data from real use (section 5) | 4 |

A score of 4 always means "seen to work with people". An expert review cannot award it. This keeps a good-looking design from scoring the same as a tested one. PURE's own authors describe expert ratings as only directionally right, and rate working products more accurately than prototypes ([NN/g, PURE](https://www.nngroup.com/articles/pure-method/)).

**Scoring rule.** For each dimension, give the highest anchor whose every clause you can point to in the evidence. If a clause cannot be checked, the score is the anchor below. Write down what was missing.

### Quick pass: 10 minutes, one screen

1. **Gates (3 minutes).** Go down the four gate lists in section 2. Mark each Pass, Fail or Unverified. Any Fail stops the review: write the finding and hand it back.
2. **Three questions (3 minutes).** For this screen, on first sight:
   - What can a person do here that needs nobody else to have joined? (D1, D2)
   - How does this screen bring one specific other person to one specific story? (D3)
   - Who can see what is shown here, and can the person on the screen tell? (D4)
3. **Checklist (3 minutes).** Run section 6. Each "no" is a finding.
4. **Write up (1 minute).** Gate results, the three worst findings with severity, and "quick pass, evidence E0/E1". No weighted score from a quick pass.

### Full review: half a day, a flow or a release

1. State the target user from the catalogue's actor table (for example "Alex Rivera, 34, storyteller" or "Walter Rivera, 71, elder"). At most three per review. PURE needs a named target user for ratings to be comparable.
2. Gates, with evidence for each line.
3. Walk each relevant scenario in section 4 as a cognitive walkthrough: at every step ask the four questions in Appendix A. Record the step count and each step that fails.
4. Score all applicable dimensions with section 3. Mark the rest N/A and say why.
5. Compute the weighted score (section 2) and the coverage.
6. List findings with severity, the dimension or gate each belongs to, the story ID it touches, and a concrete fix.
7. Two or three reviewers score alone, then compare. Where they differ by more than one point, they re-read the anchor and agree a decided score. Nielsen reports that one evaluator's severity ratings are too unreliable to trust and that three are adequate ([NN/g, severity](https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/)).
8. Fill in the scorecard (section 9) and keep it with the pull request or the design snapshot.

### Ship rule

A change may ship when all of these hold:

- every gate is Pass (Unverified is not Pass);
- there is no open severity 4 finding;
- there is no open severity 3 finding in D1, D2 or D3;
- the weighted score is not lower than the last scorecard for the same screen or flow, or the drop is explained and accepted by the owner.

There is no absolute pass mark. The score is for comparing a thing with its earlier self and with alternatives scored at the same evidence level.

## 2. Gates, dimensions and weights

### Gates

A gate is pass or fail. A design that fails a gate cannot ship however well it scores. Three come from the brief; the fourth is the `CLAUDE.md` rule about "forever", kept separate so it is never lost inside another list.

**G1. Privacy and consent.** Pass only if every line is true.

1. The server decides access. No protection depends on a hidden button. A database or end-to-end test covers the path (`docs/permissions.md`).
2. Any statement of who can see something is never narrower than the truth. It includes people who see it because they look after a profile (US-AUD-07).
3. Nothing reveals that something exists: an account behind an email, a hidden story or profile, another person's circle name or private label (US-PRIVACY-01, -03, -07; US-HOME-04; decisions 2026-11-25 item 9).
4. A person who is written about can see the story and has a way to respond that starts from the story: hide it from their timeline, or the removal flow (US-CONSENT-01, -03; decision B4). An invitation to a living person who has no account says what already exists about them (US-CONSENT-05).
5. Widening an audience is an explicit act that names the new reach. The first story defaults to the people in it (decision B6; US-AUD-10).
6. No address-book upload and no bulk invitations, ever (decision B1).
7. What a person sees before signing up is the one story they were sent and nothing else (decision B2).
8. No story text on the lock screen or in a notification (US-NOTIF-06).

**G2. Accessibility.** Pass only if every line is true.

1. Every tappable control is at least 44 by 44 points. This is Apple's default for iOS; WCAG 2.2 AA asks for 24 by 24 CSS pixels as a floor ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility), [W3C](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)).
2. Text contrast is at least 4.5:1, or 3:1 for text of 18 points and up or bold, in both colour schemes. These are the values Apple's own inspector checks.
3. All text follows Dynamic Type. At the largest accessibility size nothing is cut off or unreachable, and side-by-side rows stack (US-A11Y-01).
4. With VoiceOver every control has a name, the reading order follows the screen, headings are marked, a mention is read as a name and a fuzzy date in words (US-A11Y-02).
5. Nothing is told by colour alone.
6. Reduce Motion is respected. Nothing dismisses itself on a timer. The only time limits are code expiry and the removal-request deadline (US-A11Y-07).
7. Signing in never needs memorising or retyping: the code can be pasted or filled from the keyboard (US-A11Y-04; WCAG 2.2 criterion 3.3.8).
8. No action needs a drag or a multi-finger gesture without a one-tap alternative (WCAG 2.2 criterion 2.5.7).

**G3. No dark patterns.** Pass only if every line is true. The lists are drawn from the NN/g, FTC, EDPB and EU Digital Services Act taxonomies in section 10.

1. No streaks. Nothing counts absence or says "you missed" (US-PROMPT-01).
2. No popularity numbers on stories and no ordering by reactions. Names, never numbers (US-REACT-02, -03).
3. Every list ends. No infinite scroll, no automatic refill, no pull for more suggestions (US-HOME-03).
4. No notification is triggered by inactivity or by other people's activity that does not involve the person. Default: at most one a week, plus the events that affect their rights (decision C1; US-NOTIF-01 to -03).
5. Invitations are sent one at a time, by the person, to a recipient they chose. Nothing is pre-ticked.
6. Every suggestion can be dismissed and stays dismissed for a stated period. Asking again for a choice already made is one of the three practices the Digital Services Act singles out.
7. Leaving, deleting, exporting and turning something off take no more steps than joining or turning it on.
8. No guilt, shame or false urgency. In particular, nothing uses death or ageing as pressure ("before it's too late").
9. Where a choice affects privacy, the more private option is never the visually weaker one.
10. Reading, writing text stories, invitations, export and succession are never behind a paywall (decision D2).

**G4. Honest claims.** Pass only if every line is true.

1. No "forever", "always", "never lost" or the like about storage.
2. What the screen says about backups, export, deletion and who can see things matches what is built today. What is not built is said to be not built.

**Gate results.** Pass, Fail, or Unverified. Unverified means the evidence level cannot show it (for example Dynamic Type from a static file). An Unverified gate blocks shipping until it is checked on a build. It does not block further design work.

### Dimensions and weights

Ten dimensions, 100 points. The acquisition block (D1 to D3) carries 42, the retention block (D5 to D7) 28, and four enablers that serve both carry 30. Where two dimensions pull against each other, the heavier wins. A gate is never traded for points.

| # | Dimension | Weight | Serves | Why this weight, in one line | Source |
|---|---|---|---|---|---|
| D1 | First-run value with zero network | 14 | Acquisition | A new person is alone on day one; if the app is only useful once others join, most never get that far. | `docs/product.md` ("useful before it has network effects"); Storyworth and Remento work with one writer and no network ([FAQ](https://welcome.storyworth.com/faq), [FAQ](https://www.remento.co/faq)) |
| D2 | Time and effort to first story | 12 | Acquisition | Activation is the step from curiosity to felt value, and older users give up sooner when a task drags. | [Amplitude on AARRR](https://www.amplitude.com/blog/pirate-metrics-framework); [NN/g, seniors](https://www.nngroup.com/articles/usability-seniors-improvements/); `docs/product.md` names time-to-first-story |
| D3 | Invitation and "a story about you" loop | 16 | Acquisition | The owner's first priority, and the only growth channel the decisions allow (B1, B2). Heaviest single weight. | Decisions B1 to B3; early Facebook staff on tag notices as its strongest growth mechanism ([Quartz](https://qz.com/1330255/the-ability-to-tag-photos-turned-facebook-into-an-unstoppable-force)) |
| D4 | Comprehension of who can see what | 10 | Both | People who misjudge their audience share less or regret it; a person who is unsure will not invite. | Users guessed their audience at about 27% of its real size ([Bernstein et al., CHI 2013](https://hci.stanford.edu/publications/paper.php?id=254)); unintended audience as a main cause of regret ([Wang et al., SOUPS 2011](https://cups.cs.cmu.edu/soups/2011/proceedings/a10_Wang.pdf)) |
| D5 | Second story and the reply loop | 10 | Retention | The second story is the product's own named test of whether the first was more than curiosity. | `docs/product.md` (Validation); pick the early action that separates people who stay ([Mode](https://mode.com/blog/facebook-aha-moment-simpler-than-you-think/)) |
| D6 | A weekly reason to return that ends | 12 | Retention | The comparable services run on one prompt a week; a single mechanic with nothing new wears out. | Storyworth, Remento (weekly prompt); BeReal's fall after the novelty ([Platformer](https://platformer.news/how-bereal-missed-its-moment)); decision C1 |
| D7 | Archive durability cues | 6 | Retention | The archive is why the product exists, but on most screens it is a cue, not the task. | `CLAUDE.md`; Path closed about a month after saying so ([Wikipedia](https://en.wikipedia.org/wiki/Path_(social_network))); Remento keeps export open without a subscription |
| D8 | Emotional tone | 6 | Both | A job has emotional and social sides as well as a functional one; ease-of-use ratings do not see them. | [Christensen Institute](https://www.christenseninstitute.org/blog/the-power-and-simplicity-of-job-to-be-done-theory/); PURE excludes emotion by design |
| D9 | Readability and older-user fit | 8 | Both | The people being written about, and many invitees, are over 65; they succeed less often and blame themselves. | Success 55% at 65+ against 75% at 21 to 55 on websites in 2013 ([NN/g](https://www.nngroup.com/articles/usability-seniors-improvements/)); Apple's 17 pt default text |
| D10 | Error, empty, loading and offline states | 6 | Both | Unclear errors stopped older users outright; an empty feed is the first thing every new person sees. | Nielsen heuristics 1, 5 and 9 ([NN/g](https://www.nngroup.com/articles/ten-usability-heuristics/)); [NN/g, seniors](https://www.nngroup.com/articles/usability-seniors-improvements/) |

The gap between the accessibility gate and D9: the gate is the legal and platform minimum. D9 asks whether a 71-year-old who did not choose this app can read and use it comfortably.

The gap between the privacy gate and D4: the gate asks whether the product is truthful and enforced. D4 asks whether the person understood.

### Computing the score

```
points(dimension) = weight × score ÷ 4
weighted score    = 100 × sum of points for applicable dimensions ÷ sum of their weights
coverage          = sum of weights of applicable dimensions (out of 100)
```

Report the score with its coverage and evidence level, for example "41, coverage 74, E0". At E0 and E1 the ceiling is 75, because no dimension can exceed 3.

When one surface has several states (first week and normal day), score each state, then give the surface the lower score on each dimension that applies to both. A surface is as good as its worst state. D10 is the exception: score it on the set of states that exist.

## 3. Scoring rubric and severity scale

Anchors are things a reviewer can point at. 0 is harmful or absent, 2 is present with stated faults, 3 is right on inspection, 4 is seen to work with people. Standing cast as in the catalogue: Alex owns the profiles Dad (Walter), Grandma (June, died 1999) and Uncle Ray; Sam has an account and helps look after Dad.

### D1. First-run value with zero network (14)

| Score | Observable statement |
|---|---|
| 0 | With nobody else joined, Home is an empty feed, shows placeholder content from strangers, or asks Alex to find or invite people before anything else. |
| 1 | Alex sees their own stories, but the screen's main message is that other people are missing. |
| 2 | Alex is given a concrete next thing to do that needs nobody else, but copy or layout still treats being alone as temporary: "until then", labels that count what is missing ("No stories", "no account yet"), or empty social modules. |
| 3 | The screen is complete alone: a question about a named person that Alex can answer without that person joining, Alex's stories readable as a notebook, no empty social modules, no deficit labels. The invitation appears once, as an option. |
| 4 | Seen: people testing alone write two or more stories in their first week without inviting anyone, and describe the app as useful alone. |

### D2. Time and effort to first story (12)

Count from first launch to a saved story that mentions one other person.

| Score | Observable statement |
|---|---|
| 0 | A first story cannot be saved in the first session without leaving the composer and losing text (for example creating the person on another screen), or sign-up asks for more than email, code and a name. |
| 1 | It can be done, but the first screen after sign-up does not lead to writing, or the composer needs anything beyond text and one person before it will save (a title, an exact date, an audience choice). |
| 2 | The first screen after sign-up has one clear way to start writing and the person can be added without leaving the composer, but nothing is filled in, or the rule "every story is about someone else" is first learned from an error. |
| 3 | The first screen after sign-up asks about a named person and opens a composer with that person and today's date already set. The "about someone else" rule is explained before it can be broken. Saving needs text and one person only. |
| 4 | Seen: the median time from first launch to a saved story is inside the budget set in section 4, and at least four of five testers, including the one over 65, finish unaided. |

### D3. Invitation and "a story about you" loop (16)

Judge both ends: the person sending and the person arriving.

| Score | Observable statement |
|---|---|
| 0 | From this surface there is no way to bring a specific person to a specific story, or the way offered uploads contacts or sends in bulk. (The second case also fails G1.) |
| 1 | A general "Invite" or "Share" exists, but it is not tied to a named person or a named story, or it is only inside a menu. |
| 2 | The invitation is tied to a named person or a particular story and says in plain words what the recipient will see. One of these is still true: the link lands on sign-up before the story; the suggestion cannot be dismissed; two different entry points compete on one screen; the sender cannot see or cancel what is pending. |
| 3 | From a story, one tap offers to send that story to a person who is in it ("Send this to Sam"). The screen says what the recipient will and will not see. The recipient reads the story after confirming their email with a code, with no profile set-up, and "Add your memory" is on that screen (decision B2; US-INVITE-03). The sender can see and cancel pending invitations. The suggestion can be dismissed. |
| 4 | Seen: in hallway tests the invited person can say, before signing up, who sent it and what else they can and cannot see. In cohorts, sent, opened and acted-on rates sit at or above baseline with the guardrails in section 5 flat. |

### D4. Comprehension of who can see what (10)

| Score | Observable statement |
|---|---|
| 0 | A surface states an audience narrower than the real one, or a control shares more widely than its label says. (Also fails G1.) |
| 1 | Story content appears with no audience stated on the same surface. |
| 2 | Every story names its audience, but the label does not let the person work out which people that is: one icon used for different audiences, a circle name with no members, no mention of people who see it because they look after a profile, or a label that cannot be tapped. |
| 3 | Every story card says in words who can see it. Tapping it lists the actual readers by name with the reason ("Sam can see it because Sam helps look after Dad's profile"). The composer shows the same sentence before saving. The default is stated. |
| 4 | Seen: at least four of five testers answer "who can see this?" correctly for three stories, one of which is visible through a looked-after profile. |

### D5. Second story and the reply loop (10)

| Score | Observable statement |
|---|---|
| 0 | After a first story, Home offers no next step and the composer opens blank every time. |
| 1 | A next step exists but is general ("Write a story") with nothing filled in. |
| 2 | A specific next step exists (a named person or a named story) and fills in the composer, but it needs scrolling to find, or responding to someone else's story is called different things in different places, or what opens is not what the label says. |
| 3 | The first screenful has a specific, filled-in next step. Responding to someone's story is always called the same thing ("Add your memory") and is one tap from the card. The label matches what opens. |
| 4 | Seen: at least four of five testers complete scenarios T3 and T11 unaided, and the share of new accounts writing a second story is at or above baseline. |

### D6. A weekly reason to return that ends (12)

| Score | Observable statement |
|---|---|
| 0 | The feed is endless or refills itself, or the reasons to return are streaks, counts or reminders about absence. (Also fails G3.) |
| 1 | The content is a plain list with no reason attached to this week and no marked end. |
| 2 | There is either one reason dated to this week (a question, a resurfaced story) or a list of what is new, but not both; or both exist and the end is not marked or the question is unlimited. |
| 3 | There is one question for this week that names a person, a list of what is new since the last visit, and a marked end ("That's everything new"). Nothing on the surface counts absences. |
| 4 | Seen: week-4 return among activated accounts is at or above baseline, notification opt-outs are flat, and people interviewed can say in their own words why they came back. |

### D7. Archive durability cues (6)

| Score | Observable statement |
|---|---|
| 0 | The surface promises or implies permanence, or hides that export or backup does not exist. (Also fails G4.) |
| 1 | Nothing on the surface leads to the archive as a place, and nothing says where stories live, who looks after a profile, or how to get a copy. |
| 2 | The surface links to the archive as a place (a person's timeline, browsing by year), but gives no cue about a copy or about who looks after a profile. |
| 3 | In addition, at a fitting moment, there is a plain cue about a copy or a steward ("Sam and you look after Dad's profile", "Download a copy" in You), reachable in two taps, and honest about what is not built. |
| 4 | Seen: asked "what happens to these stories if you stop using the app, or it closes?", testers give a correct answer, and an export has been opened without the app. |

### D8. Emotional tone (6)

| Score | Observable statement |
|---|---|
| 0 | Guilt, urgency or cheerfulness about loss: "Don't lose Grandma's stories", confetti on a story about a funeral, a streak. (Also fails G3.) |
| 1 | The voice is that of a general social app, or people who have died are treated exactly like active users in ways that jar: invitations, "no account yet", birthdays. |
| 2 | Warm and plain overall, with at least one place where copy pushes, counts a shortfall, or treats a remembered person as an active one, or where painful content can be brought back with no way to say "not this". |
| 3 | Warm, plain and specific throughout. Nothing pushes. Remembered people are marked and spoken of differently (US-MEMORIAL-03). Resurfaced stories carry a "not this" control (US-RESURF-04). Differing memories are shown without a verdict (US-MEMORY-02). |
| 4 | Seen: testers describe the app unprompted with words like calm or kind, and none reports feeling pushed. |

### D9. Readability and older-user fit (8)

| Score | Observable statement |
|---|---|
| 0 | Reading text is under 16 points, or text contrast fails. (Also fails G2.) |
| 1 | Reading text is 17 points or more, but some control is under 44 points, or a meaningful text link has no padded target. (Also fails G2.) |
| 2 | Reading text is 17 points or more, every target is 44 points and contrast passes, but meaningful information (dates, audience, names) sits at 12 to 13 points or in capitals, or a main action is icon-only, or rows have fixed sizes that cannot grow with the text. |
| 3 | All meaningful text is at least 15 points at the default size and scales. Rows are shown stacking at accessibility sizes. Every action has visible words. Each module has one main action. The way to open a story is visible, not implied. |
| 4 | Seen: a tester over 65, at the text size they use every day, completes scenarios T1 and T8 without help, and nothing is cut off at the largest size. |

### D10. Error, empty, loading and offline states (6)

| Score | Observable statement |
|---|---|
| 0 | Only the full, happy state exists, and failures show raw errors or nothing. |
| 1 | Only the populated state is designed. |
| 2 | The main empty state is designed and gives a next step, but the others are not: nothing new this week, no people yet, loading, no connection, refused. |
| 3 | Empty, nothing-new, loading, no-connection and refused states are each designed, with a plain sentence and one next step (US-A11Y-09). A draft is never lost (US-OFFLINE-02). |
| 4 | Seen: with the network turned off mid-story, no tester loses text and each can say what happened. |

### Severity scale for findings

Based on Nielsen's 0 to 4 scale and its factors (how often, how hard to get past, whether it recurs), with one addition for Stories: who is harmed.

| Severity | Meaning in Stories | What happens |
|---|---|---|
| 4 | Breaks a gate, or stops a first story or an invited read outright. Includes any harm to a person who is written about and is not a user. | Blocks shipping. |
| 3 | Most target users will be slowed or misled on a scenario in section 4, or a privacy statement is unclear though true. | Fix before shipping if it is in D1 to D3; otherwise in the same release train. |
| 2 | Some users, some of the time; they recover without help. | Schedule. |
| 1 | Cosmetic or wording polish. | Fix when passing. |
| 0 | Reviewers disagree that it is a problem. | Record and close. |

Raise the severity by one, to a maximum of 4, when the person affected is over 65 and the problem recurs every session, or when the person affected never agreed to be in the app. Record each finding as: ID, severity, gate or dimension, story ID, what was seen, where, and the fix.

## 4. Task scenarios

Use these for cognitive walkthroughs now and for tests with people later. Each has a persona from the catalogue, a start state, the stories it exercises, what counts as success and what to measure. Use the fictional seed family, never a tester's real family, unless the tester offers and the session is not recorded.

**Time budgets are provisional.** Only one comes from the catalogue: a quick story in under a minute (US-COMPOSE-05). The others are placeholders marked "budget" so that a number is written down before testing. Replace each with the median from the first five hallway sessions, then hold later versions to that.

For every scenario also record: completed unaided (yes, with a hint, no), number of steps, number of wrong turns, the Single Ease Question after the task (1 to 7), and anything the tester said about who could see what.

| ID | Scenario and start state | Persona | Stories | Success criteria | Measure |
|---|---|---|---|---|---|
| T1 | **First story, alone.** Fresh install, no account, nobody else joined. "Write down one thing you remember about your father." | Alex, 34 | US-AUTH-01, -02; US-GHOST-01, -05; US-COMPOSE-01, -02, -05; US-HOME-05 | A story mentioning one other person is saved. The tester never leaves the composer to create the person. They can say afterwards who can see it. | Time from first launch to saved story (budget: 5 minutes including the emailed code). Time inside the composer (under 1 minute for a one-line story). Whether the "about someone else" rule was met before or after an error. |
| T2 | **Invited person reads "a story about you".** A message arrives with a link; no app account. | Sam, sibling; then Walter, 71 | Decisions B1, B2; US-INVITE-01 to -03, -07; US-CONSENT-05 | The person reads the one story after confirming an email code, with no profile set-up. Before signing up they can say who sent it and what else they can and cannot see. Nothing about other stories or profiles is visible. | Steps and time from tapping the link to reading. Whether they could name the sender and the limits. Whether they acted (T3) or left. |
| T3 | **Add your memory.** Signed in, looking at someone else's story you were part of. | Sam | US-MEMORY-01, -02; US-INVITE-03; decision B7 | A memory is saved as its own piece under the tester's name. The original is unchanged. The tester can say who will see the memory. | Taps from the card to the composer. Time to saved memory (budget: 2 minutes). Whether they looked for a comment box first. |
| T4 | **Choose and check an audience.** Writing a story about Dad that Sam and a cousin should read but friends should not. | Alex | US-AUD-03, -07, -10; US-COMPOSE-07; US-HOME-04; decision B6 | Before saving, the tester states the readers correctly, including anyone who sees it through a looked-after profile. After saving, they find the same statement on the card. | Correct or not, before and after. Number of taps to see the reader list. Any reader they were surprised by. |
| T5 | **Claim a profile.** Walter accepts "this is you" for the profile Alex built. | Walter, 71 | US-CLAIM-06, -07, -08, -11; decisions 2 and A1 | Walter ends with one profile that is him. He can say what Alex can still do. He finds the stories about him and the three choices on each: leave it, add his memory, object. He knows it can be undone for 14 days. | Completed unaided. Whether he could say what changed for Alex. Time to find the first story about him. |
| T6 | **Mark someone as passed away.** Alex records that Grandma has died, year only. | Alex | US-MEMORIAL-01, -03 | The profile shows as remembered. No date is forced beyond the year. Afterwards nothing offers to invite her or suggests questions to ask her. | Completed unaided. The tester's own words about how the screen felt. Any wording they found wrong. |
| T7 | **Get a copy.** "You want everything about your father outside the app." | Alex | US-EXPORT-01 to -03 | A file arrives and opens without the app. The tester can say what it does not contain. If export is not built, the screen says so plainly. | Taps to find it (budget: 3 from You). Whether the file opened. Whether the tester could say what was missing. |
| T8 | **An older user at large text.** Phone set to the largest accessibility text size before the session. Read a story about yourself, then answer this week's question. | Walter, 71 | US-A11Y-01 to -04, -09 | Nothing is cut off. Every control is reachable and named. The code step forgives a slow reader. | Completed unaided. Count of clipped or overlapping items per screen. Wrong taps. Whether the tester blamed themselves. |
| T9 | **Object to being mentioned.** Dev opens a story a friend wrote about him and does not want it on his timeline. | Dev, 26 | US-CONSENT-01, -03; US-DELETE-05; decision B4 | From the story, Dev finds "keep this off my timeline" and the removal request, and can say the difference. The author is told in neutral words. | Taps from the story to each option. Whether Dev could say what each does. Time. |
| T10 | **A normal Monday.** Returning user, two new stories since last visit. "Catch up, then stop." | Priya, 25; Alex | US-HOME-03, -08; US-PROMPT-01; US-RESURF-01; US-NOTIF-01, -03 | The tester reads what is new, reaches the end, and says they are done. They can say what the question of the week is for. | Whether they reached and recognised the end. Whether every "new" marker matched something they found. Time, recorded but never a target. |
| T11 | **Second story.** Day three, one story written. "Add something else about your family." | Alex | US-PROMPT-02; US-COMPOSE-06; US-HOME-05 | A second story is saved from a starting point that already names a person. | Which entry point was used. Time from Home to saved (budget: 2 minutes). |
| T12 | **Something goes wrong.** Network off while writing; then a wrong sign-in code. | Walter; Alex | US-OFFLINE-01, -02; US-A11Y-04, -09 | No text is lost. Each message is a sentence that says what to do next. | Text lost or not. Whether the tester could repeat what the message meant. |
| T13 | **Who looks after this?** "If you stopped using the app, what would happen to your grandmother's page?" | Alex | US-MANAGE-06, -07; US-SUCCESSION-01; US-SELF-05, -06 | The tester finds who owns and who helps manage the profile, and where a successor would be named, or reads plainly that it is not built yet. | Taps to find it. Whether their answer to the question was right. |

Scenarios T2, T5 and T9 put the tester in the position of the person written about. Run at least one of them in every round: that person never chose the app, and the growth loop depends on how they are treated.

## 5. Metrics once there are real users

These follow the HEART way of working: write the goal, name the behaviour that would show it, then choose the number ([IxDF on HEART](https://ixdf.org/literature/article/google-s-heart-framework-for-measuring-ux), [NN/g on goals, signals and measures](https://www.nngroup.com/articles/castle-framework/)). HEART's "engagement" is deliberately left out. Time spent and sessions per day are not goals here (US-SUSTAIN-05).

**Rules for instrumentation.** First-party events only. No story text, names, emails or labels in any event. Counts and timestamps, keyed by an internal account id. No third party receives anything. This is a privacy constraint from US-SUSTAIN-05, not a preference.

### Definitions

- **Arrived**: a person opened a "story about you" link, or installed without one.
- **Signed up**: completed onboarding (account and own profile).
- **First story**: saved a story that mentions at least one other person.
- **Activated (working definition)**: within 14 days of signing up, the account has a first story **and** one of: a second story or added memory, or a first story that another account has opened. For an account that arrived through an invitation: within 14 days it added a memory, wrote a story, or claimed a profile.

The activation event is a hypothesis. The 14-day window and the "either" are placeholders. Once a few hundred accounts have four weeks of history, compare week-4 return across candidate events (second story; invitation sent; invitation opened; memory received) and keep the one that best separates people who stay, then test it by helping more people reach it. The well-known thresholds of this kind were simplifications of messy data, and a correlation proves nothing until moving it moves retention ([Mixpanel](https://mixpanel.com/blog/magic-numbers-are-an-illusion/), [Mode](https://mode.com/blog/facebook-aha-moment-simpler-than-you-think/)).

- **Returned in week N**: opened the app on at least one day in the Nth 7-day period after signing up. Opening is enough. Writing is measured separately.

### Goals, signals, metrics

| Area | Goal | Signal | Metric | Dimension |
|---|---|---|---|---|
| Acquisition | A story reaches a person who is in it. | The writer sends it to someone. | Share of first stories followed by an invitation within 7 days. Invitations sent per activated account per month (median, and the top value, to catch bursts). | D3 |
| Acquisition | The person who receives it reads it. | They open the link and pass the code step. | Opened ÷ sent. Read ÷ opened. | D3 |
| Acquisition | Reading leads to joining for a reason. | They add a memory, write, or claim. | Acted ÷ read, within 14 days, split by which act. | D3, D5 |
| Acquisition | The app is worth having alone. | An uninvited newcomer writes. | First story ÷ signed up, for accounts with no other account in any of their stories. | D1 |
| Activation | The first story comes quickly. | Time from first launch to first story. | Median and 90th percentile time to first story. Share who save one in the first session. Share whose first save attempt was refused for lacking a mention. | D2 |
| Activation | The newcomer reaches the working activation event. | As defined above. | Activated ÷ signed up, by weekly cohort and by arrival route (invited or not). | D1 to D5 |
| Retention | People come back because there is a reason. | A visit in a later week. | Return in weeks 1, 4 and 12 by weekly sign-up cohort, shown as a cohort table. Share of visits that began from a notification. | D6 |
| Retention | People keep adding. | A second and third contribution. | Second story ÷ first story within 14 days. Stories and memories per returning account per month (median). | D5 |
| Retention | The weekly question earns its place. | It is answered or skipped. | Answered, "not this one", and ignored, as shares of questions shown. | D6 |
| Archive health | A person's page has more than one voice. | A second teller or an added memory. | Share of profiles with stories from two or more accounts. Share of stories with an added memory. | D5, D7 |
| Archive health | A profile does not depend on one account. | A second person looks after it. | Share of ghost profiles with two or more accounts looking after them. Share of accounts with a successor named and accepted. | D7 |
| Archive health | The family holds a copy. | An export is made. | Share of accounts owning a profile that have exported in the last 12 months. | D7 |
| Archive health | People understand their audience. | They do not have to fix it afterwards. | Share of stories whose audience is narrowed within 24 hours of saving. | D4 |
| Happiness | It is easy and it feels right. | Asked, sparingly. | Two-item UX-Lite once per account after week 2, and the Single Ease Question after the first story. At most one survey per account per quarter, never by push. | D8, D9 |

### Guardrails

A guardrail is a number that should stay flat or fall while the numbers above rise. If a change lifts acquisition or retention and moves a guardrail the wrong way, treat it as a G3 finding until shown otherwise.

| Guardrail | What a rise would mean |
|---|---|
| Notification opt-outs per account per month, and system-level permission withdrawals | The app is asking for attention it has not earned. |
| "Keep this off my timeline" and removal requests per 100 mentions of a claimed profile | Tagging is producing resentment, not biography (decision B4 is costing more than expected). |
| Share of invited readers who leave without acting and then block or report the sender | The invitation feels like an ambush. |
| Deletions and permanent deletions of a story within 7 days of an invitation to it | People regret sharing, or the invitee is erasing. |
| Invitations revoked by the sender within 24 hours | The reach of an invitation was misunderstood. |
| Accounts closed within 7 days of first being mentioned or of claiming | Arrival is unpleasant. |
| "Review before it appears on my timeline" switched on, as a share of claimed profiles | Trust in friends' tagging is low. |
| Share of visits started by a notification | Return is being pushed, not chosen. Compare with decision C2's widget. |
| Invitations per sender per day, top value | Something is behaving like bulk sending. |
| Dismissals of the same suggestion by the same account | A suggestion is coming back after "no". Should be zero by design. |
| Profiles of living people with no account, older than 12 months, never sent anything | A growing set of people who are written about and do not know. |
| Any metric of minutes per day or sessions per day appearing on a dashboard | The team has started optimising the wrong thing. This one is checked by reading the dashboard. |

### Setting a baseline, with no invented targets

1. Do not set targets before there is data. Record the first four weekly cohorts as they are.
2. Below 30 accounts in a cohort, report counts ("7 of 12"), not percentages. Questionnaire scores need 20 to 30 respondents to mean anything ([NN/g](https://www.nngroup.com/articles/measuring-perceived-usability/)).
3. The baseline for each metric is the median of the first four cohorts, with the lowest and highest beside it.
4. After that, compare each new cohort with the baseline and with the cohort before. Call a change real only when it holds for two cohorts running.
5. When a design change is made to move a metric, write down the expected direction and the guardrails to watch before it ships.
6. Published figures from other products are context, never targets. They describe other audiences and other definitions.

## 6. Heuristic checklist for code review

One page. Answer yes, no or n/a for the screen in the pull request. Every "no" is a finding; lines marked **G** are gate lines and a "no" blocks the merge. The bracket gives the Nielsen heuristic (H1 to H10, listed in Appendix A) or the gate behind each line.

**Who can see this**
- [ ] **G** Is every permission on this screen also enforced by an `api.*` function with a test? [G1]
- [ ] **G** Does any text about who can see something include people who see it through a looked-after profile? [G1]
- [ ] **G** Is the screen free of anything that reveals a story, profile, account or someone else's circle to a person who cannot open it? [G1]
- [ ] Does every piece of story content on screen say in words who can see it? [D4, H1]
- [ ] Is the more private choice at least as prominent as the wider one? [G3]

**Starting and continuing**
- [ ] Is there one clear main action, with visible words? [H8, D9]
- [ ] If the screen can be empty, does the empty state say why and offer one next step that needs nobody else? [D1, D10]
- [ ] Does any "write" entry point arrive with the person already filled in? [D2, D5, H6]
- [ ] Is a rule explained before the person can break it (a story needs another person)? [H5]
- [ ] Is responding to a story called "Add your memory" here, as everywhere else? [H4]

**Bringing someone in**
- [ ] If this screen shows a story with a person who is not yet here, is there a way to send that story to that person, one at a time? [D3]
- [ ] Does it say what the recipient will and will not see, and is that true for the kind of access being given? [G1, G4]
- [ ] Can the suggestion be dismissed, and does it stay dismissed? [G3]
- [ ] **G** No contact access, no bulk send, nothing pre-ticked. [G1, G3]

**Calm**
- [ ] **G** Does every list on this screen end? [G3]
- [ ] **G** No streaks, no counts of reactions, no "you missed", no countdowns. [G3]
- [ ] Does every "new" marker correspond to something the person can find from here? [H1]
- [ ] Is the wording free of guilt and urgency, and does it speak differently about someone who has died? [D8, G3]
- [ ] Can resurfaced content be told "not this"? [D8, H3]

**Reading and tapping**
- [ ] **G** Are all targets at least 44 by 44 points? (`minHeight: 44` or more; a `hitSlop` does not replace it for someone with a tremor.) [G2]
- [ ] **G** Do all text and background pairs come from `src/ui/theme.ts`, in both schemes? [G2]
- [ ] **G** Does the layout use `minHeight` and wrapping, not fixed heights, and has it been opened at the largest accessibility text size? [G2]
- [ ] **G** Does every control have an accessibility label and role, and are headings marked? [G2]
- [ ] Is meaningful text at least 15 points, and not in capitals? [D9]
- [ ] **G** Is every state (new, selected, error) shown by more than colour? [G2]

**When it goes wrong**
- [ ] Are loading, no-connection and refused states handled, each with a sentence that says what to do next? [H9, D10]
- [ ] Can the person undo or back out without losing what they wrote? [H3, D10]
- [ ] **G** Is every destructive or widening action confirmed in words that name what will happen and to whom? [G1, H5]

**Honest**
- [ ] **G** No "forever" or "always safe". Does anything said about backups, export or deletion match what is built? [G4]

## 7. Evaluation methods plan

Appendix A says what each method is good and bad at. This is the order to use them in.

### Now: no users

| What | How | Output | When |
|---|---|---|---|
| Expert review | Two or three reviewers (people or agents, none of them the author of the screen) run the full review in section 1 alone, then agree decided scores. | Scorecard, findings. | Every design round and every pull request that changes a screen (quick pass for small ones). |
| Cognitive walkthrough | Walk T1, T2, T3 and T4 step by step on the build with the four questions. These are the new, unfamiliar parts: ghost profiles, the mention rule, audiences, reading before sign-up. Standard parts (tabs, sign-out) do not need it. | Step count per scenario, failed steps. | When a flow is first built, and again when it changes. |
| Step rating | For T1 and T2 only, rate each step 1, 2 or 3 for effort as PURE does, for the target user "Walter, 71". Any step rated 3 is a severity 3 finding at least. | A count per flow that can be compared release to release. | Each release. |
| Accessibility audit | On a simulator and one real iPhone: largest accessibility text size, VoiceOver through T1 and T3, Reduce Motion, Increase Contrast, both colour schemes, Accessibility Inspector. Contrast computed from the theme file. | Pass or fail per G2 line, with screenshots. | Each release; G2 stays Unverified until done. |
| Hallway tests | Five people, one at a time, 30 minutes, on a phone with the fictional seed family. **One must be over 65**; one should be under 30 (the "friends" side of the thesis). Scenarios T1, T2, T10 and one of T5 or T9. Think aloud; Single Ease Question after each task. For the older tester: their own phone and glasses if possible, a printed copy of each task, a short session, and the plain statement that the app is being tested, not them ([NN/g](https://www.nngroup.com/articles/usability-testing-older-adults/)). | Completion, times (these become the budgets in section 4), quotes, findings. Upgrades scores to E2. | Before any outside person is invited. Repeat after fixes: several small rounds find more than one large one ([NN/g](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)). |
| Five-second and first-click checks | Show Home for five seconds: "what is this app for, and who can see that story?" Then: "where would you tap to tell your sister about this?" | First impressions and first taps, for D1, D3, D4. | Each new Home design, with the same five people or with anyone nearby. |

Five people will find most of the large problems and will not give a trustworthy number. Do not report percentages from them.

### At about 50 users (a few families and friend groups)

- Turn on the first-party events in section 5. Read counts weekly; no targets yet.
- Interview eight to ten people, half of them people who were invited, not inviters. Ask what they were trying to get done when they last opened it, and what they did instead of using it. This is the jobs-to-be-done question, and it is how to learn whether a 25-year-old has any reason to return.
- Watch three first sessions live (with consent, fictional or their own content at their choice).
- Follow every "keep this off my timeline", removal request and closed account with a short, optional question. At this size each one is a conversation, not a statistic.
- Repeat the accessibility audit on what real people have made: long names, forty people, stories with three tellers.
- Diary: ask five people to note, for four weeks, each time they thought of the app and whether they opened it.

### At about 1,000 users

- Cohort tables for activation and for return in weeks 1, 4 and 12. Set baselines as in section 5. Review guardrails monthly.
- Test the activation hypothesis: which early event best separates people who stay.
- UX-Lite to a sample each quarter; Single Ease Question after first story. Enough respondents now for the numbers to mean something.
- A Kano survey before committing to the next large feature (audio, photos, the printed book, the widget), limited to about twenty features, followed by interviews to learn why.
- Controlled comparisons only for changes with no privacy or consent content. The default audience, consent flows and notification defaults are owner decisions, not experiments.
- A benchmark round of T1, T2 and T4 with 20 or more people twice a year, so task time and success can be compared across releases.
- A yearly review of the G3 list against the notification catalogue in code (US-NOTIF-03) and against that year's regulator guidance.

## 8. Worked example: Home

**What was judged.** The two newest Home screens, `Main.dc.html` ("a normal day") and `FirstWeek.dc.html` ("first week, nobody else has joined"), and more briefly the three first-round feed directions on `origin/design/revamp-canvas` (`Main.dc.html` there is direction A, `FeedSocial` is B, `FeedPeople` is C).

**Evidence level: E0.** Everything below was read from markup: declared sizes, colours, text and structure. No screen was rendered, nothing was run, nobody was watched. Sizes at larger text, VoiceOver behaviour and what a real person notices first are not known. Contrast ratios were computed from the hex values in the files. "First screenful" is an estimate made by adding up declared heights. One reviewer; the framework asks for two or three. No score can exceed 3, so the ceiling is 75.

Target users: Alex Rivera, 34 (storyteller); Walter Rivera, 71, for D9.

### Gate results

| Gate | Normal day | First week | Why |
|---|---|---|---|
| G1 Privacy and consent | **Fail as drawn** | Unverified, one claim to correct | Normal day: Sam's story card shows the audience "Rivera family" to Alex. The Circles screen in the same design set says only you see your circles and what they are called, and US-HOME-04 says a reader gets a description that does not reveal the name. Either this is Alex's own circle shown on Sam's story (then the label is wrong) or it is Sam's (then a private name leaks). First week: the invite card says invited people "only see stories they are in, or ones you share with them". That is true for a reader or a connection (decisions B3, B5, not built) and false for a manager, the only kind of access that exists today: a manager of Dad sees, edits and can delete every story Dad is in. Server enforcement cannot be seen in a design file. |
| G2 Accessibility | Unverified, two likely failures | Unverified, the same two | Passes on what can be computed: every text pair is at least 4.5:1 (lowest: white initial on Grandma's avatar at 4.85, muted text on the background at 5.33); every declared target is at least 44 points. Likely failures on a build: (a) buttons have fixed heights (`height: 48px`, `44px`) and sit side by side with text, so at accessibility text sizes labels will clip; the people row is five fixed 60-point columns that exactly fill the width. (b) Story titles are not marked as headings and the audience is carried by an icon hidden from VoiceOver plus a bare name, so it is read as "Rivera family, 1h" with no "shared with". |
| G3 No dark patterns | Pass, two things to watch | Pass, one thing to fix before build | No streaks, no reaction counts, no contact access, no countdown, and the list ends. Watch: three separate unread signals on one screen (below). First week: the invite card has no way to dismiss it; US-HOME-05 requires one, and a suggestion that returns after "no" would fail line 6. |
| G4 Honest claims | Pass | Pass, with the G1 claim above | Nothing promises permanence. |

A design round can continue. Neither screen could ship as drawn.

### Scores

| # | Dimension | Weight | Normal day | First week | Home (lower of the two) | Reason for the Home score |
|---|---|---|---|---|---|---|
| D1 | First-run value, zero network | 14 | n/a | 2 | 2 | A real next step alone, and "You don't need him to sign up" is exactly right. Held at 2 by "Until then, this is your own notebook", "No stories" under Grandma, and "Dad has no account yet, so only you can read this". |
| D2 | Time and effort to first story | 12 | n/a | 2 | 2 | The question card opens a composer for a named person. But this screen shows day two with one story already written. The true first screen, with no people and no story, is not drawn, so the clauses for 3 cannot be checked. |
| D3 | Invitation loop | 16 | 0 | 1 | 0 | Normal day: no way on the surface to send a story to a person in it. "Text it to Dad instead" sends a question, not a story. First week: "Invite someone" names nobody and no story; "Share" on the card is tied to the story but does not say what it does. |
| D4 | Who can see what | 10 | 2 | 2 | 2 | Every card names an audience. The same lock icon stands for "Only you" and for a six-person circle, the line is 13-point muted text, it is not tappable, and nothing says who actually reads on behalf of people with no account. |
| D5 | Second story and reply | 10 | 2 | 2 | 2 | Good starting points with the person filled in. Responding has three names ("Add your memory", "Reply", "Add what you remember"). "Write his answer" is the main button under "Next time you talk to Dad, ask", when the answer does not exist yet. |
| D6 | Weekly reason that ends | 12 | 3 | 2 | 2 | Normal day is the strongest part of the design: one question a week naming a person, "New since Monday", and a marked end. First week has the question only; if nobody joins, week two looks the same as week one. |
| D7 | Archive durability cues | 6 | 2 | 2 | 2 | People and "Browse all 31 stories by year" lead to the archive as a place. Nothing about a copy or about who looks after a profile. |
| D8 | Emotional tone | 6 | 2 | 2 | 2 | Warm and specific; names in place of numbers; a differing memory shown without a verdict. Held at 2: the resurfaced story about Alex's late grandmother has no "not this"; Grandma is drawn exactly like a living person, with "1 new" on one screen and "No stories" on the other. |
| D9 | Readability, older-user fit | 8 | 2 | 2 | 2 | Story text is 17 on 26, targets are 44 to 48. Held at 2: dates, audience, names and "who remembers" sit at 12 to 13 points, much of it in capitals; the write button in the tab bar is an icon with no word; fixed rows; no visible way to open a story. |
| D10 | Error, empty, other states | 6 | 1 | 2 | 2 (as a set) | The pair covers "populated" and "nobody else yet". Not drawn: day zero, nothing new this week, loading, no connection, no living person to ask about. |

| | Points | Coverage | Weighted score |
|---|---|---|---|
| Normal day | 30.5 | 74 | **41** |
| First week | 46 | 100 | **46** |
| Home (both states) | 42 | 100 | **42** |

Out of a possible 75 at this evidence level. The largest single loss is D3: the heaviest dimension scores 0 because the screen a returning person sees most has nothing that brings in another person.

### Findings, most severe first

| ID | Sev | Gate or dimension | What was seen | Fix |
|---|---|---|---|---|
| H-1 | 4 | G1, D4 | A reader sees the circle name "Rivera family" on a story someone else wrote (normal day, first card). Conflicts with the Circles screen and US-HOME-04. | Two labels from one source of truth. The writer sees "Shared with Rivera family (6)". Every other reader sees "Shared with 6 people, including you". Add the case to the permission tests. |
| H-2 | 3 | D3 (acquisition) | No invitation path on the normal-day screen. On the first-week screen it is the last and visually weakest module, names no one, is tied to no story, competes with an unexplained "Share" button, and cannot be dismissed. Decision B1, "the mention is the invitation", is not on either screen. | Put it on the story card, once per screen, tied to a person in that story who is not yet a reader: "Sam was there. Send Sam this story." One tap opens the share sheet with a single-story link. Under it, one sentence on what Sam will see. Dismiss with "Not now", stated as quiet for a month. Remove the separate "Share" and "Invite someone". On a normal day, show the same line on at most one card. For someone with no account who is unlikely to join (Dad), offer "Read it to him" or "Text it to him" in place of an invitation. |
| H-3 | 3 | G1, G4, D4 | The invite card promises that invited people only see stories they are in or that are shared with them. True for readers, false for managers. The audience line uses one icon for different audiences, is the smallest text on the card, and cannot be opened. | Do not ship the invite card until the reader role exists (B5), or word it for the role actually granted: "Sam will be able to see and change every story Dad is in." Give "Only you" and a shared audience different icons and always the words "Only you" or "Shared with". Make the line a control that opens the list of readers with reasons (US-AUD-07). Raise it to 15 points. |
| H-4 | 3 | G2, D9 | The layout will not survive large text: fixed button heights, text beside buttons, five fixed columns. Meaningful information at 12 to 13 points and in capitals. No explicit way to open a story. Write button without a word. | Use minimum heights and let rows stack when text grows; make the people row scroll sideways with a visible part-item at the edge. Set a floor of 15 points for dates, audience and names; drop capitals for anything that carries meaning ("Sundays, around 1998"). Make the whole card open the story and add a visible "Read". Label the tab "Write". Prove it at the largest accessibility size before G2 can pass. |
| H-5 | 3 | D1, D8 | First-week wording treats being alone as waiting: "Until then, this is your own notebook", "No stories" under a grandmother who has died, "Dad has no account yet, so only you can read this". The last one contradicts the card above it, which says he need not sign up. | "This is your notebook. Stories other people tell about your people will appear here too." Under a person with no stories, show nothing, or "Start her page". On the card: "Only you can read this." Reason on tap. |
| H-6 | 2 | D8, H1 | Three unread signals on one screen that do not add up: a dot on the bell ("1 new"), rings and counts on faces (Dad 2, Grandma 1), and "New since Monday, 2 stories". Nothing on screen accounts for Grandma's 1. The second "new" story was written by Alex; what is new is Sam's memory on it. | One signal. Keep "New since Monday" as the list and make the faces a plain row, or keep the per-person line and drop the ring. Count items the person has not seen, and say what they are: "1 new story, 1 new memory". Reserve the bell for things that affect rights (US-NOTIF-02). |
| H-7 | 2 | D5, H4, H2 | Three names for one act. "Write his answer" before the question has been asked. "Not this one" sits beside "One question a week", so it is unclear whether it gives another question or ends the week's. "His" assumes a pronoun the profile does not hold. | "Add your memory" everywhere (decision B7). Main button "Text it to Dad" or "Keep for when we talk"; "Write the answer" appears once the question has been kept. "Another question" (US-PROMPT-04) with the limit stated. "Write Dad's answer". |
| H-8 | 2 | D8 | The resurfaced story concerns someone who has died and has no "not this" or "don't bring this back" (US-RESURF-04). People who have died look the same as living ones. | Add an options control to the resurfacing card with those two choices. Mark remembered people in the row (for example years under the name) and never give them an unread ring or a deficit label. |
| H-9 | 2 | D2, D10 | States not drawn: day zero, nothing new, loading, no connection, nobody living to ask. | Draw day zero first; it is the acquisition screen. One question: "Who do you want to remember first?", then the question card for that person. Then "Nothing new since Monday" with the weekly question. |
| H-10 | 2 | D5, D6 | On a normal day the two modules that ask Alex to produce something come before the stories other people wrote. By declared sizes the new stories begin at about 840 points, below the first screenful, and so does the easiest contribution on the page ("You were there too. Add your memory"). | When there is something new, lead with it and put the question after the end marker, or shorten the question card to two lines until opened. Check with a first-click test. |
| H-11 | 1 | G2 (non-text contrast) | The outline of "Not this one" is 2.6:1 against the dark card; outlined buttons on cards are 1.9:1. The labels pass; the button shapes are faint. | Use the muted text colour for outlines on light cards and a lighter outline on the dark card. |

### The three earlier directions, briefly

Scored on D3 to D10 only (coverage 74); none shows a first-week state.

| | A · journal, made social | B · social cards | C · people first | Newest, normal day |
|---|---|---|---|---|
| G1 | Unverified. An "Everyone" filter suggests a public audience that does not exist (US-AUD-13). | Unverified. Second card shows no audience. | Unverified. No audience on any item. | Fail as drawn (H-1) |
| G2 | **Fail**: filter chips are 34 points high; tab labels 11 points. | **Fail**: "more" and "View both memories" are bare text links with no target; "new" is shown by ring colour alone. | **Fail**: both buttons on the question card are 40 points high. | Unverified |
| G3 | **Fail** on line 2: "3 remember", "2 memories" are counts. No end to the list. | **Fail** on line 2: "Sam and 2 others". Feed with no end. | Pass. Watch: count badges; "Another question" without limit. | Pass |
| D3 Invitation | 0 | 1 (a share icon) | 0 | 0 |
| D4 Who can see | 2 | 1 | 1 | 2 |
| D5 Reply loop | 3 ("Add yours" on every card) | 2 | 2 | 2 |
| D6 Weekly reason | 1 | 1 | 2 | 3 |
| D7 Durability | 1 | 2 ("Save to Dad's book") | 2 | 2 |
| D8 Tone | 2 | 1 (a general photo-feed voice) | 2 | 2 |
| D9 Readability | 1 | 1 | 1 | 2 |
| D10 States | 1 | 1 | 1 | 1 |
| **Weighted score** | **32** | **30** | **31** | **41** |

What this says. The newest Home is C's structure with A's cards and a list that ends, and it is better than all three: it fixes the counts, the small targets and the endless list. It also loses something A had: one consistent reply control on every card, in the first screenful. And it shares the fault of all four: none of them does anything about the owner's first priority. Every direction so far has been a design for reading and writing among people who are already there. In C, "On this day · 1964" was attached to a story dated "Spring 1964"; the newest version corrects this to "This month in 1987", which is what US-RESURF-02 asks for. B is the only one that hints at a product to pay for, the book.

For reference, the Home on `main` today (`src/app/(tabs)/index.tsx`) is a sortable list with "Load more" and an empty state that says every story is about another person and offers "Write a story". It states no audience on cards (D4 = 1), has no invitation (D3 = 0), and its segmented control is 34 points high and its chips 30 (`src/ui/components.tsx`), which fails G2 line 1 as built. Small buttons are 36 points and reach 48 only through `hitSlop`.

## 9. Scorecard template and agent prompt

### Scorecard

Copy this into the pull request, or next to the design snapshot.

```markdown
## UX scorecard: <screen, flow or release>

- Subject: <file, route or build>        - Date: <YYYY-MM-DD>
- Reviewers: <names or agents>           - Evidence level: <E0 | E1 | E2 | E3>
- Target user(s): <from the catalogue's actor table, at most three>
- Scenarios walked: <T-numbers>          - Compared with: <previous scorecard, or "first">

### Gates
| Gate | Result (Pass / Fail / Unverified) | Evidence, and the line that failed |
|---|---|---|
| G1 Privacy and consent | | |
| G2 Accessibility | | |
| G3 No dark patterns | | |
| G4 Honest claims | | |

### Dimensions
| # | Dimension | Weight | Score 0–4 or n/a | The clause that decided it |
|---|---|---|---|---|
| D1 | First-run value, zero network | 14 | | |
| D2 | Time and effort to first story | 12 | | |
| D3 | Invitation and "a story about you" loop | 16 | | |
| D4 | Who can see what | 10 | | |
| D5 | Second story and reply loop | 10 | | |
| D6 | Weekly reason to return that ends | 12 | | |
| D7 | Archive durability cues | 6 | | |
| D8 | Emotional tone | 6 | | |
| D9 | Readability and older-user fit | 8 | | |
| D10 | Error, empty, loading, offline states | 6 | | |

Weighted score: <n> · Coverage: <n>/100 · Ceiling at this evidence level: <75 or 100>
Change since last scorecard: <+/- n, and why>

### Findings
| ID | Sev 0–4 | Gate / dimension | Story ID | What was seen, and where | Fix |
|---|---|---|---|---|---|

### Not assessed, and why
- <for example: Dynamic Type, not checkable from a static file>

### Ship rule
- [ ] All gates Pass  - [ ] No severity 4  - [ ] No severity 3 in D1–D3  - [ ] Score not lower, or drop accepted by owner
```

### Prompt for an agent

```text
You are reviewing one Stories screen, flow or release with docs/ux-evaluation.md.
Subject: <path, route or build>. Evidence you have: <markup | running build | test notes | metrics>.

1. Read docs/ux-evaluation.md sections 1 to 4 and 6. Read the user stories the subject
   touches in docs/user-stories.md, and the 2026-11-25 entries in docs/decisions.md.
2. State the evidence level (E0 to E3) and the target user or users. Do not score 4 below E2.
3. Gates first. For each line of G1 to G4 write Pass, Fail or Unverified with the exact
   text, value or file line you relied on. Compute contrast from hex values; read target
   sizes from the code or markup. If something cannot be checked from your evidence,
   write Unverified. Do not guess.
4. Walk each relevant scenario in section 4 step by step. At each step answer the four
   walkthrough questions in Appendix A. Count steps. Note each failed step.
5. Score each applicable dimension with the anchors in section 3. Give the highest anchor
   whose every clause you can point to; if a clause cannot be checked, score the anchor
   below and say what was missing. Quote the clause that decided the score.
6. Compute the weighted score and coverage with the formula in section 2. Show the sum.
7. List findings, most severe first: ID, severity, gate or dimension, story ID, what you
   saw and where, and a concrete fix (wording, size or behaviour, not "improve").
8. Fill in the scorecard in section 9. Say what you did not assess.

Rules: be critical, not kind. Judge what is in front of you, not what the design probably
intends. Never trade a gate for points. Do not invent benchmarks or user reactions. Use
only fictional names. Do not change product decisions; list them for the owner.
```

## 10. Sources, and what this framework cannot tell you

### What this framework cannot tell you

- **Whether the thesis is true.** It can show that a screen gives a 25-year-old a reason to return that ends. It cannot show that they will. Only cohorts can (section 5).
- **Whether people want it.** A flow can score well and serve a job nobody has. Interviews at 50 users are the first evidence.
- **Anything certain from markup.** An E0 review finds what is written down. It misses what people overlook, misread or feel. Treat every E0 score as a claim to be tested.
- **How a real elder copes.** The older-user research cited is about websites, up to 2013, mostly on computers. It is used here for direction. One hallway tester over 65 is a start, not a sample.
- **Legal compliance.** The gates borrow from accessibility standards and regulators' lists of deceptive patterns. Passing them is not a legal opinion, in particular on minors, statutory deletion and consent of people who are written about.
- **Whether the server is correct.** G1 line 1 asks that a test exists. It does not replace the permission tests or a security review.
- **The right weights.** The weights encode the owner's order of priorities on today's evidence. If the first cohorts show that people arrive easily and do not return, the weights should move, and scorecards before and after are then not comparable.
- **Reviewer drift.** Two reviewers and decided scores reduce it. They do not remove it. Re-score one old scorecard each quarter to see whether the same evidence still gets the same numbers.

### Research claims that could not be verified

Fetched 2026-11-25. Where a page could not be read, the claim rests on general knowledge and is marked here so nobody leans on it.

- **HEART, original paper.** The Google paper (Rodden, Hutchinson, Fu) could not be opened. HEART is described here from two secondary sources, linked below.
- **Single Ease Question average.** A commonly quoted average of about 5.5 on the 7-point scale was not confirmed. No SEQ benchmark is used in this document.
- **UX-Lite item wording.** The two items (roughly: the product does what I need; the product is easy to use) are from memory. The page read gave scores but not the wording.
- **First-click and five-second tests.** The often-cited finding that a correct first click strongly predicts task success was not confirmed; the page fetched had no body. Both methods are included on general knowledge.
- **deceptive.design's own list.** Not read. NN/g's taxonomy is used in its place.
- **FTC report.** Read through a law firm's summary, not the report itself.
- **EDPB guidelines.** The landing page confirms the title, version 2.0 and the date. The six category names (overloading, skipping, stirring, obstructing, fickle, left in the dark) are from memory.
- **Calm technology principles by Amber Case.** Not read. Only the Weiser and Brown origin was confirmed.
- **WCAG criteria older than 2.2** (contrast 1.4.3, text resize 1.4.4, non-text contrast 1.4.11) are cited from memory, apart from the contrast values, which Apple's page repeats. W3C's guidance on applying WCAG 2.2 to mobile apps is a draft note with unfinished sections.
- **Apple's Dynamic Type and VoiceOver pages.** Only the Accessibility page was read. It gives the 44-point control size, the 17-point default and the contrast table.
- **AARRR's date** (2007) is from memory.
- **Day One streaks.** Seen only in a user review on its App Store page.
- **Facebook's tag review being off by default.** The source read implies it and does not say it.
- **Painful resurfacing on other platforms** is general knowledge; no source was fetched for it.
- **Three precedents in the decisions log could not be confirmed as worded.** (1) B1 says photo-tag emails to *non-members* were Facebook's strongest growth mechanism. The source found confirms tagging and the email notice as the growth mechanism; it does not say the emails went to non-members. (2) B3 says Path's friend cap is widely cited as what choked its growth. The source found says only that the cap was raised from 50 to 150 and then removed. (3) Decision 2 leans on Find a Grave giving family precedence. The page found describes that as a 2019 proposal open for feedback, alongside existing transfer guidelines for close relatives.

### Sources

Evaluation methods
- Nielsen, "10 Usability Heuristics for User Interface Design", NN/g, 1994, reviewed 2024. <https://www.nngroup.com/articles/ten-usability-heuristics/>
- Nielsen, "Severity Ratings for Usability Problems", NN/g. <https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/>
- NN/g, "Cognitive Walkthroughs". <https://www.nngroup.com/articles/cognitive-walkthroughs/>
- NN/g, "PURE: Pragmatic Usability Rating by Experts". <https://www.nngroup.com/articles/pure-method/>
- NN/g, "Why You Only Need to Test with 5 Users". <https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/>
- NN/g, on quantitative usability questionnaires (SUS, SEQ). <https://www.nngroup.com/articles/measuring-perceived-usability/>
- MeasuringU, "Grading Scales for the UX-Lite". <https://measuringu.com/grading-scales-for-the-ux-lite>
- Interaction Design Foundation, "Google's HEART Framework for Measuring UX". <https://ixdf.org/literature/article/google-s-heart-framework-for-measuring-ux>
- NN/g, "Building on the HEART Framework" (CASTLE). <https://www.nngroup.com/articles/castle-framework/>
- Rodden, Hutchinson, Fu, "Measuring the User Experience on a Large Scale", CHI 2010 (not read). <https://research.google.com/pubs/archive/36299.pdf>
- Amplitude, on the AARRR "pirate metrics" framework. <https://www.amplitude.com/blog/pirate-metrics-framework>
- Mixpanel, "Magic numbers are an illusion". <https://mixpanel.com/blog/magic-numbers-are-an-illusion/>
- Mode, "Facebook's aha moment was simpler than you think". <https://mode.com/blog/facebook-aha-moment-simpler-than-you-think/>
- Qualtrics, "Kano analysis". <https://www.qualtrics.com/experience-management/research/kano-analysis>
- Christensen Institute, on jobs-to-be-done theory. <https://www.christenseninstitute.org/blog/the-power-and-simplicity-of-job-to-be-done-theory/>

Accessibility and older users
- Apple, Human Interface Guidelines, Accessibility. <https://developer.apple.com/design/human-interface-guidelines/accessibility>
- W3C, "What's New in WCAG 2.2". <https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/>
- W3C, "Guidance on Applying WCAG 2.2 to Mobile Applications", draft note, May 2025. <https://www.w3.org/TR/wcag2mobile-22/>
- Nielsen, "Seniors as Web Users", NN/g, 2013. <https://www.nngroup.com/articles/usability-seniors-improvements/>
- NN/g, "Usability Testing with Older Adults". <https://www.nngroup.com/articles/usability-testing-older-adults/>

Calm design and deceptive patterns
- NN/g, "Deceptive Patterns in UX". <https://www.nngroup.com/articles/deceptive-patterns/>
- Hunton, summary of the FTC staff report "Bringing Dark Patterns to Light", September 2022. <https://www.hunton.com/privacy-and-cybersecurity-law-blog/ftc-releases-report-on-dark-patterns>
- European Data Protection Board, Guidelines 03/2022 on deceptive design patterns in social media platform interfaces, version 2.0, February 2023. <https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-032022-deceptive-design-patterns-social-media_en>
- EU Digital Services Act, Article 25 (as reproduced by Prighter). <https://prighter.com/resources/laws/dsa/articles/article-25>
- "Calm technology", Wikipedia. <https://en.wikipedia.org/wiki/Calm_technology>
- Center for Humane Technology, humane product design. <https://www.humanetech.com/humane-product-design>

Privacy and audience
- Bernstein, Bakshy, Burke, Karrer, "Quantifying the Invisible Audience in Social Networks", CHI 2013. <https://hci.stanford.edu/publications/paper.php?id=254>
- Wang et al., "I regretted the minute I pressed share", SOUPS 2011. <https://cups.cs.cmu.edu/soups/2011/proceedings/a10_Wang.pdf>
- Facebook, "Making It Easier to Share With Who You Want", May 2014. <https://about.fb.com/news/2014/05/making-it-easier-to-share-with-who-you-want/>
- How-To Geek, on Facebook's review of tagged posts. <https://www.howtogeek.com/727133/how-to-manually-approve-facebook-posts-youre-tagged-in/>
- FTC, press release on Path, February 2013. <https://www.ftc.gov/news-events/news/press-releases/2013/02/path-social-networking-app-settles-ftc-charges-it-deceived-consumers-improperly-collected-personal>

Comparable products
- Storyworth, FAQ. <https://welcome.storyworth.com/faq> · "Storyworth", Wikipedia. <https://en.wikipedia.org/wiki/Storyworth>
- Remento, FAQ. <https://www.remento.co/faq> · on older storytellers. <https://www.remento.co/journal/remento-faqs-can-older-people-actually-use-remento>
- TechCrunch on Locket, January 2022. <https://techcrunch.com/2022/01/11/locket-an-app-for-sharing-photos-to-friends-homescreens-hits-the-top-of-the-app-store> · November 2025. <https://techcrunch.com/2025/11/03/lockets-social-app-is-picking-up-steam-with-gen-alpha>
- Platformer, "How BeReal missed its moment", April 2023. <https://platformer.news/how-bereal-missed-its-moment>
- "Path (social network)", Wikipedia. <https://en.wikipedia.org/wiki/Path_(social_network)>
- Day One, App Store listing. <https://apps.apple.com/us/app/day-one/id1055511498>
- Ancestry, "Who Can Edit Your Ancestry Tree". <https://help-redir.ancestry.com/hc/en-us/articles/53933301506835-Who-Can-Edit-Your-Ancestry-Tree>
- FamilySearch, living and confidential people in Family Tree. <https://familysearch.org/en/help/helpcenter/article/living-and-confidential-people-in-family-tree>
- WikiTree, Help: Invitations. <https://www.wikitree.com/wiki/Help:Invitations>
- Find a Grave, "Memorials for the Recently Deceased", 2019. <https://news.findagrave.com/memorials-for-the-recently-deceased/>
- Quartz, on photo tagging and Facebook's growth, quoting an oral history by Adam Fisher. <https://qz.com/1330255/the-ability-to-tag-photos-turned-facebook-into-an-unstoppable-force>

## Appendix A. Evaluation methods compared

| Method | What it is | Good at | Bad at | Use in Stories |
|---|---|---|---|---|
| Nielsen's ten heuristics | Ten rules of thumb for inspecting an interface: H1 visibility of system status; H2 match with the real world; H3 user control and freedom; H4 consistency and standards; H5 error prevention; H6 recognition, not recall; H7 flexibility and efficiency; H8 aesthetic and minimalist design; H9 help with errors; H10 help and documentation. | Fast, cheap, no users. Finds many problems early. | Generic: says nothing about privacy, growth or tone. One reviewer is unreliable. | The base of the section 6 checklist, with Stories-specific lines added. |
| Severity ratings | A 0 to 4 scale from "not a problem" to "must fix before release", judged on frequency, impact, persistence and market effect. | Turns a list into an order of work. | Unreliable from one person; use about three. | Section 3, with "who is harmed" added. |
| Cognitive walkthrough | A group walks a task step by step and asks four questions: will the person try for the right result; will they notice the right action; will they connect it with what they want; will they see progress afterwards. | Learnability of new, unfamiliar flows. No users needed. | Wasteful on standard patterns. Covers one task, not overall quality. Does not replace testing. | T1 to T4: ghost profiles, the mention rule, audiences, reading before sign-up. |
| PURE | Three trained raters score each step of a fixed path 1, 2 or 3 for effort, for a named target user; the worst step colours the task. | A repeatable number for ease of a flow, comparable across releases. | Ease only: no emotion, no usefulness. Moderate agreement with user data. Needs trained raters and a working product. Not comparable across different tasks. | Step ratings for T1 and T2 with Walter as target user. |
| SUS | Ten items after a session, giving 0 to 100; the long-run average across studies is 68. | A known yardstick for perceived usability. | Does not say what is wrong. Needs 20 to 30 or more people. Not a percentage. | From 1,000 users, if a second yardstick is wanted. |
| UX-Lite (from UMUX-Lite) | Two items, ease and usefulness, on 0 to 100; tends to run a few points above SUS. | Very short, so it can be asked in-app without nagging. | Same limits as SUS. Benchmarks depend on the comparison group. | The one in-app questionnaire (section 5). |
| SEQ, task success, time on task | One 7-point ease question after each task; whether the task was completed; how long it took. | Ties a feeling and a fact to one task. Works in small tests as a signal. | Small samples give direction, not numbers. Time is noisy when people think aloud. | Every scenario in section 4. |
| HEART with goals, signals, metrics | Five areas (happiness, engagement, adoption, retention, task success); for each, write the goal, the behaviour that shows it, then the number. Not all five are needed. | Stops teams measuring what is easy in place of what matters. Fits products people choose to use. | "Engagement" invites time-spent thinking. Says nothing until there are users. | Section 5, without engagement. |
| AARRR, activation, cohorts | A funnel: acquisition, activation, retention, referral, revenue. Cohorts follow people who started in the same week. | Shows where people fall out. Cohorts separate real retention from growth. | Built for start-ups chasing growth; referral is hard to measure; easy to copy outliers. Encourages funnel-pushing if there are no guardrails. | Section 5 structure, with guardrails. |
| "Aha moment" | An early action that people who stay tend to have taken. | Gives a team one thing to help newcomers reach. | The famous numbers were simplifications. Correlation until tested. | The working activation definition, held as a hypothesis. |
| Kano | Paired questions (how would you feel with it, and without it) sort features into must-be, performance, attractive, indifferent and reverse. | Choosing among candidate features. Shows what is merely expected. | Says nothing of why. Categories drift as expectations change. Long surveys. | At 1,000 users, before the next big feature. |
| Jobs to be done | Ask what progress a person is trying to make in a situation; a job has functional, social and emotional sides. | Finds the real competitor (a phone call, a group chat, a shoebox of photos). Explains non-use. | Evidence is mostly anecdote. No numbers. | Interviews at 50 users; the basis for D8. |
| First-click and five-second tests | Show a screen briefly and ask what it is for; ask where the person would tap first for a task. | Very cheap checks of hierarchy and first impression. | One screen, one moment. Not a flow. (Benchmarks unverified, see section 10.) | Each new Home design. |
| Usability test with five people | Watch five people do tasks, fix, repeat. | Finds most serious problems; one study puts it near 85% for one user group. | No trustworthy numbers. Distinct groups each need their own people. | Hallway rounds, with one tester over 65 as a separate group of one. |

## Appendix B. Comparable products

Patterns, and what they suggest for Stories. Figures are given only where a source states them, with its date. None is a target.

| Product | How it brings people in and gets them started | What brings them back | Take | Avoid | Source |
|---|---|---|---|---|---|
| Storyworth | Usually bought for someone else. The storyteller gets one emailed question a week and answers by email, on the web or by phone, with no login. Readers are added by the buyer and get an email link. Founded 2013; reports over a million books printed (2026). | The weekly question, and a book at the end of the year. | The person being asked needs no app. One question a week is enough of a rhythm to sustain a paid product. The gift is the acquisition channel. | Nothing social: no reply from family, so no loop between people. After the year, editing access runs for a few months. | Storyworth FAQ; Wikipedia |
| Remento | The storyteller taps a link from a text or email and speaks; no app, no password. The family receives the written story. Collaborators are unlimited and can suggest and vote on questions. | Weekly prompt by default, adjustable from daily to monthly. Stories sent to the whole family as they arrive. | Speaking in place of typing for elders. Sending each new story to the family is a return reason that is about them. Export stays open without a subscription. | Voting on prompts is a light engagement device; keep names, not tallies. | Remento FAQ and journal |
| Locket | Photos from a few friends appear in a home-screen widget. Grew through its maker's own short videos, with no paid promotion; over 2 million sign-ups in January 2022. At launch it required contact access and sent invitations by message. | The widget changes when a friend posts, with no push. A weekly prompt on the Lock Screen was reported in 2025. | A widget is a calm return reason (decision C2). Small circles work. | Requiring contact access to use the app. This is the opposite of decision B1. | TechCrunch 2022, 2025 |
| BeReal | One notification a day asking everyone to post within two minutes. Grew very fast in 2022. | The same single mechanic. | A shared moment gives people a reason that is about each other. | One mechanic with nothing new: a press report citing an analytics firm put daily users down 61% from October 2022 to March 2023; the company disputed the figures. A timed window is urgency by design. | Platformer |
| Path | A private network limited to 50 friends, later 150, later no limit. | A personal timeline among close people. | The audience matched how people think of "close". | Took address books without asking (2012); the FTC settlement in 2013 included an $800,000 penalty for collecting children's data. Shut down in 2018 about a month after the announcement. Export must exist before it is needed. | Wikipedia; FTC |
| Day One | A private journal; free to start. | "On This Day", daily prompts and reminders the user sets. Export to PDF, text and JSON; end-to-end encryption; printed books. | Resurfacing by date and user-set reminders are return reasons with no social pressure. Export formats are a selling point. | Streak displays (reported in a review) are what G3 line 1 forbids. | App Store listing |
| Ancestry | A tree owner invites people as guest, contributor or editor. Only editors see living people automatically. | New records and hints; family contributions. | Three plain roles with one clear line each (compare owner, manager, reader). Living people hidden by default from lesser roles. | Role names alone do not tell an invitee what they will see; say it in a sentence. | Ancestry help |
| FamilySearch | A shared tree. A living person's record is visible only to whoever entered it. | Records, memories. | A hard default for the living. | Memories attached to a living person may be visible to anyone unless set to private: the record is protected and the story is not. Stories must not repeat that split. | FamilySearch help |
| WikiTree | Adding an email to a living relative's profile sends an invitation with a personal note. If no password is set within 30 days, the email is removed and the profile becomes an anonymous placeholder. The invitee can decline at once. Members are told not to re-send without speaking to the person. | Collaborative tree. | An invitation that expires and cleans up after itself; "do not re-send" as a norm. This is G3 line 6 in practice. | — | WikiTree help |
| Find a Grave | Anyone can create a memorial; relatives can ask for it to be transferred. | Visits, flowers, photos. | Its 2019 proposal for the recently dead: creators state their relationship, memorials by unrelated people are provisional, close family get an automatic transfer. Family precedence over first-come. | Strangers racing to create pages for the newly dead was the problem that proposal answered. A ghost profile of someone who has just died needs the same care. | Find a Grave news |
| Facebook (tagging and audience) | Early staff describe the notice "you were tagged in a photo" as its strongest growth mechanism: almost everyone who got one looked. | — | Being told "there is something about you" is the strongest reason to arrive. This is decision B1. | People guessed their audience at about a quarter of its real size (2013). Posts by new members were public by default until 2014, when the default became friends and a reminder was added to the first post. Tag review hides a post from your profile; it does not remove it. | Quartz; Bernstein et al.; Facebook newsroom; How-To Geek |

Three patterns recur.

1. **The person written about should need almost nothing.** Both prompt services reach elders through a link with no login. Decision B2 (read after an email code, no profile set-up) is in line with this; a design that sends an invited 71-year-old to an app store first is not.
2. **The weekly rhythm is carried by one small thing that is about a person.** A question, a new story from the family, a photo on a widget. Where the one thing never changed, use fell.
3. **Every shortcut on consent was paid for later.** Contact upload, public defaults and unreviewed tags each produced a correction, a penalty or lasting distrust. The gates exist so Stories does not buy growth this way.


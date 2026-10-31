# Stories

A social network centered on shared experiences and a durable archive of the people in our lives.

## Product thesis
Every story involves its author and at least one other person. A person need not register to be represented. A casual social feed can gradually become a collaborative biography and family archive.

**Status:** local-only MVP (Slices 0–1). Runs on iPhone/iOS Simulator with a fictional demo family stored on-device. No backend, no real sign-in. See `CLAUDE.md` and `docs/` (especially `docs/decisions.md` and `docs/permissions.md`).

## What works
- Four tabs: Home (feed), People, Create, You.
- Ghost profiles (people without accounts) that your account owns; managers; handing a profile to another account.
- Stories told by you *or* by someone you manage (e.g. "Dad's story about Grandma").
- `@` mentions with a picker; can't save without mentioning someone other than the teller; create a new person inline.
- Required "when it happened" date (defaults to today) with day / month / year / decade precision and "around then".
- Person timelines sortable by when it happened or when added, filterable to "With you".
- Every edit is a new version; delete is a version; history + restore; permanent delete as a confirmed second step (2-person stories only for now).
- Demo account switcher (You tab) to check what each account can see and do.

## Run locally
Requirements: macOS, Node 20+ (tested on 23), Xcode with an iOS Simulator runtime.

```bash
npm install
npm run ios          # starts Metro and opens the app in Expo Go on the iOS Simulator
```

If `xcode-select -p` doesn't point at Xcode: `sudo xcode-select -s /Applications/Xcode.app`.

### On your iPhone
1. Install **Expo Go** from the App Store.
2. Put the phone on the same Wi-Fi as the Mac and run `npm start`.
3. Scan the QR code with the Camera app.

No Apple Developer account is needed for this. A paid account is only needed later for TestFlight/App Store.

### Deep links (handy for manual testing)
With Metro running: `xcrun simctl openurl booted "exp://127.0.0.1:8081/--/person/prf_demo5"` opens Dad's profile from the demo data.

## Checks
```bash
npm run typecheck    # tsc --noEmit
npm run lint         # expo lint
npm test             # jest (domain rules + composer component tests)
npm run check        # all three
```

## Layout
```
src/app/        Expo Router screens (tabs, person, story, history, edit)
src/domain/     Pure TypeScript model: types, permission policy, commands, selectors, seed
src/store/      Local store (AsyncStorage); runs domain commands
src/ui/         Design system and shared components
docs/           Product, architecture, roadmap, decisions, permissions
```

The domain layer is the contract for the future Supabase backend: `policy.ts` rules become RLS policies and privileged functions, verified against the same table in `docs/permissions.md`.

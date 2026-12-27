#!/usr/bin/env bash
# Full end-to-end run on the iOS Simulator:
#   1. reset the isolated e2e database (ports 553xx)
#   2. start Metro on :8082 pointed at it
#   3. drive the app with Maestro (e2e/flows/main.yaml)
# Screenshots, video and a JUnit report land in e2e/artifacts/.
set -euo pipefail
cd "$(dirname "$0")/../.."
# A Mac that falls asleep mid-run fails the flow for no reason of its own.
caffeinate -i -w $$ &
if curl -sf http://127.0.0.1:8082/status >/dev/null 2>&1; then
  echo "Something is already running on port 8082, and it may not be this code. Stop it first."; exit 1
fi

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk}"
MAESTRO="${MAESTRO:-$HOME/.maestro/bin/maestro}"
[ -x "$MAESTRO" ] || { echo "Maestro not found. Install: curl -Ls https://get.maestro.mobile.dev | bash"; exit 1; }

./e2e/scripts/db.sh

KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')

# Boot a simulator if none is running.
if ! xcrun simctl list devices booted | grep -q Booted; then
  DEVICE=$(xcrun simctl list devices available | grep -m1 -o 'iPhone[^(]*([0-9A-F-]*)' | grep -o '[0-9A-F-]\{36\}')
  xcrun simctl boot "$DEVICE"
fi

rm -rf e2e/artifacts && mkdir -p e2e/artifacts
METRO_LOG=e2e/artifacts/metro.log
# Point the app at the e2e stack via the E2E_* overrides (see src/lib/supabase.ts);
# --clear drops any bundle cached with dev settings.
EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 \
EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY="$KEY" \
CI=1 npx expo start --port 8082 --clear >"$METRO_LOG" 2>&1 &
METRO_PID=$!
# npx starts Metro as its child; stop both, and nothing else.
stop_metro() { pkill -P "$METRO_PID" 2>/dev/null || true; kill "$METRO_PID" 2>/dev/null || true; }
trap stop_metro EXIT

for _ in $(seq 1 60); do
  curl -sf http://127.0.0.1:8082/status >/dev/null 2>&1 && break
  sleep 1
done

# Expo Go must be on the simulator; `expo start --ios` installs it on first use.
if ! xcrun simctl listapps booted 2>/dev/null | grep -q host.exp.Exponent; then
  echo "Installing Expo Go on the simulator…"
  npx expo start --ios --port 8083 >/dev/null 2>&1 &
  INSTALL_PID=$!
  for _ in $(seq 1 120); do
    xcrun simctl listapps booted 2>/dev/null | grep -q host.exp.Exponent && break
    sleep 2
  done
  kill $INSTALL_PID 2>/dev/null || true
fi

# Surface checkpoints and the video at the top of e2e/artifacts/ on exit.
collect() {
  find e2e/artifacts/maestro -path '*takeScreenshot*' -name '*.png' -exec cp {} e2e/artifacts/ \; 2>/dev/null || true
  find e2e/artifacts/maestro -path '*startRecording*' -name '*.mp4' -exec cp {} e2e/artifacts/ \; 2>/dev/null || true
  echo "Artifacts: e2e/artifacts/ (checkpoint .png, recorded .mp4, report.xml)"
}
trap 'collect; stop_metro' EXIT

RUN=$(date +%s)
FLOW="${FLOW:-e2e/flows/main.yaml}"
"$MAESTRO" test "$FLOW" \
  -e A_EMAIL="alex-$RUN@e2e.local" \
  -e B_EMAIL="sam-$RUN@e2e.local" \
  -e C_EMAIL="rhea-$RUN@e2e.local" \
  -e D_EMAIL="walter-$RUN@e2e.local" \
  --format junit --output e2e/artifacts/report.xml \
  --test-output-dir e2e/artifacts/maestro "$@"

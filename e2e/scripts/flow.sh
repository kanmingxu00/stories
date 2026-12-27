#!/usr/bin/env bash
# Run one Maestro flow against a freshly reset e2e database seeded with the
# fictional Rivera family (supabase/seed.sql), e.g. a regression guard:
#   ./e2e/scripts/flow.sh e2e/flows/modal-cancel.yaml [more flows…]
# Every flow gets NEW_EMAIL and SECOND_EMAIL (two fresh accounts) and OFFER_EMAIL;
# invite.yaml also gets INVITE_TOKEN and INVITE_CODE from make-invite.sh.
# long-story.yaml runs at the largest text size; TEXT_SIZE=<simctl content size>
# gives one to every flow. The size is put back to large afterwards.
# photos.yaml is followed by check-photos.sh, which looks at the uploaded files.
# Unlike run.sh it never deletes e2e/artifacts/ (the screens evidence pack).
# Output: e2e/artifacts/flows/<flow name>/ and a pass/fail line per flow.
set -euo pipefail
cd "$(dirname "$0")/../.."
# A Mac that falls asleep mid-run fails the flow for no reason of its own.
caffeinate -i -w $$ &
if curl -sf http://127.0.0.1:8082/status >/dev/null 2>&1; then
  echo "Something is already running on port 8082, and it may not be this code. Stop it first."; exit 1
fi
[ $# -ge 1 ] || { echo "usage: $0 <flow.yaml>..."; exit 2; }
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk}"
MAESTRO="${MAESTRO:-$HOME/.maestro/bin/maestro}"

./e2e/scripts/db.sh >/dev/null
KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')
mkdir -p e2e/artifacts/flows
EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 \
EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY="$KEY" \
CI=1 npx expo start --port 8082 --clear >e2e/artifacts/flows/metro.log 2>&1 &
METRO_PID=$!
finish() {
  # npx starts Metro as its child; stop both, and nothing else.
  pkill -P "$METRO_PID" 2>/dev/null || true
  kill "$METRO_PID" 2>/dev/null || true
  xcrun simctl ui booted content_size large >/dev/null 2>&1 || true
}
trap finish EXIT
for _ in $(seq 1 60); do curl -sf http://127.0.0.1:8082/status >/dev/null 2>&1 && break; sleep 1; done

status=0
for flow in "$@"; do
  name=$(basename "$flow" .yaml)
  # Each flow starts from fresh seed data.
  ./e2e/scripts/db.sh >/dev/null
  docker exec -i supabase_db_stories_e2e psql -U postgres -q -v ON_ERROR_STOP=1 < supabase/seed.sql >/dev/null
  # invite.yaml needs an invite whose link and code it knows (INVITE_TOKEN, INVITE_CODE).
  extra=()
  if [ "$name" = invite ]; then
    kvs=$(./e2e/scripts/make-invite.sh)
    while IFS= read -r kv; do extra+=(-e "$kv"); done <<<"$kvs"
  fi
  size="${TEXT_SIZE:-large}"
  [ "$name" = long-story ] && size=accessibility-extra-extra-extra-large
  xcrun simctl ui booted content_size "$size"
  rm -rf "e2e/artifacts/flows/$name"
  if "$MAESTRO" test "$flow" -e NEW_EMAIL="priya-$name-$(date +%s)@e2e.local" -e OFFER_EMAIL=walter@example.com \
      -e SECOND_EMAIL="dev-$name-$(date +%s)@e2e.local" ${extra[@]+"${extra[@]}"} \
      --test-output-dir "e2e/artifacts/flows/$name" >"e2e/artifacts/flows/$name.log" 2>&1; then
    if [ "$name" = photos ] && ! ./e2e/scripts/check-photos.sh >>"e2e/artifacts/flows/$name.log" 2>&1; then
      echo "FAIL $flow (the photos it saved; see the end of e2e/artifacts/flows/$name.log)"; status=1
    else
      echo "PASS $flow"
    fi
  else
    echo "FAIL $flow (see e2e/artifacts/flows/$name.log)"; status=1
  fi
done
exit $status

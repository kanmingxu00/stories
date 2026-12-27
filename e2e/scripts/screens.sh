#!/usr/bin/env bash
# Evidence pack for the audit skills (.claude/skills): every screen of the app,
# populated (the fictional Rivera family from supabase/seed.sql) and empty
# (a brand-new account), in three variants:
#   default     light mode, default text size
#   large-text  light mode, largest accessibility text size
#   dark        dark mode, default text size
# Output: e2e/artifacts/screens/<variant>/<NN>-<screen>.png and
#         e2e/artifacts/screens/index.md
# Usage:  npm run screens                 (all three variants)
#         VARIANTS="default" npm run screens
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
VARIANTS="${VARIANTS:-default large-text dark}"
OUT=e2e/artifacts/screens

if ! xcrun simctl list devices booted | grep -q Booted; then
  DEVICE=$(xcrun simctl list devices available | grep -m1 -o 'iPhone[^(]*([0-9A-F-]*)' | grep -o '[0-9A-F-]\{36\}')
  xcrun simctl boot "$DEVICE"
fi

./e2e/scripts/db.sh
KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')

mkdir -p "$OUT"
EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 \
EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY="$KEY" \
CI=1 npx expo start --port 8082 --clear >"$OUT/metro.log" 2>&1 &
METRO_PID=$!
GATE=supabase_kong_stories_e2e
restore_device() {
  docker start "$GATE" >/dev/null 2>&1 || true
  xcrun simctl ui booted appearance light >/dev/null 2>&1 || true
  xcrun simctl ui booted content_size large >/dev/null 2>&1 || true
}
# npx starts Metro as its child; stop both, and nothing else.
stop_metro() { pkill -P "$METRO_PID" 2>/dev/null || true; kill "$METRO_PID" 2>/dev/null || true; }
trap 'restore_device; stop_metro' EXIT
for _ in $(seq 1 60); do
  curl -sf http://127.0.0.1:8082/status >/dev/null 2>&1 && break
  sleep 1
done

status=0
for variant in $VARIANTS; do
  case "$variant" in
    default)    appearance=light; size=large ;;
    large-text) appearance=light; size=accessibility-extra-extra-extra-large ;;
    dark)       appearance=dark;  size=large ;;
    *) echo "Unknown variant: $variant"; exit 1 ;;
  esac
  echo "== $variant"
  # Fresh data for each variant: the flow sends one ask, adds one memory, signs up
  # one account that types an invite code, and writes one story about it.
  ./e2e/scripts/db.sh >/dev/null
  docker exec -i supabase_db_stories_e2e psql -U postgres -q -v ON_ERROR_STOP=1 < supabase/seed.sql >/dev/null
  # Photos on "Fishing at the lake", a face for Grandma, and a story for Home to bring back.
  ./e2e/scripts/add-photos.sh >/dev/null
  ./e2e/scripts/make-older.sh >/dev/null
  # Two invite links on "Fishing at the lake": the links card, and a code to type.
  invite=()
  kvs=$(./e2e/scripts/make-invite.sh)
  while IFS= read -r kv; do invite+=(-e "$kv"); done <<<"$kvs"
  xcrun simctl ui booted appearance "$appearance"
  xcrun simctl ui booted content_size "$size"
  rm -rf "$OUT/$variant" "$OUT/maestro-$variant" && mkdir -p "$OUT/$variant"
  ok=1
  if ! "$MAESTRO" test e2e/flows/screens.yaml \
      -e VARIANT="$variant" -e NEW_EMAIL="priya-$variant-$(date +%s)@e2e.local" "${invite[@]}" \
      --test-output-dir "$OUT/maestro-$variant" >"$OUT/maestro-$variant.log" 2>&1; then
    echo "   flow stopped early; see $OUT/maestro-$variant.log (screens up to that point are kept)"
    status=1
    ok=0
  fi
  # Save with no signal: the same app, with the e2e server's front door stopped.
  if [ "$ok" = 1 ]; then
    docker stop "$GATE" >/dev/null
    if ! "$MAESTRO" test e2e/flows/screens-offline.yaml \
        --test-output-dir "$OUT/maestro-$variant/offline" >>"$OUT/maestro-$variant.log" 2>&1; then
      echo "   54-save-offline, or the words staying in sight after it, failed; see $OUT/maestro-$variant.log"
      status=1
    fi
    docker start "$GATE" >/dev/null
    for _ in $(seq 1 60); do
      [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:55321/auth/v1/health -H "apikey: $KEY" || true)" = 200 ] && break
      sleep 1
    done
    # The signal is back: Save again saves it, once.
    if ! "$MAESTRO" test e2e/flows/screens-back-online.yaml \
        --test-output-dir "$OUT/maestro-$variant/back-online" >>"$OUT/maestro-$variant.log" 2>&1; then
      echo "   saving again once back online failed; see $OUT/maestro-$variant.log"
      status=1
    fi
    saved=$(docker exec supabase_db_stories_e2e psql -U postgres -At -c \
      "select count(*) from app.story_versions where body like 'She taught me to float%'")
    if [ "$saved" != 1 ]; then
      echo "   the story saved again once back online is there $saved times, not once"
      status=1
    fi
  fi
  find "$OUT/maestro-$variant" -name '[0-9][0-9]-*.png' -exec cp {} "$OUT/$variant/" \; 2>/dev/null || true
  echo "   $(ls "$OUT/$variant" | wc -l | tr -d ' ') screens"
done

# Index: file -> who is signed in, route and state.
{
  echo "# Screens evidence pack"
  echo
  echo "Generated $(date '+%Y-%m-%d %H:%M') by e2e/scripts/screens.sh from e2e/flows/screens.yaml (evidence level E1)."
  echo "Fictional data from supabase/seed.sql."
  echo
  echo "| Screen | Signed in as | Route | State |"
  echo "|---|---|---|---|"
  cat <<'TABLE'
| 01-sign-in | nobody | /sign-in | signed out |
| 02-home-sam | Sam (manages Dad) | / | populated |
| 03-story-coowner-sam | Sam | /story/[id] | a story Dad told, Grandma not openable |
| 04-ask | Sam | /ask/[id] | asking about Grandma, nothing chosen yet |
| 05-ask-sent | Sam | /ask/[id] | after sending |
| 58-memory-opened | Sam | /story/[id]/memory | the memory sheet as it opens, before typing |
| 06-memory-composer | Sam | /story/[id]/memory | adding a memory to Saturday mornings (sheet), keyboard up |
| 07-memory-added | Sam | /story/[id] | right after adding the memory |
| 10-home | Alex (owns Dad, Grandma, Uncle Ray) | / | populated, 1 thing waiting, an older story brought back |
| 11-home-scrolled | Alex | / | scrolled once |
| 60-home-photo | Alex | / | the card of a story with two photos |
| 69-older-story | Alex | / | a story from this month in 1998, above the feed |
| 66-week-question | Alex | / | a question for this week, after the older story was put away |
| 12-you-waiting | Alex | /you | Sam's request waiting |
| 13-you-scrolled | Alex | /you | scrolled once |
| 14-people | Alex | /people | populated |
| 40-search-results | Alex | /people | searched "biscuits": story results |
| 15-person … 17-person-scrolled-more | Alex | /person/[id] | Dad's page, top to bottom |
| 57-person-settings | Alex | /person/[id]/settings | Settings for Dad's page |
| 19-book | Alex | /person/[id]/book | Dad's book |
| 20-give | Alex | /person/[id]/give | give Dad his profile |
| 64-person-face | Alex | /person/[id] | Grandma's page, with a photo of her |
| 70-home-quiet | Alex | /person/[id]/settings | Home was just told not to bring up Grandma |
| 65-person-add-face | Alex | /person/[id] | Uncle Ray's page, no photo yet: where the first is added |
| 21-story, 22-story-scrolled | Alex | /story/[id] | Fishing at the lake (2 versions, 2 photos); 22 is the end of the page, only in large-text: elsewhere 61 shows it |
| 61-story-photo | Alex | /story/[id] | further down: the second photo and its words |
| 62-photo-full | Alex | /story/[id]/photo | that photo full screen |
| 55-story-share | Alex | /story/[id]/share | who can see it, from Share |
| 41-invite-links | Alex | /story/[id]/share | further down: two links that still work |
| 56-story-menu | Alex | /story/[id] | the More menu |
| 23-history | Alex | /story/[id]/history | two versions |
| 24-edit | Alex | /story/[id]/edit | editing |
| 63-create-photos | Alex | /story/[id]/edit | further down: the photos and their words, as in a new story |
| 42-story-memory | Alex | /story/[id] | Saturday mornings with Sam's memory under it |
| 43-memory-page | Alex | /story/[id] | the memory's own page ("A memory of …") |
| 25-create | Alex | /create | empty composer |
| 53-person-picker | Alex | /create | "Someone else": who is this story about? |
| 26-create-mention-picker | Alex | /create | typing @Da: names on top of the keyboard |
| 27-create-ready, 28-create-scrolled | Alex | /create | ready to save; further down, no date yet: "Add when it happened" |
| 59-create-date-open | Alex | /create | choosing when it happened, keyboard up |
| 52-draft-list | Alex | /create | a story about Grandma just opened, the other one under "Not finished yet" |
| 51-draft-restored | Alex | /create | the unfinished story opened again |
| 29-person-new | Alex | /person/new | add a person |
| 36-story-just-saved | Alex | /story/[id] | right after posting a story (T1 end) |
| 37-delete-confirm | Alex | /story/[id] | delete confirmation |
| 38-story-deleted | Alex | /story/[id] | deleted story |
| 39-offer-pending | Alex | /person/[id]/settings | offer to the new account pending |
| 68-change-name | Alex | /you | changing one's own name, keyboard up |
| 67-save-copy | Alex | /save-copy | what a copy has in it and what it doesn't, before making one |
| 45-close-account | Alex | /close-account | what stays, what goes, pages that need a home (not confirmed) |
| 30-code | nobody | /sign-in | code sent |
| 31-claim-card | new account | /welcome | "Alex has been keeping stories about Walter Rivera" (then Not me) |
| 31-welcome | new account | /welcome | first sign-in, name field |
| 32-home-empty | Priya (new) | / | empty |
| 33-people-empty | Priya | /people | empty |
| 34-create-empty | Priya | /create | no people yet |
| 35-you-new | Priya | /you | new account |
| 46-invite-code | Priya | /invite/code | "Someone sent me a code" with a code typed |
| 47-invite-code-landed | Priya | /story/[id] | Fishing at the lake, shared with her by the code |
| 48-about-you | Priya | / | "About you": Alex wrote The swim about her |
| 49-keep-off | Priya | /story/[id] | The swim, "On your page" card |
| 50-kept-off | Priya | /story/[id] | after Keep off my page |
| 54-save-offline | Priya | /create | Save with the server unreachable |
TABLE
  echo
  for variant in default large-text dark; do
    [ -d "$OUT/$variant" ] && echo "- $variant: $(ls "$OUT/$variant" | wc -l | tr -d ' ') screens"
  done
} > "$OUT/index.md"
echo "Evidence pack: $OUT/index.md"
exit $status

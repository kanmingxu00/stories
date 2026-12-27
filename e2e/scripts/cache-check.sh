#!/usr/bin/env bash
# Does the app leave sign-ins, stories or photos on the phone (US-PRIVACY-11)?
# Uses the app like a person would (e2e/flows/cache-check*.yaml: sign in, read a
# story with someone else's photo, write one with a photo, make a book, sign out) on the
# booted simulator and the e2e stack, and looks at every file in the app's
# Library/Caches and tmp five times:
#   opened      files an earlier version left were put there first; they must be gone
#   in use      signed in, right after all of it, and after leaving the app and coming back;
#               only the working copies of one's own chosen photos may be there
#   reopened    stopped with a book in the share sheet, and opened again, still signed in
#   signed out  right after choosing one more photo; also: no story, email or
#               sign-in anywhere in the app's own files
#   closed      after the app has been stopped
# Exits 1 if it finds a token, "Bearer", an email address, a story's words, a
# request to the server, or a photo, PDF or web page.
#
#   ./e2e/scripts/cache-check.sh                       in Expo Go, from this folder
#   APP=/path/to/Stories.app ./e2e/scripts/cache-check.sh
#       an installed app built for the simulator against the e2e stack
#       (docs/decisions.md, 2026-12-26). Removed again at the end.
# Resets the e2e database. What it finds is printed with sign-ins cut short.
set -euo pipefail
cd "$(dirname "$0")/../.."
# A Mac that falls asleep mid-run fails the flow for no reason of its own.
caffeinate -i -w $$ &
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk}"
MAESTRO="${MAESTRO:-$HOME/.maestro/bin/maestro}"
[ -x "$MAESTRO" ] || { echo "Maestro not found. Install: curl -Ls https://get.maestro.mobile.dev | bash"; exit 1; }
xcrun simctl list devices booted | grep -q Booted || { echo "Boot a simulator first."; exit 1; }
OUT=e2e/artifacts/cache-check
rm -rf "$OUT" && mkdir -p "$OUT"

./e2e/scripts/db.sh >/dev/null 2>"$OUT/db.log" || { tail -5 "$OUT/db.log"; exit 1; }
docker exec -i supabase_db_stories_e2e psql -U postgres -q -v ON_ERROR_STOP=1 < supabase/seed.sql >/dev/null
KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).PUBLISHABLE_KEY)')

# Alex adds a photo to a story Dad told, so Sam, who the flow signs in as, sees someone else's photo.
KEY="$KEY" node - <<'JS'
const { createClient } = require('@supabase/supabase-js');
const { readFileSync } = require('fs');
const email = 'alex@example.com';
const must = ({ data, error }) => { if (error) throw error; return data; };
(async () => {
  const client = createClient('http://127.0.0.1:55321', process.env.KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  must(await client.auth.signInWithOtp({ email }));
  let code;
  for (let n = 0; n < 40 && !code; n++) {
    const mail = 'http://127.0.0.1:55324/api/v1';
    const { messages } = await (await fetch(`${mail}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (messages?.[0]) code = (await (await fetch(`${mail}/message/${messages[0].ID}`)).json()).Text.match(/\b\d{6}\b/)?.[0];
    if (!code) await new Promise((r) => setTimeout(r, 250));
  }
  must(await client.auth.verifyOtp({ email, token: code, type: 'email' }));
  const api = client.schema('api');
  const id = must(await api.rpc('start_photo', { p_width: 1600, p_height: 1200 }));
  for (const size of ['card', 'full'])
    must(await client.storage.from('photos').upload(`${id}/${size}.jpg`, readFileSync('e2e/fixtures/lake.jpg'), { contentType: 'image/jpeg' }));
  const { items } = must(await api.rpc('list_stories', { p_profile: null, p_with: null, p_sort: 'created', p_dir: 'desc', p_cursor: null, p_limit: 20 }));
  const s = items.find((i) => i.title === 'Saturday mornings in the kitchen');
  must(await api.rpc('edit_story', { p_story: s.id, p_teller: s.tellerProfileId, p_title: s.title, p_body: s.body, p_occurred: s.occurred, p_photos: [{ id, caption: '' }] }));
})().catch((e) => { console.error('cache-check: could not add the photo:', e.message ?? e); process.exit(1); });
JS

METRO_PID=
INSTALLED=
finish() {
  # npx starts Metro as its child; stop both, and nothing else.
  [ -z "$METRO_PID" ] || { pkill -P "$METRO_PID" 2>/dev/null || true; kill "$METRO_PID" 2>/dev/null || true; }
  [ -z "$INSTALLED" ] || xcrun simctl uninstall booted "$INSTALLED" || true
}
trap finish EXIT
if [ -n "${APP:-}" ]; then
  APP_ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Info.plist")
  LINK=
  xcrun simctl install booted "$APP"
  INSTALLED=$APP_ID
else
  APP_ID=host.exp.Exponent
  LINK=exp://127.0.0.1:8082
  EXPO_PUBLIC_E2E_SUPABASE_URL=http://127.0.0.1:55321 \
  EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY="$KEY" \
  CI=1 npx expo start --port 8082 --clear >"$OUT/metro.log" 2>&1 &
  METRO_PID=$!
  for _ in $(seq 1 60); do curl -sf http://127.0.0.1:8082/status >/dev/null 2>&1 && break; sleep 1; done
fi

flow() { # flow <name> [more -e]
  local name=$1; shift
  "$MAESTRO" test "e2e/flows/$name.yaml" -e APP_ID="$APP_ID" -e LINK="$LINK" "$@" \
    --test-output-dir "$OUT/$name" >"$OUT/$name.log" 2>&1 ||
    { echo "The flow $name stopped early, so nothing is proven; see $OUT/$name.log"; exit 1; }
}
home() { xcrun simctl get_app_container booted "$APP_ID" data; }

status=0
look() { # look <when> [everywhere]
  # iOS writes its cache a few seconds after the answer.
  sleep "${SETTLE:-6}"
  HOME_DIR=$(home) APP_ID="$APP_ID" WHEN="$1" EVERYWHERE="${2:-}" node - <<'JS' || status=1
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { HOME_DIR, APP_ID, WHEN, EVERYWHERE } = process.env;

const files = (dir) =>
  !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : e.isFile() ? [path.join(dir, e.name)] : []));
const read = (f) => { try { return fs.readFileSync(f); } catch { return Buffer.alloc(0); } };

// The app's own code, kept while developing: it has these words in it but nobody's data.
const isCode = (f) => f === path.join(HOME_DIR, 'tmp', 'ReactNativeDevBundle.js');
const SIGN_IN = ['Bearer ', 'access_token', 'refresh_token', 'token_hash', /eyJ[\w-]{10,}\.eyJ[\w-]+/];
const PEOPLE = ['sam@example.com', 'alex@example.com'];
// From supabase/seed.sql and e2e/flows/cache-check.yaml. Short, because a long text can be split over a database's pages.
const WORDS = ['brass compass', 'made biscuits', 'Saturday mornings in', 'floated a washtub', 'training wheels', 'go fishing', 'experimental pancakes', 'leftover coffee', 'grew up by the river'];
const REQUESTS = ['/rest/v1/', '/auth/v1/', '/storage/v1/'];
const KINDS = [['a JPEG', 'ffd8ff'], ['a PNG', '89504e47'], ['a PDF', '25504446'], ['a HEIC', '66747970686569']];

function found(f) {
  const bytes = read(f);
  const text = bytes.toString('latin1');
  // iOS stores text with accents as UTF-16.
  const wide = text.replace(/\0/g, '');
  const hits = [];
  for (const p of [...SIGN_IN, ...PEOPLE, ...WORDS, ...REQUESTS, 'PLANTED']) {
    const has = typeof p === 'string' ? text.toLowerCase().includes(p.toLowerCase()) || wide.toLowerCase().includes(p.toLowerCase()) : p.test(text);
    if (has) hits.push(typeof p === 'string' ? p.trim() : 'a JWT');
  }
  for (const [name, magic] of KINDS) if (bytes.subarray(0, 12).toString('hex').includes(magic)) hits.push(name);
  if (/^\s*<(!doctype )?html/i.test(text.slice(0, 200))) hits.push('a web page');
  return hits;
}

console.log(`\n== ${WHEN}`);
const caches = path.join(HOME_DIR, 'Library', 'Caches');
const db = path.join(caches, APP_ID, 'Cache.db');
if (fs.existsSync(db)) {
  // Counted in a copy, so looking changes nothing.
  const copy = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cache-check-'));
  for (const end of ['', '-wal', '-shm']) if (fs.existsSync(db + end)) fs.copyFileSync(db + end, path.join(copy, `Cache.db${end}`));
  try {
    const count = (t) => execFileSync('sqlite3', [path.join(copy, 'Cache.db'), `select count(*) from ${t}`], { encoding: 'utf8' }).trim();
    console.log(`Cache.db: ${['cfurl_cache_response', 'cfurl_cache_blob_data', 'cfurl_cache_receiver_data'].map((t) => `${t} ${count(t)}`).join(', ')}`);
    console.log(execFileSync('sqlite3', [path.join(copy, 'Cache.db'), "select '  ' || substr(request_key, 1, 110) from cfurl_cache_response"], { encoding: 'utf8' }).trimEnd());
  } catch (e) {
    console.log(`Cache.db: ${e.message.split('\n').at(-2) ?? 'unreadable'}`);
  }
  fs.rmSync(copy, { recursive: true });
} else console.log('Cache.db: none');
const big = path.join(caches, APP_ID, 'fsCachedData');
console.log(`fsCachedData: ${fs.existsSync(big) ? `${fs.readdirSync(big).length} files` : 'none'}`);

// The check must be looking at the phone that was used: a sign-in is in the app's own storage while someone is signed in.
const own = files(HOME_DIR);
const kept = own.filter((f) => /RCTAsyncLocalStorage/.test(f));
const session = kept.some((f) => read(f).includes('refresh_token'));
if (['in use', 'reopened'].includes(WHEN) && !session) { console.log('FAIL: nobody is signed in here, so this proves nothing'); process.exit(1); }

// While signed in, copies of one's own chosen photos may stay until the next start or sign-out.
const mayStay = (f) => WHEN === 'in use' && /\/(ImagePicker|ImageManipulator)\/[^/]+$/.test(f);
const looked = (EVERYWHERE ? own : [...files(caches), ...files(path.join(HOME_DIR, 'tmp'))]).filter((f) => !isCode(f) && !mayStay(f));
let bad = 0;
for (const f of looked) {
  const hits = found(f);
  if (!hits.length) continue;
  bad += 1;
  console.log(`FAIL: ${path.relative(HOME_DIR, f)} has ${hits.join(', ')}`);
}
console.log(bad ? `${bad} of ${looked.length} files` : `OK: ${looked.length} files, none with a sign-in, a request, a story or a photo`);
process.exit(bad ? 1 : 0);
JS
}

# The next look proves nothing unless the app really made the file: needs <pattern> <what>.
needs() {
  find "$(home)/Library/Caches" -type f -path "$1" | grep -q . && return
  echo "FAIL: there is no $2 in the app's cache, so what comes next proves nothing"; exit 1
}

SIGNED_OUT="Keep the stories of the people you love."
flow cache-check-open -e CLEAR=true -e EXPECT="$SIGNED_OUT"
# As an earlier version would have left it. The app is closed: it reads these files only when it starts.
xcrun simctl terminate booted "$APP_ID" >/dev/null 2>&1 || true
C="$(home)/Library/Caches"
OWN="$C"
[ "$APP_ID" = host.exp.Exponent ] && OWN=$(find "$C/ExponentExperienceData" -mindepth 2 -maxdepth 2 -type d -name 'stories-*' | head -1)
[ -n "$OWN" ] || { echo "FAIL: Expo Go has no folder for this app"; exit 1; }
# Where each really goes. In Expo Go the printer and the photo picker use the folder all projects share.
for f in "$C/$APP_ID/fsCachedData/PLANTED" "$C/$APP_ID/Cache.db-PLANTED" "$C/Print/book.pdf" "$C/ImagePicker/x.jpg" \
  "$OWN/save-copy/Stories.html" "$OWN/book-photos/1.jpg" "$OWN/ImageManipulator/x.jpg" "$(home)/tmp/CFNetworkDownload_planted.tmp"; do
  mkdir -p "$(dirname "$f")"
  echo 'PLANTED Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJub2JvZHkifQ.' >"$f"
done

flow cache-check-open -e CLEAR=false -e EXPECT="$SIGNED_OUT"
look "opened"
flow cache-check
look "in use"
needs '*/ImagePicker/*' "chosen photo"
flow cache-check-book
needs '*/Print/*.pdf' "book"
xcrun simctl terminate booted "$APP_ID" >/dev/null 2>&1 || true
flow cache-check-open -e CLEAR=false -e EXPECT="Story: .*"
look "reopened"
flow cache-check-write
needs '*/ImagePicker/*' "chosen photo"
flow cache-check-out
look "signed out" everywhere
xcrun simctl terminate booted "$APP_ID" >/dev/null 2>&1 || true
look "closed" everywhere
echo
[ "$status" = 0 ] && echo "PASS: nothing left behind ($APP_ID)" || echo "FAIL: see above ($APP_ID)"
exit $status

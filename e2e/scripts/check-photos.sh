#!/usr/bin/env bash
# After e2e/flows/photos.yaml (flow.sh runs it): what a flow can't see on the
# screen. The composer promises "Where and when they were taken is removed
# first", so every file the phone uploaded is fetched and searched for it:
# e2e/fixtures/lake.jpg went in with a made-up place, camera and comment.
# Also: it is that picture which was saved, and Dad's face is one small file
# (not square when iOS's crop screen is left as it opens: the app draws it round).
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=supabase_db_stories_e2e
sql() { docker exec "$DB" psql -U postgres -At -F ' ' -c "$1"; }

story=$(sql "select p.id, p.width, p.height from app.photos p join app.story_versions v on v.story_id = p.story_id where v.title = 'The boat with one sail'")
face=$(sql "select p.id, p.width, p.height from app.photos p join app.profiles f on f.id = p.profile_id where f.name = 'Walter Rivera'")
[ "${story#* }" = "1600 1200" ] || { echo "The story's photo isn't the lake (1600 x 1200): ${story:-none}"; exit 1; }
[ "${face#* }" = "512 384" ] || { echo "Dad's face isn't the lake made small (512 x 384): ${face:-none}"; exit 1; }

SECRET_KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).SECRET_KEY)')
SECRET_KEY="$SECRET_KEY" STORY="${story%% *}" FACE="${face%% *}" node - <<'JS'
const { createClient } = require('@supabase/supabase-js');
const { readFileSync } = require('fs');
const { SECRET_KEY, STORY, FACE } = process.env;
const bucket = createClient('http://127.0.0.1:55321', SECRET_KEY, { auth: { persistSession: false } }).storage.from('photos');
// What says where, when, by whom or with what. All but "GPS" are in the fixture as plain text.
const TELLS = ['Exif', 'GPS', 'http://ns.adobe.com', 'Photoshop', 'Pretend', 'pretend'];
const found = (bytes) => TELLS.filter((t) => bytes.includes(t));
(async () => {
  if (found(readFileSync('e2e/fixtures/lake.jpg')).length !== TELLS.length) throw new Error('the fixture no longer has what this looks for');
  for (const name of [`${STORY}/card.jpg`, `${STORY}/full.jpg`, `${FACE}/card.jpg`]) {
    const { data, error } = await bucket.download(name);
    if (error) throw new Error(`${name} isn't there: ${error.message}`);
    const bytes = Buffer.from(await data.arrayBuffer());
    if (bytes.readUInt16BE(0) !== 0xffd8) throw new Error(`${name} isn't a JPEG`);
    const left = found(bytes);
    if (left.length) throw new Error(`${name} still has ${left.join(', ')} in it`);
  }
  console.log('Nothing about where or when is left in the 3 uploaded files.');
})().catch((e) => { console.error('check-photos:', e.message); process.exit(1); });
JS

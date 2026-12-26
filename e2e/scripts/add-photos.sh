#!/usr/bin/env bash
# Photos for the evidence pack (e2e/flows/screens.yaml), which never opens the
# iOS picker: two on "Fishing at the lake", each with its words, and a face for
# Grandma. The pictures are the drawn ones in e2e/fixtures/, never of anyone.
# Uploads the files with the e2e stack's own secret key and writes the rows with
# psql, as api.start_photo, api.edit_story and api.set_face would leave them, but
# on the version that is there: the story still has its two versions.
# Run after supabase/seed.sql has been loaded into the e2e database.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="${DB:-supabase_db_stories_e2e}"

SECRET_KEY=$(npx supabase status --workdir e2e -o json 2>/dev/null | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).SECRET_KEY)')
IDS=$(SECRET_KEY="$SECRET_KEY" node - <<'JS'
const { createClient } = require('@supabase/supabase-js');
const { randomUUID } = require('crypto');
const { readFileSync } = require('fs');
const bucket = createClient('http://127.0.0.1:55321', process.env.SECRET_KEY, { auth: { persistSession: false } }).storage.from('photos');
(async () => {
  const ids = [];
  for (const [file, sizes] of [['lake', ['card', 'full']], ['porch', ['card', 'full']], ['face', ['card']]]) {
    const id = randomUUID();
    for (const size of sizes) {
      const { error } = await bucket.upload(`${id}/${size}.jpg`, readFileSync(`e2e/fixtures/${file}.jpg`), { contentType: 'image/jpeg' });
      if (error) throw error;
    }
    ids.push(id);
  }
  console.log(ids.join(' '));
})().catch((e) => { console.error('add-photos: could not upload:', e.message ?? e); process.exit(1); });
JS
)
read -r LAKE PORCH FACE <<<"$IDS"

docker exec -i "$DB" psql -U postgres -q -v ON_ERROR_STOP=1 -v lake="$LAKE" -v porch="$PORCH" -v face="$FACE" >/dev/null <<'SQL'
begin;
-- \gset stops the script when the seed isn't there.
select s.id as story, (app.latest_content(s.id)).id as version
from app.stories s
where not s.is_deleted and not s.is_memory and (app.latest_content(s.id)).title = 'Fishing at the lake' \gset
select id as grandma from app.profiles where name = 'June Rivera' \gset
insert into app.photos (id, story_id, width, height) values
  (:'lake', :'story', 1600, 1200),
  (:'porch', :'story', 1200, 1600);
insert into app.story_version_photos (version_id, position, photo_id, caption) values
  (:'version', 1, :'lake', 'The lake at sunrise, before anyone else was up'),
  (:'version', 2, :'porch', 'Back on the porch by noon, with nothing to clean');
insert into app.photos (id, profile_id, width, height) values (:'face', :'grandma', 1024, 1024);
select app.disown_photo_files(array[:'lake', :'porch', :'face']::uuid[]);
commit;
SQL
echo "Two photos on \"Fishing at the lake\" and a face for Grandma."

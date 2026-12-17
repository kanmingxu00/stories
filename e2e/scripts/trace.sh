#!/usr/bin/env bash
# Traceability between the story catalogue, the tests and tests/e2e/coverage.md.
#
#   ./e2e/scripts/trace.sh            check; exit 1 on any problem
#   ./e2e/scripts/trace.sh --write    regenerate tests/e2e/coverage.md from the
#                                     test names, then check
#
# Reads only files (no database). Every it()/it.todo() in tests/e2e/*.e2e.ts
# must start with one or more catalogue IDs ("US-AREA-NN: …", or
# "US-A-01 / US-B-02 (tag): …"). Reports:
#   UNNAMED          an it()/it.todo() title that does not start with a US-ID
#   ORPHAN           an ID in a test, a pgTAP file or a Maestro flow that has no
#                    "#### US-…" heading in docs/user-stories.md
#   NOT-IN-COVERAGE  an ID named by a test in tests/e2e or a pgTAP file with no
#                    coverage.md row (pgTAP-only IDs get a row in a second table)
#   COVERAGE-ONLY    a coverage.md row whose ID no test names
#   TOTALS           coverage.md's per-file or total real/todo counts differ
#                    from the it()/it.todo() counts in the files
# The same counts are what `npm run test:e2e` reports as passed and todo.
set -euo pipefail
cd "$(dirname "$0")/../.."
exec node - "$@" <<'JS'
const fs = require('fs');
const path = require('path');

const write = process.argv.includes('--write');
const ID = /US-[A-Z0-9]+-[0-9]+/g;
const COVERAGE = 'tests/e2e/coverage.md';
// Files in the order the table has always listed them; new files go last.
const ORDER = ['auth', 'profiles', 'composing', 'timelines', 'history', 'deletion', 'access', 'handover', 'memories', 'isolation', 'sharing'];

const ls = (dir, re) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)) : []);
const rank = (f) => {
  const i = ORDER.indexOf(path.basename(f).replace('.e2e.ts', ''));
  return i === -1 ? ORDER.length : i;
};
const testFiles = ls('tests/e2e', /\.e2e\.ts$/).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

// --- the catalogue ------------------------------------------------------------
const catalogue = new Set();
for (const line of fs.readFileSync('docs/user-stories.md', 'utf8').split('\n')) {
  const m = /^#### (US-[A-Z0-9]+-[0-9]+)/.exec(line);
  if (m) catalogue.add(m[1]);
}

// --- tests in tests/e2e: one entry per it()/it.todo() ----------------------------
// The title is the first string literal after it( / it.todo(, on the same line
// or the next (a long title may be wrapped by the formatter).
const problems = [];
const tests = [];
for (const file of testFiles) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const call = /^\s*it(\.todo)?\(\s*(.*)$/.exec(line);
    if (!call) return;
    const rest = call[2] || (lines[i + 1] || '').trim();
    const lit = /^(['"`])((?:\\.|(?!\1).)*)\1/.exec(rest);
    const title = lit ? lit[2].replace(/\\(.)/g, '$1') : '';
    const where = `${file}:${i + 1}`;
    const head = /^((?:US-[A-Z0-9]+-[0-9]+)(?:\s*\/\s*US-[A-Z0-9]+-[0-9]+)*)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/.exec(title);
    if (!head) {
      problems.push(`UNNAMED  ${where}  ${title || '(title not on this or the next line)'}`);
      return;
    }
    const ids = head[1].match(ID);
    let tag = head[2] || '';
    let behaviour = head[3];
    let was = '';
    const wasM = /\s*\(was ([^)]+)\)\s*$/.exec(behaviour);
    if (wasM) {
      was = wasM[1];
      behaviour = behaviour.slice(0, wasM.index);
    }
    const isGap = /^gap/.test(tag);
    if (!was && tag && !isGap) was = tag;
    tests.push({ file: path.basename(file), where, todo: !!call[1], ids, behaviour, was, gapNote: isGap ? tag : '' });
  });
}

// --- other places that name IDs: pgTAP, integration tests, Maestro flows ---------
const otherRefs = [];
const sqlRefs = new Map(); // ID -> pgTAP files that name it
for (const f of ls('supabase/tests/database', /\.sql$/)) {
  for (const id of fs.readFileSync(f, 'utf8').match(ID) || []) {
    if (!sqlRefs.has(id)) sqlRefs.set(id, new Set());
    sqlRefs.get(id).add(path.basename(f));
  }
}
for (const f of [
  ...ls('supabase/tests/database', /\.sql$/),
  ...ls('tests/integration', /\.ts$/),
  ...ls('e2e/flows', /\.yaml$/),
  ...ls('e2e/flows/common', /\.yaml$/),
]) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const id of line.match(ID) || []) otherRefs.push({ id, where: `${f}:${i + 1}` });
  });
}

// --- write coverage.md ----------------------------------------------------------
const perFile = new Map();
for (const f of testFiles) perFile.set(path.basename(f), { real: 0, todo: 0, areas: new Set() });
for (const t of tests) {
  const c = perFile.get(t.file);
  c[t.todo ? 'todo' : 'real'] += 1;
  for (const id of t.ids) c.areas.add(id.split('-')[1]);
}
const totals = [...perFile.values()].reduce((a, c) => ({ real: a.real + c.real, todo: a.todo + c.todo }), { real: 0, todo: 0 });

if (write) {
  const old = fs.readFileSync(COVERAGE, 'utf8');
  const intro = old.slice(0, old.indexOf('\n| File |') + 1);
  const cell = (s) => s.replace(/\|/g, '\\|');
  const out = [intro.trimEnd(), '', '| File | Catalogue areas | Real | Todo |', '|---|---|---|---|'];
  for (const [file, c] of perFile) out.push(`| \`${file}\` | ${[...c.areas].sort().join(', ')} | ${c.real} | ${c.todo} |`);
  out.push(`| **Total** | | **${totals.real}** | **${totals.todo}** |`, '', '| ID | Behaviour | File | Status | Was |', '|---|---|---|---|---|');
  for (const t of tests) {
    const status = t.todo ? `todo — ${t.gapNote || 'gap'}` : 'real';
    t.ids.forEach((id, n) => {
      const also = t.ids.filter((_, k) => k !== n);
      const behaviour = also.length ? `${t.behaviour} (with ${also.join(', ')})` : t.behaviour;
      out.push(`| ${id} | ${cell(behaviour)} | \`${t.file}\` | ${status} | ${t.was ? cell(t.was.replace(/^US-/, '')) : '—'} |`);
    });
  }
  const sqlOnly = [...sqlRefs.keys()].filter((id) => !tests.some((t) => t.ids.includes(id))).sort();
  if (sqlOnly.length) {
    out.push('', 'Stories checked only by the database tests (`supabase/tests/database`, `npm run test:db`), not by a test in this folder:', '');
    out.push('| ID | Behaviour | File | Status | Was |', '|---|---|---|---|---|');
    for (const id of sqlOnly) out.push(`| ${id} | the rule as the database enforces it | ${[...sqlRefs.get(id)].sort().map((f) => `\`${f}\``).join(', ')} | pgTAP | — |`);
  }
  fs.writeFileSync(COVERAGE, `${out.join('\n')}\n`);
  console.log(`wrote ${COVERAGE}: ${tests.length} tests, ${totals.real} real, ${totals.todo} todo`);
}

// --- check ------------------------------------------------------------------------
const cov = fs.readFileSync(COVERAGE, 'utf8').split('\n');
const covIds = new Set();
const covFiles = new Map();
let covTotal = null;
for (const line of cov) {
  let m = /^\| (US-[A-Z0-9]+-[0-9]+) \|/.exec(line);
  if (m) covIds.add(m[1]);
  m = /^\| `([^`]+\.e2e\.ts)` \|[^|]*\| (\d+) \| (\d+) \|/.exec(line);
  if (m) covFiles.set(m[1], { real: +m[2], todo: +m[3] });
  m = /^\| \*\*Total\*\* \|[^|]*\| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \|/.exec(line);
  if (m) covTotal = { real: +m[1], todo: +m[2] };
}

const e2eIds = new Set(tests.flatMap((t) => t.ids));
const testIds = new Set([...e2eIds, ...sqlRefs.keys()]);
const firstWhere = (id) => (tests.find((t) => t.ids.includes(id)) || {}).where || (otherRefs.find((r) => r.id === id) || {}).where;
for (const id of [...new Set([...testIds, ...otherRefs.map((r) => r.id)])].sort()) {
  if (!catalogue.has(id)) problems.push(`ORPHAN  ${id}  ${firstWhere(id)} (no "#### ${id}" in docs/user-stories.md)`);
}
for (const id of [...testIds].sort()) if (!covIds.has(id)) problems.push(`NOT-IN-COVERAGE  ${id}  ${firstWhere(id)}`);
for (const id of [...covIds].sort()) if (!testIds.has(id)) problems.push(`COVERAGE-ONLY  ${id}  (row in ${COVERAGE}, no test names it)`);
for (const [file, c] of perFile) {
  const said = covFiles.get(file);
  if (!said) problems.push(`TOTALS  ${file} is not in the ${COVERAGE} table (real ${c.real}, todo ${c.todo})`);
  else if (said.real !== c.real || said.todo !== c.todo)
    problems.push(`TOTALS  ${file}: coverage.md says ${said.real} real / ${said.todo} todo, the file has ${c.real} / ${c.todo}`);
}
for (const file of covFiles.keys()) if (!perFile.has(file)) problems.push(`TOTALS  ${file} is in ${COVERAGE} but not in tests/e2e`);
if (!covTotal || covTotal.real !== totals.real || covTotal.todo !== totals.todo)
  problems.push(`TOTALS  coverage.md total ${covTotal ? `${covTotal.real} / ${covTotal.todo}` : 'missing'}, the files have ${totals.real} real / ${totals.todo} todo`);

console.log(`catalogue IDs: ${catalogue.size}`);
console.log(`tests/e2e: ${tests.length} tests (${totals.real} real, ${totals.todo} todo) naming ${e2eIds.size} IDs; pgTAP names ${sqlRefs.size}`);
console.log(`coverage.md: ${covIds.size} IDs; other references (pgTAP, integration, flows): ${otherRefs.length}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  console.log(`\nFix the test name or the catalogue, then run ${process.argv.includes('--write') ? 'this again' : './e2e/scripts/trace.sh --write'}.`);
  process.exit(1);
}
console.log('OK: 0 UNNAMED, 0 ORPHAN, 0 NOT-IN-COVERAGE, 0 COVERAGE-ONLY, totals match');
JS

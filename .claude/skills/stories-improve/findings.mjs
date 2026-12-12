#!/usr/bin/env node
// stories-improve helper: validate audit findings (O3) and compute priority (O5).
// Usage:
//   node .claude/skills/stories-improve/findings.mjs validate <report.md|findings.json>... --out kept.json [--dropped dropped.json]
//   node .claude/skills/stories-improve/findings.mjs verdicts <merged.json> <verifier.json>... [--out merged.json]
//   node .claude/skills/stories-improve/findings.mjs score <merged.json> [--out priority.json]
// Cited files (path:line, screenshots) are resolved from the repo root wherever you run it.
// Reads only; writes only the --out/--dropped files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve the caller's paths first, then work from the repo root (three levels up).
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CWD = process.cwd();
const abs = (p) => (p ? path.resolve(CWD, p) : p);

const PREFIX = {
  'audit-functionality': 'FN-', 'audit-fewest-taps': 'TAP-', 'audit-visual-clarity': 'VC-',
  'audit-enjoyability': 'JOY-', 'audit-activation-loop': 'ACT-',
};
const WEIGHT = { D1: 14, D2: 12, D3: 16, D4: 10, D5: 10, D6: 12, D7: 6, D8: 6, D9: 8, D10: 6 };
const GATE_DIM = { G1: 'D4', G2: 'D9', G3: 'D6', G4: 'D7' };
const GATE_ORDER = { G1: 0, G4: 1, G2: 2, G3: 3 };
const SIZE = { S: 1, M: 2, L: 4 };

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > 0 ? abs(process.argv[i + 1]) : undefined;
}
function positional() {
  const out = [];
  for (let i = 3; i < process.argv.length; i++) {
    if (process.argv[i].startsWith('--')) { i++; continue; }
    out.push(abs(process.argv[i]));
  }
  return out;
}

// Pull every fenced ```json block that is an array of finding-like objects.
function extract(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.json')) return JSON.parse(text).map((f) => ({ ...f, _report: f._report || file }));
  const found = [];
  for (const m of text.matchAll(/```json\s*\n([\s\S]*?)```/g)) {
    let v;
    try { v = JSON.parse(m[1]); } catch (e) { console.error(`${file}: unparseable json block: ${e.message}`); continue; }
    if (Array.isArray(v) && v.every((f) => f && typeof f === 'object' && 'id' in f && 'skill' in f)) {
      found.push(...v.map((f) => ({ ...f, _report: file })));
    }
  }
  return found;
}

function splitRef(ref) {
  const m = /^(.+?):(\d+)(?:-(\d+))?$/.exec(ref || '');
  return m ? { file: m[1], line: Number(m[2]), end: m[3] ? Number(m[3]) : Number(m[2]) } : null;
}

function check(f) {
  const why = [];
  const pre = PREFIX[f.skill];
  if (!pre) why.push(`unknown skill "${f.skill}"`);
  else if (!String(f.id).startsWith(pre) && !f.extra?.filed_by) why.push(`id ${f.id} lacks prefix ${pre}`);
  if (![0, 1, 2, 3, 4].includes(f.severity)) why.push(`severity ${f.severity} not 0-4`);
  const files = Array.isArray(f.files) ? f.files : [];
  const refs = files.map(splitRef);
  if (!files.length || refs.some((r) => !r)) why.push('files must be non-empty path:line entries');
  for (const r of refs.filter(Boolean)) {
    if (!fs.existsSync(r.file)) { why.push(`missing file ${r.file}`); continue; }
    const n = fs.readFileSync(r.file, 'utf8').split('\n').length;
    if (r.line < 1 || r.end > n) why.push(`${r.file}:${r.line} beyond ${n} lines`);
  }
  const ev = f.evidence || {};
  if (['E2', 'E3'].includes(ev.level)) why.push(`claims ${ev.level}`);
  if (!['E0', 'E1'].includes(ev.level)) why.push(`evidence.level "${ev.level}" not E0/E1`);
  const shots = (ev.screenshots || []).filter(Boolean);
  if (!shots.length && !ev.command) why.push('needs a screenshot or a command');
  for (const s of shots) {
    const p = s.split('#')[0];
    if (!fs.existsSync(p)) why.push(`screenshot not found ${p}`);
  }
  if (ev.quoted_text) {
    const hit = refs.filter(Boolean).some((r) => fs.existsSync(r.file) && fs.readFileSync(r.file, 'utf8').includes(ev.quoted_text));
    if (!hit) why.push('quoted_text not found (grep -F) in any cited file');
  }
  const v = f.verify || {};
  for (const k of ['method', 'how', 'confirms_if', 'fixed_if']) if (!v[k]) why.push(`verify.${k} missing`);
  if (!f.observed || !f.expected || !f.fix) why.push('observed/expected/fix missing');
  if (!SIZE[f.fix_size]) why.push(`fix_size "${f.fix_size}" not S/M/L`);
  return why;
}

function gateOf(f) {
  const m = /^G([1-4])/.exec(f.gate_or_dimension || '');
  return m ? `G${m[1]}` : null;
}
function weightOf(f) {
  if (f.extra?.class === 'TEST-ARTIFACT') return 2;
  const d = /^D(\d+)/.exec(f.gate_or_dimension || '');
  if (d) return WEIGHT[`D${d[1]}`] ?? 0;
  const g = gateOf(f);
  return g ? WEIGHT[GATE_DIM[g]] : 0;
}
function reachOf(f) {
  const routes = new Set([].concat(f.route || [], f.extra?.routes || []));
  return (f.scenario || []).length + routes.size + (f.extra?.call_sites || []).length;
}
function needsDecision(f) {
  return f.extra?.privacy_impact === 'needs-decision' || f.extra?.class === 'SPEC-QUESTION' || f.extra?.owner_decision === true;
}

const cmd = process.argv[2];
const inputs = positional();
process.chdir(ROOT);
if (cmd === 'validate') {
  const kept = []; const dropped = []; const seen = new Set();
  for (const file of inputs) {
    for (const f of extract(file)) {
      const why = check(f);
      if (seen.has(f.id)) why.push(`duplicate id ${f.id}`);
      seen.add(f.id);
      (why.length ? dropped : kept).push(why.length ? { id: f.id, report: f._report, reasons: why } : f);
    }
  }
  const out = arg('--out'); const dout = arg('--dropped');
  if (out) fs.writeFileSync(out, JSON.stringify(kept, null, 2));
  if (dout) fs.writeFileSync(dout, JSON.stringify(dropped, null, 2));
  const by = {};
  for (const f of kept) by[f.skill] = (by[f.skill] || 0) + 1;
  console.log(JSON.stringify({ kept: kept.length, dropped: dropped.length, kept_by_skill: by }, null, 2));
  for (const d of dropped) console.log(`DROP ${d.id} (${path.basename(d.report)}): ${d.reasons.join('; ')}`);
} else if (cmd === 'verdicts') {
  // Apply verifier output ([{id, verdict, severity, severity_reason, counter_evidence, ...}]) to merged findings.
  const [mergedFile, ...vfiles] = inputs;
  const all = JSON.parse(fs.readFileSync(mergedFile, 'utf8'));
  const byId = new Map(all.map((f) => [f.id, f]));
  const OK = ['CONFIRMED', 'REFUTED', 'PLAUSIBLE', 'RESOLVED', 'NOT-RESOLVED'];
  let bad = 0;
  for (const vf of vfiles) {
    for (const v of JSON.parse(fs.readFileSync(vf, 'utf8'))) {
      const f = byId.get(v.id);
      const verdict = String(v.verdict || '').toUpperCase();
      if (!f || !OK.includes(verdict)) { console.log(`SKIP ${v.id}: ${!f ? 'unknown id' : `verdict "${v.verdict}"`}`); bad++; continue; }
      if (['RESOLVED', 'NOT-RESOLVED'].includes(verdict)) { f.resolution = verdict; f.resolution_evidence = v.evidence; continue; }
      if (verdict === 'REFUTED' && !v.counter_evidence) { console.log(`SKIP ${v.id}: REFUTED without counter_evidence`); bad++; continue; }
      if ([0, 1, 2, 3, 4].includes(v.severity) && v.severity !== f.severity) {
        if (Math.abs(v.severity - f.severity) > 1) { console.log(`SKIP ${v.id}: severity moved more than one level`); bad++; continue; }
        f.severity_before_verify = f.severity; f.severity = v.severity; f.severity_reason = v.severity_reason;
      }
      f.verdict = verdict;
      f.verifications = [...(f.verifications || []), v];
    }
  }
  fs.writeFileSync(arg('--out') || mergedFile, JSON.stringify(all, null, 2));
  const count = {};
  for (const f of all) count[f.verdict || 'UNVERIFIED'] = (count[f.verdict || 'UNVERIFIED'] || 0) + 1;
  console.log(JSON.stringify({ verdicts: count, skipped: bad }));
} else if (cmd === 'score') {
  const all = JSON.parse(fs.readFileSync(inputs[0], 'utf8'));
  const confirmed = all.filter((f) => (f.verdict || '').toUpperCase() === 'CONFIRMED');
  // Owner decisions: CONFIRMED or PLAUSIBLE. A verifier may still answer PLAUSIBLE for a defect whose
  // fix needs a decision; it must not vanish into the E2 list.
  const decisions = all.filter((f) => ['CONFIRMED', 'PLAUSIBLE'].includes((f.verdict || '').toUpperCase()) && needsDecision(f));
  const fixable = confirmed.filter((f) => !needsDecision(f)).map((f) => {
    const g = gateOf(f); const gateFail = g && f.severity === 4;
    const weight = weightOf(f); const reach = reachOf(f); const size = SIZE[f.fix_size] || 4;
    const score = Math.round(((f.severity * weight * (1 + reach / 5)) / size) * 10) / 10;
    return { id: f.id, severity: f.severity, gate_or_dimension: f.gate_or_dimension, gate_fail: !!gateFail,
      weight, reach, size: f.fix_size, score, also_seen_by: f.extra?.also_seen_by || [] , _g: gateFail ? GATE_ORDER[g] : 9 };
  });
  fixable.sort((a, b) => a._g - b._g || b.score - a.score || b.reach - a.reach || SIZE[a.size] - SIZE[b.size]);
  const result = {
    priority: fixable.map(({ _g, ...r }, i) => ({ rank: i + 1, ...r })),
    owner_decisions: decisions.map((f) => ({ id: f.id, severity: f.severity, verdict: f.verdict, why: f.extra?.class === 'SPEC-QUESTION' ? 'SPEC-QUESTION' : 'privacy_impact needs-decision / owner_decision' })),
    not_fixed: all.filter((f) => (f.verdict || '').toUpperCase() !== 'CONFIRMED' && !decisions.includes(f)).map((f) => ({ id: f.id, verdict: f.verdict || 'UNVERIFIED' })),
  };
  const out = arg('--out');
  if (out) fs.writeFileSync(out, JSON.stringify(result, null, 2));
  for (const r of result.priority) console.log(`${String(r.rank).padStart(2)} ${r.id.padEnd(8)} sev${r.severity} ${String(r.gate_or_dimension).padEnd(6)} w${r.weight} reach${r.reach} ${r.size} score=${r.score}${r.gate_fail ? ' GATE' : ''}`);
  console.log(`owner decisions: ${result.owner_decisions.length}, not CONFIRMED: ${result.not_fixed.length}`);
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 8).join('\n'));
  process.exit(cmd === '--help' ? 0 : 1);
}

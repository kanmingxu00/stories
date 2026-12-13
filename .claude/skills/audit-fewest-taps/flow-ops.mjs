#!/usr/bin/env node
// List every step of a Maestro flow segment as a KLM operator, expanding
// runFlow sub-files. Output is the FLOW-OBSERVED path (step 2 of SKILL.md);
// the auditor still normalises it into a human path by hand (step 3).
//
// Usage: node .claude/skills/audit-fewest-taps/flow-ops.mjs <flow.yaml> [startLine] [endLine]
// Example: node .claude/skills/audit-fewest-taps/flow-ops.mjs e2e/flows/main.yaml 54 80
//
// Columns: where | depth | command | detail | op | n | class
//   op:    T tap, B back tap, K keystrokes, S scroll, H keyboard dismiss, - none
//   class: person   = an action a person would also take
//          harness  = test-only (openLink, runScript, conditional re-tap, optional tap, waits)
//          review   = the auditor must decide (eraseText, emails, Enter, swipes, loops)
// Line-based on purpose: the flows in this repo are regular and line numbers
// are what findings cite. Read-only; writes nothing.
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const EMAIL_K = 22; // 'sam.rivera@example.com', fixed by SKILL.md step 5
const NOT_COUNTED = new Set([
  'extendedWaitUntil', 'assertVisible', 'assertNotVisible', 'takeScreenshot', 'waitForAnimationToEnd',
  'startRecording', 'stopRecording', 'launchApp', 'assertTrue', 'evalScript',
]);
const rows = [];
const indentOf = (s) => s.match(/^ */)[0].length;
const isCmd = (s) => /^\s*- [A-Za-z]/.test(s);
const blank = (s) => !s.trim() || /^\s*#/.test(s);

function blockEnd(lines, i, ind) {
  let j = i + 1;
  while (j < lines.length && (blank(lines[j]) || indentOf(lines[j]) > ind)) j++;
  return j;
}
function prop(lines, from, to, key) {
  for (let k = from; k < to; k++) {
    const m = lines[k].match(new RegExp(`^\\s*${key}:\\s*(.*)$`));
    if (m) return m[1].replace(/^["']|["']$/g, '');
  }
  return null;
}
function subst(s, env) {
  return s.replace(/\$\{(\w+)\}/g, (all, k) => (k in env ? env[k] : all));
}

function walk(file, start, end, depth, env, ctx) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const where = (i) => `${relative(process.cwd(), file)}:${i + 1}`;
  let i = Math.max(0, (start ?? 1) - 1);
  const stop = Math.min(lines.length, end ?? lines.length);
  // Only commands at the shallowest command indent in range are top-level here.
  let level = null;
  while (i < stop) {
    const line = lines[i];
    if (!isCmd(line) || (level !== null && indentOf(line) > level)) { i++; continue; }
    if (level === null) level = indentOf(line);
    const ind = indentOf(line);
    const m = line.match(/^\s*- (\w+)(?::\s*(.*))?$/);
    const cmd = m[1];
    const inline = (m[2] ?? '').replace(/^["']|["']$/g, '');
    const j = blockEnd(lines, i, ind);
    const add = (detail, op, n, cls) => rows.push({ where: where(i), depth, cmd, detail, op, n, cls: ctx ?? cls });
    const optional = prop(lines, i + 1, j, 'optional') === 'true';

    if (cmd === 'tapOn') {
      const point = prop(lines, i + 1, j, 'point');
      const target = inline || prop(lines, i + 1, j, 'id') || prop(lines, i + 1, j, 'text') || point || '?';
      if (point === '9%,9%') add('back arrow', 'B', 1, 'person');
      else add(subst(target, env), 'T', 1, optional ? 'harness' : 'person');
    } else if (cmd === 'inputText') {
      const raw = inline;
      const val = subst(raw, env);
      if (/\$\{output\.code\}/.test(raw)) add('code from runScript -> count 1 T (iOS code suggestion)', 'K', 6, 'harness');
      // Any email (env-substituted or not) counts as the fixed 22 K so flows compare.
      else if (/\$\{\w*EMAIL\w*\}/.test(raw) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) add(`${raw} (${val}) -> ${EMAIL_K} K fixed email length`, 'K', EMAIL_K, 'review');
      else add(JSON.stringify(val), 'K', val.length, /\$\{/.test(val) ? 'review' : 'person');
    } else if (cmd === 'eraseText') {
      add(`erase ${inline || '?'}`, 'K', Number(inline) || 0, 'review');
    } else if (cmd === 'pressKey') {
      if (/enter/i.test(inline)) add('Enter (keyboard dismiss = H; if the field has onSubmitEditing it is a submit = T, see checklist B)', 'H', 1, 'review');
      else add(inline, 'K', 1, 'person');
    } else if (cmd === 'hideKeyboard') {
      add('keyboard dismiss', 'H', 1, 'person');
    } else if (cmd === 'swipe') {
      const from = prop(lines, i + 1, j, 'start') || '';
      const to = prop(lines, i + 1, j, 'end') || prop(lines, i + 1, j, 'direction') || '';
      add(`${from} -> ${to} (top-to-bottom = sheet dismiss, count as a back; else S)`, 'S', 1, 'review');
    } else if (cmd === 'scroll' || cmd === 'scrollUntilVisible') {
      const el = prop(lines, i + 1, j, 'id') || prop(lines, i + 1, j, 'element') || '';
      const dir = prop(lines, i + 1, j, 'direction') || '';
      add(`${el} ${dir}`.trim() + (cmd === 'scrollUntilVisible' ? ' (>=1 S; recount from PNGs)' : ''), 'S', 1, 'person');
    } else if (cmd === 'openLink') {
      add(`${subst(inline, env)} -> replace with the real tab/row tap`, '-', 0, 'harness');
    } else if (cmd === 'runScript') {
      add(prop(lines, i + 1, j, 'file') || inline, '-', 0, 'harness');
    } else if (cmd === 'repeat') {
      add('loop: back taps until tab bar shows; count backs from the screen stack', '-', 0, 'review');
      const c = lines.slice(i + 1, j).findIndex((l) => /^\s*commands:/.test(l));
      if (c >= 0) walk(file, i + 2 + c + 1, j, depth + 1, env, 'review');
    } else if (cmd === 'runFlow') {
      const sub = inline && !inline.includes(':') && inline !== '' ? inline : prop(lines, i + 1, j, 'file');
      if (sub) {
        const subEnv = { ...env };
        for (let k = i + 1; k < j; k++) {
          const e = lines[k].match(/^\s+([A-Z_][A-Z0-9_]*):\s*(.*)$/);
          if (e) subEnv[e[1]] = subst(e[2].replace(/^["']|["']$/g, ''), env);
        }
        add(sub, '-', 0, 'person');
        walk(join(dirname(file), sub), 1, undefined, depth + 1, subEnv, ctx);
      } else {
        // Inline conditional block, e.g. focus.yaml's re-tap when the first tap was swallowed.
        add('conditional block (when:) -> harness', '-', 0, 'harness');
        const c = lines.slice(i + 1, j).findIndex((l) => /^\s*commands:/.test(l));
        if (c >= 0) walk(file, i + 2 + c + 1, j, depth + 1, env, 'harness');
      }
    } else if (NOT_COUNTED.has(cmd)) {
      add('', '-', 0, 'harness');
    } else {
      add(inline, '?', 0, 'review');
    }
    i = j;
  }
}

const [file, s, e] = process.argv.slice(2);
if (!file) {
  console.error('usage: node flow-ops.mjs <flow.yaml> [startLine] [endLine]');
  process.exit(2);
}
walk(file, s ? Number(s) : 1, e ? Number(e) : undefined, 0, {}, null);
console.log(['where', 'depth', 'command', 'detail', 'op', 'n', 'class'].join('\t'));
for (const r of rows) console.log([r.where, r.depth, r.cmd, r.detail, r.op, r.n, r.cls].join('\t'));
const tally = (pred) => {
  const t = {};
  for (const r of rows.filter(pred)) if (r.op !== '-' && r.op !== '?') t[r.op] = (t[r.op] ?? 0) + r.n;
  return Object.entries(t).map(([k, v]) => `${v}${k}`).join(' ') || '0';
};
console.log(`\nflow-observed (all counted ops):   ${tally(() => true)}`);
console.log(`excluding harness rows:            ${tally((r) => r.cls !== 'harness')}`);
console.log(`review rows (decide by hand):      ${rows.filter((r) => r.cls === 'review').length}`);

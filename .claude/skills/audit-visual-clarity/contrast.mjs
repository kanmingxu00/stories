#!/usr/bin/env node
// WCAG 2.x contrast table for the Stories palettes, parsed from src/ui/theme.ts.
// Usage: node .claude/skills/audit-visual-clarity/contrast.mjs [path/to/theme.ts]
// Paths default to the repo root (three levels up from this file), so it runs from any cwd.
// Output: a markdown table per scheme, plus the printed book's CSS colours (src/domain/book.ts)
// against a white page. E0 evidence. Read-only.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'src/ui/theme.ts');
const src = readFileSync(file, 'utf8');

function palette(name) {
  const m = src.match(new RegExp(`const ${name}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\};`));
  if (!m) throw new Error(`palette "${name}" not found in ${file}`);
  const out = {};
  for (const [, k, v] of m[1].matchAll(/(\w+):\s*'(#[0-9A-Fa-f]{6})'/g)) out[k] = v;
  return out;
}

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// Composite fg at alpha over bg (for the 0.45 disabled opacity, logged only).
const over = (fg, bg, a) =>
  '#' + [1, 3, 5].map((i) => {
    const f = parseInt(fg.slice(i, i + 2), 16), b = parseInt(bg.slice(i, i + 2), 16);
    return Math.round(f * a + b * (1 - a)).toString(16).padStart(2, '0');
  }).join('');

// [foreground, background, threshold, kind]
const text = ['text', 'textMuted', 'accent', 'mention', 'danger', 'success'];
const grounds = ['background', 'surface', 'surfaceSunken', 'accentSoft', 'dangerSoft'];
const pairs = [];
for (const f of text) for (const g of grounds) pairs.push([f, g, 4.5, 'text (3.0 if >=18pt or bold)']);
pairs.push(['accentText', 'accent', 4.5, 'text on filled primary']);
pairs.push(['accentText', 'danger', 4.5, 'text on filled danger (if used)']);
for (const g of ['surface', 'background', 'surfaceSunken']) pairs.push(['border', g, 3.0, 'boundary (WCAG 1.4.11, if only cue)']);
pairs.push(['surface', 'background', 3.0, 'card edge vs page (if only cue)']);
pairs.push(['accentSoft', 'surface', 3.0, 'chip fill vs card (if only cue)']);
pairs.push(['accent', 'accentSoft', 3.0, 'selected vs unselected chip fill']);
pairs.push(['surface', 'surfaceSunken', 3.0, 'selected segment vs Segmented track (if only cue)']);

for (const scheme of ['light', 'dark']) {
  const p = palette(scheme);
  console.log(`\n### ${scheme}\n\n| fg | bg | fg hex | bg hex | ratio | threshold | kind | result |\n|---|---|---|---|---|---|---|---|`);
  for (const [f, g, th, kind] of pairs) {
    if (!p[f] || !p[g]) continue;
    const r = ratio(p[f], p[g]);
    const res = r >= th ? 'PASS' : th === 4.5 && r >= 3 ? 'LARGE-ONLY' : 'FAIL';
    console.log(`| ${f} | ${g} | ${p[f]} | ${p[g]} | ${r.toFixed(2)} | ${th} | ${kind} | ${res} |`);
  }
  // Disabled Button: the whole Pressable is at opacity 0.45 (components.tsx), composited over the page.
  for (const page of ['background', 'surface']) {
    const fill = over(p.accent, p[page], 0.45);
    const fg = over(p.accentText, p[page], 0.45);
    console.log(`| accentText @0.45 | accent @0.45 on ${page} | ${fg} | ${fill} | ${ratio(fg, fill).toFixed(2)} | exempt | disabled primary (logged only) | EXEMPT |`);
    console.log(`| accent @0.45 fill | ${page} | ${fill} | ${p[page]} | ${ratio(fill, p[page]).toFixed(2)} | - | disabled primary visual weight vs page (for squint test) | INFO |`);
  }
}

// Printed book (Make a book PDF): CSS colours in src/domain/book.ts on a white page.
// Print sizes are in pt and do not follow Dynamic Type; list them for the D9 check.
const bookFile = path.join(ROOT, 'src/domain/book.ts');
if (existsSync(bookFile)) {
  const css = readFileSync(bookFile, 'utf8');
  console.log(`\n### print (src/domain/book.ts on #FFFFFF)\n\n| rule | colour | ratio | font-size | threshold | result |\n|---|---|---|---|---|---|`);
  for (const line of css.split('\n')) {
    const m = /^\s*([^{]+)\{([^}]*)\}/.exec(line);
    if (!m) continue;
    const color = /(?:^|[;\s])color:\s*(#[0-9A-Fa-f]{6})/.exec(m[2])?.[1];
    const size = /font-size:\s*([0-9.]+pt)/.exec(m[2])?.[1] ?? '-';
    if (!color && size === '-') continue;
    const r = color ? ratio(color, '#FFFFFF') : null;
    const res = r === null ? 'INFO' : r >= 4.5 ? 'PASS' : r >= 3 ? 'LARGE-ONLY' : 'FAIL';
    console.log(`| ${m[1].trim()} | ${color ?? '(inherits)'} | ${r === null ? '-' : r.toFixed(2)} | ${size} | 4.5 | ${res} |`);
  }
}

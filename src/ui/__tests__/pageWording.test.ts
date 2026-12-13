import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import ts from 'typescript';

/**
 * VC-R4-12 (D9, owner decision 2026-12-13): on screen a person's page is
 * called "page", never "profile". This scans every string literal, template
 * piece and JSX text in src/app, src/ui and src/domain (tests excluded) and
 * fails on the word "profile(s)". Code identifiers (profileId, useProfile),
 * comments, module paths and test ids are not on screen and are skipped.
 */
const root = join(__dirname, '..', '..', '..');
const dirs = ['src/app', 'src/ui', 'src/domain'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** String-like nodes that are not module specifiers or testID values. */
function onScreenText(file: string): { line: number; text: string }[] {
  const text = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: { line: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isJsxAttribute(node) && /^(testID|key)$/.test(node.name.getText(sf))) return;
    if (ts.isPropertyAssignment(node) && /^(testID|pathname|queryKey)$/.test(node.name.getText(sf))) return;
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      found.push({ line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text: node.getText(sf) });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe('a person\'s page is called "page" on screen (VC-R4-12)', () => {
  it('no user-visible string in src/app, src/ui or src/domain says "profile"', () => {
    const hits = dirs
      .flatMap((d) => sourceFiles(join(root, d)))
      .flatMap((file) =>
        onScreenText(file)
          .filter((s) => /\bprofiles?\b/i.test(s.text))
          .map((s) => `${relative(root, file)}:${s.line} ${s.text.trim()}`),
      );
    expect(hits).toEqual([]);
  });

  it('the scan sees JSX text and template strings', () => {
    // Guard against the scan silently finding nothing.
    const person = onScreenText(join(root, 'src/app/person/[id]/index.tsx')).map((s) => s.text);
    expect(person.some((t) => /looks after this page/.test(t))).toBe(true);
    expect(person.some((t) => /Hand over \$\{/.test(t))).toBe(true);
  });
});

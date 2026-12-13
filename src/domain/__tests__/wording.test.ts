import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

/** Every source file under src, tests excluded. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('wording', () => {
  it("US-DELETE-08: the app never promises or threatens 'forever'", () => {
    const root = join(__dirname, '..', '..');
    const hits = sources(root)
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .map((text, i) => ({ at: `${relative(root, file)}:${i + 1}`, text })),
      )
      .filter(({ text }) => /\bforever\b/i.test(text))
      .map(({ at }) => at);
    expect(hits).toEqual([]);
  });
});

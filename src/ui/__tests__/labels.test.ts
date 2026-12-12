import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

/** Every .tsx under src/app, read as text. */
function sources(dir: string): { file: string; text: string }[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return path.endsWith('.tsx') ? [{ file: path, text: readFileSync(path, 'utf8') }] : [];
  });
}

describe('starting a story has one label family', () => {
  it('US-COMPOSE-01 uses "Write ..." for the tab and every start-a-story label', () => {
    const app = sources(join(__dirname, '..', '..', 'app'));
    const stray = app.flatMap(({ file, text }) =>
      [/Tell a story/, /Tell another story/, /New story/, />Create</].filter((re) => re.test(text)).map((re) => `${file}: ${re}`),
    );
    expect(stray).toEqual([]);
    const layout = app.find((s) => s.file.endsWith(join('(tabs)', '_layout.tsx')));
    expect(layout?.text).toContain('<NativeTabs.Trigger.Label>Write</NativeTabs.Trigger.Label>');
  });
});

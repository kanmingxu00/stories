import { bookHtml, inBookOrder, storyHeading } from '../book';

const story = {
  title: 'The boat',
  body: '@[Dad](p:p1) rowed out.\n\nHe came back at dusk.',
  occurred: { from: { year: 1974 } },
  tellerName: 'Alex Rivera',
};

describe('bookHtml', () => {
  it('prints a cover and each story with its date and teller', () => {
    const html = bookHtml({ title: 'Walter Rivera', stories: [story] });
    expect(html).toContain('<h1>Walter Rivera</h1>');
    expect(html).toContain('<p>1 story</p>');
    expect(html).toContain('<h2>The boat</h2>');
    expect(html).toContain('1974 · Told by Alex Rivera');
    expect(html).toContain('<p>Dad rowed out.</p><p>He came back at dusk.</p>');
    expect(html).not.toContain('(p:p1)');
  });

  it('keeps the order it is given', () => {
    const html = bookHtml({ title: 'T', stories: [story, { ...story, title: 'Second' }] });
    expect(html.indexOf('The boat')).toBeLessThan(html.indexOf('Second'));
    expect(html).toContain('<p>2 stories</p>');
  });

  it('escapes everything people typed', () => {
    const html = bookHtml({
      title: '<script>x</script>',
      stories: [{ ...story, title: 'A & B', body: '<img src=x onerror=1> "hi"', tellerName: "O'Neil <b>" }],
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>');
    expect(html).toContain('A &amp; B');
    expect(html).toContain('O&#39;Neil');
  });
});

// US-EXPORT-03: an untitled story still reads as a story in the PDF.
describe('untitled stories', () => {
  it('get a heading from their first words, never an empty <h2>', () => {
    const html = bookHtml({
      title: 'Walter Rivera',
      stories: [{ ...story, title: '', body: '@[Dad](p:p1) fished the lake every summer with June and Ray.' }],
    });
    expect(html).not.toContain('<h2></h2>');
    expect(html).toContain('<h2>Dad fished the lake every summer…</h2>');
  });

  it('treat a blank title as untitled', () => {
    expect(storyHeading({ ...story, title: '   ', body: 'Fished.' })).toBe('Fished.');
  });

  it('fall back to the date when there are no words either', () => {
    expect(storyHeading({ ...story, title: '', body: '  \n ' })).toBe('A story from 1974');
  });

  it('keep a real title as it is', () => {
    expect(storyHeading(story)).toBe('The boat');
  });
});

// US-EXPORT-01: the date and teller are readable in print, where Dynamic Type does not apply.
describe('printed meta line', () => {
  const html = bookHtml({ title: 'T', stories: [story] });
  const rule = /\.meta\s*\{([^}]*)\}/.exec(html)?.[1] ?? '';
  const prop = (name: string) => new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(rule)?.[1]?.trim();

  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it('is at least 12pt and upright', () => {
    expect(parseFloat(prop('font-size') ?? '0')).toBeGreaterThanOrEqual(12);
    expect(prop('font-style')).not.toBe('italic');
  });

  it('has at least 7:1 contrast on white paper', () => {
    const color = prop('color') ?? '#ffffff';
    expect(color).toMatch(/^#[0-9a-f]{6}$/i);
    expect((1 + 0.05) / (luminance(color) + 0.05)).toBeGreaterThanOrEqual(7);
  });
});

// VC-23 (D9): the printed story text is large print, since Dynamic Type does not reach paper.
describe('printed body', () => {
  const html = bookHtml({ title: 'T', stories: [story] });
  const rule = /(?:^|\n)body\s*\{([^}]*)\}/.exec(html)?.[1] ?? '';

  it('US-EXPORT-01 is 14pt', () => {
    expect(/font-size\s*:\s*([^;]+);/.exec(rule)?.[1]?.trim()).toBe('14pt');
  });
});

// TAP-02: a story has no date until someone sets one.
describe('stories with no date yet', () => {
  const undated = { ...story, title: 'No date yet', occurred: null };

  it('print "Told by" alone, with no empty date', () => {
    const html = bookHtml({ title: 'T', stories: [undated] });
    expect(html).toContain('<div class="meta">Told by Alex Rivera</div>');
    expect(html).not.toContain(' · Told by');
  });

  it('come after the dated ones, each group keeping its order', () => {
    const a = { ...undated, title: 'A' };
    const b = { ...story, title: 'B', occurred: { from: { year: 1990 } } };
    const c = { ...undated, title: 'C' };
    const d = { ...story, title: 'D', occurred: { from: { year: 1960 } } };
    expect(inBookOrder([a, b, c, d]).map((s) => s.title)).toEqual(['B', 'D', 'A', 'C']);
  });

  it('still have a heading with no title, words or date', () => {
    expect(storyHeading({ title: '', body: '', occurred: null })).toBe('A story');
  });
});

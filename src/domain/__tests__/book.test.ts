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
    expect(html).toContain('<p>Dad rowed out.</p></div><p>He came back at dusk.</p>');
    expect(html).not.toContain('(p:p1)');
  });

  it('US-MOD-05: says who wrote a story down when its teller did not, with or without a date', () => {
    const html = bookHtml({
      title: 'T',
      stories: [
        { ...story, tellerName: 'Dad', writerName: 'Sam <b>' },
        { ...story, occurred: null, tellerName: 'Dad', writerName: 'Sam' },
        { ...story, tellerName: 'Dad', writerName: null },
        // What the server calls an account that is closing.
        { ...story, tellerName: 'Dad', writerName: 'Someone' },
      ],
    });
    expect([...html.matchAll(/<div class="meta">(.*?)<\/div>/g)].map((m) => m[1])).toEqual([
      '1974 · Told by Dad, written down by Sam &lt;b&gt;',
      'Told by Dad, written down by Sam',
      '1974 · Told by Dad',
      '1974 · Told by Dad, written down by someone',
    ]);
  });

  // On iPhone 90vh is taller than a page.
  it('US-EXPORT-03: the cover has a fixed height that fits one page', () => {
    expect([...bookHtml({ title: 'T', stories: [] }).matchAll(/\.cover \{ height: (\w+)/g)].map((m) => m[1])).toEqual(['620px']);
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

  it('come after the dated ones, which go by when they happened', () => {
    const a = { ...undated, title: 'A' };
    const b = { ...story, title: 'B', occurred: { from: { year: 1990 } } };
    const c = { ...undated, title: 'C' };
    const d = { ...story, title: 'D', occurred: { from: { year: 1960 } } };
    expect(inBookOrder([a, b, c, d]).map((s) => s.title)).toEqual(['D', 'B', 'A', 'C']);
  });

  it('still have a heading with no title, words or date', () => {
    expect(storyHeading({ title: '', body: '', occurred: null })).toBe('A story');
  });
});

describe('US-MEDIA-01: photos in the book', () => {
  const src = (n: string) => `data:image/jpeg;base64,/9j/${n}==`;
  const withPhotos = (photos: { src: string; caption: string }[]) => bookHtml({ title: 'T', stories: [{ ...story, photos }] });

  it('puts the first after the date, then the words, then the others, each with its words', () => {
    const html = withPhotos([
      { src: src('one'), caption: 'The lake' },
      { src: src('two'), caption: 'The porch' },
      { src: src('three'), caption: '' },
    ]);
    const at = ['Told by', src('one'), '<figcaption>The lake</figcaption>', 'rowed out', 'at dusk', src('two'), '<figcaption>The porch</figcaption>', src('three')].map((x) => html.indexOf(x));
    expect(at).not.toContain(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html).toContain('alt="The lake"');
    expect(html.match(/<figcaption>/g)).toHaveLength(2);
  });

  it('US-EXPORT-01: keeps the heading with the first photo, or the first words, when a story is too tall for a page', () => {
    const start = (html: string) => /<div class="start">(.*?<\/div>.*?)<\/div>/.exec(html)?.[1];
    expect(withPhotos([])).toMatch(/\.start \{ page-break-inside: avoid; \}/);
    expect(start(withPhotos([{ src: src('one'), caption: '' }]))).toMatch(/<h2>The boat<\/h2>.*Told by.*<\/figure>$/);
    expect(start(withPhotos([]))).toMatch(/<h2>The boat<\/h2>.*Told by.*<p>Dad rowed out\.<\/p>$/);
    // A photo that can't be printed leaves the words.
    expect(start(withPhotos([{ src: 'file:///a.jpg', caption: '' }]))).toMatch(/<p>Dad rowed out\.<\/p>$/);
    expect(start(bookHtml({ title: 'T', stories: [{ ...story, body: '' }] }))).toMatch(/Told by Alex Rivera<\/div>$/);
  });

  it('escapes the words on a photo', () => {
    const html = withPhotos([{ src: src('one'), caption: '"><script>x</script>' }]);
    expect(html).not.toContain('<script>');
    expect(html).toContain('alt="&quot;&gt;&lt;script&gt;');
  });

  it('US-MEDIA-02: leaves out anything that is not a picture itself, such as an address', () => {
    const bad = ['https://example.com/a.jpg', 'file:///a.jpg', 'data:text/html;base64,AAAA', 'data:image/jpeg;base64,AA" onerror="x', ''];
    const html = withPhotos(bad.map((b) => ({ src: b, caption: 'No' })));
    expect(html).not.toContain('<figure>');
    expect(html).not.toMatch(/https?:|file:|onerror/);
  });

  it('US-SELF-04: the face is on the cover, above the name', () => {
    const html = bookHtml({ title: 'Walter Rivera', face: src('face'), stories: [story] });
    expect(html).toContain(`<div class="cover"><img class="face" alt="" src="${src('face')}"><h1>Walter Rivera</h1>`);
    expect(bookHtml({ title: 'W', face: 'https://example.com/f.jpg', stories: [story] })).not.toContain('<img');
    expect(bookHtml({ title: 'W', stories: [story] })).not.toContain('<img');
  });
});

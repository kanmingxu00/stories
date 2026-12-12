import { bookHtml } from '../book';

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

import type { Cursor, LiveStory, Me, Page, ProfileSummary, Story } from '@/api/contract';

import { copyFile, copyFileName, copyHtml, gatherCopy, type Copy, type CopyFile } from '../copy';

/** Everyone here is fictional. */
const ALEX = '00000000-0000-4000-8000-000000000001';
const DAD = '00000000-0000-4000-8000-000000000002';
const JUNE = '00000000-0000-4000-8000-000000000003';
const OUTSIDER = '00000000-0000-4000-8000-000000000009';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const me: Me = { id: 'acc-alex', displayName: 'Alex', email: 'alex@example.com', selfProfileId: ALEX };

const person = (over: Partial<ProfileSummary> = {}): ProfileSummary => ({
  id: ALEX,
  name: 'Alex Rivera',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: false,
  isSelf: true,
  storyCount: 0,
  ...over,
});
const people = [
  person(),
  person({ id: DAD, name: 'Walter Rivera', label: 'Pops', bio: 'Fished every Sunday.', isSelf: false, isGhost: true }),
  person({ id: JUNE, name: 'June Rivera', label: 'Nonnie', isSelf: false, isGhost: true, isRemembered: true, passedYear: 1999 }),
];

let next = 0;
const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: `10000000-0000-4000-8000-${String(++next).padStart(12, '0')}`,
  createdAt: '2026-11-02T12:00:00Z',
  createdByName: 'Alex',
  createdByMe: true,
  versionCount: 2,
  lastEditedAt: '2026-11-03T12:00:00Z',
  lastEditorName: 'Alex',
  lastEditedByMe: true,
  currentVersionId: 'v',
  people: [
    { id: ALEX, displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
    { id: DAD, displayName: 'Pops', isTeller: false, isSelf: false, canOpen: true },
  ],
  access: 'coowner',
  canShare: true,
  canChange: true,
  canPurge: false,
  writerIsTeller: true,
  isDeleted: false,
  title: 'The boat',
  body: `@[Dad](p:${DAD}) rowed out.\n\nHe came back at dusk.`,
  occurred: { from: { year: 1974 } },
  tellerProfileId: ALEX,
  ...over,
});
const deleted = () =>
  ({ ...story(), isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null }) as unknown as Story;

const copy = (over: Partial<Copy> = {}): Copy => ({ me, people, stories: [story()], madeAt: new Date(2026, 11, 25, 9, 30), ...over });

/** A server with these pages; the cursor says which comes next. */
const server = (pages: Story[][]) => ({
  me: jest.fn(async (): Promise<Me | null> => me),
  listProfiles: jest.fn(async () => people),
  listStories: jest.fn(async ({ cursor }: { cursor?: Cursor | null }): Promise<Page<Story>> => {
    const at = cursor ? Number(cursor.id) : 0;
    return { items: pages[at] ?? [], nextCursor: at + 1 < pages.length ? { k: at + 1, id: String(at + 1) } : null };
  }),
});

/** What a program would read back out of the file. */
const dataIn = (html: string): CopyFile =>
  JSON.parse(/<script type="application\/json" id="stories-data">([\s\S]*?)<\/script>/.exec(html)![1]) as CopyFile;
/** What a person reads: everything before the data. */
const readable = (html: string) => html.slice(0, html.indexOf('<script type="application/json"'));

describe('gathering a copy', () => {
  it('US-EXPORT-01: follows every page of stories to the end, however many there are', async () => {
    const pages = Array.from({ length: 60 }, () => [story()]);
    const api = server(pages);
    const got = await gatherCopy(api, () => false, 1);
    expect(got!.stories).toHaveLength(60);
    expect(api.listStories).toHaveBeenCalledTimes(60);
    expect(api.listStories).toHaveBeenLastCalledWith({ sort: 'created', direction: 'asc', cursor: { k: 59, id: '59' }, limit: 1 });
  });

  it('US-EXPORT-01: leaves out deleted stories and repeats, and puts undated ones last', async () => {
    const undated = story({ occurred: null });
    const a = story();
    const b = story();
    const got = await gatherCopy(server([[undated, a, deleted()], [a, b]]), () => false);
    expect(got!.stories.map((s) => s.id)).toEqual([a.id, b.id, undated.id]);
  });

  it('US-EXPORT-01: a story whose date is changed while it gathers is still in it, in its new place', async () => {
    const rows = [1950, 1960, null].map((year, i) =>
      story({ title: `T${i}`, createdAt: `2026-11-0${i + 1}T12:00:00Z`, occurred: year ? { from: { year } } : null }),
    );
    const api = server([]);
    // A server that pages as the real one does: what comes after the last row's key.
    const key = (s: LiveStory, sort: string) => (sort === 'created' ? Date.parse(s.createdAt) : (s.occurred?.from.year ?? 9999));
    api.listStories.mockImplementation((async ({ sort, cursor }: { sort: string; cursor?: Cursor | null }) => {
      const left = [...rows].sort((a, b) => key(a, sort) - key(b, sort)).filter((s) => !cursor || key(s, sort) > Number(cursor.k));
      const [first] = left;
      const page = { items: [{ ...first }], nextCursor: left.length > 1 ? { k: key(first, sort), id: first.id } : null };
      rows[2].occurred = { from: { year: 1900 } };
      return page;
    }) as never);
    const got = await gatherCopy(api, () => false, 1);
    expect(got!.stories.map((s) => s.title)).toEqual(['T2', 'T0', 'T1']);
  });

  it('US-OFFLINE-01: a server that never answers fails it after a while', async () => {
    jest.useFakeTimers();
    try {
      const api = server([]);
      api.listStories.mockImplementation(() => new Promise(() => undefined));
      const got = gatherCopy(api, () => false).then(
        () => 'copy',
        () => 'gave up',
      );
      await jest.advanceTimersByTimeAsync(21_000);
      await expect(Promise.race([got, Promise.resolve('waiting')])).resolves.toBe('gave up');
    } finally {
      jest.useRealTimers();
    }
  });

  it('US-EXPORT-01: one page that fails fails the whole copy', async () => {
    const api = server([]);
    api.listStories.mockResolvedValueOnce({ items: [story()], nextCursor: { k: 1, id: '1' } }).mockRejectedValueOnce(new Error('offline'));
    await expect(gatherCopy(api, () => false)).rejects.toThrow('offline');
  });

  it('US-EXPORT-01: a server that sends the same page again is an error, not a copy with holes', async () => {
    const api = server([]);
    api.listStories.mockImplementation(async () => ({ items: [story()], nextCursor: { k: 1, id: '1' } }));
    await expect(gatherCopy(api, () => false)).rejects.toThrow();
    expect(api.listStories.mock.calls.length).toBeLessThan(4);
  });

  it('US-EXPORT-01: nobody signed in is an error', async () => {
    const api = server([[]]);
    api.me.mockResolvedValue(null);
    await expect(gatherCopy(api, () => false)).rejects.toThrow();
  });

  it('stops after the page it is on when the screen is closed', async () => {
    let closed = false;
    const api = server([[story()], [story()], [story()]]);
    api.listStories.mockImplementationOnce(async () => {
      closed = true;
      return { items: [story()], nextCursor: { k: 1, id: '1' } };
    });
    expect(await gatherCopy(api, () => closed)).toBeNull();
    expect(api.listStories).toHaveBeenCalledTimes(1);
  });
});

describe('US-EXPORT-02: the file a person reads', () => {
  it('says whose it is, when it was made, and what is and is not in it', () => {
    const html = readable(copyHtml(copy()));
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain('<h1>Stories</h1>');
    expect(html).toContain('A copy made by Alex on December 25, 2026.');
    expect(html).toContain('<h2>About this copy</h2>');
    expect(html).toContain('Deleted stories and earlier versions of a story.');
    expect(html).toContain('Anyone&#39;s email, what you call people, and who each story is shared with.');
    expect(html).toContain('Photos. A person&#39;s book has them, if you look after that person.');
    expect(html).toContain('It holds what Alex could read in Stories on that day.');
    expect(copyFileName(new Date(2026, 0, 5, 23, 59))).toBe('Stories copy 2026-01-05.html');
  });

  it('lists people by their real names, with who is remembered and their note', () => {
    const html = readable(copyHtml(copy()));
    expect(html).toContain('<h2>People</h2>');
    expect(html).toContain('<h3>Walter Rivera</h3><p>Fished every Sunday.</p>');
    expect(html).toContain('<h3>June Rivera</h3><p class="meta">Remembered · passed away in 1999</p>');
    expect(html).not.toMatch(/Pops|Nonnie/);
  });

  it('tells each story with its date in words, its people, and its text', () => {
    const html = readable(
      copyHtml(
        copy({
          stories: [
            story({
              occurred: { from: { year: 1962 }, circa: true },
              writerIsTeller: false,
              people: [
                { id: DAD, displayName: 'Pops', isTeller: true, isSelf: false, canOpen: true },
                { id: JUNE, displayName: 'Nonnie', isTeller: false, isSelf: false, canOpen: true },
                { id: OUTSIDER, displayName: 'Ray Lopez', isTeller: false, isSelf: false, canOpen: false },
              ],
            }),
          ],
        }),
      ),
    );
    expect(html).toContain('<h3>The boat</h3>');
    expect(html).toContain('Around 1962');
    expect(html).toContain('Told by Walter Rivera');
    expect(html).toContain('Written down by Alex');
    expect(html).toContain('About June Rivera and Ray Lopez');
    expect(html).toContain('<p>Dad rowed out.</p><p>He came back at dusk.</p>');
    expect(html).toContain('Added on November 2, 2026');
    expect(html).not.toContain('Shared with');
  });

  it('says when there is no date, no title, and that a story was shared', () => {
    const html = readable(copyHtml(copy({ stories: [story({ title: '', occurred: null, access: 'reader', createdByMe: false })] })));
    expect(html).toContain('<h3>Dad rowed out. He came back…</h3>');
    expect(html).toContain('No date yet');
    expect(html).toContain('Shared with Alex to read');
    expect(html).not.toContain('Written down by');
  });

  it('ties a memory to its story when that is in the copy', () => {
    const boat = story();
    const here = story({ title: 'Me too', isMemory: true, replyTo: boat.id });
    const elsewhere = story({ title: 'And me', isMemory: true, replyTo: null });
    const html = copyHtml(copy({ stories: [boat, here, elsewhere] }));
    expect(readable(html)).toContain('A memory added to “The boat”');
    expect(readable(html)).toContain('A memory added to another story');
    const data = dataIn(html).stories;
    expect(data.map((s) => [s.isMemory, s.memoryOf])).toEqual([
      [false, null],
      [true, 'story-1'],
      [true, null],
    ]);
  });

  it('still works with nobody and nothing in it', () => {
    const html = copyHtml(copy({ people: [], stories: [] }));
    expect(readable(html)).toContain('No stories yet.');
    expect(dataIn(html)).toMatchObject({ people: [], stories: [] });
  });

  it('needs nothing else and can run nothing: no address, no picture, no working script', () => {
    const html = copyHtml(copy({ stories: [story({ photos: [{ id: 'p1', caption: 'The lake', width: 4, height: 3 }] })] }));
    expect(html).toContain(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`);
    expect(html).not.toMatch(/https?:|<img|<link|<a |src=|url\(|Bearer|\/storage\//i);
    expect(html.match(/<script/g)).toHaveLength(1);
  });
});

describe('US-EXPORT-02: the same file, for a program', () => {
  it('reads back as it was, by keys made for the file', () => {
    const c = copy();
    const data = dataIn(copyHtml(c));
    expect(data).toEqual(copyFile(c));
    expect(data).toEqual({
      format: 'stories-copy',
      version: 1,
      madeAt: c.madeAt.toISOString(),
      madeBy: 'Alex',
      people: [
        { key: 'person-1', name: 'Alex Rivera', note: '', isYou: true, remembered: false, passedYear: null },
        { key: 'person-2', name: 'Walter Rivera', note: 'Fished every Sunday.', isYou: false, remembered: false, passedYear: null },
        { key: 'person-3', name: 'June Rivera', note: '', isYou: false, remembered: true, passedYear: 1999 },
      ],
      stories: [
        {
          key: 'story-1',
          title: 'The boat',
          text: 'Dad rowed out.\n\nHe came back at dusk.',
          happened: { words: '1974', date: { from: { year: 1974 } } },
          toldBy: 'Alex Rivera',
          writtenDownBy: null,
          about: ['Walter Rivera'],
          peopleKeys: ['person-1', 'person-2'],
          addedAt: '2026-11-02T12:00:00Z',
          lastEditedAt: '2026-11-03T12:00:00Z',
          isMemory: false,
          memoryOf: null,
          sharedWithYou: false,
        },
      ],
    });
  });

  it('US-PRIVACY-10: holds no id, email or what you call someone', () => {
    const html = copyHtml(copy());
    expect(html).not.toMatch(UUID);
    expect(html).not.toMatch(/acc-alex|@example\.com|Pops|Nonnie/);
  });
});

describe('what people typed stays words, in both parts', () => {
  const nasty = `</script><script>alert(1)</script><img src=x onerror="alert('2')"> \u2028\u2029 & <!--`;
  const c = copy({
    me: { ...me, displayName: nasty },
    people: [person({ name: nasty, bio: nasty })],
    stories: [
      story({
        title: nasty,
        body: nasty,
        writerIsTeller: false,
        createdByName: nasty,
        people: [
          { id: OUTSIDER, displayName: nasty, isTeller: true, isSelf: false, canOpen: false },
          { id: 'x', displayName: nasty, isTeller: false, isSelf: false, canOpen: false },
        ],
      }),
    ],
  });
  const html = copyHtml(c);

  it('US-EXPORT-02: no tag of theirs is a tag', () => {
    expect(html.match(/<script/gi)).toHaveLength(1);
    expect(html.match(/<\/script/gi)).toHaveLength(1);
    expect(html).not.toMatch(/<img|<!--/i);
    expect(readable(html)).toContain('&lt;/script&gt;');
  });

  it('US-EXPORT-02: and the data still says exactly what they wrote', () => {
    const data = dataIn(html);
    expect(data).toEqual(copyFile(c));
    expect(data.stories[0].title).toBe(nasty);
    expect(html.slice(html.indexOf('<script type'))).not.toMatch(/[\u2028\u2029]/);
  });
});

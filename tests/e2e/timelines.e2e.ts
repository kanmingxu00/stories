import type { Cursor, ListStoriesParams, Story } from '@/api/contract';
import type { OccurredDate } from '@/domain/types';

import { draft, emailFor, kind, nobody, refusal, signIn, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area FEED: the home feed, a person's timeline, the "with me" filter,
 * sorting by when it was added or when it happened, and cursor pagination.
 */
describe('FEED: timelines, sorting and pagination', () => {
  let tess: User;
  let dad: string;
  let gran: string;

  const titles = (items: Story[]) => items.map((s) => s.title);
  const list = async (params: Partial<ListStoriesParams> = {}) =>
    (await tess.api.listStories({ sort: 'created', direction: 'desc', limit: 50, ...params })).items;

  /** Walk every page; fail loudly rather than loop forever. */
  async function walk(params: Omit<ListStoriesParams, 'cursor'>): Promise<Story[][]> {
    const pages: Story[][] = [];
    let cursor: Cursor | null = null;
    for (let i = 0; i < 100; i++) {
      const page = await tess.api.listStories({ ...params, cursor });
      pages.push(page.items);
      if (!page.nextCursor) return pages;
      cursor = page.nextCursor;
    }
    throw new Error('Pagination did not end');
  }

  beforeAll(async () => {
    tess = await signUp('Tess', 'timelines');
    dad = await tess.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await tess.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    const me = tess.selfId;
    // Added in this order; "happened" order is different on purpose.
    const fixtures: [string, string, string[], OccurredDate][] = [
      ['Wedding', me, [gran], { from: { year: 1962 } }],
      ['Sixties', dad, [gran], { from: { year: 1967 }, decade: true }], // sorts as 1960
      ['Lake', me, [dad], { from: { year: 2003, month: 7, day: 12 } }],
      ['Pancakes', dad, [me], { from: { year: 2003, month: 7 } }], // sorts as 1 July 2003
      ['Move', me, [dad, gran], { from: { year: 1998, month: 3 }, circa: true }],
    ];
    for (const [title, teller, mentions, occurred] of fixtures) {
      await tess.api.createStory(draft(teller, mentions.map((id) => tok('them', id)).join(' and '), { title, occurred }));
    }
  });

  it('US-HOME-01: home shows every story I can see, newest first (was FEED-01)', async () => {
    expect(titles(await list())).toEqual(['Move', 'Pancakes', 'Lake', 'Sixties', 'Wedding']);
  });

  it("US-MENTION-04: a person's timeline shows the stories they tell or are mentioned in (was FEED-02)", async () => {
    expect(titles(await list({ profileId: dad }))).toEqual(['Move', 'Pancakes', 'Lake', 'Sixties']);
    expect(titles(await list({ profileId: gran }))).toEqual(['Move', 'Sixties', 'Wedding']);
    expect(titles(await list({ profileId: tess.selfId }))).toEqual(['Move', 'Pancakes', 'Lake', 'Wedding']);
  });

  it('US-BIO-02: a timeline can be narrowed to stories two people share (was FEED-03)', async () => {
    expect(titles(await list({ profileId: dad, withProfileId: tess.selfId }))).toEqual(['Move', 'Pancakes', 'Lake']);
    expect(titles(await list({ profileId: gran, withProfileId: dad }))).toEqual(['Move', 'Sixties']);
    expect(titles(await list({ profileId: gran, withProfileId: nobody() }))).toEqual([]);
  });

  it('US-DATE-04: stories sort by when they were added or when they happened, either way round (was FEED-04)', async () => {
    const happened = ['Sixties', 'Wedding', 'Move', 'Pancakes', 'Lake']; // fuzzy dates sort by their earliest point
    expect(titles(await list({ sort: 'occurred', direction: 'asc' }))).toEqual(happened);
    expect(titles(await list({ sort: 'occurred', direction: 'desc' }))).toEqual([...happened].reverse());
    expect(titles(await list({ sort: 'created', direction: 'asc' }))).toEqual(['Wedding', 'Sixties', 'Lake', 'Pancakes', 'Move']);
    expect(titles(await list({ profileId: dad, sort: 'occurred', direction: 'asc' }))).toEqual(['Sixties', 'Move', 'Pancakes', 'Lake']);
  });

  it('US-HOME-01: long lists load a page at a time with no repeats and no gaps (was FEED-05)', async () => {
    for (const sort of ['created', 'occurred'] as const) {
      for (const direction of ['asc', 'desc'] as const) {
        const whole = titles(await list({ sort, direction }));
        const pages = await walk({ sort, direction, limit: 2 });
        expect(pages.map((p) => p.length)).toEqual([2, 2, 1]);
        expect(titles(pages.flat())).toEqual(whole);
      }
    }
    const filtered = await walk({ profileId: dad, withProfileId: tess.selfId, sort: 'occurred', direction: 'desc', limit: 1 });
    expect(titles(filtered.flat())).toEqual(['Lake', 'Pancakes', 'Move']);
  });

  it('US-HOME-01: an exactly full last page has no next cursor, so "Load more" shows only when there is more (was FEED-06)', async () => {
    const whole = await tess.api.listStories({ sort: 'created', direction: 'desc', limit: 5 });
    expect(whole.items).toHaveLength(5);
    expect(whole.nextCursor).toBeNull();

    const first = await tess.api.listStories({ sort: 'created', direction: 'desc', limit: 4 });
    expect(first.items).toHaveLength(4);
    expect(first.nextCursor).toBeTruthy();
    const last = await tess.api.listStories({ sort: 'created', direction: 'desc', limit: 1, cursor: first.nextCursor });
    expect(last.items).toHaveLength(1);
    expect(last.nextCursor).toBeNull();
    expect(titles([...first.items, ...last.items])).toEqual(titles(whole.items));
  });

  it('US-BIO-01: unknown sort options are refused, and a timeline I cannot see looks like one that does not exist (was FEED-07)', async () => {
    expect(await kind(tess.api.listStories({ sort: 'popular' as never, direction: 'desc' }))).toBe('invalid');
    expect(await kind(tess.api.listStories({ sort: 'created', direction: 'sideways' as never }))).toBe('invalid');
    expect(await refusal(tess.api.listStories({ profileId: nobody(), sort: 'created', direction: 'desc' }))).toEqual({
      kind: 'not_found',
      message: "This person isn't available.",
    });
  });

  it('US-HOME-01: an empty timeline is an empty page, not an error (was FEED-08)', async () => {
    const quiet = await tess.api.createProfile({ name: 'Quiet Marsh' });
    expect(await tess.api.listStories({ profileId: quiet, sort: 'occurred', direction: 'asc' })).toEqual({ items: [], nextCursor: null });
  });

  // The tests below add stories of their own, each on a separate person's timeline.

  it('US-DATE-04: stories dated the same still page in a stable order (was FEED-09)', async () => {
    const twin = await tess.api.createProfile({ name: 'Twin Marsh' });
    const ids: string[] = [];
    for (const n of [1, 2, 3, 4]) {
      ids.push(await tess.api.createStory(draft(tess.selfId, `${tok('Twin', twin)} ${n}`, { occurred: { from: { year: 1980 } } })));
    }
    for (const direction of ['asc', 'desc'] as const) {
      const pages = await walk({ profileId: twin, sort: 'occurred', direction, limit: 1 });
      const got = pages.flat().map((s) => s.id);
      const expected = [...ids].sort();
      expect(got).toEqual(direction === 'asc' ? expected : expected.reverse());
    }
  });

  it('US-DELETE-01: a deleted story stays in the list, marked deleted, for the people who can restore it (was FEED-10)', async () => {
    const pat = await tess.api.createProfile({ name: 'Pat Marsh' });
    const kept = await tess.api.createStory(draft(tess.selfId, `${tok('Pat', pat)} stayed.`, { title: 'Kept' }));
    const gone = await tess.api.createStory(draft(tess.selfId, `${tok('Pat', pat)} left.`, { title: 'Gone' }));
    await tess.api.deleteStory(gone);
    const items = await list({ profileId: pat });
    expect(items.map((s) => [s.id, s.isDeleted])).toEqual([
      [gone, true],
      [kept, false],
    ]);
  });

  it('US-DELETE-14 (SEC-8): a deleted story is paged as undated, so the cursor never gives away when it happened', async () => {
    const lou = await tess.api.createProfile({ name: 'Lou Marsh' });
    const add = (title: string, year: number) =>
      tess.api.createStory(draft(tess.selfId, `${tok('Lou', lou)} ${title}`, { title, occurred: { from: { year, month: 6, day: 2 } } }));
    const early = await add('Early', 1951);
    const gone = await add('Gone', 1974);
    const late = await add('Late', 1990);
    await tess.api.deleteStory(gone);

    for (const [direction, order] of [['asc', [early, late, gone]], ['desc', [late, early, gone]]] as const) {
      expect((await list({ profileId: lou, sort: 'occurred', direction })).map((s) => s.id)).toEqual(order);
      const pages = await walk({ profileId: lou, sort: 'occurred', direction, limit: 1 });
      expect(pages.flat().map((s) => s.id)).toEqual(order);
      for (const limit of [1, 2]) {
        const { nextCursor } = await tess.api.listStories({ profileId: lou, sort: 'occurred', direction, limit });
        expect(nextCursor).not.toBeNull();
        expect(JSON.stringify(nextCursor)).not.toContain('19740602');
      }
    }
  });

  it('US-HOME-01: a page never holds more than 50 stories, and always at least one (was FEED-11)', async () => {
    const crowd = await tess.api.createProfile({ name: 'Crowd Marsh' });
    for (let n = 0; n < 51; n++) {
      await tess.api.createStory(draft(tess.selfId, `${tok('Crowd', crowd)} ${n}`, { title: `Crowd ${n}` }));
    }
    const first = await tess.api.listStories({ profileId: crowd, sort: 'created', direction: 'asc', limit: 1000 });
    expect(first.items).toHaveLength(50);
    expect(first.items[0].title).toBe('Crowd 0');
    const rest = await tess.api.listStories({ profileId: crowd, sort: 'created', direction: 'asc', limit: 1000, cursor: first.nextCursor });
    expect(titles(rest.items)).toEqual(['Crowd 50']);
    expect(rest.nextCursor).toBeNull();

    expect((await tess.api.listStories({ profileId: crowd, sort: 'created', direction: 'asc', limit: 0 })).items).toHaveLength(1);
    expect((await tess.api.listStories({ profileId: crowd, sort: 'created', direction: 'asc' })).items).toHaveLength(20);
  }, 120000);

  it('US-SEARCH-01 (RD-04): search finds a story by a word in its text for a reader, and not for a stranger', async () => {
    const sam = await signUp('Sam', 'timelines-search');
    const ray = await signUp('Ray', 'timelines-search');
    const dev = await tess.api.createProfile({ name: 'Dev Rivera', label: 'Uncle Dev' });
    const ids = (items: Story[]) => items.map((s) => s.id);
    const rowing = await tess.api.createStory(
      draft(tess.selfId, `${tok('Uncle Dev', dev)} rowed us out to the lighthouse at dawn.`, { title: 'Rowing' }),
    );
    await tess.api.shareStory(rowing, sam.email);

    expect(ids(await tess.api.searchStories('LIGHTHOUSE'))).toContain(rowing);
    expect(ids(await sam.api.searchStories('lighthouse'))).toEqual([rowing]);
    const found = (await sam.api.searchStories('lighthouse'))[0];
    expect(found.access).toBe('reader');
    expect(await ray.api.searchStories('lighthouse')).toEqual([]);
    expect(await sam.api.searchStories('l')).toEqual([]);
    expect(await sam.api.searchStories('%%')).toEqual([]);

    await tess.api.deleteStory(rowing);
    expect(ids(await tess.api.searchStories('lighthouse'))).not.toContain(rowing);
  });

  it('US-DATE-05 (TAP-02): a story with no date saves, and comes last by when it happened, either way round', async () => {
    const ray = await tess.api.createProfile({ name: 'Ray Rivera', label: 'Grandpa Ray' });
    const story = (title: string, occurred: OccurredDate | null) =>
      tess.api.createStory(draft(tess.selfId, `${tok('Grandpa Ray', ray)} ${title}`, { title, occurred }));
    await story('Garden', { from: { year: 1971 } });
    const noDate = await story('No date yet', null);
    const other = await story('Also undated', null);
    await story('Harbour', { from: { year: 1958 } });

    expect((await tess.api.getStory(noDate)).occurred).toBeNull();
    // Undated pair in id order after the dated ones, both directions.
    const undated = [[noDate, 'No date yet'], [other, 'Also undated']].sort(([a], [b]) => (a < b ? -1 : 1));
    const ascTail = undated.map(([, t]) => t);
    const descTail = [...undated].reverse().map(([, t]) => t);
    expect(titles(await list({ profileId: ray, sort: 'occurred', direction: 'asc' }))).toEqual(['Harbour', 'Garden', ...ascTail]);
    expect(titles(await list({ profileId: ray, sort: 'occurred', direction: 'desc' }))).toEqual(['Garden', 'Harbour', ...descTail]);
    // Created order is by when it was added, date or not.
    expect(titles(await list({ profileId: ray, sort: 'created', direction: 'desc' }))).toEqual([
      'Harbour',
      'Also undated',
      'No date yet',
      'Garden',
    ]);
    // Paging one at a time crosses from dated to undated with no repeats or gaps.
    for (const direction of ['asc', 'desc'] as const) {
      const pages = await walk({ profileId: ray, sort: 'occurred', direction, limit: 1 });
      expect(titles(pages.flat())).toEqual(titles(await list({ profileId: ray, sort: 'occurred', direction })));
    }

    // A date can be added, and taken away again; an unchanged missing date is "nothing has changed".
    const same = draft(tess.selfId, `${tok('Grandpa Ray', ray)} No date yet`, { title: 'No date yet', occurred: null });
    expect(await refusal(tess.api.editStory(noDate, same))).toEqual({ kind: 'invalid', message: 'Nothing has changed.' });
    await tess.api.editStory(noDate, { ...same, occurred: { from: { year: 1940 } } });
    expect(titles(await list({ profileId: ray, sort: 'occurred', direction: 'asc' }))[0]).toBe('No date yet');
    await tess.api.editStory(noDate, same);
    expect((await tess.api.getStory(noDate)).occurred).toBeNull();
  });

  it.todo('US-HOME-09 (gap): deleted stories cannot be filtered out of (or into) a list server-side (was FEED-12)');
  it.todo('US-BIO-02 (gap): withProfileId is not checked for access (it only ever narrows what the caller can already see) — confirm that is intended (was FEED-13)');
});

/**
 * ACT-03: the person a story is about can keep it off their own page. The
 * story stays readable and stays on everyone else's lists; the teller is not told.
 */
describe('US-CONSENT-03: keep a story about me off my page', () => {
  it('US-CONSENT-03 (ACT-03): Walter keeps a story off his page and puts it back; nobody else can', async () => {
    const alex = await signUp('Alex', 'timelines-keepoff');
    const sam = await signUp('Sam', 'timelines-keepoff');
    const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });
    const flood = await alex.api.createStory(
      draft(alex.selfId, `${tok('Dad', dad)} rowed us to the church in the flood.`, { title: 'The boat in the flood' }),
    );
    await alex.api.shareStory(flood, sam.email);
    // access/F2: a memory added to the story leaves Walter's page with it.
    await sam.api.createStory({
      ...draft(sam.selfId, 'I remember the water on the stairs.', { title: 'Water on the stairs' }),
      replyTo: flood,
    });

    const email = emailFor('Walter', 'timelines-keepoff');
    await alex.api.offerProfile(dad, email, 'claim', true);
    const walter = await signIn(email);
    const offer = (await walter.api.waiting()).offers[0];
    expect((await walter.api.completeOnboarding('Walter', undefined, offer.id)).selfProfileId).toBe(dad);

    // Only the person it is about may; the teller and a reader are refused,
    // and a story you can't see answers like a missing one.
    expect(await kind(alex.api.keepOffMyPage(flood, true))).toBe('forbidden');
    expect(await kind(sam.api.keepOffMyPage(flood, true))).toBe('forbidden');
    expect(await refusal(walter.api.keepOffMyPage(nobody(), true))).toEqual({
      kind: 'not_found',
      message: "This story isn't available.",
    });

    expect(await visibleTitles(walter.api, dad)).toContain('The boat in the flood');
    expect(await visibleTitles(walter.api, dad)).toContain('Water on the stairs');
    expect((await walter.api.getStory(flood)).keptOffMyPage).toBe(false);
    await walter.api.keepOffMyPage(flood, true);
    expect((await walter.api.getStory(flood)).keptOffMyPage).toBe(true);

    // Off Walter's page, for everyone who opens it, with its memories.
    expect(await visibleTitles(walter.api, dad)).not.toContain('The boat in the flood');
    expect(await visibleTitles(alex.api, dad)).not.toContain('The boat in the flood');
    expect(await visibleTitles(walter.api, dad)).not.toContain('Water on the stairs');
    expect(await visibleTitles(alex.api, dad)).not.toContain('Water on the stairs');
    expect(await visibleTitles(walter.api)).toContain('Water on the stairs');
    // Everywhere else it stays, and it is still readable.
    expect(await visibleTitles(walter.api)).toContain('The boat in the flood');
    expect(await visibleTitles(alex.api)).toContain('The boat in the flood');
    expect(await visibleTitles(alex.api, alex.selfId)).toContain('The boat in the flood');
    expect(await visibleTitles(sam.api)).toContain('The boat in the flood');
    expect((await sam.api.getStory(flood)).title).toBe('The boat in the flood');
    // The teller is not told.
    expect((await alex.api.getStory(flood)).keptOffMyPage).toBe(false);
    expect((await alex.api.getStory(flood)).isDeleted).toBe(false);

    await walter.api.keepOffMyPage(flood, false);
    expect(await visibleTitles(walter.api, dad)).toContain('The boat in the flood');
    expect((await walter.api.getStory(flood)).keptOffMyPage).toBe(false);
  });
});

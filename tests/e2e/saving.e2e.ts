import { randomUUID } from 'node:crypto';

import type { Cursor } from '@/api/contract';

import { addHelper, draft, kind, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area SAVE: the round 5 calls through the app's own client. Saving again
 * after a lost answer, search a page at a time, the people in my stories, and
 * a permanent delete that waits 30 days. Hal helps look after Vera's Dad;
 * nobody else looks after Gran or Uncle Lou.
 */
describe('SAVE: saving once, finding more, and erasing with notice', () => {
  let vera: User;
  let hal: User;
  let dad: string;
  let gran: string;
  let lou: string;

  beforeAll(async () => {
    vera = await signUp('Vera', 'saving');
    hal = await signUp('Hal', 'saving');
    dad = await vera.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await vera.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    lou = await vera.api.createProfile({ name: 'Louis Marsh', label: 'Uncle Lou' });
    await addHelper(vera, dad, hal);
  });

  it('US-OFFLINE-06: saving the same draft twice, one after the other and at the same time, makes one story', async () => {
    const again = { ...draft(vera.selfId, `${tok('Gran', gran)} made plum jam.`, { title: 'Jam' }), saveKey: randomUUID() };
    const first = await vera.api.createStory(again);
    expect(await vera.api.createStory(again)).toBe(first);
    expect((await vera.api.getStory(first)).versionCount).toBe(1);

    const atOnce = { ...again, title: 'Jam again', saveKey: randomUUID() };
    const ids = await Promise.all([vera.api.createStory(atOnce), vera.api.createStory(atOnce)]);
    expect(new Set(ids).size).toBe(1);
    expect((await visibleTitles(vera.api, gran)).filter((t) => t.startsWith('Jam')).sort()).toEqual(['Jam', 'Jam again']);
  });

  it('US-OFFLINE-06: words changed before trying again end up in the one story', async () => {
    const saveKey = randomUUID();
    const body = `${tok('Gran', gran)} sang.`;
    const id = await vera.api.createStory({ ...draft(vera.selfId, body, { title: 'Songs' }), saveKey });
    expect(await vera.api.createStory({ ...draft(vera.selfId, `${body} Every night.`, { title: 'Songs' }), saveKey })).toBe(id);
    expect(await vera.api.getStory(id)).toMatchObject({ body: `${body} Every night.`, versionCount: 2 });
  });

  it('US-SEARCH-01: more results come a page at a time, with none missed or repeated', async () => {
    const made: string[] = [];
    for (let i = 0; i < 23; i++) made.push(await vera.api.createStory(draft(vera.selfId, `${tok('Gran', gran)} and the zeppelin, ${i}.`)));
    const seen: string[] = [];
    let cursor: Cursor | null = null;
    let pages = 0;
    do {
      const page = await vera.api.searchStoriesPage('zeppelin', cursor);
      seen.push(...page.items.map((s) => s.id));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    expect(pages).toBe(2);
    expect(seen).toEqual([...made].reverse());
    // Someone who can't read them finds nothing.
    expect(await hal.api.searchStoriesPage('zeppelin')).toEqual({ items: [], nextCursor: null });
  });

  it('US-PEOPLE-02: people in stories I can read are named with the story they are in, and without a page id', async () => {
    const id = await vera.api.createStory(draft(vera.selfId, `${tok('Dad', dad)} and ${tok('Uncle Lou', lou)} built a boat.`, { title: 'The boat' }));
    const known = await hal.api.peopleInMyStories();
    const found = known.find((p) => p.names.includes('Uncle Lou'));
    expect(found).toMatchObject({ storyId: id });
    expect(found!.toldBy).toContain('Vera');
    for (const p of known) expect(Object.keys(p).sort()).toEqual(['names', 'storyId', 'toldBy']);
    // Hal looks after Dad himself, and can't read any story with only Gran in it.
    expect(known.flatMap((p) => p.names)).not.toEqual(expect.arrayContaining(['Walter Marsh']));
    expect(known.flatMap((p) => p.names)).not.toEqual(expect.arrayContaining(['Gran']));
  });

  it('US-DELETE-09: erasing waits 30 days when someone else looks after a person in it, and whoever started it can stop it', async () => {
    const id = await vera.api.createStory(draft(vera.selfId, `${tok('Dad', dad)} fished.`, { title: 'Fishing' }));
    await vera.api.deleteStory(id);
    expect(await vera.api.getStory(id)).toMatchObject({ purgeWaits: true, purgeBlocked: null, erasesAt: null });

    const { erasesAt } = await vera.api.purgeStory(id);
    const days = (Date.parse(erasesAt!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThan(31);
    expect(await vera.api.getStory(id)).toMatchObject({ erasesByMe: true, canPurge: false });
    const told = await hal.api.getStory(id);
    expect(told.erasesByMe).toBe(false);
    expect(Date.parse(told.erasesAt!)).toBe(Date.parse(erasesAt!));

    const going = async () => ((await hal.api.waiting()).goingStories ?? []).map((g) => [g.storyId, g.title, g.byName]);
    expect(await going()).toEqual([[id, 'Fishing', 'Vera']]);
    await hal.api.dismissStoryNotice(id);
    expect(await going()).toEqual([]);

    expect(await kind(hal.api.cancelPurge(id))).not.toBe('ok');
    await vera.api.cancelPurge(id);
    expect(await vera.api.getStory(id)).toMatchObject({ isDeleted: true, erasesAt: null });
  });

  it('US-DELETE-09: with nobody else to tell, it is erased at once', async () => {
    const id = await vera.api.createStory(draft(vera.selfId, `${tok('Gran', gran)} knitted.`, { title: 'Wool' }));
    await vera.api.deleteStory(id);
    expect(await vera.api.getStory(id)).toMatchObject({ purgeWaits: false });
    expect(await vera.api.purgeStory(id)).toEqual({ erasesAt: null });
    expect(await kind(vera.api.getStory(id))).toBe('not_found');
  });
});

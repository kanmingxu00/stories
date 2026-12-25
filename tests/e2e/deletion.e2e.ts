import { addHelper, draft, kind, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area DEL / REM: delete (a restorable tombstone), permanent delete for
 * two-person stories, the 30 days it waits when someone else looks after a
 * person in it, and the three-or-more-people rule.
 * Hart manages Dad only. What outsiders can do is covered in isolation.e2e.ts.
 */
describe('DEL, REM: deleting stories', () => {
  let dana: User;
  let hart: User;
  let dad: string;
  let gran: string;

  const bodyOf = (title: string) => `${tok('Dad', dad)} — ${title}.`;
  const newStory = (title: string) => dana.api.createStory(draft(dana.selfId, bodyOf(title), { title }));
  const same = (title: string) => draft(dana.selfId, `${bodyOf(title)} More.`, { title });

  beforeAll(async () => {
    dana = await signUp('Dana', 'deletion');
    hart = await signUp('Hart', 'deletion');
    dad = await dana.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await dana.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    await addHelper(dana, dad, hart);
  });

  it('US-DELETE-01: deleting hides a story behind a tombstone that its co-owners can still see (was DEL-01)', async () => {
    const id = await newStory('Tent');
    expect((await dana.api.getStory(id)).canPurge).toBe(false);
    await dana.api.deleteStory(id);

    for (const viewer of [dana, hart]) {
      expect(await viewer.api.getStory(id)).toMatchObject({ id, isDeleted: true, versionCount: 2, canPurge: true, lastEditorName: 'Dana' });
    }
    const [tombstone, original] = await dana.api.storyHistory(id);
    expect(tombstone).toMatchObject({
      number: 2,
      kind: 'deleted',
      editorName: 'Dana',
      editedByMe: true,
      title: null,
      body: null,
      occurred: null,
      tellerProfileId: null,
      tellerName: null,
      restoredFromNumber: null,
    });
    expect(original).toMatchObject({ number: 1, kind: 'content', title: 'Tent', body: bodyOf('Tent') });
  });

  it('US-DELETE-02: a deleted story cannot be edited or deleted again (was DEL-02)', async () => {
    const id = await newStory('Stove');
    await dana.api.deleteStory(id);
    expect(await refusal(dana.api.editStory(id, same('Stove')))).toEqual({ kind: 'invalid', message: 'Restore this story before editing it.' });
    expect(await refusal(hart.api.deleteStory(id))).toEqual({ kind: 'invalid', message: 'This story is already deleted.' });
    expect((await dana.api.getStory(id)).versionCount).toBe(2);
  });

  it('US-DELETE-02: a deleted story can be brought back from its history (was DEL-03)', async () => {
    const id = await newStory('Canoe');
    await dana.api.deleteStory(id);
    const history = await hart.api.storyHistory(id);
    await hart.api.restoreVersion(id, history[1].id);

    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: false, canPurge: false, title: 'Canoe', body: bodyOf('Canoe'), versionCount: 3 });
    expect((await dana.api.storyHistory(id)).map((v) => [v.number, v.kind, v.restoredFromNumber])).toEqual([
      [3, 'content', 1],
      [2, 'deleted', null],
      [1, 'content', null],
    ]);
    expect(await kind(dana.api.editStory(id, same('Canoe')))).toBe('ok');
  });

  it('US-DELETE-03: permanent delete is a second step after delete; with nobody else looking after anyone in it, it erases every version at once (was DEL-04)', async () => {
    // Only Dana looks after Gran.
    const about = (more = '') => draft(dana.selfId, `${tok('Gran', gran)} wrote a letter.${more}`, { title: 'Letter' });
    const id = await dana.api.createStory(about());
    await dana.api.editStory(id, about(' In ink.'));
    const count = (await dana.api.getProfile(gran)).storyCount;

    expect(await refusal(dana.api.purgeStory(id))).toEqual({ kind: 'invalid', message: 'Delete the story first.' });
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: false, versionCount: 2, purgeWaits: false, purgeBlocked: null });

    await dana.api.deleteStory(id);
    expect(await dana.api.getStory(id)).toMatchObject({ canPurge: true, purgeWaits: false, erasesAt: null, erasesByMe: false });
    await dana.api.purgeStory(id);
    expect(await kind(dana.api.getStory(id))).toBe('not_found');
    expect(await kind(dana.api.storyHistory(id))).toBe('not_found');
    expect(await visibleTitles(dana.api)).not.toContain('Letter');
    expect(await kind(dana.api.purgeStory(id))).toBe('not_found');
    expect(await kind(dana.api.restoreVersion(id, id))).toBe('not_found');
    expect((await dana.api.getProfile(gran)).storyCount).toBe(count - 1);
  });

  // Decision item 8 (2026-11-25), built 2026-12-25. The 30-day job itself is tested in
  // supabase/tests/database/story_life.test.sql, where the date can be moved.
  it('US-DELETE-09: either side can erase a two-person story, but it waits 30 days, the other side is told, and only whoever started it can stop it (was DEL-05, DEL-06)', async () => {
    const id = await newStory('Diary');
    const [first] = await dana.api.storyHistory(id);
    await hart.api.deleteStory(id);
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: true, lastEditorName: 'Hart', lastEditedByMe: false });
    expect(await hart.api.getStory(id)).toMatchObject({ canPurge: true, purgeWaits: true, erasesAt: null });
    await hart.api.purgeStory(id);

    expect(await hart.api.getStory(id)).toMatchObject({ isDeleted: true, canPurge: false, erasesByMe: true, erasesAt: expect.any(String) });
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: true, canPurge: false, erasesByMe: false, erasesByName: 'Hart', erasesAt: expect.any(String) });
    const { erasesAt } = (await dana.api.getStory(id)) as { erasesAt?: string | null };
    const days = (Date.parse(erasesAt ?? '') - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);

    // Dana is told once, can still read it, and can't stop it.
    expect(await dana.api.waiting()).toMatchObject({ goingStories: [{ storyId: id, title: 'Diary', about: 'Dad', byName: 'Hart' }] });
    expect(await hart.api.waiting()).toMatchObject({ goingStories: [] });
    expect((await dana.api.storyHistory(id))[1]).toMatchObject({ body: bodyOf('Diary') });
    for (const attempt of [dana.api.restoreVersion(id, first.id), dana.api.purgeStory(id)]) {
      const refused = await refusal(attempt);
      expect(refused?.kind).toBe('forbidden');
      expect(refused?.message).toMatch(/^Hart is erasing this story on \w+ \d+, \d{4}\. Only they can stop it\.$/);
    }

    // Hart changes his mind by restoring it.
    await hart.api.restoreVersion(id, first.id);
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: false, title: 'Diary', erasesAt: null });
    expect(await dana.api.waiting()).toMatchObject({ goingStories: [] });
  });

  it('US-MEMORIAL-06: a helper alone cannot erase a story about someone who has died; someone who looks after everyone in it can', async () => {
    const pop = await dana.api.createProfile({ name: 'Ray Marsh', label: 'Pop' });
    await addHelper(dana, pop, hart);
    await dana.api.setRemembered(pop, true, 2020);
    const id = await dana.api.createStory(draft(dana.selfId, `${tok('Pop', pop)} whistled.`, { title: 'Whistle' }));
    await hart.api.deleteStory(id);
    expect(await hart.api.getStory(id)).toMatchObject({ canPurge: false, purgeBlocked: 'remembered', purgeWaits: false });
    expect(await refusal(hart.api.purgeStory(id))).toEqual({
      kind: 'invalid',
      message: "This story is about someone who has died, so one person can't erase it. It stays deleted.",
    });
    expect(await dana.api.getStory(id)).toMatchObject({ canPurge: true, purgeBlocked: null, purgeWaits: true });
  });

  it('US-DELETE-04: a story with three or more people can be deleted and restored, but not erased by one side (was REM-01)', async () => {
    const id = await dana.api.createStory(draft(dana.selfId, `${tok('Dad', dad)} and ${tok('Gran', gran)} danced.`, { title: 'Dance' }));
    await dana.api.deleteStory(id);
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: true, canPurge: false, purgeBlocked: 'people' });

    // Counted as profiles, not accounts: Dana owns all three and still cannot erase it.
    const refused = await refusal(dana.api.purgeStory(id));
    expect(refused?.kind).toBe('invalid');
    expect(refused?.message).toMatch(/three or more people/);
    expect(await kind(hart.api.purgeStory(id))).toBe('invalid');
    expect((await dana.api.storyHistory(id)).map((v) => v.kind)).toEqual(['deleted', 'content']);

    const [, original] = await dana.api.storyHistory(id);
    await dana.api.restoreVersion(id, original.id);
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: false, title: 'Dance' });
  });

  it('US-DELETE-15: editing someone out does not unlock permanent delete; everyone ever in the story counts (decision 4) (was REM-02)', async () => {
      const id = await dana.api.createStory(draft(dana.selfId, `${tok('Dad', dad)} and ${tok('Gran', gran)} sang.`, { title: 'Song' }));
      await dana.api.editStory(id, draft(dana.selfId, `${tok('Dad', dad)} sang.`, { title: 'Song' }));
      expect((await dana.api.getStory(id)).people).toHaveLength(2);
      await dana.api.deleteStory(id);
      expect((await dana.api.getStory(id)).canPurge).toBe(false);
      expect(await kind(dana.api.purgeStory(id))).toBe('invalid');
      expect(await dana.api.storyHistory(id)).toHaveLength(3);
  });
  it.todo('US-DELETE-05 (gap): a deleted three-person story stays as a tombstone indefinitely; the removal-request flow that would resolve it is not built (was REM-03)');
  it('US-DELETE-14: the server withholds a deleted story’s content; only history has it (decision 8) (was DEL-07)', async () => {
      const id = await newStory('Locket');
      await dana.api.deleteStory(id);
      for (const viewer of [dana, hart]) {
        const story = await viewer.api.getStory(id);
        expect(story).toMatchObject({ isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null });
        expect(story.people.map((p) => p.id).sort()).toEqual([dad, dana.selfId].sort());
        // Who was in it, not who told it (SEC-8).
        expect(story.people.some((p) => p.isTeller)).toBe(false);
        expect(story.writerIsTeller).toBeNull();
        const listed = (await viewer.api.listStories({ sort: 'created', direction: 'desc', limit: 50 })).items.find((s) => s.id === id);
        expect(listed).toMatchObject({ isDeleted: true, title: null, body: null });
      }
      expect((await dana.api.storyHistory(id))[1]).toMatchObject({ kind: 'content', title: 'Locket', body: bodyOf('Locket') });
  });
});

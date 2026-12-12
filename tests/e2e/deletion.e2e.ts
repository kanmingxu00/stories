import { draft, kind, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area DEL / REM: delete (a restorable tombstone), permanent delete for
 * two-person stories, and the three-or-more-people rule.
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
    await dana.api.grantManager(dad, hart.email);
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

  it('US-DELETE-03: permanent delete is a second step after delete, and erases every version (was DEL-04)', async () => {
    const id = await newStory('Letter');
    await dana.api.editStory(id, same('Letter'));
    const count = (await dana.api.getProfile(dad)).storyCount;

    expect(await refusal(dana.api.purgeStory(id))).toEqual({ kind: 'invalid', message: 'Delete the story first.' });
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: false, versionCount: 2 });

    await dana.api.deleteStory(id);
    await dana.api.purgeStory(id);
    for (const viewer of [dana, hart]) {
      expect(await kind(viewer.api.getStory(id))).toBe('not_found');
      expect(await kind(viewer.api.storyHistory(id))).toBe('not_found');
      expect(await visibleTitles(viewer.api)).not.toContain('Letter');
    }
    expect(await kind(dana.api.purgeStory(id))).toBe('not_found');
    expect(await kind(dana.api.restoreVersion(id, id))).toBe('not_found');
    expect((await dana.api.getProfile(dad)).storyCount).toBe(count - 1);
  });

  it('US-DELETE-03: with two people in a story, either side can delete it and erase it (was DEL-05)', async () => {
    const id = await newStory('Diary');
    await hart.api.deleteStory(id);
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: true, lastEditorName: 'Hart', lastEditedByMe: false });
    await hart.api.purgeStory(id);
    expect(await kind(dana.api.getStory(id))).toBe('not_found');
  });

  it('US-DELETE-04: a story with three or more people can be deleted and restored, but not erased by one side (was REM-01)', async () => {
    const id = await dana.api.createStory(draft(dana.selfId, `${tok('Dad', dad)} and ${tok('Gran', gran)} danced.`, { title: 'Dance' }));
    await dana.api.deleteStory(id);
    expect(await dana.api.getStory(id)).toMatchObject({ isDeleted: true, canPurge: false });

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
  it.todo('US-DELETE-09 (gap): permanent delete needs no agreement from the other side, who is not told (decisions.md open question a) (was DEL-06)');
  it('US-DELETE-14: the server withholds a deleted story’s content; only history has it (decision 8) (was DEL-07)', async () => {
      const id = await newStory('Locket');
      await dana.api.deleteStory(id);
      for (const viewer of [dana, hart]) {
        const story = await viewer.api.getStory(id);
        expect(story).toMatchObject({ isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null });
        expect(story.people.map((p) => p.id).sort()).toEqual([dad, dana.selfId].sort());
        const listed = (await viewer.api.listStories({ sort: 'created', direction: 'desc', limit: 50 })).items.find((s) => s.id === id);
        expect(listed).toMatchObject({ isDeleted: true, title: null, body: null });
      }
      expect((await dana.api.storyHistory(id))[1]).toMatchObject({ kind: 'content', title: 'Locket', body: bodyOf('Locket') });
  });
});

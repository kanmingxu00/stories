import { addHelper, draft, kind, nobody, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area VER: every edit appends a version, co-owners edit within limits,
 * visibility follows the latest version, and any version can be restored.
 * Hugo manages Dad only; Gran and Aunt Bea are Vera's alone.
 */
describe('VER: editing, version history and restore', () => {
  let vera: User;
  let hugo: User;
  let dad: string;
  let gran: string;

  /** A fresh two-person story (Vera + Dad) so each test stands alone. */
  const newStory = (title: string) => vera.api.createStory(draft(vera.selfId, `${tok('Dad', dad)} — ${title}.`, { title }));
  const bodyOf = (title: string) => `${tok('Dad', dad)} — ${title}.`;

  beforeAll(async () => {
    vera = await signUp('Vera', 'history');
    hugo = await signUp('Hugo', 'history');
    dad = await vera.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await vera.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    await addHelper(vera, dad, hugo);
  });

  it('US-VERSION-01: editing adds a new version and leaves the old one untouched (was VER-01)', async () => {
    const id = await newStory('Fishing');
    const before = await vera.api.getStory(id);
    await vera.api.editStory(id, {
      tellerProfileId: vera.selfId,
      title: 'Fishing at the lake',
      body: `${bodyOf('Fishing')} We caught nothing.`,
      occurred: { from: { year: 2003, month: 7, day: 12 } },
    });
    const after = await vera.api.getStory(id);
    expect(after).toMatchObject({
      title: 'Fishing at the lake',
      body: `${bodyOf('Fishing')} We caught nothing.`,
      occurred: { from: { year: 2003, month: 7, day: 12 } },
      versionCount: 2,
      createdAt: before.createdAt,
    });
    expect(after.currentVersionId).not.toBe(before.currentVersionId);

    const history = await vera.api.storyHistory(id);
    expect(history.map((v) => v.number)).toEqual([2, 1]);
    expect(history[0].id).toBe(after.currentVersionId);
    expect(history[1]).toMatchObject({ id: before.currentVersionId, title: 'Fishing', body: bodyOf('Fishing'), occurred: before.occurred });
  });

  it('US-VERSION-03: history shows who changed what and when, from the reader’s point of view (was VER-02)', async () => {
    const id = await newStory('Radio');
    await hugo.api.editStory(id, draft(vera.selfId, `${bodyOf('Radio')} It only got one station.`, { title: 'Radio' }));

    const mine = await vera.api.storyHistory(id);
    expect(mine.map((v) => [v.number, v.kind, v.editorName, v.editedByMe])).toEqual([
      [2, 'content', 'Hugo', false],
      [1, 'content', 'Vera', true],
    ]);
    expect(mine[0]).toMatchObject({ tellerProfileId: vera.selfId, tellerName: 'Vera Tester', tellerIsMe: true, restoredFromNumber: null });
    expect(Date.parse(mine[0].createdAt)).toBeGreaterThanOrEqual(Date.parse(mine[1].createdAt));

    const theirs = await hugo.api.storyHistory(id);
    expect(theirs.map((v) => [v.number, v.editedByMe, v.tellerIsMe])).toEqual([
      [2, true, false],
      [1, false, false],
    ]);
    expect(theirs.map((v) => v.id)).toEqual(mine.map((v) => v.id));
  });

  it('US-VERSION-02: saving without changing anything adds no version (was VER-03)', async () => {
    const id = await newStory('Hat');
    const same = draft(vera.selfId, bodyOf('Hat'), { title: 'Hat' });
    expect(await refusal(vera.api.editStory(id, same))).toEqual({ kind: 'invalid', message: 'Nothing has changed.' });
    expect(await kind(vera.api.editStory(id, { ...same, title: '  Hat ', body: ` ${same.body}  ` }))).toBe('invalid');
    expect((await vera.api.getStory(id)).versionCount).toBe(1);
    // Changing only the date is a change.
    await vera.api.editStory(id, { ...same, occurred: { from: { year: 2003 } } });
    expect((await vera.api.getStory(id)).versionCount).toBe(2);
  });

  it('US-COMPOSE-02: an edit obeys the same rules as a new story (was VER-04)', async () => {
    const id = await newStory('Rules');
    expect(await kind(vera.api.editStory(id, draft(vera.selfId, 'Nobody else now.', { title: 'Rules' })))).toBe('invalid');
    expect(await kind(vera.api.editStory(id, draft(vera.selfId, '   ', { title: 'Rules' })))).toBe('invalid');
    expect(await kind(vera.api.editStory(id, draft(vera.selfId, bodyOf('Rules'), { title: 'T'.repeat(121) })))).toBe('invalid');
    expect(await kind(vera.api.editStory(id, draft(vera.selfId, bodyOf('Rules'), { title: 'Rules', occurred: { from: { year: 2003, month: 13 } } })))).toBe('invalid');
    expect(await kind(vera.api.editStory(id, draft(vera.selfId, `${bodyOf('Rules')} ${tok('Hugo', hugo.selfId)}`, { title: 'Rules' })))).toBe('forbidden');
    expect((await vera.api.getStory(id)).versionCount).toBe(1);
  });

  it('US-VERSION-05: a co-owner keeps what was already there; only the teller’s side can add people (was VER-05)', async () => {
    const id = await newStory('Garden');
    const base = bodyOf('Garden');
    // Hugo did not choose Vera as teller and could not have; he may keep her.
    await hugo.api.editStory(id, draft(vera.selfId, `${base} The beans won.`, { title: 'Garden' }));
    // He cannot bring in Gran, as teller or as a mention.
    expect(await kind(hugo.api.editStory(id, draft(gran, `${base} ${tok('Vera', vera.selfId)} helped.`, { title: 'Garden' })))).toBe('forbidden');
    expect(await kind(hugo.api.editStory(id, draft(vera.selfId, `${base} ${tok('Gran', gran)} watched.`, { title: 'Garden' })))).toBe('forbidden');
    expect((await vera.api.getStory(id)).versionCount).toBe(2);
    // Nor himself, though it is his own page: adding a person belongs to the teller's side
    // and the story's writer (owner answer 1, 2026-12-25). Nor retell it in Dad's voice (MC-1, 2026-12-13).
    expect(await kind(hugo.api.editStory(id, draft(vera.selfId, `${base} ${tok('Hugo', hugo.selfId)} dug.`, { title: 'Garden' })))).toBe('forbidden');
    expect(await kind(hugo.api.editStory(id, draft(dad, `${tok('Vera', vera.selfId)} and ${tok('Hugo', hugo.selfId)} dug my garden.`, { title: 'Garden' })))).toBe('forbidden');
    expect(await vera.api.getStory(id)).toMatchObject({ versionCount: 2, tellerProfileId: vera.selfId });
    // Vera tells it, so she can.
    await vera.api.editStory(id, draft(vera.selfId, `${base} ${tok('Gran', gran)} watched.`, { title: 'Garden' }));
    const story = await vera.api.getStory(id);
    expect(story.people.map((p) => p.id).sort()).toEqual([dad, vera.selfId, gran].sort());
  });

  it('US-VERSION-03: versions from before someone was in the story are not shown to them, nor restorable (SEC-5)', async () => {
    const id = await vera.api.createStory(draft(vera.selfId, `${tok('Gran', gran)} says Dad never could cook.`, { title: 'Stew' }));
    await vera.api.editStory(id, draft(vera.selfId, `${tok('Gran', gran)} made stew for ${tok('Dad', dad)}.`, { title: 'Stew' }));
    const all = await vera.api.storyHistory(id);
    expect(all.map((v) => v.number)).toEqual([2, 1]);

    const his = await hugo.api.storyHistory(id);
    expect(his.map((v) => v.number)).toEqual([2]);
    expect(JSON.stringify(his)).not.toContain('never could cook');
    expect(await refusal(hugo.api.restoreVersion(id, all[1].id))).toEqual(await refusal(hugo.api.restoreVersion(id, nobody())));
  });

  it('US-MENTION-06: who can see a story follows who is in its latest version (was VER-06)', async () => {
    const id = await newStory('Attic');
    expect(await kind(hugo.api.getStory(id))).toBe('ok');

    // Vera rewrites it to be about Gran instead of Dad: Hugo's link to it is gone.
    await vera.api.editStory(id, draft(vera.selfId, `${tok('Gran', gran)} — Attic.`, { title: 'Attic' }));
    expect(await kind(hugo.api.getStory(id))).toBe('not_found');
    expect(await kind(hugo.api.storyHistory(id))).toBe('not_found');
    expect(await visibleTitles(hugo.api)).not.toContain('Attic');
    expect(await visibleTitles(vera.api, dad)).not.toContain('Attic');
    expect(await visibleTitles(vera.api, gran)).toContain('Attic');

    // Restoring the first version brings Dad, and so Hugo, back.
    const history = await vera.api.storyHistory(id);
    await vera.api.restoreVersion(id, history[history.length - 1].id);
    expect((await hugo.api.getStory(id)).title).toBe('Attic');
    expect(await visibleTitles(vera.api, gran)).not.toContain('Attic');
  });

  it('US-VERSION-04: restoring an earlier version copies it forward as a new version (was VER-07)', async () => {
    const id = await newStory('Boat');
    await vera.api.editStory(id, draft(vera.selfId, `${bodyOf('Boat')} It sank.`, { title: 'The boat', occurred: { from: { year: 1999 } } }));
    const [, first] = await vera.api.storyHistory(id);

    await hugo.api.restoreVersion(id, first.id);
    const story = await vera.api.getStory(id);
    expect(story).toMatchObject({ title: 'Boat', body: bodyOf('Boat'), occurred: first.occurred, versionCount: 3, isDeleted: false, lastEditorName: 'Hugo' });

    const history = await vera.api.storyHistory(id);
    expect(history.map((v) => [v.number, v.kind, v.restoredFromNumber, v.editorName])).toEqual([
      [3, 'content', 1, 'Hugo'],
      [2, 'content', null, 'Vera'],
      [1, 'content', null, 'Vera'],
    ]);
    // The restored copy sorts by its own date again.
    const byDate = await vera.api.listStories({ profileId: dad, sort: 'occurred', direction: 'asc', limit: 50 });
    const boat = byDate.items.find((s) => s.id === id);
    expect(boat?.occurred).toEqual(first.occurred);
  });

  it('US-VERSION-04: only a real, different version of this story can be restored (was VER-08)', async () => {
    const id = await newStory('Kite');
    const other = await newStory('Other');
    await vera.api.editStory(id, draft(vera.selfId, `${bodyOf('Kite')} It flew.`, { title: 'Kite' }));
    const [current, first] = await vera.api.storyHistory(id);
    const [foreign] = await vera.api.storyHistory(other);

    expect(await refusal(vera.api.restoreVersion(id, current.id))).toEqual({ kind: 'invalid', message: 'This is already the current version.' });
    const missing = await refusal(vera.api.restoreVersion(id, nobody()));
    expect(missing?.kind).toBe('invalid');
    expect(await refusal(vera.api.restoreVersion(id, foreign.id))).toEqual(missing);

    await vera.api.deleteStory(id);
    const [tombstone] = await vera.api.storyHistory(id);
    expect(tombstone.kind).toBe('deleted');
    expect(await refusal(vera.api.restoreVersion(id, tombstone.id))).toEqual(missing);
    expect((await vera.api.getStory(id)).versionCount).toBe(3);

    await vera.api.restoreVersion(id, first.id);
    expect(await vera.api.getStory(id)).toMatchObject({ title: 'Kite', body: bodyOf('Kite'), versionCount: 4, isDeleted: false });
  });

  it('US-VERSION-07: two people saving at the same moment both get a version; nothing is lost (was VER-09)', async () => {
    const id = await newStory('Race');
    const results = await Promise.all([
      kind(vera.api.editStory(id, draft(vera.selfId, `${bodyOf('Race')} Vera says she won.`, { title: 'Race' }))),
      kind(hugo.api.editStory(id, draft(vera.selfId, `${bodyOf('Race')} Hugo says Dad won.`, { title: 'Race' }))),
    ]);
    expect(results).toEqual(['ok', 'ok']);
    const history = await vera.api.storyHistory(id);
    expect(history.map((v) => v.number)).toEqual([3, 2, 1]);
    expect(history.map((v) => v.editorName).slice(0, 2).sort()).toEqual(['Hugo', 'Vera']);
    expect((await vera.api.getStory(id)).versionCount).toBe(3);
  });

  it.todo('US-OFFLINE-05 (gap): there is no edit-conflict warning — the later of two simultaneous saves silently becomes current (was VER-10)');
  it.todo('US-VERSION-11 (gap): any co-owner can edit another party out of a story, which removes that party’s access to it and its history (decisions.md open question c) (was VER-11)');
  it('US-VERSION-12: restoring is checked like an edit: no bringing back someone you could not add (decision 5) (was VER-12)', async () => {
    const id = await vera.api.createStory(draft(vera.selfId, `${tok('Dad', dad)} and ${tok('Gran', gran)} argued.`, { title: 'Argument' }));
    await vera.api.editStory(id, draft(vera.selfId, `${tok('Dad', dad)} argued.`, { title: 'Argument' }));
    const [, first] = await vera.api.storyHistory(id);
    // Hugo manages Dad only; version 1 would bring Gran back.
    expect(await kind(hugo.api.restoreVersion(id, first.id))).toBe('forbidden');
    expect((await vera.api.getStory(id)).versionCount).toBe(2);
    // Vera owns Gran, so she can.
    await vera.api.restoreVersion(id, first.id);
    expect((await vera.api.getStory(id)).people.map((p) => p.id).sort()).toEqual([dad, gran, vera.selfId].sort());
  });
  it.todo('US-VERSION-03 (gap): history is returned whole, not paginated (was VER-13)');
});

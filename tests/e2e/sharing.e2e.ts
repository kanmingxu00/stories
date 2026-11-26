import { draft, kind, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area SHARE / TELLER: sharing a story with readers (read-only, decision B5)
 * and the teller name saved on each version (owner input 2026-11-26).
 * Tara owns Dad and Gran; Milo manages Gran only; Rhea is a cousin with no
 * access to anyone, who stories get shared with; Odd never gets anything.
 */
describe('SHARE, TELLER: readers and saved teller names', () => {
  let tara: User;
  let milo: User;
  let rhea: User;
  let dad: string;
  let gran: string;
  let flood: string; // told by Dad, about Gran

  beforeAll(async () => {
    tara = await signUp('Tara', 'sharing');
    milo = await signUp('Milo', 'sharing');
    rhea = await signUp('Rhea', 'sharing');
    dad = await tara.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await tara.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    await tara.api.grantManager(gran, milo.email);
    flood = await tara.api.createStory(draft(dad, `${tok('Mom', gran)} rowed us to the church.`, { title: 'The flood' }));
  });

  it('US-SHARE-01: the teller’s side shares a story by email; the reader finds it in their feed, marked as shared', async () => {
    expect(await visibleTitles(rhea.api)).toEqual([]);
    await tara.api.shareStory(flood, `  ${rhea.email.toUpperCase()} `);
    expect(await visibleTitles(rhea.api)).toEqual(['The flood']);
    const story = await rhea.api.getStory(flood);
    expect(story).toMatchObject({ access: 'reader', canShare: false, title: 'The flood', isDeleted: false });
    expect(await tara.api.storyAudience(flood)).toEqual([expect.objectContaining({ profileId: rhea.selfId, displayName: 'Rhea' })]);
    expect((await tara.api.getStory(flood)).access).toBe('coowner');
  });

  it('US-TELLER-01: a reader sees the teller by the name saved when it was written, and the writer’s words for everyone else', async () => {
    const people = (await rhea.api.getStory(flood)).people;
    expect(people).toEqual([
      { id: dad, displayName: 'Dad', isTeller: true, isSelf: false, canOpen: false },
      { id: gran, displayName: 'Mom', isTeller: false, isSelf: false, canOpen: false },
    ]);
    expect(JSON.stringify(people)).not.toMatch(/Walter Marsh|June Marsh/);
    expect(await kind(rhea.api.getProfile(dad))).toBe('not_found');
  });

  it('US-TELLER-02: the saved teller name survives the writer relabelling, and follows the teller when it changes', async () => {
    await tara.api.setLabel(dad, 'Pops');
    expect((await rhea.api.getStory(flood)).people[0].displayName).toBe('Dad');
    // An edit that keeps the teller keeps the saved name, even by someone else.
    await milo.api.editStory(flood, draft(dad, `${tok('Mom', gran)} rowed us to the church in the rain.`, { title: 'The flood' }));
    expect((await rhea.api.getStory(flood)).people[0].displayName).toBe('Dad');
    await tara.api.setLabel(dad, 'Dad');
  });

  it('US-SHARE-02: a reader can read but never change: no edit, delete, restore, history, purge or re-sharing', async () => {
    const forbidden = { kind: 'forbidden', message: 'Only the people in a story can change it.' };
    expect(await refusal(rhea.api.editStory(flood, draft(dad, `${tok('Mom', gran)} rowed.`)))).toEqual(forbidden);
    expect(await refusal(rhea.api.deleteStory(flood))).toEqual(forbidden);
    expect(await refusal(rhea.api.purgeStory(flood))).toEqual(forbidden);
    expect(await refusal(rhea.api.shareStory(flood, milo.email))).toEqual(forbidden);
    expect(await refusal(rhea.api.storyHistory(flood))).toEqual({ kind: 'forbidden', message: 'Only the people in a story can see its history.' });
    const [, first] = await tara.api.storyHistory(flood);
    expect(await kind(rhea.api.restoreVersion(flood, first.id))).toBe('forbidden');
    expect(await kind(rhea.api.storyAudience(flood))).toBe('forbidden');
    expect((await tara.api.getStory(flood)).versionCount).toBe(2);
  });

  it('US-SHARE-03: only the teller’s side can widen the audience; anyone in the story can narrow it', async () => {
    // Milo manages Gran (mentioned), not Dad (the teller).
    expect((await milo.api.getStory(flood)).canShare).toBe(false);
    expect(await refusal(milo.api.shareStory(flood, rhea.email))).toEqual({ kind: 'forbidden', message: "Only the teller's side can share this story." });
    await milo.api.unshareStory(flood, rhea.selfId);
    expect(await visibleTitles(rhea.api)).toEqual([]);
    expect(await kind(rhea.api.getStory(flood))).toBe('not_found');
    await tara.api.shareStory(flood, rhea.email);
  });

  it('US-SHARE-04: sharing refuses unknown emails and people who can already see it', async () => {
    expect(await refusal(tara.api.shareStory(flood, 'nobody-here@test.local'))).toEqual({ kind: 'invalid', message: 'No Stories account uses that email yet.' });
    expect(await refusal(tara.api.shareStory(flood, rhea.email))).toEqual({ kind: 'invalid', message: 'They can already see it.' });
    expect(await refusal(tara.api.shareStory(flood, milo.email))).toEqual({ kind: 'invalid', message: 'They can already see it.' });
  });

  it('US-SHARE-05: a reader can leave a story shared with them', async () => {
    await rhea.api.unshareStory(flood, rhea.selfId);
    expect(await visibleTitles(rhea.api)).toEqual([]);
    expect(await tara.api.storyAudience(flood)).toEqual([]);
    await tara.api.shareStory(flood, rhea.email);
  });

  it('US-SHARE-06: a deleted shared story shows the reader a tombstone with no content', async () => {
    const id = await tara.api.createStory(draft(tara.selfId, `${tok('Dad', dad)} sang.`, { title: 'Song' }));
    await tara.api.shareStory(id, rhea.email);
    await tara.api.deleteStory(id);
    expect(await rhea.api.getStory(id)).toMatchObject({ isDeleted: true, access: 'reader', title: null, body: null });
    expect(await refusal(tara.api.shareStory(id, milo.email))).toEqual({ kind: 'invalid', message: 'Restore this story before sharing it.' });
  });

  it('US-SHARE-07: sharing one story opens nothing else: not the people in it, not their other stories', async () => {
    await tara.api.createStory(draft(dad, `${tok('Mom', gran)} kept bees.`, { title: 'Bees' }));
    expect(await visibleTitles(rhea.api)).not.toContain('Bees');
    expect(await kind(rhea.api.listStories({ profileId: dad, sort: 'created', direction: 'desc' }))).toBe('not_found');
    expect((await rhea.api.listProfiles()).map((p) => p.id)).toEqual([rhea.selfId]);
  });
});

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

  it('US-AUD-03: the teller’s side shares a story by email; the reader finds it in their feed, marked as shared (was SHARE-01)', async () => {
    expect(await visibleTitles(rhea.api)).toEqual([]);
    await tara.api.shareStory(flood, `  ${rhea.email.toUpperCase()} `);
    expect(await visibleTitles(rhea.api)).toEqual(['The flood']);
    const story = await rhea.api.getStory(flood);
    expect(story).toMatchObject({ access: 'reader', canShare: false, title: 'The flood', isDeleted: false });
    expect(await tara.api.storyAudience(flood)).toEqual([expect.objectContaining({ profileId: rhea.selfId, displayName: 'Rhea Tester' })]);
    expect((await tara.api.getStory(flood)).access).toBe('coowner');
  });

  it('US-MENTION-03: a reader sees everyone by their real name; the writer’s words stay in the text (was TELLER-01)', async () => {
    const story = await rhea.api.getStory(flood);
    expect(story.people).toEqual([
      { id: dad, displayName: 'Walter Marsh', isTeller: true, isSelf: false, canOpen: false },
      { id: gran, displayName: 'June Marsh', isTeller: false, isSelf: false, canOpen: false },
    ]);
    expect(story.body).toContain('Mom');
    expect(await kind(rhea.api.getProfile(dad))).toBe('not_found');
  });

  it('US-GHOST-04: a nickname only changes what its owner sees, like a nickname on Discord (was TELLER-02)', async () => {
    await tara.api.setLabel(dad, 'Pops');
    expect((await tara.api.getStory(flood)).people[0].displayName).toBe('Pops');
    expect((await rhea.api.getStory(flood)).people[0].displayName).toBe('Walter Marsh');
    await milo.api.editStory(flood, draft(dad, `${tok('Mom', gran)} rowed us to the church in the rain.`, { title: 'The flood' }));
    expect((await rhea.api.getStory(flood)).people[0].displayName).toBe('Walter Marsh');
    await tara.api.setLabel(dad, 'Dad');
  });

  it('US-AUD-04: a reader can read but never change: no edit, delete, restore, history, purge or re-sharing (was SHARE-02)', async () => {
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

  it('US-AUD-09: only the teller’s side can widen the audience; anyone in the story can narrow it (was SHARE-03)', async () => {
    // Milo manages Gran (mentioned), not Dad (the teller).
    expect((await milo.api.getStory(flood)).canShare).toBe(false);
    expect(await refusal(milo.api.shareStory(flood, rhea.email))).toEqual({ kind: 'forbidden', message: "Only the teller's side can share this story." });
    await milo.api.unshareStory(flood, rhea.selfId);
    expect(await visibleTitles(rhea.api)).toEqual([]);
    expect(await kind(rhea.api.getStory(flood))).toBe('not_found');
    await tara.api.shareStory(flood, rhea.email);
  });

  it('US-AUD-03: sharing refuses unknown emails and people who can already see it (was SHARE-04)', async () => {
    expect(await refusal(tara.api.shareStory(flood, 'nobody-here@test.local'))).toEqual({ kind: 'invalid', message: 'No Stories account uses that email yet.' });
    expect(await refusal(tara.api.shareStory(flood, rhea.email))).toEqual({ kind: 'invalid', message: 'They can already see it.' });
    expect(await refusal(tara.api.shareStory(flood, milo.email))).toEqual({ kind: 'invalid', message: 'They can already see it.' });
  });

  it('US-AUD-08: a reader can leave a story shared with them (was SHARE-05)', async () => {
    await rhea.api.unshareStory(flood, rhea.selfId);
    expect(await visibleTitles(rhea.api)).toEqual([]);
    expect(await tara.api.storyAudience(flood)).toEqual([]);
    await tara.api.shareStory(flood, rhea.email);
  });

  it('US-DELETE-07: a deleted shared story shows the reader a tombstone with no content (was SHARE-06)', async () => {
    const id = await tara.api.createStory(draft(tara.selfId, `${tok('Dad', dad)} sang.`, { title: 'Song' }));
    await tara.api.shareStory(id, rhea.email);
    await tara.api.deleteStory(id);
    expect(await rhea.api.getStory(id)).toMatchObject({ isDeleted: true, access: 'reader', title: null, body: null });
    expect(await refusal(tara.api.shareStory(id, milo.email))).toEqual({ kind: 'invalid', message: 'Restore this story before sharing it.' });
  });

  it('US-AUD-04: sharing one story opens nothing else: not the people in it, not their other stories (was SHARE-07)', async () => {
    await tara.api.createStory(draft(dad, `${tok('Mom', gran)} kept bees.`, { title: 'Bees' }));
    expect(await visibleTitles(rhea.api)).not.toContain('Bees');
    expect(await kind(rhea.api.listStories({ profileId: dad, sort: 'created', direction: 'desc' }))).toBe('not_found');
    expect((await rhea.api.listProfiles()).map((p) => p.id)).toEqual([rhea.selfId]);
  });
});

/**
 * Area AUD / DELETE: what the story screen says about who can see a story is
 * never narrower than the truth (FN-01, FN-05, JOY-17 of 2026-12-12).
 * Alex owns Dad (Walter Rivera) and Mom (June Rivera); Sam manages Dad; Ray
 * manages Mom; June is a cousin a story gets shared with.
 */
describe('AUD, DELETE: the story screen tells the truth about its audience', () => {
  let alex: User;
  let sam: User;
  let ray: User;
  let june: User;
  let dad: string;
  let mom: string;
  let fishing: string; // told by Alex, about Dad
  let picnic: string; // told by Alex, about Dad and Mom
  let whistle: string; // Dad's own story, written down by Alex

  beforeAll(async () => {
    alex = await signUp('Alex', 'audience');
    sam = await signUp('Sam', 'audience');
    ray = await signUp('Ray', 'audience');
    june = await signUp('June', 'audience');
    dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });
    mom = await alex.api.createProfile({ name: 'June Rivera', label: 'Mom' });
    await alex.api.grantManager(dad, sam.email);
    await alex.api.grantManager(mom, ray.email);
    fishing = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} taught me to fish.`, { title: 'Fishing trip' }));
    picnic = await alex.api.createStory(
      draft(alex.selfId, `${tok('Dad', dad)} and ${tok('Mom', mom)} packed a picnic.`, { title: 'Picnic' }),
    );
    whistle = await alex.api.createStory(draft(dad, `${tok('Mom', mom)} taught me to whistle.`, { title: 'Whistling' }));
  });

  it('US-AUD-07: a manager of Dad is named in the audience of a story about Dad, and can read it', async () => {
    expect((await alex.api.getStory(fishing)).lookedAfterBy).toEqual(['Sam']);
    expect(await visibleTitles(sam.api)).toContain('Fishing trip');
    expect((await sam.api.getStory(fishing)).lookedAfterBy).toEqual(['Alex']);
    expect((await alex.api.getStory(picnic)).lookedAfterBy).toEqual(['Sam', 'Ray']);
    // Nobody is named from a profile the viewer can't open: Sam doesn't look after Mom, so Ray stays unnamed.
    expect((await sam.api.getStory(picnic)).lookedAfterBy).toEqual(['Alex']);
  });

  it('US-HOME-04: the reader note names who actually shared it, not who wrote it (was AUD-04)', async () => {
    // Dad told it and Alex wrote it down; Sam looks after Dad, so Sam is on the teller's side and may share it.
    await sam.api.shareStory(whistle, june.email);
    expect(await june.api.getStory(whistle)).toMatchObject({
      access: 'reader',
      createdByName: 'Alex',
      sharedByName: 'Sam',
      lookedAfterBy: [],
    });
    expect((await alex.api.getStory(whistle)).sharedByName).toBeNull();
  });

  it('US-DELETE-01: the delete warning is true: everyone who could see it sees it was deleted; anyone looking after someone in it can bring it back', async () => {
    // "The people in it, whoever looks after them, and anyone it's shared with will see that it was deleted."
    await alex.api.shareStory(fishing, june.email);
    await alex.api.deleteStory(fishing);
    for (const u of [alex, sam]) {
      expect(await u.api.getStory(fishing)).toMatchObject({ isDeleted: true, access: 'coowner', title: null, body: null });
    }
    expect(await june.api.getStory(fishing)).toMatchObject({ isDeleted: true, access: 'reader', title: null, body: null });
    // "You, or anyone who looks after the people in it, can bring it back from History."
    await sam.api.restoreVersion(fishing, (await sam.api.getStory(fishing)).currentVersionId);
    expect((await june.api.getStory(fishing)).isDeleted).toBe(false);

    // Three or more people: the same holds, and it can't be erased yet, which the warning never promises.
    await alex.api.deleteStory(picnic);
    for (const u of [alex, sam, ray]) {
      expect(await u.api.getStory(picnic)).toMatchObject({ isDeleted: true, canPurge: false });
    }
    await ray.api.restoreVersion(picnic, (await ray.api.getStory(picnic)).currentVersionId);
    expect((await alex.api.getStory(picnic)).isDeleted).toBe(false);
  });
});

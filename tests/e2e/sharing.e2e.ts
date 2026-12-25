import { audienceRows, mayHaveOtherHelpers } from '@/domain/audience';

import { addHelper, draft, kind, refusal, signedOut, signUp, tok, type User, visibleTitles } from './support/stack';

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
    await addHelper(tara, gran, milo);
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
    await addHelper(alex, dad, sam);
    await addHelper(alex, mom, ray);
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

  it('US-AUD-07: everyone named in seenBy can read the story, and everyone who can read it is named or covered', async () => {
    const cast = [alex, sam, ray, june];
    for (const story of [fishing, picnic, whistle]) {
      const canRead: User[] = [];
      for (const u of cast) if ((await kind(u.api.getStory(story))) === 'ok') canRead.push(u);
      for (const viewer of cast) {
        if (!canRead.includes(viewer)) continue;
        const { access, seenBy } = await viewer.api.getStory(story);
        if (access === 'reader') {
          expect(seenBy).toBeNull();
          continue;
        }
        if (!seenBy) throw new Error('seenBy is missing');
        // Accounts by the name they chose; their own pages by their full name. A 'page' says nothing about an account.
        const named = [
          ...seenBy.people.map((p) => cast.find((u) => u.name === p.name)),
          ...seenBy.others.filter((o) => o.kind !== 'page').map((o) => cast.find((u) => u.fullName === o.name)),
        ];
        for (const u of named) expect(canRead).toContain(u);

        // What the sheet shows: its rows, then the people it is shared with.
        const rows = audienceRows(seenBy).map((r) => r.name);
        const shared = (await viewer.api.storyAudience(story)).map((m) => m.displayName);
        const covered = mayHaveOtherHelpers(seenBy) || shared.length > 0 || rows.some((r) => r.includes('whoever looks after'));
        const missing = canRead.filter((u) => u !== viewer && ![u.name, u.fullName].some((n) => [...rows, ...shared].includes(n)));
        if (!covered) expect(missing.map((u) => u.name)).toEqual([]);
        // Alex can open every page in these, so nobody is left to a general sentence.
        if (viewer === alex) expect(missing.map((u) => u.name)).toEqual([]);
      }
    }
  });

  it('US-HOME-04: the feed card carries the same audience as the story', async () => {
    for (const u of [alex, sam, ray, june]) {
      const { items } = await u.api.listStories({ sort: 'created', direction: 'desc', limit: 50 });
      expect(items.length).toBeGreaterThan(0);
      for (const card of items) expect(card.seenBy).toEqual((await u.api.getStory(card.id)).seenBy);
    }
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

/**
 * Area AUD / CLAIM / VERSION: sharing follows the person (SEC-2, SEC-3, SEC-4).
 * Alex keeps a page for his dad, which Hana helps look after. Sue shares a
 * story about Bea with Walter; nobody else in the family knows about it.
 * Then Walter says Alex's page is his.
 */
describe('AUD, CLAIM, VERSION: what is shared with someone stays with them', () => {
  let alex: User;
  let hana: User;
  let sue: User;
  let walter: User;
  let dad: string;
  let bea: string;
  let lantern: string; // told by Sue, about Bea; shared with Walter
  let barn: string; // Walter's memory of it

  beforeAll(async () => {
    alex = await signUp('Alex', 'follows');
    hana = await signUp('Hana', 'follows');
    sue = await signUp('Sue', 'follows');
    walter = await signUp('Walter', 'follows');
    dad = await alex.api.createProfile({ name: 'Dad', label: 'Dad' });
    await addHelper(alex, dad, hana);
    bea = await sue.api.createProfile({ name: 'Bea Marsh', label: 'Auntie' });
    lantern = await sue.api.createStory(draft(sue.selfId, `${tok('Auntie', bea)} hid the lantern.`, { title: 'The lantern' }));
    await sue.api.shareStory(lantern, walter.email);
    barn = await walter.api.createStory({ ...draft(walter.selfId, 'I found it in the barn.', { title: 'In the barn' }), replyTo: lantern });
  });

  it('US-CLAIM-07 (SEC-3): saying "That’s me" shows none of the page’s helpers what was shared with me before', async () => {
    const offer = await alex.api.offerProfile(dad, walter.email, 'claim', true);
    await walter.api.respondOffer(offer.id, true);
    expect((await walter.api.me())?.selfProfileId).toBe(dad);

    expect(await walter.api.getStory(lantern)).toMatchObject({ access: 'reader', sharedByName: 'Sue' });
    expect(await visibleTitles(walter.api)).toContain('The lantern');
    for (const helper of [alex, hana]) {
      expect((await helper.api.getProfile(dad)).role).toBe('manager');
      expect(await kind(helper.api.getStory(lantern))).toBe('not_found');
      expect(await kind(helper.api.getStory(barn))).toBe('not_found');
      expect(await visibleTitles(helper.api)).not.toContain('The lantern');
      expect(await helper.api.searchStories('lantern')).toEqual([]);
      expect(await kind(helper.api.unshareStory(lantern, dad))).toBe('not_found');
    }
    // His memory still has the people it had.
    expect((await sue.api.getStory(barn)).body).toBe('I found it in the barn.');

    // Nor what he adds to it from the page they help with.
    const loft = await walter.api.createStory({ ...draft(dad, 'It is in the loft now.', { title: 'In the loft' }), replyTo: lantern });
    expect((await walter.api.getStory(loft)).body).toBe('It is in the loft now.');
    expect((await sue.api.getStory(loft)).body).toBe('It is in the loft now.');
    for (const helper of [alex, hana]) {
      expect(await kind(helper.api.getStory(loft))).toBe('not_found');
      expect(await visibleTitles(helper.api, dad)).not.toContain('In the loft');
      expect(await helper.api.searchStories('loft')).toEqual([]);
      expect(await kind(helper.api.deleteStory(loft))).toBe('not_found');
    }
  });

  it('US-CLAIM-07 (NEW-3): a page called only what its keeper calls them takes the person’s own name', async () => {
    expect((await walter.api.getProfile(dad)).name).toBe(walter.fullName);
    expect(await alex.api.getProfile(dad)).toMatchObject({ name: walter.fullName, label: 'Dad' });
  });

  it('US-AUD-08 (SEC-4): after that, one "stop sharing" really ends it', async () => {
    expect((await sue.api.storyAudience(lantern)).map((a) => a.profileId)).toEqual([dad]);
    await sue.api.unshareStory(lantern, dad);
    expect(await sue.api.storyAudience(lantern)).toEqual([]);
    expect(await kind(walter.api.getStory(lantern))).toBe('not_found');
    expect(await visibleTitles(walter.api)).not.toContain('The lantern');
  });

  it('US-VERSION-05 / US-VERSION-12 (SEC-2): someone in a story keeps its people but can’t add any, by edit or restore; the teller’s side can', async () => {
    const refused = { kind: 'forbidden', message: 'Only whoever tells this story can add someone new to it.' };
    const porch = (extra = '') => draft(alex.selfId, `${tok('Dad', dad)}${extra} fixed the porch.`, { title: 'Porch' });
    const ivy = await hana.api.createProfile({ name: 'Ivy Rivera', label: 'Ivy' });
    await addHelper(hana, ivy, alex);
    const withIvy = porch(` and ${tok('Ivy', ivy)}`);
    const id = await alex.api.createStory(withIvy);
    await alex.api.editStory(id, porch());
    const [, first] = await alex.api.storyHistory(id);

    // Hana is in it through Dad's page. Neither a page she owns nor her own may come in.
    expect(await refusal(hana.api.editStory(id, withIvy))).toEqual(refused);
    expect(await refusal(hana.api.editStory(id, porch(` and ${tok('me', hana.selfId)}`)))).toEqual(refused);
    expect(await refusal(hana.api.restoreVersion(id, first.id))).toEqual(refused);
    expect((await alex.api.getStory(id)).versionCount).toBe(2);

    await hana.api.editStory(id, draft(alex.selfId, `${tok('Dad', dad)} fixed the porch twice.`, { title: 'Porch' }));
    await alex.api.restoreVersion(id, first.id);
    // Taking a mention out is still open to anyone in it.
    await hana.api.editStory(id, porch());
    expect((await alex.api.getStory(id)).people.map((p) => p.id).sort()).toEqual([alex.selfId, dad].sort());
  });
});

/**
 * Area INVITE: a story reaches someone without an account through a
 * single-story invite link (ACT-01, ACT-02, ACT-10; decision B1/B2/B3).
 * Alex owns Dad (Walter Rivera) and makes the link; Priya has no account
 * until she follows it; Dev tries links that no longer work.
 */
describe('INVITE: a single-story invite link', () => {
  let alex: User;
  let dad: string;
  let kite: string;
  let porch: string;

  beforeAll(async () => {
    alex = await signUp('Alex', 'invite');
    dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });
    kite = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} built a kite from newspaper.`, { title: 'The kite' }));
    porch = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the porch.`, { title: 'The porch' }));
  });

  it('US-INVITE-01 / US-INVITE-02 / US-INVITE-03: Alex makes a link; Priya signs up, accepts, reads that story and nothing else', async () => {
    const token = await alex.api.createStoryInvite(kite);
    expect(token).toMatch(/^[0-9a-f]{64}$/);

    // Nothing is readable before an account exists: a signed-out device can't accept.
    expect(await kind(signedOut().api.acceptStoryInvite(token))).not.toBe('ok');

    const priya = await signUp('Priya', 'invite');
    expect(await visibleTitles(priya.api)).toEqual([]);
    expect(await priya.api.acceptStoryInvite(token)).toBe(kite);

    expect(await priya.api.getStory(kite)).toMatchObject({ access: 'reader', canShare: false, title: 'The kite', sharedByName: 'Alex' });
    expect(await visibleTitles(priya.api)).toEqual(['The kite']);
    expect(await kind(priya.api.getStory(porch))).toBe('not_found');
    expect(await kind(priya.api.getProfile(dad))).toBe('not_found');
    expect((await priya.api.listProfiles()).map((p) => p.id)).toEqual([priya.selfId]);
    expect(await alex.api.storyAudience(kite)).toEqual([expect.objectContaining({ profileId: priya.selfId })]);

    // ACT-10: accepting connects the two accounts, both ways.
    expect((await priya.api.listConnections()).map((c) => c.displayName)).toEqual(['Alex']);
    expect((await alex.api.listConnections()).map((c) => c.selfProfileId)).toEqual([priya.selfId]);
  });

  it('US-INVITE-02: a used or made-up link gets one neutral answer that says nothing about the story', async () => {
    const token = await alex.api.createStoryInvite(kite);
    const priya = await signUp('Priya2', 'invite');
    await priya.api.acceptStoryInvite(token);
    const dev = await signUp('Dev', 'invite');
    const neutral = { kind: 'invalid', message: 'This invite link has expired or was already used.' };
    expect(await refusal(dev.api.acceptStoryInvite(token))).toEqual(neutral);
    expect(await refusal(dev.api.acceptStoryInvite('0'.repeat(64)))).toEqual(neutral);
    expect(await visibleTitles(dev.api)).toEqual([]);
    expect(await dev.api.listConnections()).toEqual([]);
  });

  it('US-INVITE-02: only the teller’s side can make a link, and a deleted story cannot be joined', async () => {
    const sam = await signUp('Sam', 'invite');
    await addHelper(alex, dad, sam);
    const tooHigh = await alex.api.createStory(draft(dad, `${tok('Alex', alex.selfId)} flew it too high.`, { title: 'Too high' }));
    // Sam manages Dad, the teller, so Sam may make a link too; a reader may not.
    expect(await kind(sam.api.createStoryInvite(tooHigh))).toBe('ok');
    const token = await alex.api.createStoryInvite(kite);
    const priya = await signUp('Priya3', 'invite');
    await priya.api.acceptStoryInvite(token);
    expect(await refusal(priya.api.createStoryInvite(kite))).toEqual({ kind: 'forbidden', message: 'Only the people in a story can change it.' });

    const late = await alex.api.createStoryInvite(porch);
    await alex.api.deleteStory(porch);
    const dev = await signUp('Dev2', 'invite');
    expect(await refusal(dev.api.acceptStoryInvite(late))).toEqual({
      kind: 'invalid',
      message: 'This invite link has expired or was already used.',
    });
    expect(await kind(dev.api.getStory(porch))).toBe('not_found');
  });

  it('US-INVITE-06: Alex sees the links that still work, cancels one; it no longer works, the other does', async () => {
    const story = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} taught us to whistle.`, { title: 'Whistling' }));
    const first = await alex.api.createStoryInvite(story);
    const second = await alex.api.createStoryInvite(story);
    const listed = await alex.api.storyInvites(story);
    expect(listed.open).toHaveLength(2);
    expect(listed.joined).toEqual([]);
    expect(JSON.stringify(listed)).not.toContain(first);
    expect(JSON.stringify(listed)).not.toContain(second);
    const [cancelled, kept] = listed.open;

    // A stranger learns nothing; a reader may not cancel.
    const dev = await signUp('Dev3', 'invite');
    expect(await kind(dev.api.storyInvites(story))).toBe('not_found');
    expect(await kind(dev.api.revokeStoryInvite(cancelled.id))).toBe('not_found');

    expect(await alex.api.revokeStoryInvite(cancelled.id)).toBeNull();
    expect((await alex.api.storyInvites(story)).open.map((i) => i.id)).toEqual([kept.id]);

    // Which token belongs to which id isn't known to the client: exactly one of the two now works.
    const priya = await signUp('Priya4', 'invite');
    const ray = await signUp('Ray', 'invite');
    const results = [await kind(priya.api.acceptStoryInvite(first)), await kind(ray.api.acceptStoryInvite(second))];
    expect(results.filter((r) => r === 'ok')).toHaveLength(1);
    const [joiner, refused] = results[0] === 'ok' ? [priya, second] : [ray, first];
    const neutral = { kind: 'invalid', message: 'This invite link has expired or was already used.' };
    expect(await refusal(dev.api.acceptStoryInvite(refused))).toEqual(neutral);

    expect(await refusal(joiner.api.revokeStoryInvite(kept.id))).toEqual({
      kind: 'forbidden',
      message: 'Only the people in a story can change it.',
    });
    const after = await alex.api.storyInvites(story);
    expect(after.open).toEqual([]);
    expect(after.joined.map((j) => j.acceptedByName)).toEqual([joiner === priya ? 'Priya4' : 'Ray']);
    expect(await alex.api.revokeStoryInvite(kept.id)).toBe('Someone already used this link, so there was nothing to cancel.');
  });

  it('US-INVITE-01 (ACT-R4-01): without the app, Priya types the short code after signing up; it works once, and spends the link too', async () => {
    const story = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} sang in the car.`, { title: 'Car songs' }));
    const made = await alex.api.createStoryInviteWithCode(story);
    expect(made.token).toMatch(/^[0-9a-f]{64}$/);
    expect(made.code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect(JSON.stringify(await alex.api.storyInvites(story))).not.toContain(made.code);

    expect(await kind(signedOut().api.acceptStoryInviteCode(made.code))).not.toBe('ok');
    const priya = await signUp('Priya5', 'invite');
    expect(await priya.api.acceptStoryInviteCode(` ${made.code.toLowerCase().replace('-', '')} `)).toBe(story);
    expect(await priya.api.getStory(story)).toMatchObject({ access: 'reader', title: 'Car songs' });

    const neutral = { kind: 'invalid', message: "That code didn't work. Check it, or ask whoever sent it for a new one." };
    const dev = await signUp('Dev4', 'invite');
    expect(await refusal(dev.api.acceptStoryInviteCode(made.code))).toEqual(neutral);
    expect(await refusal(dev.api.acceptStoryInviteCode('ZZZZ-ZZZZ'))).toEqual(neutral);
    expect(await refusal(dev.api.acceptStoryInvite(made.token))).toEqual({
      kind: 'invalid',
      message: 'This invite link has expired or was already used.',
    });
    expect(await visibleTitles(dev.api)).toEqual([]);

    // A cancelled code gets the same sentence.
    const other = await alex.api.createStoryInviteWithCode(story);
    const open = (await alex.api.storyInvites(story)).open;
    expect(open).toHaveLength(1);
    await alex.api.revokeStoryInvite(open[0].id);
    expect(await refusal(dev.api.acceptStoryInviteCode(other.code))).toEqual(neutral);

    // Guessing stops: ten failed tries in an hour, then a plain sentence.
    for (let i = 0; i < 7; i += 1) await dev.api.acceptStoryInviteCode('ZZZZ-ZZZZ').catch(() => undefined);
    expect(await refusal(dev.api.acceptStoryInviteCode('ZZZZ-ZZZZ'))).toEqual({
      kind: 'invalid',
      message: 'Too many tries for now. Wait an hour, then try the code again.',
    });
  });
});

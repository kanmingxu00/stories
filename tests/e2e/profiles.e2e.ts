import { auditTrail, draft, kind, nobody, refusal, signUp, tok, type User } from './support/stack';

/**
 * Area SELF / GHOST / PEOPLE: the profile that is me, profiles for people
 * without a login, private relationship labels, and the people list.
 * Hollis starts as an unrelated account and becomes a manager of Dad part-way.
 */
describe('SELF, GHOST, PEOPLE: profiles and the people list', () => {
  let odile: User;
  let hollis: User;
  let dad: string;

  beforeAll(async () => {
    odile = await signUp('Odile', 'profiles');
    hollis = await signUp('Hollis', 'profiles');
  });

  it('US-SELF-01: my own profile is marked as me and is not a ghost (was SELF-01)', async () => {
    const self = await odile.api.getProfile(odile.selfId);
    expect(self).toMatchObject({ name: 'Odile Tester', isSelf: true, isGhost: false, role: 'owner' });
    expect(self.owner).toEqual({ id: odile.accountId, displayName: 'Odile' });
  });

  it('US-SELF-02: I can edit my own profile; my account name is separate (was SELF-02)', async () => {
    await odile.api.updateProfile(odile.selfId, { name: '  Odile Q. Marsh ', bio: ' Keeps the family recipes. ' });
    expect(await odile.api.getProfile(odile.selfId)).toMatchObject({ name: 'Odile Q. Marsh', bio: 'Keeps the family recipes.' });
    expect((await odile.api.me())?.displayName).toBe('Odile');
  });

  it('US-SELF-01: nobody else can see or edit my profile (was SELF-03)', async () => {
    expect(await kind(hollis.api.getProfile(odile.selfId))).toBe('not_found');
    expect(await kind(hollis.api.updateProfile(odile.selfId, { name: 'Hijacked', bio: '' }))).toBe('forbidden');
    expect((await odile.api.getProfile(odile.selfId)).name).toBe('Odile Q. Marsh');
  });

  it('US-GHOST-01: I create a profile for someone with no login and become its owner (was GHOST-01)', async () => {
    dad = await odile.api.createProfile({ name: ' Walter Marsh ', label: ' Dad ', bio: ' Fished every Sunday. ' });
    const detail = await odile.api.getProfile(dad);
    expect(detail).toMatchObject({
      id: dad,
      name: 'Walter Marsh',
      label: 'Dad',
      bio: 'Fished every Sunday.',
      role: 'owner',
      isGhost: true,
      isSelf: false,
      storyCount: 0,
    });
    expect(detail.owner).toEqual({ id: odile.accountId, displayName: 'Odile' });
    expect(detail.managers).toEqual([]);

    const plain = await odile.api.createProfile({ name: 'June Marsh' });
    expect(await odile.api.getProfile(plain)).toMatchObject({ name: 'June Marsh', label: null, bio: '' });
  });

  it('US-GHOST-01: a ghost profile needs a name, and name, relationship and note have limits (was GHOST-02)', async () => {
    const before = (await odile.api.listProfiles()).length;
    expect(await kind(odile.api.createProfile({ name: '' }))).toBe('invalid');
    expect(await kind(odile.api.createProfile({ name: '   ' }))).toBe('invalid');
    expect(await kind(odile.api.createProfile({ name: 'N'.repeat(81) }))).toBe('invalid');
    expect(await kind(odile.api.createProfile({ name: 'Ray Marsh', label: 'L'.repeat(41) }))).toBe('invalid');
    expect(await kind(odile.api.createProfile({ name: 'Ray Marsh', bio: 'B'.repeat(501) }))).toBe('invalid');
    expect(await odile.api.listProfiles()).toHaveLength(before);

    const atLimits = await odile.api.createProfile({ name: 'N'.repeat(80), label: 'L'.repeat(40), bio: 'B'.repeat(500) });
    expect(await odile.api.getProfile(atLimits)).toMatchObject({ name: 'N'.repeat(80), label: 'L'.repeat(40) });
  });

  it('US-GHOST-03: the owner edits a ghost profile; an unrelated account cannot (was GHOST-03)', async () => {
    await odile.api.updateProfile(dad, { name: 'Walter J. Marsh', bio: 'Fished every Sunday, caught little.' });
    expect(await odile.api.getProfile(dad)).toMatchObject({ name: 'Walter J. Marsh', bio: 'Fished every Sunday, caught little.' });
    expect(await kind(odile.api.updateProfile(dad, { name: ' ', bio: '' }))).toBe('invalid');
    expect(await kind(odile.api.updateProfile(dad, { name: 'N'.repeat(81), bio: '' }))).toBe('invalid');
    expect(await kind(odile.api.updateProfile(dad, { name: 'Walter', bio: 'B'.repeat(501) }))).toBe('invalid');

    expect(await kind(hollis.api.updateProfile(dad, { name: 'Hijacked', bio: '' }))).toBe('forbidden');
    expect((await odile.api.getProfile(dad)).name).toBe('Walter J. Marsh');
  });

  it('US-GHOST-04: I choose what I call someone, and can change or clear it (was GHOST-04)', async () => {
    await odile.api.setLabel(dad, ' Pop ');
    expect((await odile.api.getProfile(dad)).label).toBe('Pop');
    expect(await kind(odile.api.setLabel(dad, 'L'.repeat(41)))).toBe('invalid');
    expect((await odile.api.getProfile(dad)).label).toBe('Pop');
    await odile.api.setLabel(dad, '  ');
    expect((await odile.api.getProfile(dad)).label).toBeNull();
    await odile.api.setLabel(dad, 'Dad');

    // No access, no label — and the refusal is the same for a profile that does not exist.
    const hidden = await refusal(hollis.api.setLabel(dad, 'Stranger'));
    expect(hidden?.kind).toBe('forbidden');
    expect(await refusal(hollis.api.setLabel(nobody(), 'Stranger'))).toEqual(hidden);
  });

  it('US-MANAGE-06: a profile shows who owns it and who helps manage it (was GHOST-05)', async () => {
    await odile.api.grantManager(dad, hollis.email);
    for (const viewer of [odile, hollis]) {
      const detail = await viewer.api.getProfile(dad);
      expect(detail.owner).toEqual({ id: odile.accountId, displayName: 'Odile' });
      expect(detail.managers).toEqual([{ id: hollis.accountId, displayName: 'Hollis' }]);
    }
    expect((await hollis.api.getProfile(dad)).role).toBe('manager');
  });

  it('US-MANAGE-02: a manager can edit the profile too (was GHOST-06)', async () => {
    await hollis.api.updateProfile(dad, { name: 'Walter Marsh', bio: 'Fished every Sunday.' });
    expect(await odile.api.getProfile(dad)).toMatchObject({ name: 'Walter Marsh', bio: 'Fished every Sunday.' });
  });

  it('US-PRIVACY-07: what I call someone is private to my account (was GHOST-07)', async () => {
    expect((await hollis.api.getProfile(dad)).label).toBeNull();
    await hollis.api.setLabel(dad, 'Uncle Walt');
    expect((await hollis.api.getProfile(dad)).label).toBe('Uncle Walt');
    expect((await odile.api.getProfile(dad)).label).toBe('Dad');
    expect((await hollis.api.listProfiles()).find((p) => p.id === dad)?.label).toBe('Uncle Walt');
  });

  it('US-GHOST-05: a person added while writing can be mentioned straight away (was GHOST-08)', async () => {
    const ray = await odile.api.createProfile({ name: 'Ray Marsh', label: 'Uncle Ray' });
    const storyId = await odile.api.createStory(draft(odile.selfId, `${tok('Uncle Ray', ray)} taught me to whistle.`));
    expect((await odile.api.getStory(storyId)).people.map((p) => p.id).sort()).toEqual([odile.selfId, ray].sort());
    expect((await odile.api.getProfile(ray)).storyCount).toBe(1);
  });

  it('US-PEOPLE-01: my people list starts with me, then everyone else by what I call them (was PEOPLE-01)', async () => {
    const [anise, clove, basil] = await Promise.all(
      ['Zed Anise', 'Yan Clove', 'Xu Basil'].map((name) => odile.api.createProfile({ name, label: name.split(' ')[1] })),
    );
    const ids = (await odile.api.listProfiles()).map((p) => p.id);
    expect(ids[0]).toBe(odile.selfId);
    const positions = [anise, basil, clove].map((id) => ids.indexOf(id));
    expect(positions.every((i) => i > 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('US-SELF-05: the list tells profiles I own from ones I help manage, and holds nothing else (was PEOPLE-02)', async () => {
    const mine = await odile.api.listProfiles();
    expect(mine.every((p) => p.role === 'owner')).toBe(true);
    expect(mine.filter((p) => p.isSelf).map((p) => p.id)).toEqual([odile.selfId]);

    const theirs = await hollis.api.listProfiles();
    expect(theirs.map((p) => [p.id, p.role, p.isSelf, p.isGhost])).toEqual([
      [hollis.selfId, 'owner', true, false],
      [dad, 'manager', false, true],
    ]);
  });

  it('US-PEOPLE-03: each person shows how many stories involve them (was PEOPLE-03)', async () => {
    const before = (await odile.api.getProfile(dad)).storyCount;
    await odile.api.createStory(draft(odile.selfId, `${tok('Dad', dad)} hummed while he drove.`));
    await odile.api.createStory(draft(dad, `${tok('Odile', odile.selfId)} was born in a snowstorm.`));
    expect((await odile.api.getProfile(dad)).storyCount).toBe(before + 2);
    expect((await hollis.api.listProfiles()).find((p) => p.id === dad)?.storyCount).toBe(before + 2);
  });

  // Gaps in what is built today.
  it.todo('US-PEOPLE-02 (gap, UI only): searching people by name or relationship is filtered on the device; there is no server search to test here (was PEOPLE-04)');
  it.todo('US-PEOPLE-08 (gap): the people list is not paginated (docs/architecture.md, known scale limits) (was PEOPLE-05)');
  it.todo('US-GHOST-06 (gap): there is no way to delete, archive or merge a ghost profile (was GHOST-09)');
  it.todo('US-PEOPLE-03 (gap): storyCount includes deleted stories — confirm that is intended (was PEOPLE-06)');
});

/**
 * Area MEMORIAL (decision 10, US-MEMORIAL-01; audit 2026-12-12, JOY-03): the
 * owner marks someone as passed away. Sam helps manage June; Walter can only
 * read a story she is in.
 */
describe('MEMORIAL: the passed-away marker', () => {
  let alex: User;
  let sam: User;
  let walter: User;

  beforeAll(async () => {
    alex = await signUp('Alex', 'memorial');
    sam = await signUp('Sam', 'memorial');
    walter = await signUp('Walter', 'memorial');
  });

  it('US-MEMORIAL-01: only the owner can set or clear the marker; managers and others cannot', async () => {
    const june = await alex.api.createProfile({ name: 'June Rivera', label: 'Grandma' });
    await alex.api.grantManager(june, sam.email);

    expect(await kind(sam.api.setRemembered(june, true))).toBe('forbidden');
    expect(await kind(walter.api.setRemembered(june, true))).toBe('not_found');
    expect(await kind(alex.api.setRemembered(alex.selfId, true))).toBe('invalid');
    expect(await kind(alex.api.setRemembered(june, true, new Date().getFullYear() + 1))).toBe('invalid');
    expect((await alex.api.getProfile(june)).isRemembered).toBe(false);

    await alex.api.setRemembered(june, true);
    expect(await alex.api.getProfile(june)).toMatchObject({ isRemembered: true, passedYear: null });
    expect((await sam.api.listProfiles()).find((p) => p.id === june)).toMatchObject({ isRemembered: true });
    expect(await kind(sam.api.setRemembered(june, false))).toBe('forbidden');

    await alex.api.setRemembered(june, true, 1999);
    expect((await alex.api.getProfile(june)).passedYear).toBe(1999);

    await alex.api.setRemembered(june, false);
    expect(await alex.api.getProfile(june)).toMatchObject({ isRemembered: false, passedYear: null });
    expect(auditTrail('profile_id', june).map((e) => e.action)).toEqual(
      expect.arrayContaining(['profile.remembered', 'profile.remembered_cleared']),
    );
  });

  it('US-MEMORIAL-01: a remembered profile cannot be claimed, and someone reading about her can tell', async () => {
    const june = await alex.api.createProfile({ name: 'June Rivera', label: 'Grandma' });
    const story = await alex.api.createStory(draft(alex.selfId, `${tok('Grandma', june)} made bread every Sunday.`));
    await alex.api.shareStory(story, walter.email);
    const offer = await alex.api.offerProfile(june, walter.email, 'claim', true);
    expect(await walter.api.isRemembered(june)).toBe(false);
    expect(await kind(sam.api.isRemembered(june))).toBe('not_found');

    await alex.api.setRemembered(june, true);
    expect(await walter.api.isRemembered(june)).toBe(true);
    expect((await alex.api.getProfile(june)).pendingOffer).toBeNull();
    expect(await kind(walter.api.respondOffer(offer.id, true))).toBe('invalid');
    expect(await kind(alex.api.offerProfile(june, walter.email, 'claim', true))).toBe('invalid');
    expect(await kind(walter.api.requestProfile(june, 'claim'))).toBe('invalid');
    expect(await kind(walter.api.requestProfile(june, 'manage'))).toBe('ok');
    expect((await alex.api.getProfile(june)).isGhost).toBe(true);
  });
});

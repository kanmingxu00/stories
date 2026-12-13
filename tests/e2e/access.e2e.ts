import { draft, kind, nobody, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area MGR / OWN: the owner shares a profile with managers, removes them,
 * and hands the profile over. Access changes build on each other, so these
 * tests run in order; each one states the access it starts from.
 */
describe('MGR, OWN: managers and handing a profile over', () => {
  let oona: User; // owns Dad and Gran at the start
  let hank: User;
  let sol: User;
  let stig: User; // never given anything
  let dad: string;
  let gran: string;
  let fishing: string; // told by Oona, about Dad

  const roleOf = async (user: User, profileId: string) =>
    (await user.api.listProfiles()).find((p) => p.id === profileId)?.role ?? null;
  const managersOf = async (viewer: User, profileId: string) => (await viewer.api.getProfile(profileId)).managers.map((m) => m.id);

  beforeAll(async () => {
    oona = await signUp('Oona', 'access');
    hank = await signUp('Hank', 'access');
    sol = await signUp('Sol', 'access');
    stig = await signUp('Stig', 'access');
    dad = await oona.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await oona.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    fishing = await oona.api.createStory(draft(oona.selfId, `${tok('Dad', dad)} woke me at five.`, { title: 'Fishing' }));
  });

  describe('managers', () => {
    it('US-MANAGE-01: the owner adds a manager by their Stories email, and the profile and its stories appear for them (was MGR-01)', async () => {
      expect(await kind(hank.api.getProfile(dad))).toBe('not_found');
      await oona.api.grantManager(dad, hank.email);

      expect(await roleOf(hank, dad)).toBe('manager');
      expect(await hank.api.getProfile(dad)).toMatchObject({ name: 'Walter Marsh', role: 'manager', isGhost: true, label: null });
      expect((await hank.api.getStory(fishing)).title).toBe('Fishing');
      expect(await visibleTitles(hank.api)).toEqual(['Fishing']);
      expect(await visibleTitles(hank.api, dad)).toEqual(['Fishing']);
    });

    it('US-MANAGE-01: a profile can have several managers; emails match whatever their case or spacing (was MGR-02)', async () => {
      await oona.api.grantManager(dad, `  ${sol.email.toUpperCase()} `);
      expect(await managersOf(oona, dad)).toEqual([hank.accountId, sol.accountId]);
      expect(await roleOf(sol, dad)).toBe('manager');
    });

    it('US-MANAGE-01: adding a manager fails clearly for an unknown email or someone who already has access (was MGR-03)', async () => {
      expect(await refusal(oona.api.grantManager(dad, 'nobody-here@test.local'))).toEqual({
        kind: 'invalid',
        message: 'No Stories account uses that email yet.',
      });
      const already = { kind: 'invalid', message: 'They already have access.' };
      expect(await refusal(oona.api.grantManager(dad, hank.email))).toEqual(already);
      expect(await refusal(oona.api.grantManager(dad, oona.email))).toEqual(already);
      expect(await managersOf(oona, dad)).toEqual([hank.accountId, sol.accountId]);
    });

    it('US-MANAGE-02: a manager can tell stories as the profile and work on its stories, within the people they manage (was MGR-04)', async () => {
      // In Dad's voice, about Hank himself.
      const told = await hank.api.createStory(draft(dad, `${tok('young Hank', hank.selfId)} fixed my radio.`, { title: 'Radio' }));
      expect(await oona.api.getStory(told)).toMatchObject({ tellerProfileId: dad, createdByName: 'Hank', createdByMe: false });
      // About Dad, as himself.
      expect(await kind(hank.api.createStory(draft(hank.selfId, `${tok('Walter', dad)} lent me his ladder.`, { title: 'Ladder' })))).toBe('ok');
      // Not about people he has nothing to do with.
      expect(await kind(hank.api.createStory(draft(dad, `${tok('Mum', gran)} baked.`)))).toBe('forbidden');
      expect(await kind(hank.api.createStory(draft(gran, `${tok('Walter', dad)} ate.`)))).toBe('forbidden');

      // Co-edit, delete and restore a story he did not write.
      await hank.api.editStory(fishing, draft(oona.selfId, `${tok('Dad', dad)} woke me at five. We caught nothing.`, { title: 'Fishing' }));
      await hank.api.deleteStory(fishing);
      const history = await hank.api.storyHistory(fishing);
      await hank.api.restoreVersion(fishing, history[1].id);
      expect(await oona.api.getStory(fishing)).toMatchObject({ isDeleted: false, versionCount: 4, lastEditorName: 'Hank' });
    });

    it('US-MANAGE-03: a manager cannot change who has access (was MGR-05)', async () => {
      expect(await kind(hank.api.grantManager(dad, stig.email))).toBe('forbidden');
      expect(await kind(hank.api.revokeManager(dad, sol.accountId))).toBe('forbidden');
      expect(await kind(hank.api.transferOwnership(dad, { email: hank.email }))).toBe('forbidden');
      expect(await kind(hank.api.transferOwnership(dad, { accountId: sol.accountId }))).toBe('forbidden');
      expect(await kind(stig.api.grantManager(dad, stig.email))).toBe('forbidden');
      expect(await kind(stig.api.revokeManager(dad, hank.accountId))).toBe('forbidden');
      expect(await managersOf(oona, dad)).toEqual([hank.accountId, sol.accountId]);
      expect(await roleOf(oona, dad)).toBe('owner');
    });

    it('US-MANAGE-04: the owner cannot be removed, by anyone (was MGR-06)', async () => {
      const refused = { kind: 'forbidden', message: "The owner can't be removed; transfer ownership instead." };
      expect(await refusal(hank.api.revokeManager(dad, oona.accountId))).toEqual(refused);
      expect(await refusal(oona.api.revokeManager(dad, oona.accountId))).toEqual(refused);
      expect(await roleOf(oona, dad)).toBe('owner');
    });

    it('US-MANAGE-04: a manager can step down (was MGR-07)', async () => {
      await sol.api.revokeManager(dad, sol.accountId);
      expect(await kind(sol.api.getProfile(dad))).toBe('not_found');
      expect(await roleOf(sol, dad)).toBeNull();
      expect(await visibleTitles(sol.api)).toEqual([]);
      expect(await managersOf(oona, dad)).toEqual([hank.accountId]);
    });

    it('US-MANAGE-04: the owner removes a manager and their access ends at once (was MGR-08)', async () => {
      await oona.api.revokeManager(dad, hank.accountId);
      expect(await managersOf(oona, dad)).toEqual([]);
      expect(await kind(hank.api.getProfile(dad))).toBe('not_found');
      expect(await kind(hank.api.getStory(fishing))).toBe('not_found');
      expect(await kind(hank.api.editStory(fishing, draft(oona.selfId, `${tok('Dad', dad)} slept in.`, { title: 'Fishing' })))).toBe('not_found');
      expect(await kind(hank.api.updateProfile(dad, { name: 'Changed', bio: '' }))).toBe('forbidden');
      expect(await kind(hank.api.createStory(draft(hank.selfId, `${tok('Walter', dad)} again.`)))).toBe('forbidden');
      expect(await roleOf(hank, dad)).toBeNull();

      const notManager = { kind: 'invalid', message: "They aren't a manager." };
      expect(await refusal(oona.api.revokeManager(dad, hank.accountId))).toEqual(notManager);
      expect(await refusal(oona.api.revokeManager(dad, stig.accountId))).toEqual(notManager);
      expect(await refusal(oona.api.revokeManager(dad, nobody()))).toEqual(notManager);
    });

    it('US-MANAGE-05: a removed manager keeps the stories that involve their own profile, and nothing else (was MGR-09)', async () => {
      // "Radio" and "Ladder" both involve Hank's own profile.
      expect((await visibleTitles(hank.api)).sort()).toEqual(['Ladder', 'Radio']);
      const radio = (await hank.api.listStories({ sort: 'created', direction: 'asc' })).items[0];
      // Dad told "Radio"; Hank has no nickname for him, so he sees his real name.
      expect(radio.people.find((p) => p.id === dad)).toMatchObject({ displayName: 'Walter Marsh', canOpen: false });
      // The owner still has everything the manager wrote.
      expect((await visibleTitles(oona.api, dad)).sort()).toEqual(['Fishing', 'Ladder', 'Radio']);
    });
  });

  describe('handing over', () => {
    it('US-CLAIM-01: only the owner can hand a profile over, and only to a real, different account (was OWN-01)', async () => {
      expect(await kind(stig.api.transferOwnership(dad, { email: stig.email }))).toBe('forbidden');
      expect(await refusal(oona.api.transferOwnership(dad, { email: oona.email }))).toEqual({ kind: 'invalid', message: 'You already own this profile.' });
      expect(await refusal(oona.api.transferOwnership(dad, { accountId: oona.accountId }))).toEqual({ kind: 'invalid', message: 'You already own this profile.' });
      expect(await refusal(oona.api.transferOwnership(dad, { email: 'nobody-here@test.local' }))).toEqual({
        kind: 'invalid',
        message: 'No Stories account uses that email yet.',
      });
      expect(await kind(oona.api.transferOwnership(dad, { accountId: nobody() }))).not.toBe('ok');
      expect(await roleOf(oona, dad)).toBe('owner');
    });

    it('US-CLAIM-02: handing over by email makes them the owner; the previous owner keeps no access (was OWN-02)', async () => {
      await oona.api.transferOwnership(dad, { email: hank.email });

      const detail = await hank.api.getProfile(dad);
      expect(detail).toMatchObject({ role: 'owner', name: 'Walter Marsh' });
      expect(detail.owner).toEqual({ id: hank.accountId, displayName: 'Hank' });
      expect(detail.managers).toEqual([]);

      expect(await kind(oona.api.getProfile(dad))).toBe('not_found');
      expect(await roleOf(oona, dad)).toBeNull();
      expect(await kind(oona.api.updateProfile(dad, { name: 'Mine again', bio: '' }))).toBe('forbidden');
      expect(await kind(oona.api.grantManager(dad, sol.email))).toBe('forbidden');
      expect(await kind(oona.api.transferOwnership(dad, { email: oona.email }))).toBe('forbidden');
      expect(await kind(oona.api.listStories({ profileId: dad, sort: 'created', direction: 'desc' }))).toBe('not_found');
    });

    it('US-CLAIM-04: handing over one profile leaves my other profiles alone (was OWN-03)', async () => {
      expect(await roleOf(oona, gran)).toBe('owner');
      expect(await roleOf(oona, oona.selfId)).toBe('owner');
      expect(await kind(hank.api.getProfile(gran))).toBe('not_found');
    });

    it('US-CLAIM-02: the previous owner still sees stories that involve their own profile, but can no longer add the person to new ones (was OWN-04)', async () => {
      const story = await oona.api.getStory(fishing);
      // Her nickname for him ended with her access, so she sees his real name.
      expect(story.people.find((p) => p.id === dad)).toMatchObject({ displayName: 'Walter Marsh', canOpen: false });
      expect(await kind(oona.api.createStory(draft(oona.selfId, `${tok('Dad', dad)} once more.`)))).toBe('forbidden');
      expect(await kind(oona.api.createStory(draft(dad, `${tok('Oona', oona.selfId)} once more.`)))).toBe('forbidden');
      // "Radio" and "Ladder" (Dad + Hank) no longer involve anyone of Oona's.
      expect(await visibleTitles(oona.api)).toEqual(['Fishing']);
    });

    it('US-CLAIM-03: the new owner runs the profile: shares it, including with the previous owner (was OWN-05)', async () => {
      await hank.api.grantManager(dad, oona.email);
      await hank.api.grantManager(dad, sol.email);
      expect(await managersOf(hank, dad)).toEqual([oona.accountId, sol.accountId]);
      expect(await roleOf(oona, dad)).toBe('manager');
      expect(await kind(oona.api.transferOwnership(dad, { accountId: oona.accountId }))).toBe('forbidden');
    });

    it('US-CLAIM-05: handing over to an existing manager promotes them and keeps the other managers (was OWN-06)', async () => {
      await hank.api.transferOwnership(dad, { accountId: oona.accountId });

      const detail = await oona.api.getProfile(dad);
      expect(detail.role).toBe('owner');
      expect(detail.owner).toEqual({ id: oona.accountId, displayName: 'Oona' });
      expect(detail.managers).toEqual([{ id: sol.accountId, displayName: 'Sol' }]);
      expect(await roleOf(sol, dad)).toBe('manager');
      expect(await kind(hank.api.getProfile(dad))).toBe('not_found');
      // Her label went when her access ended at the handover (decision 9,
      // 2026-11-25), so coming back starts without one.
      expect(detail.label).toBeNull();
    });

    it('US-SELF-08: nobody can hand over the profile that is their own (decision 3) (was OWN-08)', async () => {
      expect(await refusal(oona.api.transferOwnership(oona.selfId, { email: hank.email }))).toEqual({
        kind: 'invalid',
        message: "A profile someone has as their own can't be handed over.",
      });
      expect((await oona.api.getProfile(oona.selfId)).role).toBe('owner');
    });
    it.todo('US-CLAIM-06 / US-MANAGE-08 (gap, awaits owner decision FN-12): a direct handover or manager grant still lands on an account at once, without its consent or any notice; offers ask first (was OWN-09)');
    it('US-CLAIM-01: handing over to an account id that does not exist is refused as "invalid" (was OWN-10)', async () => {
      expect(await refusal(oona.api.transferOwnership(gran, { accountId: nobody() }))).toEqual({
        kind: 'invalid',
        message: 'No Stories account uses that email yet.',
      });
      expect((await oona.api.getProfile(gran)).role).toBe('owner');
    });
    it.todo('US-PRIVACY-03 (gap): adding by email tells an owner whether that email has a Stories account (decisions.md, revisit with invitations) (was MGR-10)');
    it.todo('US-NOTIF-02 (gap): nobody is told when access changes — not the owner when a manager steps down, nor a manager who is added or removed (was MGR-11)');
  });
});

import { copyHtml, gatherCopy, type Copy } from '@/domain/copy';

import { acceptOffer, addHelper, auditTrail, draft, kind, nobody, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area ISO / AUDIT: what other accounts can see and do, that refusals never
 * reveal whether something exists, and the audit trail behind the scenes.
 * Hedy manages Dad only; Sten has nothing to do with this family.
 */
describe('ISO, AUDIT: isolation between accounts', () => {
  let iris: User;
  let hedy: User;
  let sten: User;
  let dad: string;
  let gran: string;
  let aboutDad: string;
  let aboutGran: string;
  let aboutDadVersion: string;

  beforeAll(async () => {
    iris = await signUp('Iris', 'isolation');
    hedy = await signUp('Hedy', 'isolation');
    sten = await signUp('Sten', 'isolation');
    dad = await iris.api.createProfile({ name: 'Walter Marsh', label: 'Dad', bio: 'Fished every Sunday.' });
    gran = await iris.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    aboutDad = await iris.api.createStory(draft(iris.selfId, `${tok('Dad', dad)} woke me at five.`, { title: 'About Dad' }));
    aboutGran = await iris.api.createStory(draft(iris.selfId, `${tok('Gran', gran)} baked.`, { title: 'About Gran' }));
    aboutDadVersion = (await iris.api.getStory(aboutDad)).currentVersionId;
    await addHelper(iris, dad, hedy);
  });

  it('US-AUD-01: a story is seen only by accounts that own or manage someone in it (was ISO-01)', async () => {
    expect((await visibleTitles(iris.api)).sort()).toEqual(['About Dad', 'About Gran']);
    expect(await visibleTitles(hedy.api)).toEqual(['About Dad']);
    expect(await visibleTitles(sten.api)).toEqual([]);
  });

  it('US-GHOST-02: an unrelated account finds nothing of another family anywhere (was ISO-02)', async () => {
    expect((await sten.api.listProfiles()).map((p) => p.id)).toEqual([sten.selfId]);
    for (const direction of ['asc', 'desc'] as const) {
      for (const sort of ['created', 'occurred'] as const) {
        expect(await sten.api.listStories({ sort, direction, limit: 50 })).toEqual({ items: [], nextCursor: null });
      }
    }
    // Filtering by someone else's person does not pry anything loose.
    expect((await sten.api.listStories({ sort: 'created', direction: 'desc', withProfileId: dad })).items).toEqual([]);
    expect((await sten.api.listStories({ sort: 'created', direction: 'desc', profileId: sten.selfId, withProfileId: dad })).items).toEqual([]);
  });

  it('US-PRIVACY-01: looking at something hidden is indistinguishable from looking at something that does not exist (was ISO-03)', async () => {
    const pairs: [string, (id: string) => Promise<unknown>, string][] = [
      ['getProfile', (id) => sten.api.getProfile(id), dad],
      ['getProfile (a real user)', (id) => sten.api.getProfile(id), iris.selfId],
      ['listStories', (id) => sten.api.listStories({ profileId: id, sort: 'created', direction: 'desc' }), dad],
      ['getStory', (id) => sten.api.getStory(id), aboutDad],
      ['storyHistory', (id) => sten.api.storyHistory(id), aboutDad],
    ];
    for (const [name, call, hiddenId] of pairs) {
      const hidden = await refusal(call(hiddenId));
      expect([name, hidden?.kind]).toEqual([name, 'not_found']);
      expect([name, await refusal(call(nobody()))]).toEqual([name, hidden]);
    }
  });

  it('US-PRIVACY-02: trying to change something hidden is refused exactly like something that does not exist, and changes nothing (was ISO-04)', async () => {
    const story = draft(sten.selfId, `${tok('Dad', dad)} rewritten.`, { title: 'Hijacked' });
    const pairs: [string, (id: string) => Promise<unknown>, string, string][] = [
      ['updateProfile', (id) => sten.api.updateProfile(id, { name: 'Hijacked', bio: '' }), dad, 'forbidden'],
      ['setLabel', (id) => sten.api.setLabel(id, 'Mine'), dad, 'forbidden'],
      ['grantManager', (id) => sten.api.grantManager(id, sten.email), dad, 'forbidden'],
      ['revokeManager', (id) => sten.api.revokeManager(id, hedy.accountId), dad, 'forbidden'],
      ['transferOwnership', (id) => sten.api.transferOwnership(id, { email: sten.email }), dad, 'forbidden'],
      ['createStory as them', (id) => sten.api.createStory(draft(id, `${tok('Me', sten.selfId)} hello.`)), dad, 'forbidden'],
      ['createStory about them', (id) => sten.api.createStory(draft(sten.selfId, `${tok('X', id)} hello.`)), dad, 'forbidden'],
      ['editStory', (id) => sten.api.editStory(id, story), aboutDad, 'not_found'],
      ['deleteStory', (id) => sten.api.deleteStory(id), aboutDad, 'not_found'],
      ['restoreVersion', (id) => sten.api.restoreVersion(id, aboutDadVersion), aboutDad, 'not_found'],
      ['purgeStory', (id) => sten.api.purgeStory(id), aboutDad, 'not_found'],
    ];
    for (const [name, call, hiddenId, expected] of pairs) {
      const hidden = await refusal(call(hiddenId));
      expect([name, hidden?.kind]).toEqual([name, expected]);
      expect([name, await refusal(call(nobody()))]).toEqual([name, hidden]);
    }

    expect(await iris.api.getProfile(dad)).toMatchObject({ name: 'Walter Marsh', bio: 'Fished every Sunday.', label: 'Dad' });
    expect((await iris.api.getProfile(dad)).managers.map((m) => m.id)).toEqual([hedy.accountId]);
    expect(await iris.api.getStory(aboutDad)).toMatchObject({ title: 'About Dad', versionCount: 1, isDeleted: false });
    expect(await visibleTitles(sten.api)).toEqual([]);
  });

  it('US-AUD-01: a manager is let into one profile, not the rest of the family (was ISO-05)', async () => {
    expect((await hedy.api.listProfiles()).map((p) => p.id)).toEqual([hedy.selfId, dad]);
    expect(await kind(hedy.api.getProfile(gran))).toBe('not_found');
    expect(await kind(hedy.api.getProfile(iris.selfId))).toBe('not_found');
    expect(await kind(hedy.api.getStory(aboutGran))).toBe('not_found');
    expect(await kind(hedy.api.deleteStory(aboutGran))).toBe('not_found');
    expect(await kind(hedy.api.updateProfile(gran, { name: 'Changed', bio: '' }))).toBe('forbidden');
    expect(await kind(hedy.api.listStories({ profileId: gran, sort: 'created', direction: 'desc' }))).toBe('not_found');
    expect((await hedy.api.listStories({ profileId: dad, withProfileId: gran, sort: 'created', direction: 'desc' })).items).toEqual([]);
  });

  it('US-PRIVACY-01: a deleted story is as invisible to outsiders as a live one (was ISO-06)', async () => {
    const id = await iris.api.createStory(draft(iris.selfId, `${tok('Gran', gran)} whispered.`, { title: 'Secret' }));
    const before = await refusal(hedy.api.getStory(id));
    await iris.api.deleteStory(id);
    expect(await refusal(hedy.api.getStory(id))).toEqual(before);
    expect(await refusal(sten.api.purgeStory(id))).toEqual(await refusal(sten.api.purgeStory(nobody())));
    await iris.api.purgeStory(id);
    expect(await refusal(hedy.api.getStory(id))).toEqual(before);
  });

  it('US-DELETE-12: every step in a story’s life is recorded with who did it, and the record outlives the story (was AUDIT-01)', async () => {
    const id = await iris.api.createStory(draft(iris.selfId, `${tok('Dad', dad)} kept a ledger.`, { title: 'Ledger' }));
    await hedy.api.editStory(id, draft(iris.selfId, `${tok('Dad', dad)} kept a ledger. In pencil.`, { title: 'Ledger' }));
    await iris.api.deleteStory(id);
    const history = await iris.api.storyHistory(id);
    await hedy.api.restoreVersion(id, history[history.length - 1].id);
    await iris.api.deleteStory(id);
    await sten.api.deleteStory(id).catch(() => undefined); // refused: leaves no trace
    await iris.api.purgeStory(id); // Hedy looks after Dad too, so this only starts the 30 days.

    expect(auditTrail('story_id', id).map((e) => [e.action, e.actorId])).toEqual([
      ['story.created', iris.accountId],
      ['story.edited', hedy.accountId],
      ['story.deleted', iris.accountId],
      ['story.restored', hedy.accountId],
      ['story.deleted', iris.accountId],
      ['story.purge_started', iris.accountId],
    ]);

    // Nobody but Iris looks after Gran: erased at once, and the record stays.
    const gone = await iris.api.createStory(draft(iris.selfId, `${tok('Gran', gran)} kept a ledger.`, { title: 'Ledger' }));
    await iris.api.deleteStory(gone);
    await iris.api.purgeStory(gone);
    expect(await kind(iris.api.getStory(gone))).toBe('not_found');
    expect(auditTrail('story_id', gone).map((e) => [e.action, e.actorId])).toEqual([
      ['story.created', iris.accountId],
      ['story.deleted', iris.accountId],
      ['story.purged', iris.accountId],
    ]);
  });

  it('US-OPS-01: every change to who can reach a profile is recorded with who did it and to whom (was AUDIT-02)', async () => {
    const ray = await iris.api.createProfile({ name: 'Ray Marsh' });
    await iris.api.updateProfile(ray, { name: 'Raymond Marsh', bio: '' });
    await addHelper(iris, ray, hedy);
    await sten.api.grantManager(ray, sten.email).catch(() => undefined); // refused: leaves no trace
    await iris.api.revokeManager(ray, hedy.accountId);
    await iris.api.transferOwnership(ray, { email: hedy.email });
    await acceptOffer(hedy, ray);

    // Offers name nobody until they are accepted (FN-12).
    expect(auditTrail('profile_id', ray)).toEqual([
      { action: 'profile.created', actorId: iris.accountId, targetId: '' },
      { action: 'profile.updated', actorId: iris.accountId, targetId: '' },
      { action: 'access.offered', actorId: iris.accountId, targetId: '' },
      { action: 'access.granted', actorId: iris.accountId, targetId: hedy.accountId },
      { action: 'access.revoked', actorId: iris.accountId, targetId: hedy.accountId },
      { action: 'profile.offered', actorId: iris.accountId, targetId: '' },
      { action: 'ownership.transferred', actorId: iris.accountId, targetId: hedy.accountId },
    ]);
    expect(auditTrail('profile_id', hedy.selfId).map((e) => [e.action, e.actorId])).toEqual([['account.created', hedy.accountId]]);
  });

  it.todo('US-OPS-02 (gap): nobody can read the audit trail through the app — there is no API for it (was AUDIT-03)');
  it.todo('US-OPS-02 (gap): story events are not linked to the profiles involved, so "what happened to Dad’s stories" cannot be answered from the trail (was AUDIT-04)');
  it('US-PRIVACY-10: a relationship label ends with the access it was set under (decision 9) (was ISO-07)', async () => {
    await hedy.api.setLabel(dad, 'Pops');
    await iris.api.revokeManager(dad, hedy.accountId);
    await addHelper(iris, dad, hedy);
    expect((await hedy.api.getProfile(dad)).label).toBeNull();
  });

  it('US-MENTION-03: names are nicknames: the writer’s names stay in the text, everyone else sees real names (owner input 2026-11-26) (was ISO-08)', async () => {
    const id = await iris.api.createStory(draft(iris.selfId, `${tok('Dad', dad)} and ${tok('Granny June', gran)} picked plums.`, { title: 'Plums' }));
    const story = await hedy.api.getStory(id);
    expect(story.people.find((p) => p.id === gran)).toMatchObject({ displayName: 'June Marsh', canOpen: false });
    expect(story.people.find((p) => p.id === iris.selfId)).toMatchObject({ displayName: 'Iris Tester', canOpen: false });
    // Hedy has no nickname for Dad, so she sees his real name too; the story text is unchanged.
    expect(story.people.find((p) => p.id === dad)).toMatchObject({ displayName: 'Walter Marsh' });
    expect(story.body).toContain('Granny June');
  });

  // Last: Sten stops being a stranger here.
  it('US-EXPORT-01: a saved copy holds what its maker can read, all of it and nothing else, and no email, id or nickname', async () => {
    const copyOf = async (user: User): Promise<{ copy: Copy; html: string; titles: string[] }> => {
      const copy = (await gatherCopy(user.api, () => false, 2))!;
      return { copy, html: copyHtml(copy), titles: copy.stories.map((s) => s.title).sort() };
    };
    const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

    // The nickname is Iris's alone and is not in any story's text.
    const pearl = await iris.api.createProfile({ name: 'Pearl Marsh', label: 'Nonnie' });
    const shared = await iris.api.createStory(draft(iris.selfId, `${tok('Pearl', pearl)} sold buttons.`, { title: 'Buttons' }));
    await iris.api.createStory(draft(pearl, `${tok('Iris', iris.selfId)} was born in a storm.`, { title: 'Storm', occurred: null }));
    const gone = await iris.api.createStory(draft(iris.selfId, `${tok('Pearl', pearl)} hid the marmalade.`, { title: 'Marmalade' }));
    await iris.api.deleteStory(gone);

    const stranger = await copyOf(sten);
    expect(stranger.titles).toEqual([]);
    expect(stranger.copy.people.map((p) => p.id)).toEqual([sten.selfId]);
    expect(stranger.html).toContain('No stories yet.');

    await iris.api.shareStory(shared, sten.email);
    const reader = await copyOf(sten);
    expect(reader.titles).toEqual(['Buttons']);
    expect(reader.html).toContain('Shared with Sten to read');
    expect(reader.html).not.toMatch(/Storm|marmalade/i);

    const owner = await copyOf(iris);
    // More than one page of two, and the same stories the app lists.
    expect(owner.titles.length).toBeGreaterThan(2);
    expect(owner.titles).toEqual((await visibleTitles(iris.api)).filter((t) => t !== '(deleted)').sort());
    expect(owner.copy.stories.at(-1)?.title).toBe('Storm');
    expect(owner.html).toContain('Told by Pearl Marsh');
    expect(owner.html).not.toMatch(/marmalade/i);

    for (const { html } of [stranger, reader, owner]) {
      expect(html).not.toMatch(UUID);
      expect(html).not.toMatch(/@test\.local|Nonnie/);
    }
  });
});

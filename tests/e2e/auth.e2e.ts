import { randomUUID } from 'node:crypto';

import type { Me } from '@/api/contract';

import {
  addHelper,
  draft,
  emailFor,
  kind,
  newSession,
  nobody,
  NEWEST_FIRST,
  refusal,
  requestCode,
  signedOut,
  signIn,
  signUp,
  sleep,
  tok,
  type Session,
  type User,
} from './support/stack';

/**
 * Area AUTH: email-code sign-up, onboarding, returning sign-in, sign-out.
 * The newcomer's journey runs top to bottom, so these tests depend on order.
 */
describe('AUTH: sign-up, onboarding and sign-in', () => {
  let resident: User; // already onboarded; used to look at the newcomer from outside
  const email = emailFor('Nell', 'auth');
  const device: Session = newSession();
  const seen: (string | null)[] = [];
  let stopListening: () => void;
  let code: string;
  let me: Me;

  beforeAll(async () => {
    resident = await signUp('Robin', 'auth');
    stopListening = device.auth.onChange((userId) => seen.push(userId));
  });

  afterAll(() => stopListening?.());

  it('US-AUTH-01: a wrong code is refused and signs nobody in (was AUTH-02)', async () => {
    code = await requestCode(device.auth, email);
    const wrong = code === '000000' ? '111111' : '000000';
    expect(await refusal(device.auth.verifyCode(email, wrong))).toEqual({
      kind: 'invalid',
      message: 'That code is wrong or has expired.',
    });
    expect(await device.auth.currentUserId()).toBeNull();
  });

  it('US-AUTH-01: a new person signs in with the 6-digit code emailed to them (was AUTH-01)', async () => {
    expect(code).toMatch(/^\d{6}$/);
    await device.auth.verifyCode(email, code);
    const userId = await device.auth.currentUserId();
    expect(userId).toBeTruthy();
    expect(seen).toContain(userId);
  });

  it('US-AUTH-01: a code works once (was AUTH-03)', async () => {
    const other = newSession();
    expect(await kind(other.auth.verifyCode(email, code))).toBe('invalid');
    expect(await other.auth.currentUserId()).toBeNull();
  });

  it('US-AUTH-02: until onboarding is finished there is no account and the API stays closed (was AUTH-04)', async () => {
    expect(await device.api.me()).toBeNull();
    expect(await kind(device.api.listProfiles())).toBe('forbidden');
    expect(await kind(device.api.createProfile({ name: 'Walter Marsh' }))).toBe('forbidden');
    expect(await kind(device.api.listStories({ sort: 'created', direction: 'desc' }))).toBe('forbidden');
    expect(await kind(device.api.getProfile(resident.selfId))).toBe('forbidden');
    // Asking a login that has not become an account yet to help is an offer that waits, the same
    // reply as for any email (FN-12, decision 1); nothing is granted, and it can't be accepted yet.
    expect(await kind(resident.api.grantManager(resident.selfId, email))).toBe('ok');
    const [help] = (await device.api.waiting()).offers;
    expect(help).toMatchObject({ kind: 'manager', profileId: resident.selfId });
    expect(await kind(device.api.respondOffer(help.id, true))).toBe('forbidden');
    expect(await kind(device.api.getProfile(resident.selfId))).toBe('forbidden');
    await device.api.respondOffer(help.id, false);
  });

  it('US-AUTH-02: onboarding needs a name; a separate full name is optional (owner input 2026-11-26) (was AUTH-05)', async () => {
    expect(await kind(device.api.completeOnboarding('', 'Nell Newcomer'))).toBe('invalid');
    expect(await kind(device.api.completeOnboarding('   '))).toBe('invalid');
    expect(await device.api.me()).toBeNull();
  });

  it('US-AUTH-02: onboarding creates the account and the profile that represents them, together (was AUTH-06)', async () => {
    me = await device.api.completeOnboarding('  Nell ', ' Nell Newcomer  ');
    expect(me).toMatchObject({ displayName: 'Nell', email });
    expect(me.id).toBe(await device.auth.currentUserId());
    expect(me.selfProfileId).toBeTruthy();
    expect(await device.api.me()).toEqual(me);

    const profiles = await device.api.listProfiles();
    expect(profiles).toHaveLength(1);
    expect(profiles[0]).toMatchObject({
      id: me.selfProfileId,
      name: 'Nell Newcomer',
      bio: '',
      label: null,
      role: 'owner',
      isSelf: true,
      isGhost: false,
      storyCount: 0,
    });
    const detail = await device.api.getProfile(me.selfProfileId!);
    expect(detail.owner).toEqual({ id: me.id, displayName: 'Nell' });
    expect(detail.managers).toEqual([]);
  });

  it('US-AUTH-02: onboarding twice changes nothing (was AUTH-07)', async () => {
    expect(await device.api.completeOnboarding('Somebody Else', 'Somebody Else')).toEqual(me);
    expect(await device.api.listProfiles()).toHaveLength(1);
  });

  it('US-AUTH-03: signing out closes the API on that device (was AUTH-08)', async () => {
    await device.auth.signOut();
    expect(await device.auth.currentUserId()).toBeNull();
    expect(seen[seen.length - 1]).toBeNull();
    expect(await kind(device.api.me())).not.toBe('ok');
    expect(await kind(device.api.listProfiles())).not.toBe('ok');
    // Another signed-in user is unaffected.
    expect(await resident.api.me()).toMatchObject({ id: resident.accountId });
  });

  it('US-AUTH-01: signing in again returns the same account without onboarding (was AUTH-09)', async () => {
    await sleep(1100); // local auth allows one code per address per second
    const again = await signIn(email);
    expect(await again.api.me()).toEqual(me);
    expect((await again.api.listProfiles()).map((p) => p.id)).toEqual([me.selfProfileId]);
  });

  it('US-AUTH-04: a signed-out visitor can call nothing (was AUTH-10)', async () => {
    const { api } = signedOut();
    const calls: Promise<unknown>[] = [
      api.me(),
      api.completeOnboarding('Visitor', 'Visitor Person'),
      api.listProfiles(),
      api.getProfile(resident.selfId),
      api.createProfile({ name: 'Walter Marsh' }),
      api.updateProfile(resident.selfId, { name: 'Changed', bio: '' }),
      api.setLabel(resident.selfId, 'Friend'),
      api.grantManager(resident.selfId, resident.email),
      api.revokeManager(resident.selfId, resident.accountId),
      api.transferOwnership(resident.selfId, { email: resident.email }),
      api.listStories({ sort: 'created', direction: 'desc' }),
      api.getStory(nobody()),
      api.storyHistory(nobody()),
      api.createStory({ tellerProfileId: resident.selfId, title: '', body: 'Hello', occurred: { from: { year: 2000 } } }),
      api.editStory(nobody(), { tellerProfileId: resident.selfId, title: '', body: 'Hello', occurred: { from: { year: 2000 } } }),
      api.deleteStory(nobody()),
      api.restoreVersion(nobody(), nobody()),
      api.purgeStory(nobody()),
    ];
    for (const result of await Promise.all(calls.map(kind))) {
      expect(['forbidden', 'unauthenticated']).toContain(result);
    }
    expect((await resident.api.getProfile(resident.selfId)).name).toBe(resident.fullName);
  });

  it('US-PRIVACY-04: the tables behind the API are unreachable, signed in or not (was AUTH-11)', async () => {
    for (const { client } of [signedOut(), resident]) {
      expect((await client.schema('app').from('stories').select('*')).error).toBeTruthy();
      expect((await client.schema('app').from('profile_access').select('*')).error).toBeTruthy();
      expect((await client.from('stories').select('*')).error).toBeTruthy();
      // Internal helpers are not callable either, in their own schema or through the API's.
      expect((await client.schema('app').rpc('role_for', { p_account: resident.accountId, p_profile: resident.selfId })).error).toBeTruthy();
      expect((await client.schema('api').rpc('role_for', { p_account: resident.accountId, p_profile: resident.selfId })).error).toBeTruthy();
    }
  });

  // The app has no password screen; these two go round it, straight to Auth (SEC-1).
  it('US-AUTH-01: signing up with a password proves nothing about the address and gives no usable session', async () => {
    const email = emailFor('Pass', 'auth');
    const password = randomUUID();
    const dad = await resident.api.createProfile({ name: 'Walter Marsh' });
    const offer = await resident.api.offerProfile(dad, email, 'claim', true);

    const stranger = newSession();
    const { data } = await stranger.client.auth.signUp({ email, password });
    expect(data.session).toBeNull();
    await stranger.client.auth.signInWithPassword({ email, password });
    expect(await stranger.auth.currentUserId()).toBeNull();
    expect(await kind(stranger.api.waiting())).not.toBe('ok');
    expect(await kind(stranger.api.completeOnboarding('Stranger', undefined, offer.id))).not.toBe('ok');
    expect(await kind(stranger.api.respondOffer(offer.id, false))).not.toBe('ok');
    expect(await resident.api.getProfile(dad)).toMatchObject({ role: 'owner', pendingOffer: { id: offer.id } });
  });

  it('US-AUTH-01: a password set before the address was confirmed opens nothing once its owner signs in with a code', async () => {
    const email = emailFor('Early', 'auth');
    const password = randomUUID();
    const stranger = newSession();
    await stranger.client.auth.signUp({ email, password });

    const owner = await signIn(email); // requestCode waits out the one-code-a-second limit
    const mine = await owner.api.completeOnboarding('Early');
    // A code session is still one after its token is refreshed.
    expect((await owner.client.auth.refreshSession()).error).toBeNull();
    expect(await owner.api.me()).toEqual(mine);
    expect(await owner.api.listProfiles()).toHaveLength(1);

    // Auth may or may not still take that password; either way it opens nothing here.
    await stranger.client.auth.signInWithPassword({ email, password });
    expect(await stranger.api.me().catch(() => null)).toBeNull();
    for (const call of [
      () => stranger.api.listProfiles(),
      () => stranger.api.listStories(NEWEST_FIRST),
      () => stranger.api.completeOnboarding('Early'),
      () => stranger.api.cancelAccountClosure(),
    ]) {
      expect(['forbidden', 'unauthenticated']).toContain(await kind(call()));
    }

    // A password Auth certainly takes, so this session is real and only our own rule refuses it.
    const known = randomUUID();
    expect((await owner.client.auth.updateUser({ password: known })).error).toBeNull();
    const byPassword = newSession();
    const { data, error } = await byPassword.client.auth.signInWithPassword({ email, password: known });
    expect(error).toBeNull();
    expect(data.session).toBeTruthy();
    expect(await byPassword.auth.currentUserId()).toBe(mine.id);
    expect(await byPassword.api.me()).toBeNull();
    for (const call of [
      () => byPassword.api.listProfiles(),
      () => byPassword.api.waiting(),
      () => byPassword.api.completeOnboarding('Early'),
      () => byPassword.api.cancelAccountClosure(),
    ]) {
      expect(await refusal(call())).toEqual({ kind: 'forbidden', message: 'Sign in with the code from your email.' });
    }
  });

  // Gaps in what is built today.
  it('US-AUTH-02: onboarding refuses names that are too long or only blank lines, as "invalid" (was AUTH-12)', async () => {
    const device = await signIn(emailFor('Longname', 'auth'));
    expect(await refusal(device.api.completeOnboarding('x'.repeat(81), 'Ok Name'))).toEqual({ kind: 'invalid', message: 'That name is too long.' });
    expect(await refusal(device.api.completeOnboarding('Ok', 'y'.repeat(81)))).toEqual({ kind: 'invalid', message: 'That name is too long.' });
    expect(await refusal(device.api.completeOnboarding('\n\n\t', 'Ok Name'))).toEqual({ kind: 'invalid', message: 'Add your name.' });
    expect(await device.api.me()).toBeNull();
  });
  it.todo('US-AUTH-01 (gap): requesting codes too fast shows the "Too many attempts" message — not exercised here because it would burn the shared sign-in budget (was AUTH-13)');
  it.todo('US-AUTH-06 (gap): there is no way to change the account email after onboarding (was AUTH-14)');
  it.todo('US-SUCCESSION-06 (gap): deleting a login cascades its access grants away and can leave profiles with no owner; no API or rule for account deletion yet (was AUTH-15)');
});

describe('SELF: changing my name', () => {
  it('US-SELF-03: my new name shows to me and to others; my page follows only while the two are the same', async () => {
    const ida = await signUp('Ida', 'naming'); // her page is "Ida Tester", so it keeps its name
    const bo = await signUp('Bo', 'naming');
    const gran = await ida.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    const owned = await bo.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    await addHelper(bo, owned, ida);
    const story = await ida.api.createStory(draft(ida.selfId, `${tok('Gran', gran)} made plum jam.`, { title: 'Jam' }));
    await ida.api.shareStory(story, bo.email);

    expect(await ida.api.setMyName('  Ida Stone ')).toMatchObject({ id: ida.accountId, displayName: 'Ida Stone', selfProfileId: ida.selfId });
    expect((await ida.api.me())?.displayName).toBe('Ida Stone');
    expect((await bo.api.getStory(story)).createdByName).toBe('Ida Stone');
    expect((await bo.api.getProfile(owned)).managers).toEqual([{ id: ida.accountId, displayName: 'Ida Stone' }]);
    expect((await ida.api.getProfile(ida.selfId)).name).toBe('Ida Tester');

    // Someone who gave one name when signing up has a page with the same one.
    const cy = await signIn(emailFor('Cy', 'naming'));
    const self = (await cy.api.completeOnboarding('Cy')).selfProfileId!;
    await cy.api.setMyName('Cyrus');
    expect((await cy.api.getProfile(self)).name).toBe('Cyrus');

    expect(await refusal(ida.api.setMyName(' \n '))).toEqual({ kind: 'invalid', message: 'Add your name.' });
    expect(await refusal(ida.api.setMyName('x'.repeat(81)))).toEqual({ kind: 'invalid', message: 'That name is too long.' });
    expect(await kind(signedOut().api.setMyName('Nobody'))).not.toBe('ok');
    expect((await ida.api.me())?.displayName).toBe('Ida Stone');
  });
});

describe('SELF: closing an account', () => {
  it('US-SELF-07: closing waits for every page to have a home, then signing in again shows it is closing, and Keep my account undoes it', async () => {
    const ray = await signUp('Ray', 'closing');
    // Ray's own page has nobody else helping, so it needs a home first; the server refuses too.
    expect((await ray.api.accountClosure()).needsHome.map((p) => p.profileId)).toEqual([ray.selfId]);
    expect(await kind(ray.api.requestAccountClosure())).toBe('invalid');

    const sam = await signUp('Sam', 'closing');
    await addHelper(ray, ray.selfId, sam);
    expect((await ray.api.accountClosure()).needsHome).toEqual([]);

    const { closesAfter } = await ray.api.requestAccountClosure();
    expect(new Date(closesAfter).getTime() - Date.now()).toBeGreaterThan(13 * 24 * 3600 * 1000);
    await ray.auth.signOut();

    // Signing in during the 14 days: me() says when it closes (the app shows the closing screen),
    // and nothing else works until the account is kept.
    const again = await signIn(ray.email);
    expect((await again.api.me())?.closesAfter).toBe(closesAfter);
    expect(await kind(again.api.listProfiles())).toBe('closing');

    await again.api.cancelAccountClosure();
    expect((await again.api.me())?.closesAfter).toBeNull();
    expect((await again.api.getProfile(ray.selfId)).role).toBe('owner');
  });
});

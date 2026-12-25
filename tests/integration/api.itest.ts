import { execSync } from 'node:child_process';

import { createClient } from '@supabase/supabase-js';

import { ApiError, type StoriesApi } from '@/api/contract';
import { createSupabaseApi, createSupabaseAuth } from '@/api/supabase';

/**
 * End-to-end through the real client code: email-code sign-up (codes read
 * from the local Mailpit inbox), onboarding, and the permission rules, as
 * three different users.
 */

// Runs against the isolated e2e stack (`npm run e2e:db`), never dev data.
const status = JSON.parse(execSync('npx supabase status --workdir e2e -o json', { encoding: 'utf8' }));
const URL_ = status.API_URL as string;
const KEY = status.PUBLISHABLE_KEY as string;
const MAILPIT = status.MAILPIT_URL as string;
const run = Date.now().toString(36);

async function latestCode(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { Text: string; HTML: string };
      const code = (msg.Text || msg.HTML).match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No code emailed to ${email}`);
}

async function signUp(name: string): Promise<{ api: StoriesApi; email: string; selfId: string }> {
  const client = createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const auth = createSupabaseAuth(client);
  const api = createSupabaseApi(client);
  const email = `${name.toLowerCase()}-${run}@test.local`;
  await auth.sendCode(email);
  await auth.verifyCode(email, await latestCode(email));
  expect(await auth.currentUserId()).toBeTruthy();
  expect(await api.me()).toBeNull();
  const me = await api.completeOnboarding(name, `${name} Tester`);
  return { api, email, selfId: me.selfProfileId! };
}

const kind = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e) => (e instanceof ApiError ? e.kind : String(e)),
  );

const tok = (display: string, id: string) => `@[${display}](p:${id})`;
/** Grants and handovers are offers the recipient accepts (FN-12). */
async function accept(who: { api: StoriesApi }, profileId: string) {
  const offer = (await who.api.waiting()).offers.find((o) => o.profileId === profileId);
  if (!offer) throw new Error(`Nothing waiting on ${profileId}`);
  await who.api.respondOffer(offer.id, true);
}
const occurred = { from: { year: 2003, month: 7 } };

describe('Stories API end to end', () => {
  let owner: Awaited<ReturnType<typeof signUp>>;
  let helper: Awaited<ReturnType<typeof signUp>>;
  let stranger: Awaited<ReturnType<typeof signUp>>;
  let dad: string;
  let storyId: string;

  beforeAll(async () => {
    owner = await signUp('Owner');
    helper = await signUp('Helper');
    stranger = await signUp('Stranger');
  });

  it('signed-out clients cannot call the API', async () => {
    const anon = createSupabaseApi(createClient(URL_, KEY, { auth: { persistSession: false } }));
    expect(await kind(anon.listProfiles())).not.toBe('ok');
  });

  it('onboarding creates the account and its own profile', async () => {
    const me = await owner.api.me();
    expect(me).toMatchObject({ displayName: 'Owner', email: owner.email });
    const profiles = await owner.api.listProfiles();
    expect(profiles).toHaveLength(1);
    expect(profiles[0]).toMatchObject({ isSelf: true, role: 'owner', isGhost: false });
  });

  it('creates a ghost profile and a story about them', async () => {
    dad = await owner.api.createProfile({ name: 'Walter', label: 'Dad' });
    expect(await kind(owner.api.createStory({ tellerProfileId: owner.selfId, title: '', body: 'Nobody', occurred }))).toBe('invalid');
    storyId = await owner.api.createStory({
      tellerProfileId: owner.selfId,
      title: 'Fishing',
      body: `${tok('Dad', dad)} woke me at five.`,
      occurred,
    });
    const story = await owner.api.getStory(storyId);
    expect(story).toMatchObject({ title: 'Fishing', versionCount: 1, isDeleted: false });
    expect(story.people.map((p) => p.displayName).sort()).toEqual(['Dad', 'Owner Tester']);
  });

  it('strangers cannot see or touch it', async () => {
    expect(await kind(stranger.api.getStory(storyId))).toBe('not_found');
    expect(await kind(stranger.api.getProfile(dad))).toBe('not_found');
    expect(await kind(stranger.api.deleteStory(storyId))).toBe('not_found');
    expect((await stranger.api.listStories({ sort: 'created', direction: 'desc' })).items).toHaveLength(0);
  });

  it('a manager can co-edit but not manage access', async () => {
    await owner.api.grantManager(dad, helper.email);
    await accept(helper, dad);
    expect((await helper.api.listStories({ sort: 'created', direction: 'desc' })).items.map((s) => s.id)).toContain(storyId);
    await helper.api.editStory(storyId, {
      tellerProfileId: owner.selfId,
      title: 'Fishing at the lake',
      body: `${tok('Dad', dad)} woke me at five. We caught nothing.`,
      occurred,
    });
    expect((await owner.api.getStory(storyId)).versionCount).toBe(2);
    expect(await kind(helper.api.grantManager(dad, stranger.email))).toBe('forbidden');
    expect(await kind(helper.api.transferOwnership(dad, { email: helper.email }))).toBe('forbidden');
  });

  it('paginates with a cursor', async () => {
    for (const year of [1990, 1995]) {
      await owner.api.createStory({ tellerProfileId: dad, title: `Year ${year}`, body: `${tok('Me', owner.selfId)} ${year}`, occurred: { from: { year } } });
    }
    const first = await owner.api.listStories({ profileId: dad, sort: 'occurred', direction: 'asc', limit: 2 });
    expect(first.items.map((s) => s.title)).toEqual(['Year 1990', 'Year 1995']);
    const second = await owner.api.listStories({ profileId: dad, sort: 'occurred', direction: 'asc', limit: 2, cursor: first.nextCursor });
    expect(second.items.map((s) => s.title)).toEqual(['Fishing at the lake']);
    expect(second.nextCursor).toBeNull();
  });

  it('delete, history, restore and permanent delete', async () => {
    await helper.api.deleteStory(storyId);
    expect((await owner.api.getStory(storyId)).isDeleted).toBe(true);
    const history = await owner.api.storyHistory(storyId);
    expect(history.map((v) => v.kind)).toEqual(['deleted', 'content', 'content']);
    await owner.api.restoreVersion(storyId, history[2].id);
    expect(await owner.api.getStory(storyId)).toMatchObject({ isDeleted: false, title: 'Fishing', versionCount: 4 });
    await owner.api.deleteStory(storyId);
    // The helper looks after Dad too, so erasing waits 30 days (decision item 8).
    await owner.api.purgeStory(storyId);
    expect(await owner.api.getStory(storyId)).toMatchObject({ isDeleted: true, canPurge: false, erasesByMe: true, erasesAt: expect.any(String) });
    expect(await kind(helper.api.restoreVersion(storyId, history[2].id))).toBe('forbidden');

    // With nobody else looking after anyone in it, it goes at once.
    const cat = await owner.api.createProfile({ name: 'June' });
    const mine = await owner.api.createStory({ tellerProfileId: owner.selfId, title: 'Mine', body: `${tok('June', cat)} slept.`, occurred });
    await owner.api.deleteStory(mine);
    await owner.api.purgeStory(mine);
    expect(await kind(owner.api.getStory(mine))).toBe('not_found');
  });

  it('hands a profile over; the former owner keeps nothing', async () => {
    await owner.api.transferOwnership(dad, { email: helper.email });
    expect((await owner.api.getProfile(dad)).role).toBe('owner');
    await accept(helper, dad);
    expect(await kind(owner.api.getProfile(dad))).toBe('not_found');
    expect((await helper.api.getProfile(dad)).role).toBe('owner');
    await helper.api.transferOwnership(dad, { email: owner.email });
    await accept(owner, dad);
    expect((await owner.api.getProfile(dad)).role).toBe('owner');
  });
});

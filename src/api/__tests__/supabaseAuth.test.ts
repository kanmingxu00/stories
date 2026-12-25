import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { StoryDraft } from '@/api/contract';
import { createSupabaseApi, createSupabaseAuth, patientFetch, toApiError } from '@/api/supabase';

/**
 * US-AUTH-03, US-OFFLINE-01 (REL-5, REL-6): the installed auth library with a
 * stored session, a phone storage and a network we control. An upgrade that
 * renames what offline sign-out relies on fails here.
 */

const KEY = 'sb-stories-auth-token';
const OFFLINE = "Can't reach the server. Check your connection.";
const HOUR = 3600;

type Reply = { status?: number; body?: unknown } | 'offline' | 'hang';

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
function session(userId: string, expiresIn: number) {
  const expires_at = now() + expiresIn;
  return {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: userId, exp: expires_at })}.c2ln`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at,
    user: { id: userId, email: `${userId}@example.com`, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
  };
}

function phone(stored: object | null, reply: (path: string) => Reply) {
  const kept = new Map<string, string>(stored ? [[KEY, JSON.stringify(stored)]] : []);
  const storage = {
    getItem: jest.fn(async (k: string) => kept.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void kept.set(k, v)),
    removeItem: jest.fn(async (k: string) => void kept.delete(k)),
  };
  const asked: { path: string; body: unknown; authorization: string | null }[] = [];
  const net = { reply };
  const fetch = jest.fn(async (input: unknown, init: RequestInit = {}) => {
    const path = String(input).replace('https://stories.example.com', '');
    if (init.signal?.aborted) throw new Error('AbortError: Aborted');
    asked.push({ path, body: init.body ? JSON.parse(String(init.body)) : null, authorization: new Headers(init.headers).get('authorization') });
    const r = net.reply(path);
    if (r === 'offline') throw new TypeError('Network request failed');
    if (r === 'hang') return new Promise<Response>(() => {});
    return new Response(r.body === undefined ? '{}' : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  const client = createClient('https://stories.example.com', 'key', {
    auth: { storage, storageKey: KEY, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    global: { fetch: patientFetch(fetch as unknown as typeof globalThis.fetch) },
  });
  clients.push(client);
  return { client, auth: createSupabaseAuth(client), api: createSupabaseApi(client), kept, storage, asked, net };
}

const clients: SupabaseClient[] = [];

/** How it ended, without an unhandled rejection while time passes. */
function watch<T>(p: Promise<T>) {
  const w: { done: boolean; value?: T; error?: { kind?: string; message: string } } = { done: false };
  p.then(
    (value) => Object.assign(w, { done: true, value }),
    (error) => Object.assign(w, { done: true, error }),
  );
  return w;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  await Promise.all(clients.splice(0).map((c) => c.auth.dispose()));
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const offline = () => 'offline' as const;

describe('US-OFFLINE-01 opening the app with an old session and no signal', () => {
  it('says the server could not be reached, and never says signed out', async () => {
    const { auth, kept } = phone(session('walter', -HOUR), offline);
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    const who = watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(40_000);
    expect(who.error).toMatchObject({ kind: 'network', message: OFFLINE });
    expect(heard).toEqual([]);
    expect(kept.has(KEY)).toBe(true);
  });

  it('asking again really asks, even within the minute the library remembers a failure', async () => {
    const { auth, net } = phone(session('walter', -HOUR), offline);
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    void watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(40_000);
    net.reply = () => ({ body: session('walter', HOUR) });
    const again = watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(100);
    expect(again.value).toBe('walter');
    expect(heard).toEqual(['walter']);
  });

  it('a session the server refuses does lead to sign-in', async () => {
    const { auth, kept } = phone(session('walter', -HOUR), () => ({
      status: 400,
      body: { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' },
    }));
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    const who = watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(1000);
    expect(who).toMatchObject({ done: true, value: null });
    expect(heard).toContain(null);
    expect(heard.every((id) => id === null)).toBe(true);
    expect(kept.has(KEY)).toBe(false);
  });

  it('a server too busy to refresh it does not sign them out', async () => {
    const { auth, kept, net } = phone(session('walter', -HOUR), () => ({
      status: 429,
      body: { code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' },
    }));
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    const who = watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(40_000);
    expect(who.error).toMatchObject({ kind: 'network' });
    expect(heard).toEqual([]);
    expect(kept.has(KEY)).toBe(true);
    net.reply = () => ({ body: session('walter', HOUR) });
    const again = watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(100);
    expect(again.value).toBe('walter');
  });

  it('nobody signed in is simply null', async () => {
    const { auth } = phone(null, offline);
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    const who = watch(auth.currentUserId());
    await jest.advanceTimersByTimeAsync(100);
    expect(who).toMatchObject({ done: true, value: null });
    expect(heard).toEqual([null]);
  });
});

describe('US-AUTH-03 signing out', () => {
  it('with an expired session and no signal: done within 6 seconds, forgotten and reported', async () => {
    const { auth, kept } = phone(session('walter', -HOUR), offline);
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    const out = watch(auth.signOut());
    await jest.advanceTimersByTimeAsync(6000);
    expect(out).toMatchObject({ done: true });
    expect(out.error).toBeUndefined();
    expect(kept.has(KEY)).toBe(false);
    expect(heard).toEqual([null]);
    // Nothing left over signs them back in or out again.
    await jest.advanceTimersByTimeAsync(120_000);
    expect(kept.has(KEY)).toBe(false);
    expect(heard.filter((id) => id !== null)).toEqual([]);
  });

  it('a refresh that was under way does not bring them back', async () => {
    let answer: (r: Response) => void = () => {};
    const p = phone(session('walter', -HOUR), offline);
    // The library's own request, answered by hand after the sign-out.
    const internals = p.client.auth as unknown as { fetch: jest.Mock };
    internals.fetch = jest.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    const heard: (string | null)[] = [];
    p.auth.onChange((id) => heard.push(id));
    const out = watch(p.auth.signOut());
    await jest.advanceTimersByTimeAsync(6000);
    expect(out.done).toBe(true);
    expect(internals.fetch).toHaveBeenCalled();
    answer(new Response(JSON.stringify(session('walter', HOUR)), { status: 200, headers: { 'content-type': 'application/json' } }));
    await jest.advanceTimersByTimeAsync(1000);
    expect(p.kept.has(KEY)).toBe(false);
    expect(heard.filter((id) => id !== null)).toEqual([]);
  });

  it('with a signal: tells the server first, for every device', async () => {
    const { auth, kept, asked } = phone(session('walter', HOUR), () => ({ status: 204, body: undefined }));
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    await jest.advanceTimersByTimeAsync(10);
    const out = watch(auth.signOut());
    await jest.advanceTimersByTimeAsync(100);
    expect(out).toMatchObject({ done: true });
    expect(asked.map((a) => a.path)).toContain('/auth/v1/logout?scope=global');
    expect(kept.has(KEY)).toBe(false);
    expect(heard.at(-1)).toBeNull();
  });

  it('an answer that comes late never signs out the next person', async () => {
    const { auth, kept, net, asked } = phone(session('walter', HOUR), () => 'hang');
    const out = watch(auth.signOut());
    await jest.advanceTimersByTimeAsync(5500);
    expect(out.done).toBe(true);
    net.reply = () => ({ body: session('june', HOUR) });
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    const next = watch(auth.verifyCode('june@example.com', '123456'));
    await jest.advanceTimersByTimeAsync(60_000);
    expect(next).toMatchObject({ done: true });
    expect(JSON.parse(kept.get(KEY)!).user.id).toBe('june');
    expect(heard.at(-1)).toBe('june');
    expect(asked.filter((a) => a.path.startsWith('/auth/v1/logout'))).toHaveLength(1);
  });

  it('fails only when the phone cannot remove the session, and then says nothing about being signed out', async () => {
    const { auth, storage } = phone(session('walter', HOUR), () => ({ status: 204 }));
    const heard: (string | null)[] = [];
    auth.onChange((id) => heard.push(id));
    storage.removeItem.mockRejectedValue(new Error('disk full'));
    const out = watch(auth.signOut());
    await jest.advanceTimersByTimeAsync(6000);
    expect(out.error).toBeDefined();
    expect(heard).not.toContain(null);
  });
});

describe('US-OFFLINE-01 asking for a code with no signal', () => {
  it('uses the standard sentence, not the raw network error', async () => {
    const { auth } = phone(null, offline);
    const send = watch(auth.sendCode('walter@example.com'));
    const verify = watch(auth.verifyCode('walter@example.com', '123456'));
    await jest.advanceTimersByTimeAsync(100);
    expect(send.error).toMatchObject({ kind: 'network', message: OFFLINE });
    expect(verify.error).toMatchObject({ kind: 'network', message: OFFLINE });
  });

  it('still says when too many codes were asked for', async () => {
    const { auth } = phone(null, () => ({ status: 429, body: { code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' } }));
    const send = watch(auth.sendCode('walter@example.com'));
    await jest.advanceTimersByTimeAsync(100);
    expect(send.error).toMatchObject({ message: 'Too many attempts. Wait a minute and try again.' });
  });

  it('still says when a code is wrong', async () => {
    const { auth } = phone(null, () => ({ status: 403, body: { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' } }));
    const verify = watch(auth.verifyCode('walter@example.com', '000000'));
    await jest.advanceTimersByTimeAsync(100);
    expect(verify.error).toMatchObject({ kind: 'invalid', message: 'That code is wrong or has expired.' });
  });
});

const draft: StoryDraft = { tellerProfileId: 'me', title: 'The kite', body: 'Dad built a kite.', occurred: null };

describe('US-OFFLINE-01 a save that gets no answer', () => {
  it.each([
    ['a story', (p: ReturnType<typeof phone>) => p.api.createStory(draft)],
    ['a memory', (p: ReturnType<typeof phone>) => p.api.createStory({ ...draft, replyTo: 's1' })],
    ['an edit', (p: ReturnType<typeof phone>) => p.api.editStory('s1', draft)],
    ['a person', (p: ReturnType<typeof phone>) => p.api.createProfile({ name: 'June' })],
    ['the account', (p: ReturnType<typeof phone>) => p.api.me()],
    ['reading the story before an edit', (p: ReturnType<typeof phone>) => p.api.getStory('s1')],
  ])('gives up on %s after 20 seconds with the network error', async (_what, run) => {
    const w = watch<unknown>(run(phone(session('alex', HOUR), () => 'hang')));
    await jest.advanceTimersByTimeAsync(19_900);
    expect(w.done).toBe(false);
    await jest.advanceTimersByTimeAsync(200);
    expect(w.error).toMatchObject({ kind: 'network', message: OFFLINE });
  });

  it('also while an expired token is being refreshed, and never sends the save late', async () => {
    const p = phone(session('alex', -HOUR), offline);
    const w = watch(p.api.createStory(draft));
    await jest.advanceTimersByTimeAsync(20_100);
    expect(w.error).toMatchObject({ kind: 'network' });
    p.net.reply = (path) => ({ body: path.startsWith('/auth/') ? session('alex', HOUR) : 'late-story' });
    await jest.advanceTimersByTimeAsync(60_000);
    expect(p.asked.filter((a) => a.path.includes('/rpc/create_story'))).toEqual([]);
  });

  it('leaves no timer behind once the server has answered', async () => {
    const p = phone(null, () => ({ body: 'story-1' }));
    await jest.advanceTimersByTimeAsync(100);
    await p.client.auth.stopAutoRefresh();
    const before = jest.getTimerCount();
    const w = watch(p.api.createStory(draft));
    await jest.advanceTimersByTimeAsync(100);
    expect(w.value).toBe('story-1');
    expect(jest.getTimerCount()).toBe(before);
  });

  it('an aborted request is a network failure', () => {
    expect(toApiError({ message: 'AbortError: Aborted' }).kind).toBe('network');
  });
});

describe('the round 5 calls', () => {
  const sent = (p: ReturnType<typeof phone>) => p.asked.filter((a) => a.path.includes('/rpc/')).map((a) => [a.path.split('/rpc/')[1], a.body]);
  const run = async (p: ReturnType<typeof phone>, call: Promise<unknown>) => {
    const w = watch(call);
    await jest.advanceTimersByTimeAsync(100);
    if (w.error) throw w.error;
    return w.value;
  };

  it('US-OFFLINE-06 sends the key only when the draft has one', async () => {
    const p = phone(session('alex', HOUR), () => ({ body: 'id' }));
    await run(p, p.api.createStory(draft));
    await run(p, p.api.createStory({ ...draft, saveKey: 'k1' }));
    await run(p, p.api.createStory({ ...draft, saveKey: 'k2', replyTo: 's1' }));
    const [plain, keyed, memory] = sent(p) as [string, Record<string, unknown>][];
    expect(plain[1]).not.toHaveProperty('p_key');
    expect(keyed).toEqual(['create_story', expect.objectContaining({ p_key: 'k1' })]);
    expect(memory).toEqual(['add_memory', expect.objectContaining({ p_key: 'k2', p_story: 's1' })]);
  });

  it('names and arguments match the contract', async () => {
    const p = phone(session('alex', HOUR), () => ({ body: { erasesAt: '2027-01-24T00:00:00Z' } }));
    expect(await run(p, p.api.purgeStory('s1'))).toEqual({ erasesAt: '2027-01-24T00:00:00Z' });
    await run(p, p.api.cancelPurge('s1'));
    await run(p, p.api.dismissStoryNotice('s1'));
    await run(p, p.api.searchStoriesPage('lake'));
    await run(p, p.api.searchStoriesPage('lake', { k: '2026-01-01', id: 's9' }));
    await run(p, p.api.peopleInMyStories());
    expect(sent(p)).toEqual([
      ['purge_story', { p_story: 's1' }],
      ['cancel_purge', { p_story: 's1' }],
      ['dismiss_story_notice', { p_story: 's1' }],
      ['search_stories_page', { p_query: 'lake', p_cursor: null, p_limit: 20 }],
      ['search_stories_page', { p_query: 'lake', p_cursor: { k: '2026-01-01', id: 's9' }, p_limit: 20 }],
      ['people_in_my_stories', {}],
    ]);
  });

  it('an older server that erases at once and returns nothing still means it is gone', async () => {
    const p = phone(session('alex', HOUR), () => ({ body: null }));
    expect(await run(p, p.api.purgeStory('s1'))).toEqual({ erasesAt: null });
  });
});

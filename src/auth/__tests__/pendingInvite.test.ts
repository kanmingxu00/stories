import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError } from '@/api/contract';
import * as invite from '@/auth/pendingInvite';

// One device store for every launch below (a relaunch gets a fresh module registry).
jest.mock('@react-native-async-storage/async-storage', () => {
  const g = globalThis as { mockDeviceStorage?: unknown };
  g.mockDeviceStorage ??= jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return g.mockDeviceStorage;
});

// US-INVITE-03: an invite opened before sign-up waits through the email-code round trip,
// even if iOS ends the app while the person is in Mail.

const TOKEN = 'a'.repeat(64);
const DAY = 24 * 60 * 60 * 1000;

/** The module as a fresh app launch sees it: new memory, same device storage. */
function relaunch(): typeof invite {
  let fresh: typeof invite | undefined;
  jest.isolateModules(() => {
    fresh = jest.requireActual('@/auth/pendingInvite');
  });
  return fresh!;
}

beforeEach(async () => {
  jest.restoreAllMocks();
  await invite.forgetPendingInvite();
  await AsyncStorage.clear();
});

describe('pending invite', () => {
  it('US-INVITE-03 survives the app being closed and reopened', async () => {
    await invite.rememberInvite(TOKEN);
    const after = relaunch();
    expect(await after.peekPendingInvite()).toBe(TOKEN);
    expect(await after.takePendingInvite()).toBe(TOKEN);
  });

  it('US-INVITE-03 is taken once, then gone from the device too', async () => {
    await invite.rememberInvite(TOKEN);
    expect(await invite.takePendingInvite()).toBe(TOKEN);
    expect(await invite.takePendingInvite()).toBeNull();
    expect(await relaunch().peekPendingInvite()).toBeNull();
  });

  it('US-INVITE-03 two takes at once give the token to only one', async () => {
    await invite.rememberInvite(TOKEN);
    const both = await Promise.all([invite.takePendingInvite(), invite.takePendingInvite()]);
    expect(both.filter(Boolean)).toEqual([TOKEN]);
  });

  it('US-INVITE-03 is forgotten after 30 days', async () => {
    const now = Date.now();
    await invite.rememberInvite(TOKEN);
    jest.spyOn(Date, 'now').mockReturnValue(now + 29 * DAY);
    expect(await relaunch().peekPendingInvite()).toBe(TOKEN);
    jest.spyOn(Date, 'now').mockReturnValue(now + 31 * DAY);
    const later = relaunch();
    expect(await later.peekPendingInvite()).toBeNull();
    expect(await later.takePendingInvite()).toBeNull();
  });

  it('accepts the waiting invite exactly once', async () => {
    await invite.rememberInvite(TOKEN);
    const accept = jest.fn(() => Promise.resolve('s1'));
    const open = jest.fn();
    const [a, b] = await Promise.all([
      invite.acceptPendingInvite(accept, open, jest.fn()),
      invite.acceptPendingInvite(accept, open, jest.fn()),
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    await settled();
    expect(accept).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('s1');
    expect(await invite.peekPendingInvite()).toBeNull();
  });

  // REL-7, NEW-11: a dropped connection is not an answer.
  it.each([
    ['no signal', new ApiError('network', "Can't reach the server.")],
    ['an outage', new ApiError('unknown', 'Something went wrong.')],
    ['a session to refresh', new ApiError('unauthenticated', 'JWT expired')],
    ['something unforeseen', new Error('boom')],
  ])('US-INVITE-03 keeps the invite after %s, with its original date, and can try again', async (_what, error) => {
    const kept = Date.now() - 29 * DAY;
    jest.spyOn(Date, 'now').mockReturnValueOnce(kept);
    await invite.rememberInvite(TOKEN);
    const fail = jest.fn();
    await invite.acceptPendingInvite(() => Promise.reject(error), jest.fn(), fail);
    await settled();
    expect(fail).toHaveBeenCalledWith(error, true);
    expect(JSON.parse((await AsyncStorage.getItem('stories.pendingInvite'))!)).toEqual({ token: TOKEN, savedAt: kept });
    expect(await relaunch().peekPendingInvite()).toBe(TOKEN);

    const open = jest.fn();
    expect(await invite.acceptPendingInvite(() => Promise.resolve('s1'), open, fail)).toBe(true);
    await settled();
    expect(open).toHaveBeenCalledWith('s1');
    expect(await relaunch().peekPendingInvite()).toBeNull();
  });

  it.each(['invalid', 'forbidden', 'not_found'] as const)('US-INVITE-07 forgets it when the server says %s', async (kind) => {
    await invite.rememberInvite(TOKEN);
    const fail = jest.fn();
    const error = new ApiError(kind, 'This invite link has expired or was already used.');
    await invite.acceptPendingInvite(() => Promise.reject(error), jest.fn(), fail);
    await settled();
    expect(fail).toHaveBeenCalledWith(error, false);
    expect(await relaunch().peekPendingInvite()).toBeNull();
  });

  it('US-AUTH-03 signing out forgets it, and the try under way opens nothing for the next account', async () => {
    await invite.rememberInvite(TOKEN);
    let answer: (id: string) => void = () => {};
    const open = jest.fn();
    await invite.acceptPendingInvite(() => new Promise((resolve) => (answer = resolve)), open, jest.fn());
    await invite.forgetPendingInvite();
    answer('s1');
    await settled();
    expect(open).not.toHaveBeenCalled();
    expect(await relaunch().peekPendingInvite()).toBeNull();
    // And the next account's own invite is not held up by it.
    await invite.rememberInvite('b'.repeat(64));
    expect(await invite.acceptPendingInvite(() => Promise.resolve('s2'), open, jest.fn())).toBe(true);
    await settled();
    expect(open).toHaveBeenCalledWith('s2');
  });

  it('an invite opened while another is being accepted is not forgotten with it', async () => {
    await invite.rememberInvite(TOKEN);
    let answer: (id: string) => void = () => {};
    await invite.acceptPendingInvite(() => new Promise((resolve) => (answer = resolve)), jest.fn(), jest.fn());
    await invite.rememberInvite('b'.repeat(64));
    answer('s1');
    await settled();
    expect(await invite.peekPendingInvite()).toBe('b'.repeat(64));
  });
});

const settled = () => new Promise((r) => setTimeout(r, 0));

describe('the invite message', () => {
  it('US-INVITE-01 makes no claim about who wrote the story, and carries no story text', () => {
    const message = invite.inviteMessage(TOKEN, 'K7QM-3XTP');
    expect(message).toBe(
      `Here's a story for you in Stories. If you have the app, open this link: stories://invite/${TOKEN}. ` +
        'If not, get Stories, tap "Someone sent me a code", and type: K7QM-3XTP.',
    );
    // Apart from the name of the button to tap.
    expect(message.replace('"Someone sent me a code"', '')).not.toMatch(/\b(I|me|my)\b/);
    expect(message).not.toMatch(/wrote|written/i);
    // The only address in it is the link itself.
    expect(message.match(/[a-z][a-z0-9+.-]*:\/\/\S+/gi)).toEqual([`stories://invite/${TOKEN}.`]);
  });
});

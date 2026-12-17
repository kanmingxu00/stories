import AsyncStorage from '@react-native-async-storage/async-storage';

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
  await invite.takePendingInvite();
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
    await Promise.resolve();
    expect(accept).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('s1');
  });
});

describe('the invite message', () => {
  it('US-INVITE-01 makes no claim about who wrote the story, and carries no story text', () => {
    const message = invite.inviteMessage(TOKEN, 'K7QM-3XTP');
    expect(message).toBe(
      `Here's a story for you in Stories. If you have the app, open this link: stories://invite/${TOKEN}. ` +
        'If not, get Stories, sign up, and type this code: K7QM-3XTP.',
    );
    expect(message).not.toMatch(/\b(I|me|my)\b/);
    expect(message).not.toMatch(/wrote|written/i);
  });
});

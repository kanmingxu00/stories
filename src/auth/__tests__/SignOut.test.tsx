import AsyncStorage from '@react-native-async-storage/async-storage';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Alert, Text, type AlertButton } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import type { AuthApi, StoriesApi } from '@/api/contract';
import { keys } from '@/api/hooks';
import { SessionProvider, useSession } from '@/auth/SessionProvider';
import { useSignOut } from '@/auth/useSignOut';
import { begin, closing, list, put, type Draft } from '@/drafts/store';
import { useUnsavedPeople, useUnsavedPhotos, useUnsavedWords } from '@/drafts/unsaved';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
notifyManager.setScheduler(queueMicrotask);

const draft: Draft = {
  v: 1, id: 'new:k1', savedAt: 1, saveKey: 'k1', tellerProfileId: 'me', title: '', plain: 'Dad built a kite.', mentions: [], about: [], occurred: null,
};
const UNSAVED = "Stories you've started but not saved will be deleted from this phone.";
const PHOTOS = "Photos you've added or changed but not saved will be lost.";
const words = async () => (await list('alex')).map((d) => d.plain);
const signOut = jest.fn(async () => {});

let alert: jest.SpyInstance;
const last = () => alert.mock.calls.at(-1) as [string, string | undefined, AlertButton[]];
const yes = () => act(async () => last()[2]?.find((b) => b.text === 'Yes, sign out')!.onPress!());

beforeEach(async () => {
  await AsyncStorage.clear();
  signOut.mockReset().mockResolvedValue(undefined);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await begin('alex');
});
afterEach(() => alert.mockRestore());

async function setup() {
  const auth = { signOut } as unknown as AuthApi;
  return renderHook(() => useSignOut(), {
    wrapper: ({ children }) => <ApiProvider value={{ api: {} as StoriesApi, auth }}>{children}</ApiProvider>,
  });
}

describe('US-AUTH-03: signing out and unfinished stories', () => {
  it('US-AUTH-03: warns only when there is something written', async () => {
    const { result } = await setup();
    await act(async () => void (await result.current.askToSignOut()));
    expect(last().slice(0, 2)).toEqual(['Sign out?', undefined]);
    await put('alex', draft);
    await act(async () => void (await result.current.askToSignOut()));
    expect(last().slice(0, 2)).toEqual(['Sign out?', UNSAVED]);
    expect(last()[2].map((b) => b.text)).toEqual(['Cancel', 'Yes, sign out']);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('US-AUTH-03: warns about photos that are not saved, with or without words, until they are gone', async () => {
    const { result } = await setup();
    const asked = async () => {
      await act(async () => void (await result.current.askToSignOut()));
      return last()[1];
    };
    // Write, with an edit over it: each says for itself.
    const write = await renderHook(({ some }: { some: boolean }) => useUnsavedPhotos(some), { initialProps: { some: true } });
    const edit = await renderHook(() => useUnsavedPhotos(true));
    expect(await asked()).toBe(PHOTOS);
    await put('alex', draft);
    expect(await asked()).toBe(`${UNSAVED} ${PHOTOS}`);
    await write.rerender({ some: false });
    expect(await asked()).toBe(`${UNSAVED} ${PHOTOS}`);
    await edit.unmount();
    expect(await asked()).toBe(UNSAVED);
  });

  it('US-AUTH-03: warns about words on screen that the phone refused to keep', async () => {
    const { result } = await setup();
    const write = await renderHook(() => useUnsavedWords(true));
    await act(async () => void (await result.current.askToSignOut()));
    expect(last().slice(0, 2)).toEqual(['Sign out?', UNSAVED]);
    await write.unmount();
    await act(async () => void (await result.current.askToSignOut()));
    expect(last().slice(0, 2)).toEqual(['Sign out?', undefined]);
  });

  it('US-AUTH-03: warns when only people were chosen in a story', async () => {
    const { result } = await setup();
    const write = await renderHook(() => useUnsavedPeople(true));
    await act(async () => void (await result.current.askToSignOut()));
    expect(last().slice(0, 2)).toEqual(['Sign out?', "Your choice of people for a story won't be kept."]);
    // Another story, kept on the phone, is said to go as well.
    await put('alex', draft);
    await act(async () => void (await result.current.askToSignOut()));
    expect(last()[1]).toBe(`${UNSAVED} Your choice of people for a story won't be kept.`);
    await write.unmount();
    await act(async () => void (await result.current.askToSignOut()));
    expect(last()[1]).toBe(UNSAVED);
  });

  it('US-AUTH-03: they go only once the session is gone, and nothing is written in between', async () => {
    await put('alex', draft);
    let gone: () => void = () => {};
    signOut.mockImplementation(() => new Promise<void>((resolve) => (gone = resolve)));
    const { result } = await setup();
    await act(async () => void (await result.current.askToSignOut()));
    await yes();
    expect(await words()).toEqual(['Dad built a kite.']);
    expect(await put('alex', { ...draft, id: 'new:late' })).toBe(false);
    await act(async () => gone());
    expect(await words()).toEqual([]);
    expect(result.current.busy).toBe(false);
  });

  it('US-AUTH-03: they stay, and go on being kept, if the phone could not sign out', async () => {
    await put('alex', draft);
    signOut.mockRejectedValue(new Error('storage'));
    const { result } = await setup();
    await act(async () => void (await result.current.askToSignOut()));
    await yes();
    expect(last().slice(0, 2)).toEqual(["Couldn't sign out", 'Try again. Nothing was deleted.']);
    expect(await words()).toEqual(['Dad built a kite.']);
    expect(await put('alex', { ...draft, id: 'new:k2' })).toBe(true);
  });

  it('US-SELF-07: the closing screen signs out at once, or asks first when something is unfinished', async () => {
    await closing('alex', '2999-01-01T00:00:00Z');
    const { result } = await setup();
    await act(async () => void (await result.current.signOut()));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    await begin('alex');
    await put('alex', draft);
    await closing('alex', '2999-01-01T00:00:00Z');
    await act(async () => void (await result.current.signOut()));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(last().slice(0, 2)).toEqual(['Sign out?', UNSAVED]);
  });

  it('US-SELF-07: a failed sign-out from the closing screen leaves the closing date alone', async () => {
    await closing('alex', '2999-01-01T00:00:00Z');
    signOut.mockRejectedValue(new Error('storage'));
    const { result } = await setup();
    await act(async () => void (await result.current.signOut()));
    expect(await AsyncStorage.getItem('stories.draft.closing/alex')).toBe('2999-01-01T00:00:00Z');
    expect(await put('alex', draft)).toBe(false);
  });
});

describe('US-OFFLINE-02: opening the app with drafts on the phone', () => {
  const mounts = jest.fn();
  function Inside() {
    useEffect(() => void mounts(), []);
    return <Text>Write</Text>;
  }
  function Probe() {
    const s = useSession();
    return (
      <>
        <Text testID="status">{s.status}</Text>
        {s.status === 'ready' ? <Inside /> : null}
      </>
    );
  }
  const me = (id: string, closesAfter: string | null = null) => ({ id: `acc-${id}`, displayName: id, selfProfileId: 'p', email: 'a@example.com', closesAfter });

  async function app(first: string, theirs: ReturnType<typeof me> | null = me(first)) {
    let tell: (id: string | null) => void = () => {};
    const account = { current: theirs };
    const auth = { currentUserId: async () => first, onChange: (l: typeof tell) => ((tell = l), () => {}) } as unknown as AuthApi;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    await render(
      <QueryClientProvider client={client}>
        <ApiProvider value={{ api: { me: async () => account.current } as unknown as StoriesApi, auth }}>
          <SessionProvider>
            <Probe />
          </SessionProvider>
        </ApiProvider>
      </QueryClientProvider>,
    );
    const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    await settle();
    return {
      tell: async (id: string | null) => (await act(async () => tell(id)), await settle()),
      account: async (next: ReturnType<typeof me>) => {
        account.current = next;
        await act(async () => void (await client.invalidateQueries({ queryKey: keys.me })));
        await settle();
      },
      done: () => client.clear(),
    };
  }
  const status = () => screen.getByTestId('status').props.children;
  beforeEach(() => mounts.mockReset());

  it('US-OFFLINE-02: another account never finds them; the same one does, even after its session ended by itself', async () => {
    await put('alex', draft);
    const it = await app('alex');
    expect(status()).toBe('ready');
    await it.tell(null);
    expect(await words()).toEqual(['Dad built a kite.']);
    await it.tell('alex');
    expect(status()).toBe('ready');
    expect(await words()).toEqual(['Dad built a kite.']);
    await it.tell('sam');
    expect(status()).toBe('ready');
    expect(await words()).toEqual([]);
    it.done();
  });

  it('US-OFFLINE-02: waits for them once, never unmounting the app for the same account', async () => {
    const it = await app('alex');
    await it.account({ ...me('alex'), displayName: 'Alexandra' });
    expect(mounts).toHaveBeenCalledTimes(1);
    it.done();
  });

  it('US-SELF-07: an account kept on another phone keeps them, though this one still has the old date', async () => {
    await put('alex', draft);
    await closing('alex', '2020-01-01T00:00:00Z');
    const it = await app('alex');
    expect(status()).toBe('ready');
    expect(await words()).toEqual(['Dad built a kite.']);
    it.done();
  });

  it('US-SELF-07: once the server has no such account, they are deleted', async () => {
    await put('alex', draft);
    await closing('alex', '2020-01-01T00:00:00Z');
    const it = await app('alex', null);
    expect(status()).toBe('needsOnboarding');
    expect(await words()).toEqual([]);
    it.done();
  });

  it('US-SELF-07: closing and keeping the account keeps them', async () => {
    await put('alex', draft);
    const it = await app('alex');
    await it.account(me('alex', '2999-01-01T00:00:00Z'));
    expect(status()).toBe('closing');
    expect(await AsyncStorage.getItem('stories.draft.closing/alex')).toBe('2999-01-01T00:00:00Z');
    await it.account(me('alex'));
    expect(status()).toBe('ready');
    expect(await words()).toEqual(['Dad built a kite.']);
    expect(await AsyncStorage.getItem('stories.draft.closing/alex')).toBeNull();
    it.done();
  });
});

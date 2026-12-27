import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type StoriesApi } from '@/api/contract';
import { forgetPendingInvite, peekPendingInvite, rememberInvite } from '@/auth/pendingInvite';
import { SessionProvider, useSession } from '@/auth/SessionProvider';

// REL-5 (US-OFFLINE-01, US-AUTH-03): no signal is not signed out.

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockForgetTraces = jest.fn();
jest.mock('@/lib/diskTraces', () => ({ forgetTraces: () => mockForgetTraces() }));

const mockForgetPictures = jest.fn(async () => true);
jest.mock('expo-image', () => ({ Image: { clearMemoryCache: () => mockForgetPictures() } }));

notifyManager.setScheduler(queueMicrotask);
const OFFLINE = "Can't reach the server. Check your connection.";
const me = { id: 'acc-walter', displayName: 'Walter', selfProfileId: 'p', email: 'walter@example.com', closesAfter: null };
const clients: QueryClient[] = [];

function Probe() {
  const s = useSession();
  return (
    <>
      <Text testID="status">{s.status}</Text>
      {s.status === 'error' ? (
        <>
          <Text testID="message">{s.message}</Text>
          <Pressable testID="retry" onPress={s.retry}>
            <Text>{s.retrying ? 'trying' : 'try again'}</Text>
          </Pressable>
        </>
      ) : null}
    </>
  );
}

async function setup(currentUserId: jest.Mock, askMe: jest.Mock = jest.fn(async () => me)) {
  let tell: (id: string | null) => void = () => {};
  const auth = { currentUserId, onChange: (l: typeof tell) => ((tell = l), () => {}) } as unknown as AuthApi;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  await render(
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api: { me: askMe } as unknown as StoriesApi, auth }}>
        <SessionProvider>
          <Probe />
        </SessionProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { tell: (id: string | null) => act(async () => tell(id)) };
}
const status = () => screen.getByTestId('status').props.children;
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(async () => {
  jest.useFakeTimers();
  await forgetPendingInvite();
});
afterEach(() => {
  clients.splice(0).forEach((c) => c.clear());
  jest.useRealTimers();
});

describe('opening the app when the session cannot be checked', () => {
  it('US-OFFLINE-01: waits at most five seconds, then says it cannot reach the server', async () => {
    await setup(jest.fn(() => new Promise(() => {})));
    await pass(4_900);
    expect(status()).toBe('loading');
    await pass(200);
    expect(status()).toBe('error');
    expect(screen.getByTestId('message')).toHaveTextContent(OFFLINE);
  });

  it('US-OFFLINE-01: says so at once when the answer is that it could not be reached', async () => {
    await setup(jest.fn(() => Promise.reject(new ApiError('network', OFFLINE))));
    await pass(0);
    expect(status()).toBe('error');
  });

  it('US-OFFLINE-01: Try again asks again, keeps the page meanwhile, and opens the app', async () => {
    let answer: (id: string) => void = () => {};
    const ask = jest
      .fn(() => new Promise((resolve) => (answer = resolve as typeof answer)))
      .mockImplementationOnce(() => Promise.reject(new ApiError('network', OFFLINE)));
    await setup(ask as unknown as jest.Mock);
    await pass(0);
    await fireEvent.press(screen.getByTestId('retry'));
    expect(ask).toHaveBeenCalledTimes(2);
    expect(status()).toBe('error');
    expect(screen.getByText('trying')).toBeOnTheScreen();
    await act(async () => answer('acc-walter'));
    await pass(0);
    expect(status()).toBe('ready');
  });

  it('US-OFFLINE-01: a late answer still opens the app by itself', async () => {
    const { tell } = await setup(jest.fn(() => new Promise(() => {})));
    await pass(6_000);
    expect(status()).toBe('error');
    await tell('acc-walter');
    await pass(0);
    expect(status()).toBe('ready');
  });

  it('US-AUTH-04: a real "nobody" still leads to sign-in', async () => {
    await setup(jest.fn(async () => null));
    await pass(0);
    expect(status()).toBe('signedOut');
  });
});

describe('opening the app when the account does not answer', () => {
  const walter = () => jest.fn(async () => 'acc-walter');

  it('US-OFFLINE-01: says so after five seconds, and a late answer still opens the app', async () => {
    let answer: (m: typeof me) => void = () => {};
    await setup(walter(), jest.fn(() => new Promise((resolve) => (answer = resolve))));
    await pass(4_900);
    expect(status()).toBe('loading');
    await pass(200);
    expect(status()).toBe('error');
    expect(screen.getByTestId('message')).toHaveTextContent(OFFLINE);
    await act(async () => answer(me));
    await pass(0);
    expect(status()).toBe('ready');
  });

  it('US-OFFLINE-01: Try again asks anew, keeps the page, and can be tried again', async () => {
    let answer: (m: typeof me) => void = () => {};
    const askMe = jest.fn(() => new Promise((resolve) => (answer = resolve as typeof answer)));
    await setup(walter(), askMe);
    await pass(5_100);
    await fireEvent.press(screen.getByTestId('retry'));
    await pass(0);
    expect(askMe).toHaveBeenCalledTimes(2);
    expect(status()).toBe('error');
    expect(screen.getByText('trying')).toBeOnTheScreen();
    await pass(5_100);
    expect(screen.getByText('try again')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('retry'));
    await pass(0);
    expect(askMe).toHaveBeenCalledTimes(3);
    await act(async () => answer(me));
    await pass(0);
    expect(status()).toBe('ready');
  });

  it('US-OFFLINE-01: Try again after a failed answer keeps the page too', async () => {
    const askMe = jest.fn(() => new Promise(() => {})).mockImplementationOnce(() => Promise.reject(new ApiError('network', OFFLINE)));
    await setup(walter(), askMe);
    await pass(100);
    expect(status()).toBe('error');
    await fireEvent.press(screen.getByTestId('retry'));
    await pass(0);
    expect(askMe).toHaveBeenCalledTimes(2);
    expect(status()).toBe('error');
    expect(screen.getByText('trying')).toBeOnTheScreen();
  });
});

describe('an invite waiting on this phone', () => {
  it('US-INVITE-03: survives signing in', async () => {
    await rememberInvite('tok');
    const { tell } = await setup(jest.fn(async () => null));
    await tell('acc-walter');
    await pass(0);
    expect(status()).toBe('ready');
    expect(await peekPendingInvite()).toBe('tok');
  });

  it('US-AUTH-03: is forgotten on sign-out, so the next account never takes it', async () => {
    const { tell } = await setup(jest.fn(async () => 'acc-walter'));
    await pass(0);
    await rememberInvite('tok');
    await tell(null);
    expect(status()).toBe('signedOut');
    expect(await peekPendingInvite()).toBeNull();
  });
});

describe('US-PRIVACY-11: what the phone kept of the last person', () => {
  it('goes when they sign out, and when someone else signs in, not at every token refresh', async () => {
    const { tell } = await setup(jest.fn(async () => 'acc-walter'));
    await pass(0);
    expect(status()).toBe('ready');
    mockForgetTraces.mockClear();
    await tell('acc-walter');
    expect(mockForgetTraces).not.toHaveBeenCalled();
    await tell(null);
    expect(status()).toBe('signedOut');
    expect(mockForgetTraces).toHaveBeenCalledTimes(1);
    await tell('acc-june');
    expect(mockForgetTraces).toHaveBeenCalledTimes(2);
  });
});

describe('photos of the account before', () => {
  it('US-AUTH-03: are dropped from memory on signing out and when the account changes, and not before', async () => {
    const { tell } = await setup(jest.fn(async () => 'acc-walter'));
    await pass(0);
    expect(status()).toBe('ready');
    mockForgetPictures.mockClear();
    await tell('acc-walter');
    expect(mockForgetPictures).not.toHaveBeenCalled();
    await tell('acc-june');
    expect(mockForgetPictures).toHaveBeenCalledTimes(1);
    await tell(null);
    expect(mockForgetPictures).toHaveBeenCalledTimes(2);
  });
});

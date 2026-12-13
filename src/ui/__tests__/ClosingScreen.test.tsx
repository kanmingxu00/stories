import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ApiProvider, useApis } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type Me, type StoriesApi } from '@/api/contract';
import { ClosingScreen, makeQueryClient } from '@/app/_layout';
import { SessionProvider, useSession } from '@/auth/SessionProvider';

// US-SELF-07 (feature review CL-7, CL-2, CL-3): signed in while the account
// is set to close, the only choices are Keep my account and Sign out; and a
// second device that still thinks the account is open reaches this screen
// as soon as the server refuses it.

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: Object.assign(() => null, { Screen: () => null, Protected: () => null }),
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  ThemeProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/api/default', () => ({ defaultApis: {} }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const open: Me = { id: 'acc-alex', displayName: 'Alex', selfProfileId: 'me', email: 'alex@example.com', closesAfter: null };
const closing: Me = { ...open, closesAfter: '2026-12-27T10:00:00Z' };
const clients: ReturnType<typeof makeQueryClient>[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

function Probe() {
  const session = useSession();
  if (session.status === 'closing') return <ClosingScreen closesAfter={session.me.closesAfter!} />;
  if (session.status === 'ready') return <Home />;
  return <Text>{session.status}</Text>;
}

function Home() {
  const { api } = useApis();
  const profiles = useQuery({ queryKey: ['profiles'], queryFn: () => api.listProfiles() });
  return <Text>{profiles.isError ? 'Home (failed)' : 'Home'}</Text>;
}

let current: { api: StoriesApi; auth: AuthApi };

async function setup(api: Partial<Record<keyof StoriesApi, jest.Mock>>) {
  const signOut = jest.fn(async () => undefined);
  current = {
    api: api as unknown as StoriesApi,
    auth: { currentUserId: async () => 'acc-alex', onChange: () => () => undefined, signOut } as unknown as AuthApi,
  };
  const client = makeQueryClient();
  // gcTime Infinity: no garbage-collection timers left running after the test.
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({ queries: { ...defaults.queries, gcTime: Infinity }, mutations: { gcTime: Infinity } });
  clients.push(client);
  await render(
    <QueryClientProvider client={client}>
      <ApiProvider value={current}>
        <SessionProvider>
          <Probe />
        </SessionProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { signOut };
}

describe('US-SELF-07 signed in while the account is set to close', () => {
  it('shows the closing date and, with Keep my account, returns to the app', async () => {
    let closed = true;
    const cancel = jest.fn(async () => {
      closed = false;
    });
    await setup({
      me: jest.fn(async () => (closed ? closing : open)),
      cancelAccountClosure: cancel,
      listProfiles: jest.fn(async () => []),
    });
    expect(await screen.findByText(/Your account is set to close on/)).toBeOnTheScreen();
    expect(screen.getByText(/Nothing has been erased yet/)).toBeOnTheScreen();
    expect(screen.queryByText(/as before/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Keep my account' }));
    expect(await screen.findByText('Home')).toBeOnTheScreen();
    expect(cancel).toHaveBeenCalled();
  });

  it('says that what was waiting has ended', async () => {
    await setup({ me: jest.fn(async () => closing) });
    expect(await screen.findByText(/waiting for an answer ended/)).toBeOnTheScreen();
  });

  it('can sign out instead', async () => {
    const { signOut } = await setup({ me: jest.fn(async () => closing) });
    await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalled();
  });

  it('CL-2: a second device reaches the closing screen when the server refuses it', async () => {
    let calls = 0;
    // The account was closed on another phone: me is open at first, then closing.
    const me = jest.fn(async () => (calls++ === 0 ? open : closing));
    const listProfiles = jest.fn(async () =>
      Promise.reject(new ApiError('closing', 'Your account is set to close. Keep it to carry on.')),
    );
    await setup({ me, listProfiles });
    expect(await screen.findByText(/Your account is set to close on/)).toBeOnTheScreen();
    expect(listProfiles).toHaveBeenCalledTimes(1);
  });

  it('CL-2: other refusals leave the account as it is', async () => {
    const me = jest.fn(async () => open);
    await setup({ me, listProfiles: jest.fn(async () => Promise.reject(new ApiError('forbidden', 'No.'))) });
    expect(await screen.findByText('Home (failed)')).toBeOnTheScreen();
    await waitFor(() => expect(me).toHaveBeenCalledTimes(1));
  });
});

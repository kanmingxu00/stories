import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import type { Me } from '@/api/contract';
import RootLayout from '@/app/_layout';
import SettingsScreen from '@/app/person/[id]/settings';
import SaveCopyScreen from '@/app/save-copy';
import PhotoScreen from '@/app/story/[id]/photo';
import ShareScreen from '@/app/story/[id]/share';

// NEW-6, and the routes the rest of round 5 builds on: the real root navigator
// with the real router and a server we control.

const mockUser: { current: string | null } = { current: null };
const mockMe: { current: Me | null } = { current: null };
jest.mock('@/api/default', () => ({
  defaultApis: {
    api: { me: async () => mockMe.current, waiting: async () => ({ offers: [], requests: [], myRequests: [] }) },
    auth: { currentUserId: async () => mockUser.current, onChange: () => () => undefined, signOut: async () => undefined },
  },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));

const say = (text: string) =>
  function Said() {
    return <Text>{text}</Text>;
  };

async function open(status: 'signedOut' | 'ready') {
  mockUser.current = status === 'ready' ? 'acc-alex' : null;
  mockMe.current = status === 'ready' ? { id: 'acc-alex', displayName: 'Alex', selfProfileId: 'me', email: 'alex@example.com' } : null;
  await renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/index': say('Home'),
      '(auth)/sign-in': say('Sign in'),
      '(auth)/welcome': say('Welcome'),
      'invite/[token]': say('Invite'),
      'invite/code': say('Type a code'),
      'person/new': say('Add'),
      'person/[id]/index': say('Person'),
      'person/[id]/settings': SettingsScreen,
      'person/[id]/give': say('Give'),
      'person/[id]/book': say('Book'),
      'ask/[id]': say('Ask'),
      'story/[id]/index': say('Story'),
      'story/[id]/edit': say('Edit'),
      'story/[id]/memory': say('Memory'),
      'story/[id]/share': ShareScreen,
      'story/[id]/photo': PhotoScreen,
      'story/[id]/history': say('History'),
      'save-copy': SaveCopyScreen,
      'close-account': say('Close'),
    },
    { initialUrl: '/' },
  );
  // renderRouter runs on fake timers.
  await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
}

describe('the root navigator', () => {
  it('US-INVITE-03: signed out it opens on sign-in, and a code can be typed from there', async () => {
    await open('signedOut');
    expect(screen.getByText('Sign in')).toBeOnTheScreen();
    await act(async () => router.push('/invite/code'));
    expect(screen.getByText('Type a code')).toBeOnTheScreen();
  });

  it('US-AUTH-04: signed out, the new screens are not reachable', async () => {
    await open('signedOut');
    for (const path of ['/story/s1/share', '/story/s1/photo', '/person/p1/settings', '/save-copy'] as const) {
      await act(async () => router.push(path));
      expect(screen.queryByText("We can't open this")).toBeNull();
    }
  });

  it.each(['/story/s1/share', '/story/s1/photo', '/person/p1/settings', '/save-copy'] as const)(
    'US-AUD-04: %s says it cannot be opened until it is built',
    async (path) => {
      await open('ready');
      expect(screen.getByText('Home')).toBeOnTheScreen();
      await act(async () => router.push(path));
      expect(screen).toHavePathname(path);
      expect(screen.getByText("We can't open this")).toBeOnTheScreen();
    },
  );
});

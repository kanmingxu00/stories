import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import RootLayout from '@/app/_layout';
import NewPersonScreen from '@/app/person/new';

// NEW-1, REL-1: the real root navigator, Write and "Add a person" together,
// from every stack of screens someone can be on. A mocked router can't show a
// set of tabs being closed with a story still in it.

const mockPeople: ProfileSummary[] = [];
jest.mock('@/api/default', () => ({
  defaultApis: {
    api: {
      me: async () => ({ id: 'acc-alex', displayName: 'Alex', selfProfileId: 'me', email: 'alex@example.com' }),
      waiting: async () => ({ offers: [], requests: [], myRequests: [] }),
      listProfiles: async () => [...mockPeople],
      listConnections: async () => [],
      peopleInMyStories: async () => [],
      createProfile: async ({ name }: { name: string }) => {
        mockPeople.push({ ...mockPeople[1], id: 'june', name, label: null });
        return 'june';
      },
    },
    auth: { currentUserId: async () => 'acc-alex', onChange: () => () => undefined, signOut: async () => undefined },
  },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));

const person = (id: string, name: string, isSelf: boolean): ProfileSummary => ({
  id,
  name,
  bio: '',
  label: null,
  role: 'owner',
  isGhost: !isSelf,
  isSelf,
  storyCount: 0,
});

const say = (text: string) =>
  function Said() {
    return <Text>{text}</Text>;
  };
// renderRouter runs on fake timers.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
const go = async (href: Parameters<typeof router.push>[0]) => {
  await act(async () => router.push(href));
  await settle();
};
type State = { routes: { name: string; state?: State }[] };
const stack = () =>
  (screen as unknown as { getRouterState(): State })
    .getRouterState()
    .routes.flatMap((r) => (r.name === '__root' ? r.state!.routes : [r]))
    .map((r) => r.name);

const STORY = 'Dad built a kite. Three long paragraphs.';

// The root layout names screens this test leaves out; the router says so each time.
beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

async function open(initialUrl: string) {
  mockPeople.splice(0, mockPeople.length, person('me', 'Alex Rivera', true), person('dad', 'Walter Rivera', false));
  await renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': () => (
        <Tabs>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="create" />
        </Tabs>
      ),
      '(tabs)/index': say('Home'),
      '(tabs)/create': CreateScreen,
      '(auth)/sign-in': say('Sign in'),
      '(auth)/welcome': say('Welcome'),
      'person/new': NewPersonScreen,
      'person/[id]/index': say('Person'),
      'story/[id]/index': say('Story'),
    },
    { initialUrl },
  );
  await settle();
}

async function addJune() {
  await fireEvent.changeText(screen.getByTestId('person-name'), 'June');
  await fireEvent.press(screen.getByTestId('save-person'));
  await settle();
}

describe('US-GHOST-05: adding a person keeps the story, and chooses them', () => {
  it.each([
    ['the tabs at the bottom', '/', ['/create'], ['(tabs)']],
    ['Write opened from a page, over the first tabs', '/', ['/person/dad', '/create'], ['(tabs)', 'person/[id]/index', '(tabs)']],
    ['a story opened from a link', '/story/s1', ['/create'], ['story/[id]/index', '(tabs)']],
    ['a person opened from a link', '/person/dad', ['/create'], ['person/[id]/index', '(tabs)']],
  ])('US-GHOST-05: keeps the story with %s', async (_what, first, then, expected) => {
    await open(first);
    for (const href of then) await go(href as '/create');
    expect(stack()).toEqual(expected);
    await fireEvent.changeText(screen.getByTestId('story-body'), STORY);
    await go('/person/new');
    await addJune();
    expect(screen).toHavePathname('/create');
    expect(stack()).toEqual(expected);
    expect(screen.getByTestId('story-body').props.value).toBe(STORY);
    expect(screen.getByRole('button', { name: 'June', selected: true })).toBeOnTheScreen();
  });

  it('US-GHOST-05: with a page over the tabs too, it still goes back to the story', async () => {
    await open('/story/s1');
    await go('/create');
    await fireEvent.changeText(screen.getByTestId('story-body'), STORY);
    await go('/person/dad');
    await go('/person/new');
    await addJune();
    expect(stack()).toEqual(['story/[id]/index', '(tabs)']);
    expect(screen.getByTestId('story-body').props.value).toBe(STORY);
    expect(screen.getByRole('button', { name: 'June', selected: true })).toBeOnTheScreen();
  });

  it('US-GHOST-05: with no tabs open yet, Write just opens about them', async () => {
    await open('/story/s1');
    await go('/person/new');
    await addJune();
    expect(screen).toHavePathname('/create');
    expect(screen.getByTestId('story-body').props.value).toBe('');
    expect(screen.getByRole('button', { name: 'June', selected: true })).toBeOnTheScreen();
  });
});

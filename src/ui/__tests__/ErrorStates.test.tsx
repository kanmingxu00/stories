import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { ProfileSummary, Story, Waiting } from '@/api/contract';
import { occurredFromTimestamp } from '@/domain/occurred';
import PeopleScreen from '@/app/(tabs)/people';
import CreateScreen from '@/app/(tabs)/create';
import YouScreen from '@/app/(tabs)/you';
import HistoryScreen from '@/app/story/[id]/history';
import { StoryList } from '@/ui/story';
import { WaitingList } from '@/ui/Waiting';

// Waiting keeps put-aside offers on the device (TAP-R4-07).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true), setParams: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 's1' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'p-self' }),
}));

jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { signOut: jest.fn() } }) }));

const offline = new Error('Network request failed');
const mockState: {
  profiles: { data: ProfileSummary[] | undefined; error: Error | null };
  waiting: { data: Waiting | undefined; error: Error | null };
  history: { data: undefined; error: Error | null };
} = {
  profiles: { data: [], error: null },
  waiting: { data: undefined, error: null },
  history: { data: undefined, error: null },
};
const mockRefetchProfiles = jest.fn();
const mockRefetchWaiting = jest.fn();

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useProfiles: () => ({
      ...mockState.profiles,
      isPending: false,
      isError: !!mockState.profiles.error,
      refetch: mockRefetchProfiles,
    }),
    useWaiting: () => ({
      ...mockState.waiting,
      isError: !!mockState.waiting.error,
      refetch: mockRefetchWaiting,
    }),
    useStoryHistory: () => ({ ...mockState.history, isPending: false }),
    useStory: () => ({ data: undefined, error: null, isPending: false, refetch: jest.fn() }),
    useSearchStoriesPage: () => ({ data: { pages: [{ items: [] }] }, hasNextPage: false, error: null, refetch: jest.fn() }),
    useMe: () => ({ data: undefined, refetch: jest.fn() }),
    useRestoreVersion: idle,
    useCreateStory: idle,
    useCreateProfile: idle,
    useConnections: () => ({ data: [] }),
    useRespondOffer: idle,
    useRespondRequest: idle,
    useWithdrawRequest: idle,
    useDismissStoryNotice: idle,
  };
});

const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'p-x',
  name: 'Someone Rivera',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  ...over,
});
const self = person({ id: 'p-self', name: 'Alex Rivera', isGhost: false, isSelf: true });
const dad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad' });

const story = (n: number) =>
  ({
    id: `s${n}`,
    isDeleted: false,
    access: 'owner',
    title: `Fishing trip ${n}`,
    body: 'We went fishing.',
    occurred: occurredFromTimestamp('2026-01-01T00:00:00Z'),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    versionCount: 1,
    people: [],
  }) as unknown as Story;

beforeEach(() => {
  jest.clearAllMocks();
  mockState.profiles = { data: [], error: null };
  mockState.waiting = { data: undefined, error: null };
  mockState.history = { data: undefined, error: null };
});

describe('StoryList', () => {
  const base = { hasNextPage: false, isFetchingNextPage: false, fetchNextPage: jest.fn(), empty: null };

  // US-OFFLINE-01: a failed first page says so, with one next step, instead of spinning with no end.
  it('US-OFFLINE-01 shows Try again when the first page fails', async () => {
    const refetch = jest.fn();
    await render(<StoryList {...base} pages={undefined} error={offline} refetch={refetch} />);
    expect(screen.getByText(/Couldn't load stories/)).toBeOnTheScreen();
    expect(screen.queryByText('Network request failed')).toBeNull();
    await fireEvent.press(screen.getByText('Try again'));
    expect(refetch).toHaveBeenCalled();
  });

  it('US-OFFLINE-01 keeps the stories it has when Load more fails, and offers Try again', async () => {
    const fetchNextPage = jest.fn();
    await render(
      <StoryList {...base} hasNextPage fetchNextPage={fetchNextPage} pages={[{ items: [story(1)] }]} error={offline} refetch={jest.fn()} />,
    );
    expect(screen.getByText('Fishing trip 1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try again'));
    expect(fetchNextPage).toHaveBeenCalled();
  });

  // US-HOME-03: the list ends in words, not blank space. No counts (G3).
  it('US-HOME-03 marks the end when there is no next page', async () => {
    await render(<StoryList {...base} pages={[{ items: [story(1), story(2)] }]} />);
    expect(screen.getByText("That's every story for now.")).toBeOnTheScreen();
  });

  it('US-HOME-03 has no end line while more can load, or when the list is empty', async () => {
    await render(<StoryList {...base} hasNextPage pages={[{ items: [story(1)] }]} />);
    expect(screen.queryByText("That's every story for now.")).toBeNull();
    await render(<StoryList {...base} pages={[{ items: [] }]} />);
    expect(screen.queryByText("That's every story for now.")).toBeNull();
  });
});

describe('People search (US-PEOPLE-02)', () => {
  it('US-PEOPLE-02 says No one matches when a search finds nobody', async () => {
    mockState.profiles = { data: [self, dad], error: null };
    await render(<PeopleScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Search people and stories'), 'Priya');
    expect(screen.getByText(/No one matches/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('Search people and stories'), 'Dad');
    expect(screen.queryByText(/No one matches/)).toBeNull();
  });
});

describe('Lists that fail to load (US-OFFLINE-01)', () => {
  it('US-OFFLINE-01 People says it could not load, with Try again', async () => {
    mockState.profiles = { data: undefined, error: offline };
    await render(<PeopleScreen />);
    expect(screen.getByText(/Couldn't load people/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetchProfiles).toHaveBeenCalled();
  });

  it('US-OFFLINE-01 Create says it could not load instead of spinning', async () => {
    mockState.profiles = { data: undefined, error: offline };
    await render(<CreateScreen />);
    expect(screen.getByText(/Couldn't load people/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetchProfiles).toHaveBeenCalled();
  });

  it('US-OFFLINE-01 You says it could not load the people you look after', async () => {
    mockState.profiles = { data: undefined, error: offline };
    await render(<YouScreen />);
    expect(screen.getByText(/Couldn't load people/)).toBeOnTheScreen();
  });

  it('US-OFFLINE-01 WaitingList shows a one-line error instead of nothing', async () => {
    mockState.waiting = { data: undefined, error: offline };
    await render(<WaitingList />);
    expect(screen.getByText(/Couldn't load what's waiting/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetchWaiting).toHaveBeenCalled();
  });
});

describe('Not available (US-AUD-04)', () => {
  it('US-AUD-04 says We can\'t open this, keeps the reason, and has Back', async () => {
    mockState.history = { data: undefined, error: new Error("This story isn't available.") };
    await render(<HistoryScreen />);
    expect(screen.getByText("We can't open this")).toBeOnTheScreen();
    expect(screen.getByText("This story isn't available.")).toBeOnTheScreen();
    expect(screen.queryByText('Not available')).toBeNull();
    await fireEvent.press(screen.getByText('Back'));
    expect(router.back).toHaveBeenCalled();
  });
});

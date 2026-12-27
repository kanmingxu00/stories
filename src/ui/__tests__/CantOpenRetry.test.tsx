import { fireEvent, render, screen } from '@testing-library/react-native';

import { ApiError } from '@/api/contract';
import PersonScreen from '@/app/person/[id]/index';
import HistoryScreen from '@/app/story/[id]/history';
import StoryScreen from '@/app/story/[id]/index';
import ShareScreen from '@/app/story/[id]/share';

// FN-R2-02 (US-OFFLINE-01, D10): a story, person or history that failed to load
// because the connection dropped offers Try again; one that isn't available
// (not found, not yours) only offers Back.

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'x1' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'p-self' }),
}));

const mockError: { current: Error | null } = { current: null };
const mockRefetch = jest.fn();

jest.mock('@/api/hooks', () => {
  const failed = () => ({ isPending: false, data: undefined, error: mockError.current, refetch: mockRefetch });
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useStory: failed,
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useProfile: failed,
    useStoryHistory: failed,
    useRestoreVersion: idle,
    useDeleteStory: idle,
  };
});

const screens = [
  ['story', StoryScreen],
  ['person', PersonScreen],
  ['history', HistoryScreen],
  ['share', ShareScreen],
] as const;

beforeEach(() => {
  mockRefetch.mockReset();
});

describe.each(screens)('%s screen that could not load', (_name, Screen) => {
  it('US-OFFLINE-01 offers Try again when the connection failed', async () => {
    mockError.current = new ApiError('network', "Can't reach the server. Check your connection.");
    await render(<Screen />);
    expect(screen.getByText("Can't reach the server. Check your connection.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('US-OFFLINE-01 offers Try again after an unexpected error', async () => {
    mockError.current = new ApiError('unknown', 'Something went wrong. Please try again.');
    await render(<Screen />);
    expect(screen.getByText('Try again')).toBeOnTheScreen();
  });

  it('US-AUD-04 offers only Back when it is not available', async () => {
    mockError.current = new ApiError('not_found', "This isn't available.");
    await render(<Screen />);
    expect(screen.queryByText('Try again')).toBeNull();
    expect(screen.getByText('Back')).toBeOnTheScreen();
  });

  it('US-AUD-04 offers only Back when it is not theirs', async () => {
    mockError.current = new ApiError('forbidden', "You can't open this.");
    await render(<Screen />);
    expect(screen.queryByText('Try again')).toBeNull();
  });
});

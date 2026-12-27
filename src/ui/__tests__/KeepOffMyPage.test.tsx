import { fireEvent, render, screen, within } from '@testing-library/react-native';

import type { LiveStory } from '@/api/contract';
import StoryScreen from '@/app/story/[id]/index';

const mockKeepOff = jest.fn((_args: unknown) => Promise.resolve());
const mockStory: { current: LiveStory } = { current: undefined as unknown as LiveStory };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: (p: { options: { headerRight?: () => unknown } }) => p.options.headerRight?.() ?? null },
  useLocalSearchParams: () => ({ id: 's1' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-walter', selfProfileId: 'walter' }),
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false });
  return {
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useStory: () => ({ isPending: false, data: mockStory.current, error: null }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useShareStory: idle,
    useDeleteStory: idle,
    usePurgeStory: idle,
    useCancelPurge: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
    useKeepOffMyPage: () => ({ mutateAsync: (args: unknown) => mockKeepOff(args), isPending: false }),
  };
});

jest.mock('@/ui/story', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ui/story'),
    StoryTeller: () => null,
    MentionText: ({ body }: { body: string }) => <Text>{body}</Text>,
  };
});

const ALEX = { id: 'alex', displayName: 'Alex Rivera', isTeller: true, isSelf: false, canOpen: true };
const WALTER = { id: 'walter', displayName: 'Walter Rivera', isTeller: false, isSelf: true, canOpen: true };

const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's1',
  isDeleted: false,
  title: 'The boat in the flood',
  body: 'Dad rowed us to the church.',
  occurred: null as unknown as LiveStory['occurred'],
  tellerProfileId: 'alex',
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: false,
  versionCount: 1,
  lastEditedAt: '2026-12-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: false,
  currentVersionId: 'v1',
  people: [ALEX, WALTER],
  access: 'coowner',
  canShare: false,
  canChange: true,
  canPurge: false,
  lookedAfterBy: [],
  keptOffMyPage: false,
  ...over,
});

// ux/F2: the page itself changes for everyone who views it (its helpers too), so say exactly that.
const EXPLAIN = 'This story is on your page. You can keep it off for everyone who views your page. It stays everywhere else.';
const KEPT = "This story is off your page, for you and anyone who views it. It stays everywhere else.";

beforeEach(() => {
  mockKeepOff.mockClear();
  mockStory.current = story();
});

describe('US-CONSENT-03 keep a story about me off my page', () => {
  it('a mentioned person who is not the teller sees the quiet option and what it does', async () => {
    await render(<StoryScreen />);
    expect(screen.getByRole('button', { name: 'Keep off my page' })).toBeTruthy();
    expect(screen.getByText(EXPLAIN)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep off my page' }));
    expect(mockKeepOff).toHaveBeenCalledWith({ storyId: 's1', hidden: true });
  });

  it('a reader who is mentioned sees it too', async () => {
    mockStory.current = story({ access: 'reader', sharedByName: 'Alex Rivera' });
    await render(<StoryScreen />);
    expect(screen.getByRole('button', { name: 'Keep off my page' })).toBeTruthy();
  });

  it('once kept off, it offers to put it back', async () => {
    mockStory.current = story({ keptOffMyPage: true });
    await render(<StoryScreen />);
    expect(screen.getByText(KEPT)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Keep off my page' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show on my page' }));
    expect(mockKeepOff).toHaveBeenCalledWith({ storyId: 's1', hidden: false });
  });

  it('the teller does not see it', async () => {
    mockStory.current = story({ people: [{ ...ALEX, isSelf: true }, { ...WALTER, isSelf: false }] });
    await render(<StoryScreen />);
    expect(screen.queryByRole('button', { name: 'Keep off my page' })).toBeNull();
    expect(screen.queryByText(EXPLAIN)).toBeNull();
  });

  it('someone not in the story does not see it', async () => {
    mockStory.current = story({ people: [ALEX, { ...WALTER, isSelf: false }] });
    await render(<StoryScreen />);
    expect(screen.queryByRole('button', { name: 'Keep off my page' })).toBeNull();
  });
});

describe('US-CONSENT-03 where keep-off sits', () => {
  const position = (needle: string) => {
    const at = JSON.stringify(screen.toJSON(), (key, value) => (key === 'refreshControl' ? undefined : value)).indexOf(needle);
    expect(at).toBeGreaterThan(-1);
    return at;
  };

  it('US-CONSENT-03: says what it does, then the button, all before Add your memory', async () => {
    await render(<StoryScreen />);
    const button = position('"testID":"keep-off-page"');
    expect(position('You can keep it off for everyone')).toBeLessThan(button);
    expect(button).toBeLessThan(position('"testID":"add-memory"'));
    // Quiet: no heading and no card of its own.
    expect(within(screen.getByTestId('keep-off-my-page')).queryByRole('header')).toBeNull();
  });
});

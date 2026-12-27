import { fireEvent, render, screen } from '@testing-library/react-native';

import type { LiveStory } from '@/api/contract';
import ShareScreen from '@/app/story/[id]/share';
import StoryScreen from '@/app/story/[id]/index';

const mockPush = jest.fn();
const mockShare = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };
const mockStory: { current: LiveStory } = { current: undefined as unknown as LiveStory };

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn() },
  Stack: { Screen: (p: { options: { headerRight?: () => unknown } }) => p.options.headerRight?.() ?? null },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'me' }),
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false });
  return {
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useStory: () => ({ isPending: false, data: mockStory.current, error: null }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useShareStory: () => ({ mutateAsync: (args: unknown) => mockShare(args) }),
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useDeleteStory: idle,
    usePurgeStory: idle,
    useCancelPurge: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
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

const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's1',
  isDeleted: false,
  title: 'Fishing at the lake',
  body: 'Dad taught me to whistle.',
  occurred: null as unknown as LiveStory['occurred'],
  tellerProfileId: 'me',
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: true,
  versionCount: 1,
  lastEditedAt: '2026-12-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: true,
  currentVersionId: 'v1',
  people: [
    { id: 'me', displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
    { id: 'dad', displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
  ],
  access: 'coowner',
  canShare: true,
  canChange: true,
  canPurge: true,
  lookedAfterBy: [],
  ...over,
});

beforeEach(() => {
  mockPush.mockReset();
  mockShare.mockReset();
  mockStory.current = story();
});

describe('the story screen right after saving', () => {
  it('US-COMPOSE-01 says where the story was saved, naming the person', async () => {
    mockParams.current = { id: 's1', saved: '1' };
    await render(<StoryScreen />);
    expect(screen.getByText("Saved to Dad's stories.")).toBeTruthy();
  });

  it('US-HOME-05 / US-PROMPT-02 offers another story about the same person', async () => {
    mockParams.current = { id: 's1', saved: '1' };
    await render(<StoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Write another story about Dad' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'dad' } });
  });

  it('shows nothing extra when opened from a list', async () => {
    mockParams.current = { id: 's1' };
    await render(<StoryScreen />);
    expect(screen.queryByText("Saved to Dad's stories.")).toBeNull();
    expect(screen.queryByRole('button', { name: 'Write another story about Dad' })).toBeNull();
  });
});

describe('sharing by email', () => {
  it('US-AUD-03 Return sends the share, and the Share button stays', async () => {
    mockParams.current = { id: 's1' };
    mockShare.mockResolvedValue(undefined);
    await render(<ShareScreen />);
    const field = screen.getByTestId('share-email');
    expect(field.props.returnKeyType).toBe('send');
    await fireEvent.changeText(field, ' sam@example.com ');
    await fireEvent(field, 'submitEditing');
    expect(mockShare).toHaveBeenCalledWith({ storyId: 's1', email: 'sam@example.com' });
    expect(screen.getByTestId('share-story')).toBeTruthy();
  });

  it('Return on an empty share field sends nothing', async () => {
    mockParams.current = { id: 's1' };
    await render(<ShareScreen />);
    await fireEvent(screen.getByTestId('share-email'), 'submitEditing');
    expect(mockShare).not.toHaveBeenCalled();
  });
});

describe('US-MEMORY-01 "Add your memory" is for the story\'s readers, not its teller', () => {
  it('is not offered to the person who wrote it, right after saving', async () => {
    mockParams.current = { id: 's1', saved: '1' };
    await render(<StoryScreen />);
    expect(screen.queryByTestId('add-memory')).toBeNull();
  });

  it('is not offered to its teller, even when someone else typed it', async () => {
    mockParams.current = { id: 's1' };
    mockStory.current = story({ createdByMe: false, createdByName: 'Sam Rivera' });
    await render(<StoryScreen />);
    expect(screen.queryByTestId('add-memory')).toBeNull();
  });

  it('is offered to someone who did not tell it', async () => {
    mockParams.current = { id: 's1' };
    mockStory.current = story({
      createdByMe: false,
      access: 'reader',
      canShare: false,
      canChange: true,
      sharedByName: 'Alex Rivera',
      people: [
        { id: 'alex', displayName: 'Alex Rivera', isTeller: true, isSelf: false, canOpen: false },
        { id: 'dad', displayName: 'Walter Rivera', isTeller: false, isSelf: false, canOpen: false },
      ],
    });
    await render(<StoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add your memory' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/story/[id]/memory', params: { id: 's1' } });
  });
});

describe('US-DELETE-01 a deleted story, seen by someone who looks after a person in it', () => {
  it('says "look after", not owner or manager', async () => {
    mockParams.current = { id: 's1' };
    mockStory.current = {
      ...story(),
      isDeleted: true,
      title: null,
      body: null,
      occurred: null,
      tellerProfileId: null,
    } as unknown as LiveStory;
    await render(<StoryScreen />);
    expect(screen.queryByText(/owner or manager/)).toBeNull();
    expect(screen.getByText(/Because you look after someone in it, you can still see its history and bring it back\./)).toBeTruthy();
  });
});

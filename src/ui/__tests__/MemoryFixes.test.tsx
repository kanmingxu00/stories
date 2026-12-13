import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { LiveStory, ProfileSummary } from '@/api/contract';
import EditStoryScreen from '@/app/story/[id]/edit';
import StoryScreen from '@/app/story/[id]/index';
import AddMemoryScreen from '@/app/story/[id]/memory';
import { Memories } from '@/ui/Memories';

// A memory is its own story, attached to the original (ACT-04). These are the
// 2026-12-12 decision-review fixes: a memory can't be shared further, answering
// a memory answers the original, and editing one needs no mention
// (access/F3, merge/C1, merge/C2, ux/F1, ux/F5, ux/F6).

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockDismissTo = jest.fn();
const mockCreate = jest.fn();
const mockEdit = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };
const mockStories: { current: Record<string, LiveStory> } = { current: {} };
const mockMemoryList: { current: LiveStory[] } = { current: [] };

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    back: () => mockBack(),
    setParams: jest.fn(),
  },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-priya', selfProfileId: 'p-priya' }),
}));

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
const mockSelf = person({ id: 'p-priya', name: 'Priya Rivera', isGhost: false, isSelf: true });
const mockProfiles: { current: ProfileSummary[] } = { current: [mockSelf] };

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false });
  return {
    useStory: (id: string) => {
      const data = mockStories.current[id];
      return { isPending: false, data, error: data ? null : new Error("This story isn't available."), refetch: jest.fn() };
    },
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useMemories: () => ({ isPending: false, data: mockMemoryList.current, error: null, refetch: jest.fn() }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useShareStory: idle,
    useDeleteStory: idle,
    usePurgeStory: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
    useProfiles: () => ({ isPending: false, data: mockProfiles.current, error: null, refetch: jest.fn() }),
    useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft), error: null, isPending: false }),
    useEditStory: () => ({ mutateAsync: (args: unknown) => mockEdit(args), error: null, isPending: false }),
    useCreateProfile: idle,
    useConnections: () => ({ data: [] }),
  };
});

jest.mock('@/ui/story', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ui/story'),
    StoryMeta: () => null,
    MentionText: ({ body }: { body: string }) => <Text>{body}</Text>,
  };
});

const ALEX = { id: 'p-alex', displayName: 'Alex Rivera', isTeller: true, isSelf: false, canOpen: false };
const WALTER = { id: 'p-walter', displayName: 'Walter Rivera', isTeller: false, isSelf: false, canOpen: false };

const original: LiveStory = {
  id: 's-root',
  isDeleted: false,
  title: 'The boat in the flood',
  body: 'Dad rowed us to the church.',
  occurred: { from: { year: 1979 } },
  tellerProfileId: 'p-alex',
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: false,
  versionCount: 1,
  lastEditedAt: '2026-12-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: false,
  currentVersionId: 'v1',
  people: [ALEX, WALTER],
  access: 'reader',
  canShare: false,
  canPurge: false,
  lookedAfterBy: [],
  sharedByName: 'Alex Rivera',
  isMemory: false,
  replyTo: null,
};

// Priya's memory: told by Priya, so she is a co-owner of it and its teller's side.
const priyasMemory: LiveStory = {
  ...original,
  id: 'm-priya',
  title: '',
  body: 'I remember the water on the stairs.',
  tellerProfileId: 'p-priya',
  createdByName: 'Priya Rivera',
  createdByMe: true,
  people: [
    { id: 'p-priya', displayName: 'Priya Rivera', isTeller: true, isSelf: true, canOpen: true },
    { ...ALEX, isTeller: false },
    WALTER,
  ],
  access: 'coowner',
  // Even if the server said so, a memory is never offered for sharing.
  canShare: true,
  sharedByName: null,
  isMemory: true,
  replyTo: 's-root',
};

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  mockCreate.mockReset();
  mockEdit.mockReset();
  mockStories.current = { 's-root': original, 'm-priya': priyasMemory };
  mockMemoryList.current = [];
  mockProfiles.current = [mockSelf];
});

describe("a memory's own page", () => {
  it('offers no Share and no invite link', async () => {
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    expect(screen.queryByTestId('share-email')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Invite with a link' })).toBeNull();
    expect(
      screen.getByText("Only the people in that story, and whoever looks after them, will see this. It can't be shared further."),
    ).toBeTruthy();
  });

  it('"Add your memory" adds to the original story', async () => {
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add your memory' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/story/[id]/memory', params: { id: 's-root' } });
  });

  it('hides "Add your memory" when the original can no longer be opened', async () => {
    mockStories.current['m-priya'] = { ...priyasMemory, replyTo: null };
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    expect(screen.queryByRole('button', { name: 'Add your memory' })).toBeNull();
  });
});

describe('US-MEMORY-04 a memory whose original was erased', () => {
  const ALONE = /^Only you, and whoever looks after your page/;

  it('does not say "Only you" while the memory still has other people', async () => {
    mockStories.current['m-priya'] = { ...priyasMemory, replyTo: null };
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    expect(screen.queryByText(ALONE)).toBeNull();
    expect(
      screen.getByText("Only the people in it, and whoever looks after them, can see this. It can't be shared further."),
    ).toBeTruthy();
  });

  it('says "Only you" when its teller is the only one left in it', async () => {
    mockStories.current['m-priya'] = { ...priyasMemory, replyTo: null, people: [priyasMemory.people[0]] };
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    expect(screen.getByText(ALONE)).toBeTruthy();
  });
});

describe('US-MEMORY-02 the memories list says who sees them', () => {
  it('states the narrower audience right under the "Memories" header', async () => {
    mockMemoryList.current = [priyasMemory];
    await render(<Memories storyId="s-root" />);
    expect(screen.getByRole('header', { name: 'Memories' })).toBeTruthy();
    expect(
      screen.getByText('Only the people in this story, and whoever looks after them, see these memories.'),
    ).toBeTruthy();
  });

  it('says nothing when there are no memories', async () => {
    await render(<Memories storyId="s-root" />);
    expect(screen.queryByText(/see these memories/)).toBeNull();
  });
});

describe('answering a memory', () => {
  it('composes against the original and returns to it after saving', async () => {
    mockParams.current = { id: 'm-priya' };
    mockCreate.mockResolvedValue('m-new');
    await render(<AddMemoryScreen />);
    expect(screen.getByTestId('composer-adding-to')).toHaveTextContent('Adding to: The boat in the flood');
    expect(screen.getByTestId('composer-audience')).toHaveTextContent(
      "Only the people in that story, and whoever looks after them, will see this. It can't be shared further.",
    );
    await fireEvent.changeText(screen.getByTestId('story-body'), 'The church bell rang all night.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ replyTo: 's-root' })));
    await waitFor(() =>
      expect(mockDismissTo).toHaveBeenCalledWith({ pathname: '/story/[id]', params: { id: 's-root', memory: '1' } }),
    );
  });
});

describe('editing a memory', () => {
  it("doesn't ask for a mention, and says who can see it", async () => {
    mockParams.current = { id: 'm-priya' };
    mockEdit.mockResolvedValue(undefined);
    await render(<EditStoryScreen />);
    expect(screen.getByTestId('composer-audience')).toHaveTextContent(
      "Only the people in that story, and whoever looks after them, will see this. It can't be shared further.",
    );
    await fireEvent.changeText(screen.getByTestId('story-body'), 'I remember the water on the stairs, and the cold.');
    expect(screen.queryByText(/Mention at least one other person/)).toBeNull();
    expect(screen.getByTestId('submit-story')).not.toBeDisabled();
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'm-priya' })));
  });

  it("keeps the teller fixed for someone not on the teller's side", async () => {
    // Alex is in the original, so he can edit Priya's memory, but only Priya's side may change who tells it.
    mockProfiles.current = [person({ id: 'p-alex', name: 'Alex Rivera', isGhost: false, isSelf: true })];
    mockStories.current['m-priya'] = {
      ...priyasMemory,
      createdByMe: false,
      people: [
        { ...priyasMemory.people[0], isSelf: false, canOpen: false },
        { ...ALEX, isTeller: false, isSelf: true, canOpen: true },
        WALTER,
      ],
    };
    mockParams.current = { id: 'm-priya' };
    await render(<EditStoryScreen />);
    expect(screen.queryByRole('button', { name: 'Me' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Priya Rivera' })).toBeTruthy();
  });
});

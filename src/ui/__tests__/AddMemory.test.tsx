import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import type { LiveStory, ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import AddMemoryScreen from '@/app/story/[id]/memory';
import StoryScreen from '@/app/story/[id]/index';
import { Memories } from '@/ui/Memories';
import { StoryComposer } from '@/ui/StoryComposer';

// ACT-04 / US-MEMORY-01, US-MEMORY-02: "Add your memory". The rule the server
// enforces: a memory is seen by the original story's people only (plus whoever
// tells it), and is never shared further.

const mockPush = jest.fn();
const mockDismissTo = jest.fn();
const mockCreate = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };
// CL-2: the latest usePreventRemove call, so a test can try to leave the sheet.
type Prevent = { prevent: boolean; callback?: (o: { data: { action: unknown }; repeat: () => void }) => void };
const mockPrevent: { current: Prevent } = { current: { prevent: false } };
const mockDisable = jest.fn();
const mockStory: { current: LiveStory } = { current: undefined as unknown as LiveStory };
const mockMemories: { current: LiveStory[] } = { current: [] };

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    back: jest.fn(),
    setParams: jest.fn(),
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams.current,
  usePreventRemove: (prevent: boolean, callback: Prevent['callback']) => {
    mockPrevent.current = { prevent, callback };
    return mockDisable;
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-sam', selfProfileId: 'p-sam' }),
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
const mockSelf = person({ id: 'p-sam', name: 'Sam Rivera', isGhost: false, isSelf: true });
const mockDad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad' });

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false });
  return {
    useStory: () => ({ isPending: false, data: mockStory.current, error: null }),
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useMemories: () => ({ isPending: false, data: mockMemories.current, error: null, refetch: jest.fn() }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useShareStory: idle,
    useDeleteStory: idle,
    usePurgeStory: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
    useProfiles: () => ({ data: [mockSelf, mockDad], error: null, refetch: jest.fn() }),
    useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft), error: null, isPending: false }),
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

const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's1',
  isDeleted: false,
  title: 'Porch swing',
  body: 'Grandpa Ray built the porch swing.',
  occurred: { from: { year: 1988 } },
  tellerProfileId: 'p-alex',
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: false,
  versionCount: 1,
  lastEditedAt: '2026-12-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: false,
  currentVersionId: 'v1',
  people: [
    { id: 'p-alex', displayName: 'Alex Rivera', isTeller: true, isSelf: false, canOpen: false },
    { id: 'p-ray', displayName: 'Grandpa Ray', isTeller: false, isSelf: false, canOpen: false },
  ],
  access: 'reader',
  canShare: false,
  canPurge: false,
  lookedAfterBy: [],
  sharedByName: 'Alex Rivera',
  ...over,
});

const memory = (id: string, teller: string, body: string, isSelf = false): LiveStory =>
  story({
    id,
    title: '',
    body,
    access: 'coowner',
    people: [
      { id: `p-${id}`, displayName: teller, isTeller: true, isSelf, canOpen: isSelf },
      { id: 'p-alex', displayName: 'Alex Rivera', isTeller: false, isSelf: false, canOpen: false },
    ],
  });

beforeEach(() => {
  mockPush.mockReset();
  mockDismissTo.mockReset();
  mockCreate.mockReset();
  mockMemories.current = [];
  mockStory.current = story();
});

describe('US-MEMORY-01: the story screen offers "Add your memory"', () => {
  it.each(['reader', 'coowner'] as const)('to a %s, opening the memory sheet for this story', async (access) => {
    mockStory.current = story({ access, canShare: access === 'coowner' });
    mockParams.current = { id: 's1' };
    await render(<StoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add your memory' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/story/[id]/memory', params: { id: 's1' } });
  });
});

describe('US-MEMORY-02: memories are listed under the story', () => {
  it('shows each memory with its teller and words, oldest first, with no counts', async () => {
    mockMemories.current = [
      memory('m1', 'Sam Rivera', 'I sat on it every summer.', true),
      memory('m2', 'June Rivera', 'It creaked like a boat.'),
    ];
    await render(<Memories storyId="s1" />);
    expect(screen.getByRole('header', { name: 'Memories' })).toBeTruthy();
    const cards = screen.getAllByRole('button');
    expect(cards.map((c) => c.props.accessibilityLabel)).toEqual([
      'Memory from you: I sat on it every summer.',
      'Memory from June Rivera: It creaked like a boat.',
    ]);
    expect(screen.queryByText(/\d/)).toBeNull();
    await fireEvent.press(cards[1]);
    expect(mockPush).toHaveBeenCalledWith('/story/m2');
  });

  it('shows nothing when no one has added one yet', async () => {
    await render(<Memories storyId="s1" />);
    expect(screen.queryByRole('header', { name: 'Memories' })).toBeNull();
  });
});

describe('US-MEMORY-01: the composer adding to a story', () => {
  const replyTo = {
    title: 'Porch swing',
    people: [
      { id: 'p-alex', displayName: 'Alex Rivera' },
      { id: 'p-ray', displayName: 'Grandpa Ray' },
    ],
  };

  it('says what it is adding to, shows the fixed people, and needs no mention', async () => {
    const onSubmit = jest.fn(async () => {});
    await render(
      <StoryComposer
        initial={{ tellerProfileId: 'p-sam', title: '', plain: '', mentions: [], occurred: { from: { year: 1990 } } }}
        profiles={[mockSelf, mockDad]}
        submitLabel="Add memory"
        replyTo={replyTo}
        onCreatePerson={jest.fn()}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByTestId('composer-adding-to')).toHaveTextContent('Adding to: Porch swing');
    expect(screen.getByText('Alex Rivera')).toBeTruthy();
    expect(screen.getByText('Grandpa Ray')).toBeTruthy();
    // Only the writer tells a memory here: Dad is not in the story.
    expect(screen.queryByRole('button', { name: 'Dad' })).toBeNull();
    await fireEvent.changeText(screen.getByTestId('story-body'), 'I sat on it every summer.');
    expect(screen.getByTestId('submit-story')).not.toBeDisabled();
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ tellerProfileId: 'p-sam', body: 'I sat on it every summer.' }));
  });

  it('the memory sheet saves a memory to that story and returns to it', async () => {
    mockParams.current = { id: 's1' };
    mockCreate.mockResolvedValue('m9');
    await render(<AddMemoryScreen />);
    expect(screen.getByTestId('composer-adding-to')).toHaveTextContent('Adding to: Porch swing');
    expect(screen.getByTestId('composer-audience')).toHaveTextContent(/only the people in that story/i);
    await fireEvent.changeText(screen.getByTestId('story-body'), 'I sat on it every summer.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ replyTo: 's1', tellerProfileId: 'p-sam' })));
    await waitFor(() =>
      expect(mockDismissTo).toHaveBeenCalledWith({ pathname: '/story/[id]', params: { id: 's1', memory: '1' } }),
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('CL-2: lets an empty sheet close, and asks before discarding a memory being written', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockParams.current = { id: 's1' };
    await render(<AddMemoryScreen />);
    expect(mockPrevent.current.prevent).toBe(false);
    await fireEvent.changeText(screen.getByTestId('story-body'), 'I sat on it every summer.');
    expect(mockPrevent.current.prevent).toBe(true);

    // Swipe-down or Cancel: blocked, and asked.
    const repeat = jest.fn();
    mockPrevent.current.callback?.({ data: { action: { type: 'GO_BACK' } }, repeat });
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, , buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
    expect(title).toBe('Discard this memory?');
    expect(buttons.map((b) => b.text)).toEqual(['Keep writing', 'Discard']);
    buttons[0].onPress?.();
    expect(repeat).not.toHaveBeenCalled();
    buttons[1].onPress?.();
    expect(repeat).toHaveBeenCalledTimes(1);

    // Clearing the words again lets it close without asking.
    await fireEvent.changeText(screen.getByTestId('story-body'), '  ');
    expect(mockPrevent.current.prevent).toBe(false);
    alert.mockRestore();
  });

  it('CL-2: saving leaves without asking', async () => {
    mockParams.current = { id: 's1' };
    mockCreate.mockResolvedValue('m9');
    mockDisable.mockClear();
    await render(<AddMemoryScreen />);
    await fireEvent.changeText(screen.getByTestId('story-body'), 'I sat on it every summer.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalled());
    expect(mockDisable).toHaveBeenCalled();
    expect(mockDisable.mock.invocationCallOrder[0]).toBeLessThan(mockDismissTo.mock.invocationCallOrder[0]);
  });

  it('the Write tab never holds a memory, even when a link asks for one (TAP-R4-02)', async () => {
    mockParams.current = { replyTo: 's1' };
    await render(<CreateScreen />);
    expect(screen.getByText('Write a story')).toBeTruthy();
    expect(screen.queryByTestId('composer-adding-to')).toBeNull();
    expect(screen.queryByText(/Adding to/)).toBeNull();
  });
});

describe('US-MEMORY-01: after saving, the story says once who will see the memory (JOY-R4-01)', () => {
  const mine = () => ({ ...memory('m9', 'Sam Rivera', 'I sat on it every summer.', true), createdByMe: true });

  it('names the people in the story, with no count', async () => {
    mockParams.current = { id: 's1', memory: '1' };
    mockMemories.current = [mine()];
    await render(<StoryScreen />);
    const note = screen.getByTestId('memory-saved-note');
    expect(note).toHaveTextContent(
      'Your memory is under the story. Only Alex Rivera and Grandpa Ray, and whoever looks after them, will see it.',
    );
    expect(note).not.toHaveTextContent(/\d/);
  });

  it('says nothing without the flag, or when you have no memory there', async () => {
    mockParams.current = { id: 's1' };
    mockMemories.current = [mine()];
    await render(<StoryScreen />);
    expect(screen.queryByTestId('memory-saved-note')).toBeNull();
    mockParams.current = { id: 's1', memory: '1' };
    mockMemories.current = [];
    await render(<StoryScreen />);
    expect(screen.queryByTestId('memory-saved-note')).toBeNull();
  });
});

describe("US-MEMORY-01: a memory's own page links its original (VC-R4-05)", () => {
  it('says "A memory of" the original and opens it', async () => {
    mockParams.current = { id: 'm9' };
    // The mock serves the same story for every id: the memory below, standing in for its original too.
    mockStory.current = { ...memory('m9', 'Sam Rivera', 'I sat on it every summer.', true), title: 'Porch swing', isMemory: true, replyTo: 's1' };
    await render(<StoryScreen />);
    const link = screen.getByRole('link', { name: 'A memory of Porch swing' });
    await fireEvent.press(link);
    expect(mockPush).toHaveBeenCalledWith('/story/s1');
  });

  it('has no such line on an ordinary story', async () => {
    mockParams.current = { id: 's1' };
    await render(<StoryScreen />);
    expect(screen.queryByText(/^A memory of/)).toBeNull();
  });
});

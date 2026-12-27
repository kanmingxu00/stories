import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ActionSheetIOS, StyleSheet } from 'react-native';

import type { DeletedStory, LiveStory, ProfileSummary, StoryVersion } from '@/api/contract';
import EditStoryScreen from '@/app/story/[id]/edit';
import HistoryScreen from '@/app/story/[id]/history';
import ShareScreen from '@/app/story/[id]/share';
import StoryScreen from '@/app/story/[id]/index';
import AddMemoryScreen from '@/app/story/[id]/memory';
import { Memories, memorySavedText } from '@/ui/Memories';

// A memory is its own story, attached to the original (ACT-04). These are the
// 2026-12-12 decision-review fixes: a memory can't be shared further, answering
// a memory answers the original, and editing one needs no mention
// (access/F3, merge/C1, merge/C2, ux/F1, ux/F5, ux/F6).

const mockScale = { current: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockScale.current }),
}));
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockDismissTo = jest.fn();
const mockCreate = jest.fn();
const mockEdit = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };
const mockStories: { current: Record<string, LiveStory> } = { current: {} };
const mockMemoryList: { current: LiveStory[] } = { current: [] };
const mockHistory: { current: StoryVersion[] } = { current: [] };

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    back: () => mockBack(),
    setParams: jest.fn(),
  },
  Stack: { Screen: (p: { options: { headerRight?: () => unknown } }) => p.options.headerRight?.() ?? null },
  useLocalSearchParams: () => mockParams.current,
  usePreventRemove: () => jest.fn(),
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
      return { isPending: false, data, error: data ? null : new Error("This story isn't available."), refetch: jest.fn(async () => ({ data, error: null })) };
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
    useCancelPurge: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
    useProfiles: () => ({ isPending: false, data: mockProfiles.current, error: null, refetch: jest.fn() }),
    useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft), error: null, isPending: false }),
    useUploadPhoto: () => ({ mutateAsync: jest.fn() }),
    useEditStory: () => ({ mutateAsync: (args: unknown) => mockEdit(args), error: null, isPending: false }),
    useCreateProfile: idle,
    useConnections: () => ({ data: [] }),
    useStoryHistory: () => ({ isPending: false, data: mockHistory.current, error: null, refetch: jest.fn() }),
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
  canChange: true,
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
  canChange: true,
  sharedByName: null,
  isMemory: true,
  seenBy: { people: [{ name: 'Kim', pages: [], helpsYou: true, readOnly: false }], others: [{ name: 'Walter Rivera', kind: 'page' }] },
  replyTo: 's-root',
};

let mockClock = Date.now();

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  mockCreate.mockReset();
  mockEdit.mockReset();
  mockStories.current = { 's-root': original, 'm-priya': priyasMemory };
  mockMemoryList.current = [];
  mockHistory.current = [];
  mockProfiles.current = [mockSelf];
});

describe("a memory's own page", () => {
  it('US-MEMORY-04: offers no Share, only More, and says who can see it', async () => {
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    expect(screen.queryByTestId('story-share')).toBeNull();
    expect(screen.getByTestId('story-more')).toBeTruthy();
    expect(screen.getByTestId('story-audience')).toHaveTextContent("You, Kim and whoever looks after Walter Rivera's page can see this.");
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

describe('US-MEMORY-04 who sees a memory', () => {
  it('US-MEMORY-04: once its original is erased, the sheet still lists the people it kept', async () => {
    mockStories.current['m-priya'] = { ...priyasMemory, replyTo: null };
    mockParams.current = { id: 'm-priya' };
    await render(<ShareScreen />);
    expect(screen.getByText('Walter Rivera, if they use Stories, and whoever looks after their page')).toBeTruthy();
    // Priya's own helper reads it too, because the story was shared with her page in the ordinary way.
    expect(screen.getByText('Looks after your page')).toBeTruthy();
    expect(screen.getByText('They can read it. Only whoever told it, and anyone who looks after their page, can change or delete it.')).toBeTruthy();
    expect(screen.getByText("A memory can't be shared further.")).toBeTruthy();
    expect(screen.queryByTestId('share-email')).toBeNull();
    expect(screen.queryByTestId('invite-link')).toBeNull();
  });

  it('US-MEMORY-02: each card in the list says it, on screen and to VoiceOver', async () => {
    mockMemoryList.current = [priyasMemory];
    await render(<Memories storyId="s-root" />);
    expect(screen.getByRole('header', { name: 'Memories' })).toBeTruthy();
    const line = "You, Kim and whoever looks after Walter Rivera's page can see this.";
    expect(screen.getByText(line)).toBeTruthy();
    expect(screen.getByRole('button').props.accessibilityLabel).toBe(`Memory from you: I remember the water on the stairs. ${line}`);
  });

  it.each([[1, 'row'], [3.5, 'column']])('US-A11Y-01: at text size %s the face and the name make a %s', async (scale, direction) => {
    mockScale.current = scale;
    mockMemoryList.current = [priyasMemory];
    await render(<Memories storyId="s-root" />);
    mockScale.current = 1;
    expect(StyleSheet.flatten(screen.getByText('You').parent!.parent!.props.style).flexDirection).toBe(direction);
  });

  it('US-MEMORY-02: the list keeps the order it was given, says who told each one, and shows no counts', async () => {
    const seenBy = { people: [], others: [] };
    mockMemoryList.current = [
      { ...priyasMemory, id: 'm1', body: 'I sat on it every summer.', seenBy },
      { ...priyasMemory, id: 'm2', body: 'It creaked like a boat.', seenBy, createdByMe: false, people: [{ ...ALEX, displayName: 'June Rivera' }] },
    ];
    await render(<Memories storyId="s-root" />);
    const cards = screen.getAllByRole('button');
    expect(cards.map((c) => c.props.accessibilityLabel)).toEqual([
      'Memory from you: I sat on it every summer. Only you can see this.',
      'Memory from June Rivera: It creaked like a boat. Only you can see this.',
    ]);
    expect(screen.queryByText(/\d/)).toBeNull();
    await fireEvent.press(cards[1]);
    expect(mockPush).toHaveBeenCalledWith('/story/m2');
  });

  it('US-MOD-05: says who wrote it down when its teller did not, on screen and to VoiceOver', async () => {
    const byKim = { ...priyasMemory, createdByMe: false, writerIsTeller: false, createdByName: 'Kim', people: [ALEX], seenBy: { people: [], others: [] } };
    mockMemoryList.current = [
      { ...byKim, id: 'm1' },
      { ...byKim, id: 'm2', createdByMe: true },
      { ...byKim, id: 'm3', writerIsTeller: true, createdByName: 'Alex Rivera' },
    ];
    await render(<Memories storyId="s-root" />);
    expect(screen.getAllByText(/^written down by/).map((x) => x.props.children)).toEqual(['written down by Kim', 'written down by you']);
    const said = 'I remember the water on the stairs. Only you can see this.';
    expect(screen.getAllByRole('button').map((c) => c.props.accessibilityLabel)).toEqual([
      `Memory from Alex Rivera, written down by Kim: ${said}`,
      `Memory from Alex Rivera, written down by you: ${said}`,
      `Memory from Alex Rivera: ${said}`,
    ]);
  });

  it('US-MOD-05: a writer whose account is closing is "someone", also mid-sentence', async () => {
    mockMemoryList.current = [{ ...priyasMemory, createdByMe: false, writerIsTeller: false, createdByName: 'Someone', people: [ALEX] }];
    await render(<Memories storyId="s-root" />);
    expect(screen.getByText('written down by someone')).toBeOnTheScreen();
    expect(screen.getByRole('button').props.accessibilityLabel).toContain('Memory from Alex Rivera, written down by someone: ');
  });

  it("US-MEMORY-04: after saving, the note names whoever looks after the teller's own page", () => {
    expect(memorySavedText(original.people, priyasMemory.seenBy)).toBe(
      'Your memory is under the story. Only Alex Rivera and Walter Rivera, and whoever looks after them, will see it. Kim, who looks after your page, will see it too.',
    );
    // Someone who only looks after another page in it is covered by "whoever looks after them".
    const uncle = { name: 'Ray', pages: ['Dad'], helpsYou: false, readOnly: false };
    expect(memorySavedText(original.people, { people: [uncle], others: [] })).toBe(
      'Your memory is under the story. Only Alex Rivera and Walter Rivera, and whoever looks after them, will see it.',
    );
  });
});

describe('answering a memory', () => {
  it('composes against the original and returns to it after saving', async () => {
    mockParams.current = { id: 'm-priya' };
    mockCreate.mockResolvedValue('m-new');
    await render(<AddMemoryScreen />);
    expect(screen.getByTestId('composer-adding-to')).toHaveTextContent('Adding to: The boat in the flood');
    expect(screen.getByTestId('composer-audience')).toHaveTextContent(
      "Only the people in that story and whoever tells this memory, and anyone who looks after their pages, will see it. It can't be shared further.",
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
      "Only the people in that story and whoever tells this memory, and anyone who looks after their pages, will see it. It can't be shared further.",
    );
    await fireEvent.changeText(screen.getByTestId('story-body'), 'I remember the water on the stairs, and the cold.');
    expect(screen.queryByText(/Mention at least one other person/)).toBeNull();
    expect(screen.getByTestId('submit-story')).not.toBeDisabled();
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'm-priya' })));
  });

  it("is refused, with a plain sentence, for someone not on the teller's side (FN-R4-03)", async () => {
    mockProfiles.current = [person({ id: 'p-alex', name: 'Alex Rivera', isGhost: false, isSelf: true })];
    mockStories.current['m-priya'] = alexSeesPriyasMemory;
    mockParams.current = { id: 'm-priya' };
    await render(<EditStoryScreen />);
    expect(screen.getByText('Only whoever told this memory can change it.')).toBeTruthy();
    expect(screen.queryByTestId('submit-story')).toBeNull();
  });
});

// Alex is in the original, so the server counts him in Priya's memory, but only
// Priya's side wrote it (owner decision 2026-12-13, FN-R4-03).
const alexSeesPriyasMemory: LiveStory = {
  ...priyasMemory,
  createdByMe: false,
  canChange: false,
  people: [
    { ...priyasMemory.people[0], isSelf: false, canOpen: false },
    { ...ALEX, isTeller: false, isSelf: true, canOpen: true },
    WALTER,
  ],
};

describe("US-MEMORY-01 only a memory's writer changes it (FN-R4-03)", () => {
  const menu = async () => {
    const sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation(() => undefined);
    // Past the menu's double-tap guard.
    const now = jest.spyOn(Date, 'now').mockReturnValue((mockClock += 10_000));
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    await fireEvent.press(screen.getByTestId('story-more'));
    const { options } = sheet.mock.calls[0][0];
    sheet.mockRestore();
    now.mockRestore();
    return options;
  };

  it('hides Edit and Delete from someone else in the original, who keeps "Keep off my page"', async () => {
    mockStories.current['m-priya'] = alexSeesPriyasMemory;
    expect(await menu()).toEqual(['History', 'Cancel']);
    expect(screen.getByTestId('keep-off-page')).toBeTruthy();
  });

  it('hides them from someone who helps with the teller\'s page when the memory belongs to one person', async () => {
    mockStories.current['m-priya'] = {
      ...alexSeesPriyasMemory,
      people: alexSeesPriyasMemory.people.map((p) => ({ ...p, canOpen: true })),
    };
    expect(await menu()).toEqual(['History', 'Cancel']);
  });

  it('shows Edit and Delete to its writer', async () => {
    expect(await menu()).toEqual(['Edit memory', 'History', 'Delete memory', 'Cancel']);
  });

  it('offers no Restore on a deleted memory to someone who did not write it', async () => {
    const deleted: DeletedStory = {
      ...alexSeesPriyasMemory,
      isDeleted: true,
      title: null,
      body: null,
      occurred: null,
      tellerProfileId: null,
    };
    mockStories.current['m-priya'] = deleted as unknown as LiveStory;
    mockParams.current = { id: 'm-priya' };
    await render(<StoryScreen />);
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
    expect(screen.queryByTestId('purge-story')).toBeNull();
  });

  const version = (n: number): StoryVersion => ({
      id: `v${n}`,
      number: n,
      kind: 'content',
      createdAt: '2026-12-01T00:00:00Z',
      editorName: 'Priya Rivera',
      editedByMe: false,
      title: '',
      body: `Version ${n} words.`,
      occurred: null,
      tellerProfileId: 'p-priya',
      tellerName: 'Priya Rivera',
      tellerIsMe: false,
      restoredFromNumber: null,
    });

  it('offers no "Restore this version" in the history to someone who did not write it', async () => {
    mockHistory.current = [version(2), version(1)];
    mockStories.current['m-priya'] = alexSeesPriyasMemory;
    mockParams.current = { id: 'm-priya' };
    await render(<HistoryScreen />);
    expect(screen.getByText('Version 1 words.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Restore this version/ })).toBeNull();
  });

  it('offers "Restore this version" in the history to its writer', async () => {
    mockHistory.current = [version(2), version(1)];
    mockParams.current = { id: 'm-priya' };
    await render(<HistoryScreen />);
    expect(screen.getByRole('button', { name: 'Restore this version, version 1' })).toBeTruthy();
  });
});

describe("MC-1 only the teller's side changes who tells a story", () => {
  it("keeps the teller fixed when editing a story told by someone you don't look after", async () => {
    // Alex is mentioned in Priya's story (a connection), so he may edit its words, not take it over.
    mockProfiles.current = [person({ id: 'p-alex', name: 'Alex Rivera', isGhost: false, isSelf: true })];
    mockStories.current['s-priya'] = {
      ...original,
      id: 's-priya',
      body: 'Priya and @[Alex](p:p-alex) at the lake.',
      tellerProfileId: 'p-priya',
      access: 'coowner',
      people: [
        { id: 'p-priya', displayName: 'Priya Rivera', isTeller: true, isSelf: false, canOpen: false },
        { ...ALEX, isTeller: false, isSelf: true, canOpen: true },
      ],
    };
    mockParams.current = { id: 's-priya' };
    await render(<EditStoryScreen />);
    await fireEvent.changeText(screen.getByTestId('story-body'), 'Priya and Alex at the lake, late.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 's-priya' })));
    expect(JSON.stringify(mockEdit.mock.lastCall)).toContain('"tellerProfileId":"p-priya"');
  });
});

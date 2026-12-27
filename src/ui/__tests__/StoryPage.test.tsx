import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ActionSheetIOS, Alert, type AlertButton } from 'react-native';

import type { DeletedStory, LiveStory, Story, StoryVersion } from '@/api/contract';
import HistoryScreen from '@/app/story/[id]/history';
import StoryScreen from '@/app/story/[id]/index';
import { palettes } from '@/ui/theme';

// The story page: the story and its people, with Share and More in the top bar
// (spec-reading 3), and what a deleted story says about being erased (SEC-6, SEC-7).

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockDelete = jest.fn();
const mockPurge = jest.fn();
const mockKeep = jest.fn();
const mockRestore = jest.fn();
const mockLeave = jest.fn();
/** What a reload finds; the story on screen unless a test says otherwise. */
const mockReload = jest.fn();
const mockStory: { current: Story | undefined } = { current: undefined };
const mockMemories: { current: LiveStory[] } = { current: [] };
const mockHistory: { current: StoryVersion[] } = { current: [] };

jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), back: () => mockBack(), canGoBack: () => true },
  Stack: { Screen: (p: { options: { headerRight?: () => unknown } }) => p.options.headerRight?.() ?? null },
  useLocalSearchParams: () => ({ id: 's1' }),
}));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View {...p} /> };
});
/** Every photo is there, drawn from its id. */
jest.mock('@/photos/usePhotoUrl', () => ({
  usePhotoUrl: (id: string, size: string) => ({ source: { uri: `${id}/${size}` }, state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-me', selfProfileId: 'me' }) }));
jest.mock('@/api/hooks', () => {
  const calls = (fn: (a: unknown) => unknown) => () => ({ mutateAsync: async (a: unknown) => fn(a), isPending: false });
  return {
    keys: jest.requireActual('@/api/hooks').keys,
    useStory: () => ({ isPending: !mockStory.current, data: mockStory.current, error: null, refetch: () => mockReload() }),
    useStoryHistory: () => ({ isPending: false, data: mockHistory.current, error: null, refetch: jest.fn() }),
    useMemories: () => ({ data: mockMemories.current, error: null, refetch: jest.fn() }),
    useDeleteStory: calls((a) => mockDelete(a)),
    usePurgeStory: calls((a) => mockPurge(a)),
    useCancelPurge: calls((a) => mockKeep(a)),
    useRestoreVersion: calls((a) => mockRestore(a)),
    useUnshareStory: calls((a) => mockLeave(a)),
    useKeepOffMyPage: calls(() => undefined),
  };
});

const ME = { id: 'me', displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true };
const DAD = { id: 'dad', displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true };
const WALTER = { id: 'walter', displayName: 'Walter Rivera', isTeller: false, isSelf: false, canOpen: false };
const JUNE = { id: 'june', displayName: 'June Rivera', isTeller: false, isSelf: false, canOpen: false };
const SAM = { id: 'sam', displayName: 'Sam Rivera', isTeller: true, isSelf: false, canOpen: false };

const photo = (id: string, caption = '') => ({ id, caption, width: 1600, height: 1200 });

const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's1',
  isDeleted: false,
  title: 'Fishing at the lake',
  body: 'We went out early.',
  occurred: null,
  tellerProfileId: 'me',
  createdAt: '2026-12-01T12:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: true,
  writerIsTeller: true,
  versionCount: 2,
  lastEditedAt: '2026-12-02T12:00:00Z',
  lastEditorName: 'Sam',
  lastEditedByMe: false,
  currentVersionId: 'v1',
  people: [ME, DAD],
  access: 'coowner',
  canShare: true,
  canChange: true,
  canPurge: false,
  seenBy: { people: [{ name: 'Sam', pages: ['Dad'], helpsYou: false, readOnly: false }], others: [] },
  ...over,
});
const shared = (over: Partial<LiveStory> = {}) =>
  story({
    access: 'reader', canShare: false, canChange: false, createdByMe: false, seenBy: null, sharedByName: 'Sam Rivera', createdByName: 'Sam Rivera',
    tellerProfileId: 'sam', people: [SAM, WALTER], ...over,
  });
const deleted = (over: Partial<DeletedStory> = {}): DeletedStory => ({
  ...story(),
  isDeleted: true,
  title: null,
  body: null,
  occurred: null,
  tellerProfileId: null,
  writerIsTeller: null,
  people: [{ ...ME, isTeller: false }, DAD],
  canShare: false,
  canChange: true,
  canPurge: true,
  seenBy: null,
  purgeBlocked: null,
  purgeWaits: false,
  erasesAt: null,
  erasesByMe: false,
  erasesByName: null,
  ...over,
});

let alert: jest.SpyInstance;
let sheet: jest.SpyInstance;
let now: jest.SpyInstance;
let clock = Date.now();
const buttons = () => alert.mock.calls.at(-1)![2] as AlertButton[];
const press = (text: string) => act(async () => buttons().find((b) => b.text === text)!.onPress?.());
const menuItems = () => sheet.mock.calls.at(-1)![0].options as string[];
const choose = (item: string) => act(async () => sheet.mock.calls.at(-1)![1](menuItems().indexOf(item)));
/** What is on screen as text, without the pull-down control, which holds the whole tree. */
const drawn = () => JSON.stringify(screen.toJSON(), (key, value) => (key === 'refreshControl' ? undefined : value));
const show = async (s: Story) => {
  mockStory.current = s;
  return render(<StoryScreen />);
};

beforeEach(() => {
  jest.clearAllMocks();
  mockReload.mockImplementation(async () => ({ data: mockStory.current, error: null }));
  mockMemories.current = [];
  mockHistory.current = [];
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation(() => undefined);
  // Past the menu's double-tap guard.
  now = jest.spyOn(Date, 'now').mockReturnValue((clock += 10_000));
});
afterEach(() => [alert, sheet, now].forEach((s) => s.mockRestore()));

describe('the story page shows the story', () => {
  it('US-A11Y-02: in order: teller, title, who can see it, words, people, on your page, memory, memories, when it was added', async () => {
    mockMemories.current = [{ ...story({ id: 'm1', title: '', body: 'I was there.' }), isMemory: true }];
    await show(story({ createdByMe: false, tellerProfileId: 'sam', people: [{ ...SAM, canOpen: true }, { ...ME, isTeller: false }, DAD] }));
    const tree = drawn();
    const at = ['"story-teller"', 'Fishing at the lake', '"story-audience"', 'We went out early.', '"Dad"', '"keep-off-my-page"', '"add-memory"', '"memories"', '"story-provenance"'].map((x) => tree.indexOf(x));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('US-AUD-08: has no sharing form, Edit, History, Delete or links on it', async () => {
    await show(story());
    for (const id of ['share-email', 'invite-link', 'edit-story', 'story-history', 'delete-story', 'open-invite']) expect(screen.queryByTestId(id)).toBeNull();
  });

  it('US-AUD-07: the audience line opens the full list', async () => {
    await show(story());
    const line = screen.getByRole('button', { name: 'You and Sam can see this.' });
    expect(line.props.accessibilityHint).toBe('Shows everyone who can see it');
    await fireEvent.press(line);
    expect(mockPush).toHaveBeenCalledWith('/story/s1/share');
  });

  it("US-CLAIM-06: a teller whose page can't be opened keeps the chip that asks about them; others aren't repeated", async () => {
    await show(shared());
    expect(screen.getByRole('button', { name: 'Ask about Sam Rivera' })).toBeTruthy();
    await show(story());
    expect(screen.queryByText('You')).toBeNull();
    expect(screen.getByRole('button', { name: 'Dad' })).toBeTruthy();
  });
});

describe('the photos of a story', () => {
  const photos = [photo('p1', 'Dad and the boat'), photo('p2'), photo('p3', 'The dock')];

  it('US-MEDIA-01: the first is above the words, the others under them, each with its own words', async () => {
    await show(story({ photos }));
    const tree = drawn();
    const at = ['"story-audience"', 'p1/card', '"Dad and the boat"', 'We went out early.', 'p2/card', 'p3/card', '"The dock"', '"story-provenance"'].map((x) => tree.lastIndexOf(x));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('US-MEDIA-04: each is a button named by its words, which are not read twice', async () => {
    await show(story({ photos }));
    expect(screen.getAllByRole('imagebutton').map((b) => b.props.accessibilityLabel)).toEqual([
      'Photo: Dad and the boat', 'Photo 2 of 3, no description yet', 'Photo: The dock',
    ]);
    expect(screen.queryByText('Dad and the boat')).toBeNull();
    expect(screen.getByText('Dad and the boat', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('story-photo-3'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/story/[id]/photo', params: { id: 's1', n: '3' } });
  });

  it('US-DELETE-13: a deleted story shows none', async () => {
    await show(deleted({ photos }));
    expect(drawn()).not.toContain('p1/');
  });

  it('US-MEDIA-04: a memory under the story shows its first one, and says so', async () => {
    mockMemories.current = [{ ...story({ id: 'm1', title: 'The red boat', body: 'I was there.', photos }), isMemory: true }];
    await show(story());
    const card = screen.getByRole('button', { name: /^Memory from you/ });
    expect(card.props.accessibilityLabel).toBe(
      'Memory from you: The red boat. I was there. With 3 photos. First: Dad and the boat. You and Sam can see this.',
    );
    const tree = JSON.stringify(card);
    expect(tree.indexOf('p1/card')).toBeGreaterThan(-1);
    expect(tree.indexOf('p1/card')).toBeLessThan(tree.lastIndexOf('The red boat'));
    expect(screen.getByText('and 2 more photos')).toBeTruthy();
  });

  it('US-SELF-04: a memory shows its teller’s face', async () => {
    mockMemories.current = [{ ...story({ id: 'm1', people: [{ ...ME, face: 'my-face' }, DAD] }), isMemory: true }];
    await show(story());
    expect(screen.getByTestId('avatar-photo', { includeHiddenElements: true }).props.source.uri).toBe('my-face/card');
  });

  it.each([['a story', () => story()], ['a deleted story', () => deleted()]] as const)(
    'US-OFFLINE-01: pulling down on %s asks for it and for every photo again',
    async (_what, make) => {
      mockStory.current = make();
      const client = new QueryClient();
      const again = jest.spyOn(client, 'invalidateQueries');
      await render(<QueryClientProvider client={client}><StoryScreen /></QueryClientProvider>);
      await act(async () => screen.getByTestId('screen-scroll').props.refreshControl.props.onRefresh());
      expect(mockReload).toHaveBeenCalledTimes(1);
      expect(again).toHaveBeenCalledWith({ queryKey: ['photo'] });
      expect(again).toHaveBeenCalledWith({ queryKey: ['story', 's1', 'memories'] });
    },
  );
});

describe('Share and More', () => {
  it('US-AUD-09: Share is there only for whoever may share it', async () => {
    await show(story());
    await fireEvent.press(screen.getByRole('button', { name: 'Share this story' }));
    expect(mockPush).toHaveBeenCalledWith('/story/s1/share');
    await show(story({ canShare: false }));
    expect(screen.queryByTestId('story-share')).toBeNull();
    expect(screen.getByTestId('story-more')).toBeTruthy();
  });

  it('US-VERSION-03: More opens Edit and History', async () => {
    await show(story());
    await fireEvent.press(screen.getByRole('button', { name: 'More for this story' }));
    expect(menuItems()).toEqual(['Edit story', 'History', 'Delete story', 'Cancel']);
    expect(sheet.mock.calls[0][0].destructiveButtonIndex).toBe(2);
    await choose('Edit story');
    expect(mockPush).toHaveBeenLastCalledWith('/story/s1/edit');
    await choose('History');
    expect(mockPush).toHaveBeenLastCalledWith('/story/s1/history');
  });

  it('US-DELETE-01: Delete asks first, and leaves no Share or More on the deleted story', async () => {
    const { rerender } = await show(story());
    await fireEvent.press(screen.getByTestId('story-more'));
    await choose('Delete story');
    expect(alert.mock.calls[0][0]).toBe('Delete this story?');
    expect(mockDelete).not.toHaveBeenCalled();
    await press('Delete story');
    expect(mockDelete).toHaveBeenCalledWith('s1');
    mockStory.current = deleted();
    await rerender(<StoryScreen />);
    expect(screen.queryByTestId('story-share')).toBeNull();
    expect(screen.queryByTestId('story-more')).toBeNull();
  });
});

describe('someone reading a story shared with them', () => {
  it('US-AUD-04: is told who shared it, not who else can see it, and has no Share or More', async () => {
    await show(shared());
    expect(screen.getByTestId('story-audience')).toHaveTextContent('Sam Rivera shared this with you.');
    expect(screen.queryByText(/can see/)).toBeNull();
    expect(screen.queryByTestId('story-share')).toBeNull();
    expect(screen.queryByTestId('story-more')).toBeNull();
    await show(shared({ sharedByName: null }));
    expect(screen.getByTestId('story-audience')).toHaveTextContent('This was shared with you.');
  });

  it('US-AUD-08: is asked before removing it from their stories', async () => {
    await show(shared());
    await fireEvent.press(screen.getByTestId('leave-story'));
    expect(alert).toHaveBeenCalledWith('Remove this story?', "You won't be able to open it again unless someone shares it with you again.", expect.any(Array));
    expect(mockLeave).not.toHaveBeenCalled();
    await press('Remove');
    expect(mockLeave).toHaveBeenCalledWith({ storyId: 's1', profileId: 'me' });
    expect(mockBack).toHaveBeenCalled();
  });

  it('US-CLAIM-06: can say that one of the people is them (NEW-8), leaving out a writer who told it as themselves', async () => {
    await show(shared());
    await fireEvent.press(screen.getByRole('button', { name: 'Is one of these people you?' }));
    expect(sheet).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/ask/[id]', params: { id: 'walter', name: 'Walter Rivera', kind: 'claim' } });
  });

  it('US-CLAIM-06: with several people, asks which one', async () => {
    await show(shared({ people: [SAM, WALTER, JUNE] }));
    await fireEvent.press(screen.getByTestId('is-this-you'));
    expect(menuItems()).toEqual(['Walter Rivera', 'June Rivera', 'None of these', 'Cancel']);
    await choose('None of these');
    expect(mockPush).not.toHaveBeenCalled();
    await choose('June Rivera');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/ask/[id]', params: { id: 'june', name: 'June Rivera', kind: 'claim' } });
  });

  it('US-CLAIM-06: is not asked when only the writer is in it, nor is one of its own people', async () => {
    await show(shared({ people: [SAM] }));
    expect(screen.queryByTestId('is-this-you')).toBeNull();
    await show(story({ people: [ME, WALTER] }));
    expect(screen.queryByTestId('is-this-you')).toBeNull();
  });
});

describe('erasing a deleted story', () => {
  const ERASES = new Date(2027, 0, 24, 12).toISOString();
  const askToErase = async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Delete permanently' }));
    return alert.mock.calls.at(-1)![1] as string;
  };

  it('US-DELETE-03: nobody else looks after anyone in it: says it goes now, and leaves once it has', async () => {
    mockPurge.mockResolvedValue({ erasesAt: null });
    await show(deleted());
    expect(screen.getByRole('header', { name: 'This story has been deleted.' })).toBeTruthy();
    expect(await askToErase()).toMatch(/every version of it now/);
    await press('Delete permanently');
    expect(mockPurge).toHaveBeenCalledWith('s1');
    expect(mockBack).toHaveBeenCalled();
  });

  it('US-DELETE-09: someone else does: says 30 days, never now, and stays on the page', async () => {
    mockPurge.mockResolvedValue({ erasesAt: ERASES });
    await show(deleted({ purgeWaits: true }));
    const body = await askToErase();
    expect(body).toMatch(/^The story and its photos will be erased in 30 days, on /);
    expect(body).not.toMatch(/\bnow\b/);
    await press('Delete permanently');
    expect(mockPurge).toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('US-DELETE-09: the warning is built from the story as it is now, not as it was when the page opened', async () => {
    mockReload.mockResolvedValue({ data: deleted({ purgeWaits: false }), error: null });
    await show(deleted({ purgeWaits: true }));
    expect(await askToErase()).toMatch(/every version of it now/);
  });

  it.each([
    ['was restored', () => story()],
    ['is already being erased', () => deleted({ canPurge: false, erasesAt: ERASES, erasesByName: 'Sam' })],
    ['can no longer be erased', () => deleted({ canPurge: false, purgeBlocked: 'remembered' })],
  ] as const)('US-DELETE-09: asks nothing when it turns out it %s', async (_what, fresh) => {
    mockReload.mockResolvedValue({ data: fresh(), error: null });
    await show(deleted());
    await fireEvent.press(screen.getByTestId('purge-story'));
    expect(mockReload).toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it("US-DELETE-09: when it can't be checked, says so and doesn't offer to erase", async () => {
    mockReload.mockResolvedValue({ data: deleted(), error: new Error("Can't reach the server.") });
    await show(deleted());
    await fireEvent.press(screen.getByTestId('purge-story'));
    expect(alert.mock.calls).toEqual([["Couldn't do that", "Can't reach the server."]]);
    expect(screen.getByTestId('purge-story')).toBeEnabled();
  });

  it('US-DELETE-09: told 30 days but it went at once: says it has been erased', async () => {
    mockPurge.mockResolvedValue({ erasesAt: null });
    await show(deleted({ purgeWaits: true }));
    expect(await askToErase()).toMatch(/30 days/);
    await press('Delete permanently');
    expect(mockBack).toHaveBeenCalled();
    expect(alert).toHaveBeenLastCalledWith('This story has been erased', "Nobody else looks after anyone in it any more, so it didn't wait 30 days.");
  });

  it('US-MEMORY-05: a memory is called a memory on every deleted page and button', async () => {
    const mine = { isMemory: true, people: [ME, DAD] };
    await show(deleted(mine));
    expect(screen.getByRole('header', { name: 'This memory has been deleted.' })).toBeTruthy();
    await show(deleted({ ...mine, canPurge: false, purgeWaits: true, erasesAt: ERASES, erasesByMe: true }));
    expect(screen.getByRole('header', { name: 'This memory has been deleted.' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep this memory' })).toBeTruthy();
    expect(screen.queryByText(/\bstory\b/i)).toBeNull();
  });

  it('US-DELETE-09: while it waits, whoever started it can keep it or restore it', async () => {
    await show(deleted({ canPurge: false, purgeWaits: true, erasesAt: ERASES, erasesByMe: true, erasesByName: 'Alex' }));
    expect(screen.getByText('This story will be erased on January 24, 2027.')).toBeTruthy();
    expect(screen.queryByTestId('purge-story')).toBeNull();
    expect(screen.queryByText(/three or more/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Restore' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep this story' }));
    expect(mockKeep).toHaveBeenCalledWith('s1');
  });

  it('US-DELETE-09: anyone else is told who and when, and offered nothing that would seem to stop it', async () => {
    await show(deleted({ canPurge: false, erasesAt: ERASES, erasesByName: 'Sam' }));
    expect(screen.getByText('Sam is erasing this story on January 24, 2027. Until then you can read it in History.')).toBeTruthy();
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel ?? '')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'View history' }));
    expect(mockPush).toHaveBeenCalledWith('/story/s1/history');
    await show(deleted({ canPurge: false, erasesAt: ERASES, erasesByName: null }));
    expect(screen.getByText(/^Someone is erasing this story on/)).toBeTruthy();
  });

  it("US-MEMORY-05: someone who isn't its writer isn't promised a memory's words", async () => {
    await show(deleted({ isMemory: true, canChange: false, canPurge: false, erasesAt: ERASES, erasesByName: 'Sam' }));
    expect(screen.getByText('Sam is erasing this memory on January 24, 2027.')).toBeTruthy();
  });

  it.each([
    ['people', /three or more people/],
    ['remembered', /marked as having died, or was until recently/],
  ] as const)('US-DELETE-04: blocked by %s says so in its own words', async (purgeBlocked, words) => {
    await show(deleted({ canPurge: false, purgeBlocked }));
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeDisabled();
    expect(screen.getByText(words)).toBeTruthy();
    expect(screen.queryByText(purgeBlocked === 'people' ? /died/ : /three or more/)).toBeNull();
  });
});

describe('History', () => {
  const version = (number: number, over: Partial<StoryVersion> = {}): StoryVersion => ({
    id: `v${number}`, number, kind: 'content', createdAt: '2026-12-01T12:00:00Z', editorName: 'Alex', editedByMe: true, title: `Title ${number}`,
    body: `Words ${number}.`, occurred: null, tellerProfileId: 'me', tellerName: 'Alex Rivera', tellerIsMe: true, restoredFromNumber: null, ...over,
  });
  const gone = version(5, { kind: 'deleted', title: null, body: null });

  it('US-A11Y-02: only "Version N" is a heading, and each Restore says which version', async () => {
    mockHistory.current = [version(4), version(3), version(2)];
    mockStory.current = story();
    await render(<HistoryScreen />);
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(['Version 4', 'Version 3', 'Version 2']);
    await fireEvent.press(screen.getByRole('button', { name: 'Restore this version, version 3' }));
    expect(mockRestore).toHaveBeenCalledWith({ storyId: 's1', versionId: 'v3' });
  });

  it('US-VERSION-01: says what History is for, and "by you" in the middle of a sentence', async () => {
    mockHistory.current = [version(3, { editedByMe: false, editorName: null }), version(2), version(1)];
    mockStory.current = story();
    await render(<HistoryScreen />);
    expect(screen.getByText('Every change is kept. Restoring copies an old version forward.')).toBeOnTheScreen();
    expect(screen.getByText(/^Edited by someone on /)).toBeOnTheScreen();
    expect(screen.getByText(/^Edited by you on /)).toBeOnTheScreen();
    expect(screen.getByText(/^Written by you on /)).toBeOnTheScreen();
  });

  it('US-VERSION-03: says nothing about versions that are missing', async () => {
    mockHistory.current = [version(4), version(2)];
    mockStory.current = story({ versionCount: 4 });
    await render(<HistoryScreen />);
    expect(screen.queryByText(/missing|hidden|earlier version|4 versions/i)).toBeNull();
  });

  it('US-DELETE-09: offers no Restore while someone else is erasing it; whoever started it still can', async () => {
    mockHistory.current = [gone, version(4)];
    mockStory.current = deleted({ canPurge: false, erasesAt: '2027-01-24T12:00:00Z', erasesByName: 'Sam' });
    const { rerender } = await render(<HistoryScreen />);
    expect(screen.getByText('Words 4.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Restore/ })).toBeNull();
    mockStory.current = deleted({ canPurge: false, erasesAt: '2027-01-24T12:00:00Z', erasesByMe: true });
    await rerender(<HistoryScreen />);
    expect(screen.getByRole('button', { name: 'Restore this version, version 4' })).toBeTruthy();
  });

  it('US-MEDIA-03: each version shows its own photos, small, named and not buttons', async () => {
    mockHistory.current = [version(3, { photos: [photo('p2')] }), version(2, { photos: [photo('p1', 'Dad and the boat'), photo('p2')] }), version(1)];
    mockStory.current = story();
    await render(<HistoryScreen />);
    expect(screen.getAllByRole('image').map((i) => i.props.accessibilityLabel)).toEqual([
      'Photo, no description yet', 'Photo: Dad and the boat', 'Photo 2 of 2, no description yet',
    ]);
    expect(screen.queryByRole('imagebutton')).toBeNull();
  });

  it('US-MEDIA-04: a version where only a photo’s words changed looks different, and says them once', async () => {
    mockHistory.current = [version(2, { photos: [photo('p1', 'Dad and the boat')] }), version(1, { photos: [photo('p1', 'The boat')] })];
    mockStory.current = story();
    await render(<HistoryScreen />);
    for (const words of ['Dad and the boat', 'The boat']) {
      expect(screen.getByText(words, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.queryByText(words)).toBeNull();
      expect(screen.getByRole('image', { name: `Photo: ${words}` })).toBeTruthy();
    }
  });
});

describe('US-AUD-04: read only because I look after the page it was shared with', () => {
  const helped = (over: Partial<LiveStory> = {}) => shared({ sharedWithName: 'Walter Rivera', ...over });

  it('US-AUD-04: says who it was shared with and why I can read it, and never offers to end it for them', async () => {
    await show(helped());
    expect(screen.getByTestId('story-audience')).toHaveTextContent(
      'Sam Rivera shared this with Walter Rivera. You can read it because you look after their page.',
    );
    expect(screen.queryByTestId('leave-story')).toBeNull();
    await screen.unmount();
    await show(shared({ sharedWithName: null }));
    expect(screen.getByTestId('leave-story')).toBeOnTheScreen();
  });

  it('US-DELETE-01: once deleted, a reader is told only that', async () => {
    await show(deleted({ access: 'reader', canPurge: false }));
    expect(screen.getByText('It was shared with you, and it has since been deleted.')).toBeOnTheScreen();
    await screen.unmount();
    await show(deleted({ access: 'reader', canPurge: false, sharedWithName: 'Walter Rivera' }));
    expect(screen.getByText('It was shared with Walter Rivera, and it has since been deleted.')).toBeOnTheScreen();
  });
});

describe('US-MEMORY-01: a memory is called one, and says who can bring it back', () => {
  it('US-MEMORY-01: in the menu, when deleting it and after', async () => {
    await show(story({ isMemory: true, replyTo: 's0' }));
    await fireEvent.press(screen.getByTestId('story-more'));
    expect(menuItems()).toEqual(['Edit memory', 'History', 'Delete memory', 'Cancel']);
    // Dark words on the menu's glass: the accent sinks into a photo behind it.
    expect(sheet.mock.calls.at(-1)![0].tintColor).toBe(palettes.light.text);
    await choose('Delete memory');
    expect(alert.mock.calls.at(-1)![0]).toBe('Delete this memory?');
    expect(alert.mock.calls.at(-1)![1]).toMatch(/Only you, and anyone who looks after the page of whoever told it, can bring it back from History\.$/);
    expect(buttons().map((b) => b.text)).toContain('Delete memory');
    await screen.unmount();
    await show(deleted({ isMemory: true, replyTo: 's0', people: [ME, DAD] }));
    expect(screen.getByText(/Because you told it, or look after the page of whoever did, you can still see its history and bring it back\./)).toBeOnTheScreen();
  });
});

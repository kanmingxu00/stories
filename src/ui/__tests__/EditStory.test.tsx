import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { ApiError, type LiveStory, type ProfileSummary } from '@/api/contract';
import EditStoryScreen from '@/app/story/[id]/edit';
import { begin, list, put, type Draft } from '@/drafts/store';
import { photosUnsaved } from '@/drafts/unsaved';

const mockBack = jest.fn();
const mockEdit = jest.fn();
const mockRefetch = jest.fn();
const mockDisable = jest.fn();
type Leave = { prevent: boolean; ask?: (o: { repeat: () => void }) => void };
const mockLeave: { current: Leave } = { current: { prevent: false } };
const mockStories: { current: Record<string, LiveStory | undefined> } = { current: {} };

const mockTitle = jest.fn((_title?: string) => null);
jest.mock('expo-router', () => ({
  Stack: { Screen: ({ options }: { options: { title?: string } }) => mockTitle(options.title) },
  router: { back: () => mockBack(), push: jest.fn() },
  useLocalSearchParams: () => ({ id: 's1' }),
  usePreventRemove: (prevent: boolean, ask: Leave['ask']) => {
    mockLeave.current = { prevent, ask };
    return mockDisable;
  },
}));
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'me' }) }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'x', name: 'Someone Rivera', bio: '', label: null, role: 'owner', isGhost: true, isSelf: false, storyCount: 0, ...over,
});
const ME = person({ id: 'me', name: 'Alex Rivera', isGhost: false, isSelf: true });
const DAD = person({ id: 'dad', name: 'Walter Rivera', label: 'Dad' });
const mockPeople: { current: ProfileSummary[] } = { current: [] };
const mockConnections = [{ accountId: 'a', displayName: 'Priya', selfProfileId: 'priya' }];

const mockPick = jest.fn();
const mockUpload = jest.fn();
jest.mock('@/photos/pick', () => ({ pickPhotos: (places: number) => mockPick(places) }));
jest.mock('@/photos/usePhotoUrl', () => ({ usePhotoUrl: () => ({ source: null, state: 'loading', attempt: 0 }) }));
const picked = { photos: [{ width: 4, height: 3, card: new ArrayBuffer(1), full: null, previewUri: 'file:///a.jpg' }], failed: 0 };
jest.mock('@/api/hooks', () => ({
  useStory: (id: string) => ({
    isPending: false,
    data: mockStories.current[id],
    error: mockStories.current[id] ? null : new Error("This story isn't available."),
    refetch: () => mockRefetch(id),
  }),
  useProfiles: () => ({ isPending: false, data: mockPeople.current, error: null, refetch: jest.fn() }),
  useEditStory: () => ({ mutateAsync: (args: unknown) => mockEdit(args) }),
  useUploadPhoto: () => ({ mutateAsync: (photo: unknown) => mockUpload(photo) }),
  useCreateProfile: () => ({ mutateAsync: jest.fn() }),
  useConnections: () => ({ data: mockConnections }),
  usePeopleInMyStories: () => ({ data: [] }),
}));

const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's1',
  isDeleted: false,
  title: 'The kite',
  body: '@[Dad](p:dad) flew it.',
  occurred: { from: { year: 1962 } },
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
  sharedByName: null,
  isMemory: false,
  replyTo: null,
  ...over,
});

const body = () => screen.getByTestId('story-body').props.value;
const write = (text: string) => fireEvent.changeText(screen.getByTestId('story-body'), text);
const save = () => fireEvent.press(screen.getByTestId('submit-story'));
/** Without waiting: a save that asks something is still running. */
const tapSave = () => act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
const open = async () => {
  const all = await render(<EditStoryScreen />);
  await screen.findByTestId('story-body');
  return all;
};
let alert: jest.SpyInstance;
const answer = (label: string) =>
  act(async () => (alert.mock.calls.at(-1)[2] as AlertButton[]).find((b) => b.text === label)?.onPress?.());

beforeEach(async () => {
  [mockBack, mockEdit, mockRefetch, mockDisable].forEach((m) => m.mockReset());
  mockEdit.mockResolvedValue(undefined);
  mockPick.mockReset().mockResolvedValue(picked);
  mockUpload.mockReset().mockResolvedValue('up-1');
  mockRefetch.mockImplementation(async (id: string) => ({ data: mockStories.current[id], error: null }));
  mockPeople.current = [ME, DAD];
  mockStories.current = { s1: story() };
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await AsyncStorage.clear();
  await begin('acc-alex');
});
afterEach(() => alert.mockRestore());

describe('US-VERSION-01: changing a story', () => {
  it('US-VERSION-01: opens with everything in it, saves the change and closes', async () => {
    await open();
    expect(body()).toBe('Dad flew it.');
    expect(screen.getByRole('button', { name: 'Dad', selected: true })).toBeOnTheScreen();
    expect(screen.getByTestId('composer-audience')).toHaveTextContent(/Anyone it has been shared with can still read it\.$/);
    await write('Dad flew it high.');
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockEdit).toHaveBeenCalledWith({
      id: 's1',
      draft: { tellerProfileId: 'me', title: 'The kite', body: '@[Dad](p:dad) flew it high.', occurred: { from: { year: 1962 } } },
    });
    expect(mockDisable).toHaveBeenCalled();
    expect(await list('acc-alex')).toEqual([]);
  });

  it('US-VERSION-02: with nothing changed, Save just closes and makes no version', async () => {
    await open();
    expect(mockLeave.current.prevent).toBe(false);
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockEdit).not.toHaveBeenCalled();
    expect(mockRefetch).not.toHaveBeenCalled();
  });

  it('US-OFFLINE-05: a reload behind the sheet never changes or closes it', async () => {
    const { rerender } = await open();
    await write('Dad flew it high.');
    mockStories.current = { s1: story({ body: '@[Dad](p:dad) fell.', currentVersionId: 'v2' }) };
    await rerender(<EditStoryScreen />);
    expect(body()).toBe('Dad flew it high.');
    mockStories.current = {};
    await rerender(<EditStoryScreen />);
    expect(body()).toBe('Dad flew it high.');
  });
});

describe('US-MENTION-02: who may be added (SEC-2, owner answer 1)', () => {
  const byPriya = (over: Partial<LiveStory> = {}) =>
    story({
      tellerProfileId: 'priya',
      createdByMe: false,
      createdByName: 'Priya',
      body: '@[Alex](p:me) and I swam.',
      people: [
        { id: 'priya', displayName: 'Priya', isTeller: true, isSelf: false, canOpen: false },
        { id: 'me', displayName: 'Alex', isTeller: false, isSelf: true, canOpen: true },
      ],
      ...over,
    });

  it('US-MENTION-02: someone only mentioned can change the words, but is offered nobody to add', async () => {
    mockStories.current = { s1: byPriya() };
    await open();
    expect(screen.queryByTestId('about-more')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dad' })).toBeNull();
    expect(screen.queryByTestId('teller-change')).toBeNull();
    expect(screen.getByTestId('composer-teller')).toHaveTextContent('Told by Priya');
  });

  it('US-MENTION-02: whoever wrote it down can add people, though someone else tells it', async () => {
    mockStories.current = { s1: byPriya({ createdByMe: true }) };
    await open();
    expect(screen.getByRole('button', { name: 'Dad' })).toBeOnTheScreen();
    expect(screen.getByTestId('about-more')).toBeOnTheScreen();
    expect(screen.queryByTestId('teller-change')).toBeNull();
  });

  it('US-MENTION-02: so can someone who looks after whoever tells it', async () => {
    mockStories.current = { s1: story({ createdByMe: false, tellerProfileId: 'dad', body: '@[Alex](p:me) flew it.' }) };
    await open();
    expect(screen.getByTestId('about-more')).toBeOnTheScreen();
    expect(screen.getByTestId('teller-change')).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-voice')).toBeNull();
  });
});

describe('US-OFFLINE-05: someone else changed it meanwhile', () => {
  const theirs = (over: Partial<LiveStory> = {}) =>
    mockRefetch.mockResolvedValue({
      data: story({ currentVersionId: 'v2', body: '@[Dad](p:dad) fell.', lastEditedByMe: false, lastEditorName: 'Priya', ...over }),
      error: null,
    });

  it('US-OFFLINE-05: asks whose is shown; "Keep writing" sends nothing', async () => {
    theirs();
    await open();
    await write('Dad flew it high.');
    await tapSave();
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert).toHaveBeenCalledWith(
      'This story has changed',
      'Priya changed it while you were writing. If you save, yours is shown and theirs stays in History.',
      [expect.objectContaining({ text: 'Keep writing', style: 'cancel' }), expect.objectContaining({ text: 'Save mine' })],
    );
    await answer('Keep writing');
    expect(mockEdit).not.toHaveBeenCalled();
    expect(body()).toBe('Dad flew it high.');
    expect(screen.getByTestId('submit-story')).toBeEnabled();
    await tapSave();
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(2));
    await answer('Save mine');
    await waitFor(() => expect(mockEdit).toHaveBeenCalledTimes(1));
  });

  it('US-OFFLINE-05: says so when it was the writer, on another phone', async () => {
    theirs({ lastEditedByMe: true });
    await open();
    await write('Dad flew it high.');
    await tapSave();
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert.mock.calls[0][1]).toBe(
      'You changed it somewhere else while you were writing. If you save, this one is shown and the other stays in History.',
    );
  });

  it('US-OFFLINE-06: the same words saved already, with the answer lost: closes without a second version', async () => {
    theirs({ body: '@[Dad](p:dad) flew it high.', lastEditedByMe: true });
    await open();
    await write('Dad flew it high.');
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(alert).not.toHaveBeenCalled();
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('US-OFFLINE-05: a deleted story says so, and the words stay', async () => {
    mockRefetch.mockResolvedValue({ data: { ...story(), isDeleted: true }, error: null });
    await open();
    await write('Dad flew it high.');
    await save();
    expect(screen.getByTestId('composer-problem')).toHaveTextContent(
      "This story has been deleted, so it can't be changed. What you wrote is kept on this phone.",
    );
    expect(body()).toBe('Dad flew it high.');
  });

  it('US-OFFLINE-01: with no connection nothing is sent and the words stay', async () => {
    mockRefetch.mockResolvedValue({ data: story(), error: new ApiError('network', 'x') });
    await open();
    await write('Dad flew it high.');
    await save();
    expect(mockEdit).not.toHaveBeenCalled();
    expect(screen.getByTestId('composer-problem')).toHaveTextContent(/then tap Save changes again\.$/);
  });
});

describe('US-OFFLINE-02: changes kept on this phone', () => {
  const kept = (over: Partial<Draft> = {}): Draft => ({
    v: 1, id: 'edit:s1', savedAt: 1, saveKey: '', tellerProfileId: 'me', title: 'The kite', plain: 'Dad flew it high.',
    mentions: [], about: [{ profileId: 'dad', display: 'Dad' }], occurred: { from: { year: 1962 } }, baseVersionId: 'v0', ...over,
  });

  it('US-OFFLINE-02: come back, and are checked against the version they started from', async () => {
    await put('acc-alex', kept());
    await open();
    expect(screen.getByText("Here's what you started.")).toBeOnTheScreen();
    expect(body()).toBe('Dad flew it high.');
    await tapSave();
    await waitFor(() => expect(alert).toHaveBeenCalledWith('This story has changed', expect.any(String), expect.any(Array)));
  });

  it('US-OFFLINE-02: can still be read when the story can not be opened, and deleted', async () => {
    await put('acc-alex', kept());
    mockStories.current = {};
    await render(<EditStoryScreen />);
    expect(await screen.findByText('What you wrote')).toBeOnTheScreen();
    expect(screen.getByText('Dad flew it high.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('kept-words-delete'));
    await answer('Delete');
    expect(screen.queryByText('Dad flew it high.')).toBeNull();
    expect(await list('acc-alex')).toEqual([]);
  });
});

describe('US-MEMORY-01: editing a memory', () => {
  const memory = story({
    title: '', body: 'I was there with @[Walter](p:dad).', isMemory: true, replyTo: 'root', people: [story().people[0]],
  });

  it('US-MEMORY-01: shows the original and its people, asks for nobody, and keeps old mentions', async () => {
    mockStories.current = { s1: memory, root: story({ id: 'root', title: 'The flood' }) };
    await open();
    expect(screen.getByTestId('composer-adding-to')).toHaveTextContent('A memory of: The flood');
    expect(screen.queryByText('Who is it about?')).toBeNull();
    expect(screen.getByText('Dad')).toBeOnTheScreen();
    expect(body()).toBe('I was there with @Walter.');
    await write('I was there, with @Walter.');
    await save();
    await waitFor(() => expect(mockEdit).toHaveBeenCalled());
    expect(mockEdit.mock.calls[0][0].draft.body).toBe('I was there, with @[Walter](p:dad).');
    expect(mockTitle).toHaveBeenCalledWith('Edit memory');
  });
});

describe('US-OFFLINE-02: leaving', () => {
  it('US-OFFLINE-02: words can be kept or deleted; other changes are said to be lost', async () => {
    await open();
    expect(mockLeave.current.prevent).toBe(false);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.press(screen.getByTestId('occurred-remove'));
    expect(mockLeave.current.prevent).toBe(true);
    mockLeave.current.ask?.({ repeat: jest.fn() });
    expect(alert.mock.calls[0].slice(0, 2)).toEqual(['Leave without saving?', "Your changes won't be kept."]);
    await write('Dad flew it high.');
    mockLeave.current.ask?.({ repeat: jest.fn() });
    expect(alert.mock.calls[1].slice(0, 2)).toEqual(['Keep what you wrote?', 'It stays on this phone, and only you can see it.']);
    await screen.unmount();
    expect(await list('acc-alex')).toMatchObject([{ id: 'edit:s1', plain: 'Dad flew it high.', baseVersionId: 'v1', storyTitle: 'The kite' }]);
  });
});

describe('US-MEDIA-03: changing the photos', () => {
  const LAKE = { id: 'lake', caption: 'At the lake', width: 4, height: 3 };
  const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
  const sent = () => mockEdit.mock.calls.at(-1)?.[0].draft.photos;

  it('US-MEDIA-03: adding only a photo is a change: it asks before leaving, and saves', async () => {
    mockStories.current = { s1: story({ photos: [] }) };
    await open();
    expect(mockLeave.current.prevent).toBe(false);
    await tap('add-photos');
    mockLeave.current.ask?.({ repeat: jest.fn() });
    expect(alert.mock.calls[0].slice(0, 2)).toEqual(['Leave without saving?', "Your changes won't be kept."]);
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(sent()).toEqual([{ id: 'up-1', caption: '' }]);
  });

  it('US-MEDIA-03: leaving asks while the photos chosen are still on their way', async () => {
    mockStories.current = { s1: story({ photos: [] }) };
    mockPick.mockReturnValue(new Promise(() => {}));
    await open();
    await act(async () => void fireEvent.press(screen.getByTestId('add-photos')));
    expect(mockLeave.current.prevent).toBe(true);
  });

  it('US-MEDIA-03: so are taking the last one off, and other words on it', async () => {
    mockStories.current = { s1: story({ photos: [LAKE] }) };
    await open();
    await fireEvent.changeText(screen.getByTestId('photo-caption-1'), 'At the lake, 1962');
    mockEdit.mockRejectedValueOnce(new ApiError('network', 'x'));
    await save();
    expect(sent()).toEqual([{ id: 'lake', caption: 'At the lake, 1962' }]);
    await tap('photo-remove-1');
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(sent()).toEqual([]);
  });

  it('US-AUTH-03: an edit that changed only photos is known to be unsaved, until it is saved', async () => {
    mockStories.current = { s1: story({ photos: [LAKE] }) };
    await open();
    expect(photosUnsaved()).toBe(false);
    await fireEvent.changeText(screen.getByTestId('photo-caption-1'), 'At the lake, 1962');
    expect(photosUnsaved()).toBe(true);
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    await screen.unmount();
    expect(photosUnsaved()).toBe(false);
  });

  it("US-MEDIA-03: opened again, only photos added to it are asked for again, never the story's own", async () => {
    mockStories.current = { s1: story({ photos: [LAKE] }) };
    await open();
    await write('Dad flew it high.');
    await tap('photo-remove-1');
    await screen.unmount();
    await open();
    expect(screen.getByText("Here's what you started.")).toBeOnTheScreen();
    await tap('add-photos');
    await screen.unmount();
    await open();
    expect(await screen.findByText("Photos aren't kept, so add them again.")).toBeOnTheScreen();
  });

  it('US-VERSION-02: with the photos as they were, Save just closes', async () => {
    mockStories.current = { s1: story({ photos: [LAKE] }) };
    await open();
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('US-OFFLINE-06: the same words and photos saved already closes; the same words with other photos asks', async () => {
    mockStories.current = { s1: story({ photos: [] }) };
    await open();
    await tap('add-photos');
    mockRefetch.mockResolvedValue({ data: story({ currentVersionId: 'v2', photos: [LAKE] }), error: null });
    await tapSave();
    await waitFor(() => expect(alert).toHaveBeenCalledWith('This story has changed', expect.any(String), expect.any(Array)));
    await answer('Keep writing');
    mockRefetch.mockResolvedValue({ data: story({ currentVersionId: 'v2', photos: [{ ...LAKE, id: 'up-1', caption: '' }] }), error: null });
    await save();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockEdit).not.toHaveBeenCalled();
    expect(mockUpload).toHaveBeenCalledTimes(1);
  });

  it('US-OFFLINE-02: words kept from before come back with the photos the story has', async () => {
    mockStories.current = { s1: story({ photos: [LAKE] }) };
    await put('acc-alex', {
      v: 1, id: 'edit:s1', savedAt: 1, saveKey: '', tellerProfileId: 'me', title: 'The kite', plain: 'Dad flew it high.',
      mentions: [], about: [{ profileId: 'dad', display: 'Dad' }], occurred: { from: { year: 1962 } }, baseVersionId: 'v1',
    });
    await open();
    expect(screen.getByTestId('photo-caption-1').props.value).toBe('At the lake');
    await save();
    await waitFor(() => expect(mockEdit).toHaveBeenCalled());
    expect(sent()).toEqual([{ id: 'lake', caption: 'At the lake' }]);
  });

  it('US-MEDIA-03: when the story does not say which photos it has, nothing is said about them', async () => {
    await open();
    expect(screen.queryByTestId('add-photos')).toBeNull();
    await write('Dad flew it high.');
    await save();
    await waitFor(() => expect(mockEdit).toHaveBeenCalled());
    expect(mockEdit.mock.calls[0][0].draft).not.toHaveProperty('photos');
  });
});

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, type AlertButton } from 'react-native';

import { ApiError, type ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import { begin, list, put, type Draft } from '@/drafts/store';
import { peopleUnsaved, photosUnsaved, wordsUnsaved } from '@/drafts/unsaved';

// REL-1, NEW-1, US-OFFLINE-02: what was being written is still there after the app was closed.

const mockPush = jest.fn();
const mockCreate = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };
const mockBlur: { current: (() => void) | undefined } = { current: undefined };

// Jest's own default is large text, where nothing opens the keyboard by itself.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), setParams: jest.fn() },
  useLocalSearchParams: () => mockParams.current,
  useFocusEffect: (effect: () => () => void) => {
    jest.requireActual('react').useEffect(() => {
      mockBlur.current = effect();
    }, [effect]);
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
  id: 'p-x', name: 'Someone Rivera', bio: '', label: null, role: 'owner', isGhost: true, isSelf: false, storyCount: 0, ...over,
});
const mockPeople = [
  person({ id: 'me', name: 'Alex Rivera', isGhost: false, isSelf: true }),
  person({ id: 'dad', name: 'Walter Rivera', label: 'Dad' }),
];
const mockPick = jest.fn();
const mockUpload = jest.fn();
jest.mock('@/photos/pick', () => ({ pickPhotos: (places: number) => mockPick(places) }));
jest.mock('@/photos/usePhotoUrl', () => ({ usePhotoUrl: () => ({ source: null, state: 'loading', attempt: 0 }) }));
const picked = { photos: [{ width: 4, height: 3, card: new ArrayBuffer(1), full: null, previewUri: 'file:///a.jpg' }], failed: 0 };
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockPeople, error: null, refetch: jest.fn() }),
  useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft) }),
  useUploadPhoto: () => ({ mutateAsync: (photo: unknown) => mockUpload(photo) }),
  useCreateProfile: () => ({ mutateAsync: jest.fn() }),
  useConnections: () => ({ data: [] }),
  usePeopleInMyStories: () => ({ data: [] }),
}));

const draft = (id: string, savedAt: number, over: Partial<Draft> = {}): Draft => ({
  v: 1,
  id,
  savedAt,
  saveKey: id.replace(/^new:/, ''),
  tellerProfileId: 'me',
  title: '',
  plain: '',
  mentions: [],
  about: [],
  occurred: null,
  ...over,
});
const DAD = { profileId: 'dad', display: 'Dad', names: ['Dad', 'Walter Rivera'] };
const body = () => screen.getByTestId('story-body').props.value;
const open = async (params: Record<string, string> = {}) => {
  mockParams.current = params;
  await render(<CreateScreen />);
  mockParams.current = {};
  await screen.findByTestId('story-body');
};

let alert: jest.SpyInstance;
beforeEach(async () => {
  mockPush.mockReset();
  mockCreate.mockReset();
  mockPick.mockReset().mockResolvedValue(picked);
  mockUpload.mockReset().mockResolvedValue('up-1');
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await AsyncStorage.clear();
  await begin('acc-alex');
});
afterEach(() => alert.mockRestore());

describe('US-OFFLINE-02: Write opens with the story that was being written', () => {
  it('US-OFFLINE-02: all of it, with a line that says so, and it saves under its own key', async () => {
    await put('acc-alex', draft('new:k-old', 1, { plain: 'An older one.' }));
    await put(
      'acc-alex',
      draft('new:k1', 2, { title: 'The kite', plain: 'He flew it.', about: [DAD], occurred: { from: { year: 1962 } }, prompt: 'starter' }),
    );
    await open();
    expect(body()).toBe('He flew it.');
    expect(screen.getByTestId('story-title').props.value).toBe('The kite');
    expect(screen.getByRole('button', { name: 'Dad', selected: true })).toBeOnTheScreen();
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
    expect(screen.getByText(/1962/)).toBeOnTheScreen();
    expect(screen.getByText("Here's the story you started.")).toBeOnTheScreen();
    expect(screen.getByTestId('draft-kept')).toBeOnTheScreen();
    // Nothing covers it: no keyboard, no list.
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(false);
    expect(screen.queryByTestId('draft-list')).toBeNull();
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ saveKey: 'k1', occurred: { from: { year: 1962 } } })));
    await waitFor(async () => expect((await list('acc-alex')).map((d) => d.id)).toEqual(['new:k-old']));
  });

  it('US-OFFLINE-02: "Start a new one" keeps it, under Not finished yet', async () => {
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open();
    await fireEvent.press(screen.getByTestId('draft-start-new'));
    expect(body()).toBe('');
    expect(screen.queryByTestId('draft-restored')).toBeNull();
    expect(screen.getByRole('header', { name: 'Not finished yet' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'He flew it. About Dad' }));
    expect(body()).toBe('He flew it.');
  });

  it('US-OFFLINE-02: a link comes first; what was unfinished is in the list', async () => {
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.' }));
    await open({ about: 'dad' });
    expect(body()).toBe('');
    expect(await screen.findByTestId('draft-open-0')).toBeOnTheScreen();
    // The list is below the story: the keyboard would hide it.
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(false);
    await fireEvent.changeText(screen.getByTestId('story-body'), 'x');
    expect(screen.queryByTestId('draft-list')).toBeNull();
  });

  it('US-OFFLINE-02: words are on the phone as soon as Write is left', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    await act(async () => mockBlur.current?.());
    const [kept] = await list('acc-alex');
    expect(kept).toMatchObject({ plain: 'He flew it.', tellerProfileId: 'me' });
    expect(kept.id).toBe(`new:${kept.saveKey}`);
    await fireEvent.changeText(screen.getByTestId('story-body'), '');
    await act(async () => mockBlur.current?.());
    expect(await list('acc-alex')).toEqual([]);
  });
});

describe('US-OFFLINE-02: Not finished yet', () => {
  const LONG = 'The summer the river came up my father carried the piano upstairs by himself.';
  beforeEach(async () => {
    await put('acc-alex', draft('memory:s1', 3, { plain: 'I was there.', storyTitle: 'The flood' }));
    await put('acc-alex', draft('edit:s2', 2, { title: 'The kite', plain: 'x' }));
    await put('acc-alex', draft('new:k1', 1, { plain: LONG, about: [DAD, { profileId: 'me', display: 'Alex' }], tellerProfileId: 'x' }));
  });
  const openList = async () => {
    await open({ prompt: 'starter' });
    await screen.findByTestId('draft-open-2');
  };

  it('US-OFFLINE-02: says what each one is, newest first, with no number and no date', async () => {
    await openList();
    expect(screen.getAllByTestId(/^draft-open-/).map((r) => r.props.accessibilityLabel)).toEqual([
      'I was there. Your memory of The flood',
      'The kite. Changes to a story',
      'The summer the river came up my father carried the piano… About Dad and you',
    ]);
    expect(screen.getByTestId('draft-list')).not.toHaveTextContent(/\d/);
  });

  it('US-OFFLINE-02: a memory and a change open in their own sheets', async () => {
    await openList();
    await fireEvent.press(screen.getByTestId('draft-open-0'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/story/[id]/memory', params: { id: 's1' } });
    await fireEvent.press(screen.getByTestId('draft-open-1'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/story/[id]/edit', params: { id: 's2' } });
  });

  it('US-OFFLINE-02: deleting asks first', async () => {
    await openList();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete the unfinished story The kite' }));
    expect(alert).toHaveBeenCalledWith('Delete this?', "It's only on this phone, so it can't be brought back.", expect.any(Array));
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    expect(buttons.map((b) => [b.text, b.style])).toEqual([['Keep it', 'cancel'], ['Delete', 'destructive']]);
    expect(await list('acc-alex')).toHaveLength(3);
    await act(async () => buttons[1].onPress?.());
    await waitFor(() => expect(screen.queryByText('The kite')).toBeNull());
    expect((await list('acc-alex')).map((d) => d.id)).toEqual(['memory:s1', 'new:k1']);
  });
});

describe('US-MEDIA-01: photos and what is kept on the phone', () => {
  const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
  const answer = (label: string) => act(async () => (alert.mock.calls.at(-1)![2] as AlertButton[]).find((b) => b.text === label)?.onPress?.());

  it('US-MEDIA-01: a story is saved with its photo, and the phone keeps only that it had one', async () => {
    await open({ about: 'dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    await tap('add-photos');
    await fireEvent.changeText(screen.getByTestId('photo-caption-1'), 'The red kite');
    await act(async () => mockBlur.current?.());
    const raw = (await AsyncStorage.multiGet(await AsyncStorage.getAllKeys())).map(([, v]) => v).join();
    expect(raw).toContain('He flew it.');
    // Owner decision 2026-12-26: one yes, and nothing else about it.
    expect(raw).toContain('"hadPhotos":true');
    expect(raw.replace('"hadPhotos":true', '')).not.toMatch(/red kite|a\.jpg|photo|up-1|caption/i);
    mockCreate.mockResolvedValue('s1');
    await tap('submit-story');
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ photos: [{ id: 'up-1', caption: 'The red kite' }] })));
  });

  it('US-MEDIA-01: opened again, a story that had photos says to add them again; one that had none does not', async () => {
    await open({ about: 'dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    await tap('add-photos');
    await screen.unmount();
    await open();
    expect(await screen.findByText("Photos aren't kept, so add them again.")).toBeOnTheScreen();
    expect(screen.queryByTestId('photo-caption-1')).toBeNull();
    // Added again: the line has done its work, and doesn't come back when the writer takes the photo off.
    const spoken = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockClear();
    await tap('add-photos');
    expect(screen.getByTestId('photo-caption-1')).toBeOnTheScreen();
    expect(screen.queryByText(/add them again/)).toBeNull();
    expect(screen.getByText("Here's the story you started.")).toBeOnTheScreen();
    await tap('photo-remove-1');
    expect(screen.queryByText(/add them again/)).toBeNull();
    expect(spoken.mock.calls.map(([words]) => words).filter((words) => /you started/.test(words))).toEqual([]);
    spoken.mockRestore();
    // Nothing was lost this time.
    await screen.unmount();
    await open();
    expect(screen.getByText("Here's the story you started.")).toBeOnTheScreen();
    expect(screen.queryByText(/add them again/)).toBeNull();
  });

  it('US-AUTH-03: words the phone refuses to keep are known, until it keeps them or Write closes', async () => {
    const setItem = jest.mocked(AsyncStorage.setItem);
    const works = setItem.getMockImplementation()!;
    setItem.mockRejectedValue(new Error('full'));
    await open({ about: 'dad' });
    const write = async (words: string) => {
      await fireEvent.changeText(screen.getByTestId('story-body'), words);
      await act(async () => mockBlur.current?.());
    };
    await write('He flew it.');
    expect(await screen.findByTestId('draft-not-kept')).toBeOnTheScreen();
    expect(wordsUnsaved()).toBe(true);
    setItem.mockImplementation(works);
    await write('He flew it high.');
    expect(wordsUnsaved()).toBe(false);
    setItem.mockRejectedValue(new Error('full'));
    await write('He flew it.');
    expect(wordsUnsaved()).toBe(true);
    await screen.unmount();
    expect(wordsUnsaved()).toBe(false);
    setItem.mockImplementation(works);
  });

  describe('US-OFFLINE-02: another story never takes the place of one the phone could not keep, unasked', () => {
    const setItem = jest.mocked(AsyncStorage.setItem);
    const works = setItem.getMockImplementation()!;
    afterEach(() => void setItem.mockImplementation(works));
    const link = async (params: Record<string, string>) => {
      mockParams.current = params;
      await screen.rerender(<CreateScreen />);
      mockParams.current = {};
      await screen.rerender(<CreateScreen />);
      await act(async () => {});
    };
    const LOST = "This phone couldn't keep your story. If you start another, it is lost.";

    it.each([
      ['a link', () => link({ about: 'dad' })],
      ['a new one', () => fireEvent.press(screen.getByTestId('draft-start-new'))],
    ])('US-OFFLINE-02: %s', async (_what, leave) => {
      await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.' }));
      await open();
      setItem.mockRejectedValue(new Error('full'));
      // Straight away, before the phone has been asked to keep them.
      await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it over the lake.');
      await leave();
      await waitFor(() => expect(alert).toHaveBeenCalledWith('Start a new story?', LOST, expect.anything()));
      expect(body()).toBe('He flew it over the lake.');
      const buttons = alert.mock.calls[0][2] as AlertButton[];
      expect(buttons.map((b) => b.text)).toEqual(['Keep writing', 'Start a new one']);
      await act(async () => buttons[1].onPress?.());
      expect(body()).toBe('');
    });

    it('US-OFFLINE-02: says so when its photos go too', async () => {
      await open();
      setItem.mockRejectedValue(new Error('full'));
      await tap('add-photos');
      await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
      await link({ about: 'dad' });
      expect(alert).toHaveBeenCalledWith('Start a new story?', `${LOST.slice(0, -1)}, with its photos.`, expect.anything());
    });

    it('US-OFFLINE-02: asks nothing when the phone has kept it', async () => {
      await open();
      await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
      await link({ about: 'dad' });
      expect(alert).not.toHaveBeenCalled();
      expect(body()).toBe('');
      expect((await list('acc-alex')).map((d) => d.plain)).toEqual(['He flew it.']);
    });
  });

  it('US-AUTH-03: photos in Write are known to be unsaved, with no words, until it closes', async () => {
    await open();
    expect(photosUnsaved()).toBe(false);
    await tap('add-photos');
    expect(photosUnsaved()).toBe(true);
    await screen.unmount();
    expect(photosUnsaved()).toBe(false);
  });

  it('US-AUTH-03: people chosen in Write with no words are known to be unsaved, until there are words, they are let go or it closes', async () => {
    await open();
    expect(peopleUnsaved()).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    expect(peopleUnsaved()).toBe(true);
    // The phone keeps them with the words.
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    expect(peopleUnsaved()).toBe(false);
    await fireEvent.changeText(screen.getByTestId('story-body'), '');
    expect(peopleUnsaved()).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    expect(peopleUnsaved()).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    await screen.unmount();
    expect(peopleUnsaved()).toBe(false);
  });

  it('US-AUTH-03: someone a link chose is not a choice to lose', async () => {
    await open({ about: 'dad' });
    expect(screen.getByRole('button', { name: 'Dad', selected: true })).toBeOnTheScreen();
    expect(peopleUnsaved()).toBe(false);
  });

  // The first try may have saved the photos, with only its answer lost: [] would take them off.
  it('US-OFFLINE-06: opened again after a restart, it says nothing about photos', async () => {
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open();
    mockCreate.mockResolvedValue('s1');
    await tap('submit-story');
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('photos');
    expect(mockCreate.mock.calls[0][0].saveKey).toBe('k1');
  });

  it('US-MEDIA-01: a link asks before chosen photos are lost, with or without words', async () => {
    await open();
    await tap('add-photos');
    mockParams.current = { about: 'dad' };
    await screen.rerender(<CreateScreen />);
    mockParams.current = {};
    expect(alert).toHaveBeenCalledWith('Start a new story?', "The photos you chose and their words aren't kept.", [
      expect.objectContaining({ text: 'Keep writing', style: 'cancel' }),
      expect.objectContaining({ text: 'Start a new one' }),
    ]);
    expect(screen.getByTestId('photo-caption-1')).toBeOnTheScreen();
    await answer('Start a new one');
    expect(screen.queryByTestId('photo-caption-1')).toBeNull();
    expect(screen.getByRole('button', { name: 'Dad', selected: true })).toBeOnTheScreen();
  });

  it('US-MEDIA-01: so does "Start a new one"', async () => {
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open();
    await tap('add-photos');
    await tap('draft-start-new');
    expect(body()).toBe('He flew it.');
    await answer('Start a new one');
    expect(body()).toBe('');
    expect(await screen.findByTestId('draft-open-0')).toBeOnTheScreen();
  });

  it('US-MEDIA-01: while a photo uploads, a link opens at once and the draft cannot be opened; a failure says photos are not kept', async () => {
    let fail: (e: Error) => void = () => {};
    mockUpload.mockImplementation(() => new Promise((_, reject) => (fail = reject)));
    await open({ about: 'dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    await tap('add-photos');
    await act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
    mockParams.current = { prompt: 'starter' };
    await screen.rerender(<CreateScreen />);
    mockParams.current = {};
    expect(alert).not.toHaveBeenCalled();
    expect(body()).toBe('');
    expect(screen.queryByTestId('draft-list')).toBeNull();
    await act(async () => fail(new ApiError('network', 'x')));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Your last story isn't saved yet",
        "The story is kept on this phone. Its photos and their words aren't. To try again, open an empty Write and look under “Not finished yet”.",
      ),
    );
    expect(await screen.findByTestId('draft-open-0')).toBeOnTheScreen();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  const follow = async (params: Record<string, string>) => {
    mockParams.current = params;
    await screen.rerender(<CreateScreen />);
    mockParams.current = {};
  };
  const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
  const LOSES = "The photos you chose and their words aren't kept.";

  it('US-MEDIA-01: photos still on their way are asked about too, by a link and by "Start a new one"', async () => {
    mockPick.mockReturnValue(new Promise(() => {}));
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open();
    await press('add-photos');
    await tap('draft-start-new');
    expect(alert).toHaveBeenLastCalledWith('Start a new story?', LOSES, expect.any(Array));
    alert.mockClear();
    await follow({ about: 'dad' });
    expect(alert).toHaveBeenLastCalledWith('Start a new story?', LOSES, expect.any(Array));
    expect(body()).toBe('He flew it.');
  });

  it('US-MEDIA-01: nothing unfinished is offered over photos still on their way', async () => {
    mockPick.mockReturnValue(new Promise(() => {}));
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open({ prompt: 'starter' });
    expect(await screen.findByTestId('draft-open-0')).toBeOnTheScreen();
    await press('add-photos');
    expect(screen.queryByTestId('draft-list')).toBeNull();
  });

  it('US-MEDIA-01: a story still uploading does not hide the photos of the next one, nor its end those being saved', async () => {
    const ends: ((id: string) => void)[] = [];
    mockUpload.mockImplementation(() => new Promise((resolve) => ends.push(resolve)));
    mockCreate.mockResolvedValue('s1');
    await open({ about: 'dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    await tap('add-photos');
    await press('submit-story');
    // The next one, while the first is on its way.
    await follow({ about: 'dad' });
    expect(alert).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He sang.');
    await tap('add-photos');
    await follow({ prompt: 'starter' });
    expect(alert).toHaveBeenCalledWith('Start a new story?', LOSES, expect.any(Array));
    expect(body()).toBe('He sang.');
    alert.mockClear();
    // The second is being saved when the first ends: its photos are not lost by a link.
    await press('submit-story');
    await act(async () => ends[0]('up-1'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    await follow({ prompt: 'starter' });
    expect(alert).not.toHaveBeenCalled();
    expect(body()).toBe('');
    await act(async () => ends[1]('up-2'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
  });

  it('US-OFFLINE-06: opened again, a photo chosen and removed says nothing about photos', async () => {
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open();
    await tap('add-photos');
    await tap('photo-remove-1');
    mockCreate.mockResolvedValue('s1');
    await tap('submit-story');
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ saveKey: 'k1' })));
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it.each([
    ['changed', 'This story was changed somewhere else since. Open it to change it, or start a new one.'],
    ['was deleted', 'This was saved before and has been deleted since. Restore it, or start a new one.'],
  ])('US-OFFLINE-06: refused because the story %s since: the words stay, and "Start a new one" saves them under another key', async (_what, line) => {
    await put('acc-alex', draft('new:k1', 1, { plain: 'He flew it.', about: [DAD] }));
    await open();
    mockCreate.mockRejectedValueOnce(new ApiError('invalid', line)).mockResolvedValue('s2');
    await tap('submit-story');
    expect(screen.getByTestId('composer-problem')).toHaveTextContent(`${line} What you wrote is kept on this phone.`);
    await tap('draft-start-new');
    expect(body()).toBe('He flew it.');
    await act(async () => mockBlur.current?.());
    const [kept] = await list('acc-alex');
    expect(kept).toMatchObject({ id: 'new:k1', plain: 'He flew it.' });
    expect(kept.saveKey).not.toBe('k1');
    await tap('submit-story');
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
    expect(mockCreate.mock.calls[1][0].saveKey).toBe(kept.saveKey);
    await waitFor(async () => expect(await list('acc-alex')).toEqual([]));
  });
});

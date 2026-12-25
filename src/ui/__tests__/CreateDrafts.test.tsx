import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import { begin, list, put, type Draft } from '@/drafts/store';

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
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockPeople, error: null, refetch: jest.fn() }),
  useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft) }),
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

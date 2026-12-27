import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { ApiError, type ProfileSummary } from '@/api/contract';
import NewPersonScreen from '@/app/person/new';
import { useComposerGuard } from '@/ui/useComposerGuard';

const mockPush = jest.fn();
const mockCreate = jest.fn();
const mockRefetch = jest.fn();
const mockDisable = jest.fn();
type Leave = { prevent: boolean; ask?: (o: { repeat: () => void }) => void };
const mockLeave: { current: Leave } = { current: { prevent: false } };

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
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
const mockPeople: ProfileSummary[] = [];
const mockLoaded = { current: true };
const mockLabel = jest.fn();
const mockUpdate = jest.fn();
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockLoaded.current ? mockPeople : undefined, refetch: () => mockRefetch() }),
  useSetLabel: () => ({ mutateAsync: (args: unknown) => mockLabel(args) }),
  useUpdateProfile: () => ({ mutateAsync: (args: unknown) => mockUpdate(args) }),
  useCreateProfile: () => ({ mutateAsync: (args: unknown) => mockCreate(args) }),
}));

let alert: jest.SpyInstance;
beforeEach(async () => {
  [mockPush, mockCreate, mockRefetch, mockDisable, mockLabel, mockUpdate].forEach((m) => m.mockReset());
  mockLoaded.current = true;
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await AsyncStorage.clear();
});
afterEach(() => alert.mockRestore());

const base = { busy: false, words: false, other: false, photos: false, kept: true, onDelete: jest.fn() };
const ask = () => {
  mockLeave.current.ask?.({ repeat: jest.fn() });
  const [title, body, buttons] = alert.mock.calls.at(-1) as [string, string, AlertButton[]];
  return [title, body, ...buttons.map((b) => b.text)];
};

describe('US-OFFLINE-02: what leaving a story asks', () => {
  it('US-OFFLINE-02: nothing when nothing changed', async () => {
    await renderHook(() => useComposerGuard(base));
    expect(mockLeave.current.prevent).toBe(false);
  });

  it.each([
    [{ words: true }, ['Keep what you wrote?', 'It stays on this phone, and only you can see it.', 'Keep writing', 'Keep for later', 'Delete it']],
    [{ other: true }, ['Leave without saving?', "Your changes won't be kept.", 'Stay', 'Leave']],
    [
      { words: true, photos: true },
      ['Keep what you wrote?', "Your story stays on this phone, and only you can see it. Photos and their words aren't kept.", 'Keep writing', 'Keep for later', 'Delete it'],
    ],
    [{ photos: true }, ['Leave without saving?', "Your changes won't be kept.", 'Stay', 'Leave']],
    [{ photos: true, busy: true }, ['Still saving', 'Photos can take a few minutes on a slow connection.', 'OK']],
    // The phone couldn't keep a copy: it must not say it did.
    [{ words: true, kept: false }, ['Leave without saving?', "Your changes won't be kept.", 'Stay', 'Leave']],
    [{ words: true, busy: true }, ['Still saving', 'One moment.', 'OK']],
  ])('US-OFFLINE-02: %j', async (over, expected) => {
    await renderHook(() => useComposerGuard({ ...base, ...over }));
    expect(mockLeave.current.prevent).toBe(true);
    expect(ask()).toEqual(expected);
  });
});

describe('US-GHOST-01: adding a person', () => {
  const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(id), text);

  it('US-GHOST-01: goes straight to a story about them, and leaves without asking', async () => {
    mockCreate.mockResolvedValue('june');
    await render(<NewPersonScreen />);
    expect(mockLeave.current.prevent).toBe(false);
    await type('person-name', ' June Rivera ');
    await type('person-label', 'Grandma');
    await fireEvent.press(screen.getByTestId('save-person'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'june' } }));
    expect(mockCreate).toHaveBeenCalledWith({ name: ' June Rivera ', label: 'Grandma', bio: '' });
    expect(mockDisable.mock.invocationCallOrder[0]).toBeLessThan(mockPush.mock.invocationCallOrder[0]);
  });

  it('US-GHOST-01: asks before what was typed is lost', async () => {
    await render(<NewPersonScreen />);
    await type('person-note', 'Loved to bake.');
    expect(ask()).toEqual(['Leave without adding them?', "What you typed won't be kept.", 'Stay', 'Leave']);
  });

  it('US-GHOST-01: labels say what is optional', async () => {
    await render(<NewPersonScreen />);
    expect(screen.getByText('What you call them (optional)')).toBeOnTheScreen();
    expect(screen.getByText('Note (optional)')).toBeOnTheScreen();
  });

  // W 3.3
  it('US-GHOST-05: after a lost answer, trying again finds them instead of adding a second one', async () => {
    mockCreate.mockRejectedValue(new ApiError('network', 'x'));
    await render(<NewPersonScreen />);
    await type('person-name', 'Aunt Lou');
    await fireEvent.press(screen.getByTestId('save-person'));
    expect(screen.getByText("Couldn't add them. Check your connection and try again.")).toBeOnTheScreen();
    mockRefetch.mockResolvedValue({ data: [person({ id: 'lou', name: 'Aunt Lou' })], error: null });
    await fireEvent.press(screen.getByTestId('save-person'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'lou' } }));
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('US-GHOST-05: someone who was there before is never taken for the one just added', async () => {
    mockLoaded.current = false;
    const old = person({ id: 'old-john', name: 'John Diaz', storyCount: 4 });
    mockRefetch.mockResolvedValue({ data: [old], error: null });
    mockCreate.mockRejectedValueOnce(new ApiError('network', 'x'));
    await render(<NewPersonScreen />);
    await type('person-name', 'John Diaz');
    await fireEvent.press(screen.getByTestId('save-person'));
    await type('person-note', 'The younger one.');
    mockCreate.mockResolvedValue('young-john');
    await fireEvent.press(screen.getByTestId('save-person'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'young-john' } }));
    expect(mockCreate).toHaveBeenLastCalledWith({ name: 'John Diaz', label: '', bio: 'The younger one.' });
  });

  it('US-GHOST-05: a page that says something else than what was sent is somebody else', async () => {
    mockCreate.mockRejectedValueOnce(new ApiError('network', 'x')).mockResolvedValue('mine');
    await render(<NewPersonScreen />);
    await type('person-name', 'Pat Diaz');
    await fireEvent.press(screen.getByTestId('save-person'));
    mockRefetch.mockResolvedValue({ data: [person({ id: 'shared', name: 'Pat Diaz', role: 'manager' })], error: null });
    await fireEvent.press(screen.getByTestId('save-person'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'mine' } }));
  });

  it('US-GHOST-05: what was typed after the try that got through is saved too', async () => {
    mockCreate.mockRejectedValueOnce(new ApiError('network', 'x'));
    await render(<NewPersonScreen />);
    await type('person-name', 'Lou Diaz');
    await fireEvent.press(screen.getByTestId('save-person'));
    await type('person-label', 'Aunt Lou');
    await type('person-note', 'Born in Ohio.');
    mockRefetch.mockResolvedValue({ data: [person({ id: 'lou2', name: 'Lou Diaz' })], error: null });
    // Half of it fails: the next try finds the same page and finishes.
    mockLabel.mockRejectedValueOnce(new ApiError('network', 'x'));
    await fireEvent.press(screen.getByTestId('save-person'));
    expect(mockPush).not.toHaveBeenCalled();
    mockRefetch.mockResolvedValue({ data: [person({ id: 'lou2', name: 'Lou Diaz', bio: 'Born in Ohio.' })], error: null });
    await fireEvent.press(screen.getByTestId('save-person'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'lou2' } }));
    expect(mockUpdate.mock.calls).toEqual([[{ id: 'lou2', name: 'Lou Diaz', bio: 'Born in Ohio.' }]]);
    expect(mockLabel).toHaveBeenLastCalledWith({ id: 'lou2', label: 'Aunt Lou' });
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('US-GHOST-01: cannot be left while adding, and if it is gone, nobody is taken anywhere', async () => {
    let answer: (id: string) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await render(<NewPersonScreen />);
    await type('person-name', 'Ray');
    await act(async () => void fireEvent.press(screen.getByTestId('save-person')));
    expect(ask()).toEqual(['Still adding them', 'One moment.', 'OK']);
    await screen.unmount();
    await act(async () => answer('ray'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('US-GHOST-05: if they were not added after all, they are added then', async () => {
    mockCreate.mockRejectedValueOnce(new ApiError('network', 'x'));
    await render(<NewPersonScreen />);
    await type('person-name', 'Uncle Ray');
    await fireEvent.press(screen.getByTestId('save-person'));
    mockRefetch.mockResolvedValue({ data: [], error: null });
    mockCreate.mockResolvedValue('ray');
    await act(async () => void (await fireEvent.press(screen.getByTestId('save-person'))));
    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });
});

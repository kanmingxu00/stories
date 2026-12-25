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
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockPeople, refetch: () => mockRefetch() }),
  useCreateProfile: () => ({ mutateAsync: (args: unknown) => mockCreate(args) }),
}));

let alert: jest.SpyInstance;
beforeEach(async () => {
  [mockPush, mockCreate, mockRefetch, mockDisable].forEach((m) => m.mockReset());
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await AsyncStorage.clear();
});
afterEach(() => alert.mockRestore());

const base = { busy: false, words: false, other: false, kept: true, onDelete: jest.fn() };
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

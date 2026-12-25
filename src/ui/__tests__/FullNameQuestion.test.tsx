import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { ProfileSummary, StoryPerson } from '@/api/contract';
import { SavedNote } from '@/ui/NextStory';

// NEW-3: someone added while writing has only the writer's word for them as a name.

const mockUpdate = jest.fn();
const mockPeople: { current: ProfileSummary[] } = { current: [] };
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'me' }) }));
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockPeople.current }),
  useUpdateProfile: () => ({ mutateAsync: (args: unknown) => mockUpdate(args) }),
}));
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
const dad = (over: Partial<ProfileSummary> = {}) => person({ id: 'dad', name: 'Dad', label: 'Dad', bio: 'Born in Ohio.', ...over });
const people: StoryPerson[] = [
  { id: 'me', displayName: 'Alex', isTeller: true, isSelf: true, canOpen: true },
  { id: 'dad', displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
];
const open = async () => {
  await render(<SavedNote people={people} />);
  await act(async () => {});
};

beforeEach(async () => {
  mockUpdate.mockReset();
  mockPeople.current = [dad()];
  await AsyncStorage.clear();
});

describe('US-GHOST-03: the full name of someone added while writing', () => {
  it('US-GHOST-03: is asked once the story is saved, and says what others see until then', async () => {
    await open();
    expect(screen.getByText("What's Dad's full name? Others will see it.")).toBeOnTheScreen();
    expect(screen.getByText('Others in Stories see "Dad" until you add it.')).toBeOnTheScreen();
    expect(screen.getByTestId('full-name-save')).toBeDisabled();
    mockUpdate.mockResolvedValue(undefined);
    await fireEvent.changeText(screen.getByTestId('full-name'), ' Walter Rivera ');
    await fireEvent.press(screen.getByTestId('full-name-save'));
    // Their note is sent along: it would be emptied otherwise.
    expect(mockUpdate).toHaveBeenCalledWith({ id: 'dad', name: 'Walter Rivera', bio: 'Born in Ohio.' });
  });

  it('US-GHOST-03: "Not now" is remembered for that person', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('full-name-later'));
    expect(screen.queryByTestId('full-name-question')).toBeNull();
    await screen.unmount();
    await open();
    expect(screen.queryByTestId('full-name-question')).toBeNull();
  });

  it('US-GHOST-03: a relation and a name is still only what the writer calls them', async () => {
    mockPeople.current = [dad({ name: 'Aunt Lou', label: 'Aunt Lou' })];
    await open();
    expect(screen.getByText("What's Aunt Lou's full name? Others will see it.")).toBeOnTheScreen();
  });

  it('US-GHOST-03: asks about one person, whatever the answer', async () => {
    const mom = { id: 'mom', displayName: 'Mom', isTeller: false, isSelf: false, canOpen: true };
    mockPeople.current = [dad(), person({ id: 'mom', name: 'Mom', label: 'Mom' })];
    const { rerender } = await render(<SavedNote people={[...people, mom]} />);
    await act(async () => {});
    mockUpdate.mockImplementation(async () => void (mockPeople.current = [dad({ name: 'Walter Rivera' }), mockPeople.current[1]]));
    await fireEvent.changeText(screen.getByTestId('full-name'), 'Walter Rivera');
    await fireEvent.press(screen.getByTestId('full-name-save'));
    await rerender(<SavedNote people={[...people, mom]} />);
    expect(screen.queryByTestId('full-name-question')).toBeNull();
    await screen.unmount();
    mockPeople.current = [dad(), mockPeople.current[1]];
    await render(<SavedNote people={[...people, mom]} />);
    await act(async () => {});
    await fireEvent.press(screen.getByTestId('full-name-later'));
    expect(screen.queryByTestId('full-name-question')).toBeNull();
  });

  it('US-GHOST-03: a failure says so and keeps what was typed', async () => {
    mockUpdate.mockRejectedValue(new Error("Can't reach the server."));
    await open();
    await fireEvent.changeText(screen.getByTestId('full-name'), 'Walter');
    await fireEvent.press(screen.getByTestId('full-name-save'));
    expect(screen.getByText("Can't reach the server.")).toBeOnTheScreen();
    expect(screen.getByTestId('full-name').props.value).toBe('Walter');
  });

  it.each([
    ['has a name already', dad({ name: 'Walter Rivera' })],
    ['is called nothing in particular', dad({ label: null })],
    ['is the writer', dad({ isSelf: true })],
    ['was added by their full name', dad({ name: 'Walter Rivera', label: 'Walter Rivera' })],
    ['has an account of their own', dad({ role: 'manager', isGhost: false })],
  ])('US-GHOST-03: is not asked when the person %s', async (_what, p) => {
    mockPeople.current = [p];
    await open();
    expect(screen.queryByTestId('full-name-question')).toBeNull();
  });
});

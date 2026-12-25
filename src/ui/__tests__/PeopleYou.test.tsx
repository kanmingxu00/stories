import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { ProfileSummary } from '@/api/contract';
import PeopleScreen from '@/app/(tabs)/people';
import YouScreen from '@/app/(tabs)/you';
import NewPersonScreen from '@/app/person/new';

const mockProfiles: { current: ProfileSummary[] } = { current: [] };
const mockCreate = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canDismiss: () => true, dismissAll: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({}),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'p-self' }),
}));

const mockAskToSignOut = jest.fn();
const mockSignOut = { busy: false };
jest.mock('@/auth/useSignOut', () => ({ useSignOut: () => ({ askToSignOut: mockAskToSignOut, signOut: jest.fn(), busy: mockSignOut.busy }) }));

const mockRefetch = { waiting: jest.fn(), profiles: jest.fn(), me: jest.fn() };

jest.mock('@/ui/Waiting', () => ({ WaitingList: () => null }));

jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockProfiles.current, isPending: false, refetch: mockRefetch.profiles }),
  useMe: () => ({ data: undefined, refetch: mockRefetch.me }),
  useWaiting: () => ({ data: undefined, refetch: mockRefetch.waiting }),
  useCreateProfile: () => ({ mutateAsync: (args: unknown) => mockCreate(args), isPending: false, error: null }),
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

const self = person({ id: 'p-self', name: 'Alex Rivera', isGhost: false, isSelf: true });
const dad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad', storyCount: 5 });
const grandma = person({ id: 'p-grandma', name: 'June Rivera', label: 'Grandma', storyCount: 1 });
const ray = person({ id: 'p-ray', name: 'Ray Rivera', label: 'Uncle Ray', role: 'manager', isGhost: false, storyCount: 2 });

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockReset();
  mockSignOut.busy = false;
});

describe('People (US-GHOST-01, US-HOME-05)', () => {
  it('has no deficit label on a ghost and no story tally', async () => {
    mockProfiles.current = [self, dad, grandma, ray];
    await render(<PeopleScreen />);
    expect(screen.getByText('Walter Rivera')).toBeOnTheScreen();
    expect(screen.queryByText(/No account yet/)).toBeNull();
    expect(screen.queryByText(/\d+ stor(y|ies)/)).toBeNull();
  });

  it('greets a new account without counting what is missing', async () => {
    mockProfiles.current = [self];
    await render(<PeopleScreen />);
    expect(screen.queryByText('Just you so far')).toBeNull();
    expect(screen.queryByText(/0 stories/)).toBeNull();
    expect(screen.getByText('Who would you like to write about?')).toBeOnTheScreen();
  });
});

describe('You (US-MANAGE-06, US-EXPORT-03)', () => {
  it('US-MANAGE-06 lists the people you look after as rows that open their page, with no book button', async () => {
    mockProfiles.current = [self, dad, grandma, ray];
    await render(<YouScreen />);
    expect(screen.getByRole('header', { name: 'People you look after' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'People you help look after' })).toBeOnTheScreen();
    for (const name of ['Dad, Walter Rivera', 'Grandma, June Rivera', 'Uncle Ray, Ray Rivera']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    // You are not someone you look after: your page has its own button.
    expect(screen.queryByRole('button', { name: /^You/ })).toBe(screen.getByRole('button', { name: 'Your page' }));
    expect(screen.queryByText('Make a book')).toBeNull();
    expect(screen.queryByText(/you own|you help with/)).toBeNull();
    expect(screen.queryByText(/\d/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Grandma, June Rivera' }));
    expect(router.push).toHaveBeenCalledWith('/person/p-grandma');
  });

  it('US-MANAGE-06 leaves a list out when there is nobody in it', async () => {
    mockProfiles.current = [self];
    await render(<YouScreen />);
    expect(screen.queryByText('People you look after')).toBeNull();
    expect(screen.queryByText('People you help look after')).toBeNull();
  });

  it('US-INVITE-03 has a place to type a code at any time (NEW-7)', async () => {
    mockProfiles.current = [self, dad];
    await render(<YouScreen />);
    await fireEvent.press(screen.getByTestId('you-have-a-code'));
    expect(router.push).toHaveBeenCalledWith('/invite/code');
  });

  it('US-A11Y-02 the account actions have a heading, in order: code, sign out, close', async () => {
    mockProfiles.current = [self];
    await render(<YouScreen />);
    expect(screen.getByRole('header', { name: 'Account' })).toBeOnTheScreen();
    const names = screen.getAllByRole('button').map((b) => within(b).getByText(/./).props.children);
    expect(names).toEqual(['Your page', 'Have a code?', 'Sign out', 'Close my account']);
  });

  it('US-AUTH-03 signs out through the one helper, and says so while it works', async () => {
    mockProfiles.current = [self];
    const view = await render(<YouScreen />);
    await fireEvent.press(screen.getByTestId('sign-out'));
    expect(mockAskToSignOut).toHaveBeenCalledTimes(1);
    await view.unmount();
    mockSignOut.busy = true;
    await render(<YouScreen />);
    expect(screen.getByRole('button', { name: 'Signing out…' })).toBeDisabled();
  });

  it('US-NOTIF-02 pulling down asks again for what is waiting, your people and you (REL-12)', async () => {
    mockProfiles.current = [self];
    await render(<YouScreen />);
    const { refreshControl } = screen.getByTestId('screen-scroll').props as { refreshControl: { props: { onRefresh: () => Promise<void> } } };
    await act(async () => refreshControl.props.onRefresh());
    expect(mockRefetch.waiting).toHaveBeenCalledTimes(1);
    expect(mockRefetch.profiles).toHaveBeenCalledTimes(1);
    expect(mockRefetch.me).toHaveBeenCalledTimes(1);
  });
});

describe('One badge per person (US-HOME-04, VIS-9)', () => {
  it('US-HOME-04 uses the initials of what you call them, as the feed does', async () => {
    mockProfiles.current = [self, dad];
    await render(<PeopleScreen />);
    expect(screen.getByText('D', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText('WR', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('AR', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('Add a person (US-GHOST-01)', () => {
  it('goes straight to a story about the new person', async () => {
    mockCreate.mockResolvedValueOnce('p-new');
    await render(<NewPersonScreen />);
    await fireEvent.changeText(screen.getByTestId('person-name'), 'Walter Rivera');
    await fireEvent.press(screen.getByTestId('save-person'));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'p-new' } }));
    expect(router.push).not.toHaveBeenCalledWith('/person/p-new');
  });
});

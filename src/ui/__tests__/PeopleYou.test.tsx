import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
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

jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { signOut: jest.fn() } }) }));

jest.mock('@/ui/Waiting', () => ({ WaitingList: () => null }));

jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockProfiles.current, isPending: false, refetch: jest.fn() }),
  useSearchStories: () => ({ data: undefined, isPending: false, error: null, refetch: jest.fn() }),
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
  it('names the people you look after, each with Make a book', async () => {
    mockProfiles.current = [self, dad, grandma, ray];
    await render(<YouScreen />);
    expect(screen.getByText('People you look after')).toBeOnTheScreen();
    expect(screen.getByText('Dad')).toBeOnTheScreen();
    expect(screen.getByText('Grandma')).toBeOnTheScreen();
    expect(screen.getByText('Uncle Ray')).toBeOnTheScreen();
    expect(screen.queryByText(/you own|you help with/)).toBeNull();
    expect(screen.queryByText(/\d/)).toBeNull();
    const books = screen.getAllByText('Make a book');
    expect(books).toHaveLength(3);
    await fireEvent.press(screen.getByTestId('you-book-p-grandma'));
    expect(router.push).toHaveBeenCalledWith('/person/p-grandma/book');
  });

  it('hides the card when you look after nobody yet', async () => {
    mockProfiles.current = [self];
    await render(<YouScreen />);
    expect(screen.queryByText('People you look after')).toBeNull();
    expect(screen.queryByText(/you own/)).toBeNull();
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

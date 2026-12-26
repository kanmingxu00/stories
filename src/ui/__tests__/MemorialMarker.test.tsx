import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import PeopleScreen from '@/app/(tabs)/people';
import AskScreen from '@/app/ask/[id]';
import PersonScreen from '@/app/person/[id]/index';
import PersonSettingsScreen from '@/app/person/[id]/settings';

/**
 * US-MEMORIAL-01 / -03 (audit 2026-12-12, JOY-03): a remembered profile is
 * spoken of as remembered, never as someone to invite or claim.
 */

const JUNE_ID = '00000000-0000-4000-8000-000000000004';
const mockProfile: { current: ProfileDetail } = { current: undefined as unknown as ProfileDetail };
const mockRemembered: { current: boolean | undefined } = { current: undefined };
const mockSetRemembered = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  Stack: { Screen: () => null },
  usePreventRemove: () => jest.fn(),
  useLocalSearchParams: () => ({ id: '00000000-0000-4000-8000-000000000004', name: 'June Rivera' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'p-self' }),
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false, isSuccess: false });
  return {
    useProfile: () => ({ isPending: false, data: mockProfile.current, error: null }),
    useHomeQuiet: () => ({ data: undefined }),
    useSetHomeQuiet: () => ({ mutate: jest.fn(), isPending: false, error: null }),
    useProfiles: () => ({ data: [mockProfile.current], isPending: false, refetch: jest.fn() }),
    useSearchStories: () => ({ data: undefined, error: null, refetch: jest.fn() }),
    useStories: () => ({ data: { pages: [] }, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: jest.fn(), refetch: jest.fn() }),
    useCancelOffer: idle,
    useGrantManager: idle,
    useRevokeManager: idle,
    useSetLabel: idle,
    useTransferOwnership: idle,
    useUpdateProfile: idle,
    useRequestProfile: idle,
    useCreateProfile: idle,
    useUploadPhoto: idle,
    useSetFace: idle,
    useIsRemembered: () => ({ data: mockRemembered.current }),
    useSetRemembered: () => ({
      mutate: jest.fn(),
      mutateAsync: (args: unknown) => mockSetRemembered(args),
      error: null,
      isPending: false,
    }),
  };
});

jest.mock('@/ui/story', () => ({ StoryList: () => null }));

const june = (over: Partial<ProfileDetail> = {}): ProfileDetail => ({
  id: JUNE_ID,
  name: 'June Rivera',
  bio: '',
  label: 'Grandma',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 2,
  isRemembered: false,
  passedYear: null,
  owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
  managers: [],
  pendingOffer: null,
  ...over,
});

beforeEach(() => {
  mockSetRemembered.mockReset().mockResolvedValue(undefined);
  mockRemembered.current = undefined;
});

describe('US-MEMORIAL-03: a remembered profile is not treated as someone to invite', () => {
  it('person page: shows Remembered with the year, no account status and no Give', async () => {
    mockProfile.current = june({ isRemembered: true, passedYear: 1999 });
    await render(<PersonScreen />);
    expect(screen.getByText('Remembered · passed away in 1999')).toBeOnTheScreen();
    expect(screen.queryByText(/No account yet|Has an account/)).toBeNull();
    expect(screen.queryByTestId('give-profile')).toBeNull();
    expect(screen.queryByText(/their profile/)).toBeNull();
  });

  it('settings: no way to hand over a remembered page', async () => {
    mockProfile.current = june({ isRemembered: true, passedYear: 1999 });
    await render(<PersonSettingsScreen />);
    expect(screen.getByText('Who looks after this page')).toBeOnTheScreen();
    expect(screen.queryByTestId('give-profile')).toBeNull();
  });

  it('person page: without a year it says Remembered', async () => {
    mockProfile.current = june({ isRemembered: true });
    await render(<PersonScreen />);
    expect(screen.getByText('Remembered')).toBeOnTheScreen();
  });

  it('people list: Remembered instead of an account status', async () => {
    mockProfile.current = june({ isRemembered: true });
    await render(<PeopleScreen />);
    expect(screen.getByText(/Remembered/)).toBeOnTheScreen();
    expect(screen.queryByText(/No account yet/)).toBeNull();
  });

  it('ask sheet: no "This is me" and a neutral placeholder', async () => {
    mockRemembered.current = true;
    await render(<AskScreen />);
    expect(screen.queryByText('This is me')).toBeNull();
    expect(screen.getByPlaceholderText("I'm family")).toBeOnTheScreen();
  });

  it('ask sheet: someone living can still say "This is me"; the placeholder is neutral', async () => {
    mockRemembered.current = false;
    await render(<AskScreen />);
    expect(screen.getByText('This is me')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("I'm family")).toBeOnTheScreen();
  });
});

describe('US-MEMORIAL-01: the owner marks someone as passed away, after confirming', () => {
  it('opens a gentle confirmation; the year is optional', async () => {
    mockProfile.current = june();
    await render(<PersonSettingsScreen />);
    expect(screen.getByTestId('give-profile')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('mark-remembered'));
    expect(mockSetRemembered).not.toHaveBeenCalled();
    expect(screen.getByRole('header', { name: 'Remember Grandma' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Year they died (optional)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('confirm-remembered'));
    await waitFor(() => expect(mockSetRemembered).toHaveBeenCalledWith({ profileId: JUNE_ID, remembered: true, year: null }));
  });

  it('sends the year when one is given, and refuses one that is not a year', async () => {
    mockProfile.current = june();
    await render(<PersonSettingsScreen />);
    await fireEvent.press(screen.getByTestId('mark-remembered'));
    await fireEvent.changeText(screen.getByLabelText('Year they died (optional)'), 'soon');
    await fireEvent.press(screen.getByTestId('confirm-remembered'));
    expect(screen.getByText('Enter a year, like 1999, or leave it empty.')).toBeOnTheScreen();
    expect(mockSetRemembered).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Year they died (optional)'), '1999');
    await fireEvent.press(screen.getByTestId('confirm-remembered'));
    await waitFor(() => expect(mockSetRemembered).toHaveBeenCalledWith({ profileId: JUNE_ID, remembered: true, year: 1999 }));
  });

  it('the owner can take the marker off, after confirming', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockProfile.current = june({ isRemembered: true });
    await render(<PersonSettingsScreen />);
    await fireEvent.press(screen.getByTestId('clear-remembered'));
    expect(mockSetRemembered).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0][2] ?? [];
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Undo remembered']);
    await buttons[1].onPress?.();
    expect(mockSetRemembered).toHaveBeenCalledWith({ profileId: JUNE_ID, remembered: false });
    alert.mockRestore();
  });

  it('a manager sees the marker but cannot change it', async () => {
    mockProfile.current = june({ role: 'manager', isRemembered: true });
    const page = await render(<PersonScreen />);
    expect(screen.getByText('Remembered')).toBeOnTheScreen();
    await page.unmount();
    await render(<PersonSettingsScreen />);
    expect(screen.getByText('Who looks after this page')).toBeOnTheScreen();
    expect(screen.queryByTestId('clear-remembered')).toBeNull();
    expect(screen.queryByTestId('mark-remembered')).toBeNull();
  });

  it('my own profile cannot be marked here', async () => {
    mockProfile.current = june({ isSelf: true, isGhost: false, id: 'p-self' });
    await render(<PersonSettingsScreen />);
    expect(screen.queryByTestId('mark-remembered')).toBeNull();
  });
});

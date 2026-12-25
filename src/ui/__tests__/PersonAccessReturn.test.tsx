import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ProfileDetail } from '@/api/contract';
import PersonSettingsScreen from '@/app/person/[id]/settings';

const mockGrant = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  usePreventRemove: () => jest.fn(),
  useLocalSearchParams: () => ({ id: 'dad' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'me' }),
}));

const mockDad: ProfileDetail = {
  id: 'dad',
  name: 'Walter Rivera',
  bio: '',
  label: 'Dad',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
  managers: [],
  pendingOffer: null,
};

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useProfile: () => ({ isPending: false, data: mockDad, error: null }),
    useHomeQuiet: () => ({ data: undefined }),
    useSetHomeQuiet: () => ({ mutate: jest.fn(), isPending: false, error: null }),
    useStories: () => ({
      data: { pages: [{ items: [] }] },
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: jest.fn(),
      refetch: jest.fn(),
    }),
    useGrantManager: () => ({ mutateAsync: (args: unknown) => mockGrant(args) }),
    useCancelOffer: idle,
    useRevokeManager: idle,
    useSetLabel: idle,
    useTransferOwnership: idle,
    useUpdateProfile: idle,
    useSetRemembered: idle,
  };
});

jest.mock('@/ui/story', () => ({ StoryList: () => null }));

beforeEach(() => mockGrant.mockReset());

describe('adding a manager by email', () => {
  it('US-MANAGE-01 Return asks them to help, and the button stays', async () => {
    mockGrant.mockResolvedValue(undefined);
    await render(<PersonSettingsScreen />);
    const field = screen.getByTestId('access-email');
    expect(field.props.returnKeyType).toBe('send');
    await fireEvent.changeText(field, 'sam@example.com');
    await fireEvent(field, 'submitEditing');
    expect(mockGrant).toHaveBeenCalledWith({ profileId: 'dad', email: 'sam@example.com' });
    expect(screen.getByText('Ask them to help')).toBeTruthy();
  });

  it('Return on an empty field adds nobody', async () => {
    await render(<PersonSettingsScreen />);
    await fireEvent(screen.getByTestId('access-email'), 'submitEditing');
    expect(mockGrant).not.toHaveBeenCalled();
  });
});

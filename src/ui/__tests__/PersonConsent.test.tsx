import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import PersonSettingsScreen from '@/app/person/[id]/settings';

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
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'me' }),
}));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { signOut: jest.fn() } }) }));
jest.mock('@/ui/Waiting', () => ({ WaitingList: () => null }));
jest.mock('@/ui/story', () => ({ StoryList: () => null }));

let mockPage: ProfileDetail;
jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useProfile: () => ({ isPending: false, data: mockPage, error: null }),
    useHomeQuiet: () => ({ data: undefined }),
    useSetHomeQuiet: () => ({ mutate: jest.fn(), isPending: false, error: null }),
    useProfiles: () => ({ data: [], isPending: false, refetch: jest.fn() }),
    useStories: () => ({ data: { pages: [{ items: [] }] }, hasNextPage: false, fetchNextPage: jest.fn(), refetch: jest.fn() }),
    useGrantManager: idle,
    useCancelOffer: idle,
    useRevokeManager: idle,
    useSetLabel: idle,
    useTransferOwnership: idle,
    useUpdateProfile: idle,
    useSetRemembered: idle,
  };
});

const page = (over: Partial<ProfileDetail> = {}): ProfileDetail => ({
  id: 'dad',
  name: 'Walter Rivera',
  bio: '',
  label: 'Dad',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
  managers: [{ id: 'acc-sam', displayName: 'Sam Rivera' }],
  pendingOffer: null,
  pendingHelpers: [],
  ...over,
});

const NO_HELP = 'priya@example.com said no thanks to helping look after Dad.';
const helperNo = { kind: 'manager' as const, who: 'priya@example.com', decidedAt: '2026-12-10T00:00:00Z' };
const waitingClaim = { id: 'o1', email: 'walter@example.com', kind: 'claim' as const, keepSender: true, expiresAt: '2027-01-01T00:00:00Z' };

describe('consent/CR-1 a refused helper ask is told with the helpers', () => {
  it('shows it in the helpers card while a hand-over offer is waiting', async () => {
    mockPage = page({ pendingOffer: waitingClaim, lastHelperAnswer: helperNo });
    await render(<PersonSettingsScreen />);
    expect(screen.getByText(NO_HELP)).toBeOnTheScreen();
  });

  it('shows it on a remembered page', async () => {
    mockPage = page({ isRemembered: true, lastHelperAnswer: helperNo });
    await render(<PersonSettingsScreen />);
    expect(screen.getByText(NO_HELP)).toBeOnTheScreen();
  });

  it('shows it on my own page', async () => {
    mockPage = page({ id: 'me', name: 'Alex Rivera', label: null, isGhost: false, isSelf: true, managers: [], lastHelperAnswer: helperNo });
    await render(<PersonSettingsScreen />);
    expect(screen.getByText('priya@example.com said no thanks to helping look after your page.')).toBeOnTheScreen();
  });

  it('and a refused hand-over is still told in its own place', async () => {
    mockPage = page({
      lastHelperAnswer: helperNo,
      lastOfferAnswer: { kind: 'owner', who: 'sam@example.com', decidedAt: '2026-12-09T00:00:00Z' },
    });
    await render(<PersonSettingsScreen />);
    expect(screen.getByText(NO_HELP)).toBeOnTheScreen();
    expect(screen.getByText('sam@example.com said no thanks to looking after Dad.')).toBeOnTheScreen();
  });

  it('is not shown to a helper', async () => {
    mockPage = page({ role: 'manager', owner: { id: 'acc-sam', displayName: 'Sam Rivera' }, managers: [], lastHelperAnswer: helperNo });
    await render(<PersonSettingsScreen />);
    expect(screen.queryByText(NO_HELP)).toBeNull();
  });
});

describe('ux/F7 handing over says what it replaces', () => {
  it('names the waiting "this is you" offer it replaces', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockPage = page({ pendingOffer: waitingClaim });
    await render(<PersonSettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Hand over to Sam Rivera' }));
    const [, body] = alert.mock.calls[0];
    expect(body).toMatch(/This replaces your offer to walter@example\.com\./);
    alert.mockRestore();
  });

  it('says nothing about replacing when no offer is waiting', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockPage = page();
    await render(<PersonSettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Hand over to Sam Rivera' }));
    const [, body] = alert.mock.calls[0];
    expect(body).not.toMatch(/replaces/);
    expect(body).toMatch(/Nothing changes until Sam Rivera says yes/);
    alert.mockRestore();
  });
});

import { fireEvent, render, screen } from '@testing-library/react-native';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { Alert } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import YouScreen from '@/app/(tabs)/you';
import PersonSettingsScreen from '@/app/person/[id]/settings';

const mockGrant = jest.fn();
const mockCancel = jest.fn();
const mockTransfer = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() },
  usePreventRemove: () => jest.fn(),
  Stack: { Screen: () => null },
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

let mockDad: ProfileDetail;
jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useProfile: () => ({ isPending: false, data: mockDad, error: null, refetch: jest.fn() }),
    useProfiles: () => ({ data: [], isPending: false, refetch: jest.fn() }),
    useStories: () => ({ data: { pages: [{ items: [] }] }, hasNextPage: false, fetchNextPage: jest.fn(), refetch: jest.fn() }),
    useGrantManager: () => ({ mutateAsync: (args: unknown) => mockGrant(args) }),
    useCancelOffer: () => ({ mutateAsync: (args: unknown) => mockCancel(args), error: null, isPending: false }),
    useRevokeManager: idle,
    useSetLabel: idle,
    useTransferOwnership: () => ({ mutateAsync: (args: unknown) => mockTransfer(args) }),
    useUpdateProfile: idle,
    useSetRemembered: idle,
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  mockDad = {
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
    pendingHelpers: [{ id: 'h1', email: 'priya@example.com', kind: 'manager', keepSender: true, expiresAt: '2027-01-01T00:00:00Z' }],
  };
});

describe('JOY-14 who looks after Dad, in warm words', () => {
  it('says who looks after and who helps, never Owner:/Manager:', async () => {
    await render(<PersonSettingsScreen />);
    expect(screen.getByText('You look after this page')).toBeOnTheScreen();
    expect(screen.getByText('Sam Rivera helps look after it')).toBeOnTheScreen();
    expect(screen.queryByText(/Owner|Manager|managers/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Ask them to help' })).toBeOnTheScreen();
  });

  it('a helper reads the owner by name and themselves as helping', async () => {
    mockDad = {
      ...mockDad,
      role: 'manager',
      owner: { id: 'acc-sam', displayName: 'Sam Rivera' },
      managers: [{ id: 'acc-alex', displayName: 'Alex Rivera' }],
      pendingHelpers: [],
    };
    await render(<PersonSettingsScreen />);
    expect(screen.getByText('Sam Rivera looks after this page')).toBeOnTheScreen();
    expect(screen.getByText('You help look after it')).toBeOnTheScreen();
  });

  it('no screen file writes the nouns Owner:/Manager: or "Add as manager" outside a confirmation', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (name === '__tests__') continue;
        if (statSync(path).isDirectory()) walk(path);
        else if (path.endsWith('.tsx')) files.push(path);
      }
    };
    walk(join(__dirname, '..', '..', 'app'));
    walk(join(__dirname, '..'));
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect({ file, hit: source.match(/[>'"`]\s*(Owner|Manager): |No managers|Add as manager|Profiles you own|You help manage/)?.[0] ?? null }).toEqual({
        file,
        hit: null,
      });
    }
  });
});

describe('FN-12 adding a helper and handing over are offers', () => {
  it('US-MANAGE-08 shows who was asked to help, with Cancel ask', async () => {
    await render(<PersonSettingsScreen />);
    expect(screen.getByText('Asked priya@example.com to help · waiting for them to say yes')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel ask, priya@example.com' }));
    expect(mockCancel).toHaveBeenCalledWith({ offerId: 'h1', profileId: 'dad' });
  });

  it('US-CLAIM-06 handing over to a helper asks first, and the page stays open', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockTransfer.mockResolvedValue(undefined);
    await render(<PersonSettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Hand over to Sam Rivera' }));
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe("Hand over Walter Rivera's page to Sam Rivera?");
    expect(body).toMatch(/Nothing changes until Sam Rivera says yes/);
    const yes = buttons!.find((b) => b.text === 'Yes, hand over')!;
    await yes.onPress!();
    expect(mockTransfer).toHaveBeenCalledWith({ profileId: 'dad', target: { accountId: 'acc-sam' } });
    alert.mockRestore();
  });
});

describe('JOY-04 leaving', () => {
  it('US-SELF-07 You offers a quiet Close my account, and no longer says it is not built', async () => {
    await render(<YouScreen />);
    expect(screen.getByRole('button', { name: 'Close my account' })).toBeOnTheScreen();
    expect(screen.queryByText("Closing your account isn't built yet.")).toBeNull();
  });
});

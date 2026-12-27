import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { ApiError, type LiveStory } from '@/api/contract';
import InviteScreen from '@/app/invite/[token]';
import ShareScreen from '@/app/story/[id]/share';
import { acceptPendingInvite, forgetPendingInvite, peekPendingInvite, rememberInvite } from '@/auth/pendingInvite';

// ACT-01, ACT-02: a story reaches someone without an account through a single-story invite link.

const mockReplace = jest.fn();
const mockCreate = jest.fn();
const mockAccept = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };
const mockSession: { current: { status: string } } = { current: { status: 'signedOut' } };

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: (...args: unknown[]) => mockReplace(...args) },
  Stack: { Screen: (p: { options: { headerRight?: () => unknown } }) => p.options.headerRight?.() ?? null },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'me' }),
  useSession: () => mockSession.current,
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false });
  return {
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useStory: () => ({ isPending: false, data: mockStory(), error: null }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useShareStory: idle,
    useCreateStoryInvite: () => ({ mutateAsync: (id: string) => mockCreate(id), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useAcceptStoryInvite: () => ({ mutateAsync: (token: string) => mockAccept(token), isPending: false }),
    useDeleteStory: idle,
    usePurgeStory: idle,
    useCancelPurge: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
  };
});

jest.mock('@/ui/story', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ui/story'),
    StoryTeller: () => null,
    MentionText: ({ body }: { body: string }) => <Text>{body}</Text>,
  };
});

function mockStory(): LiveStory {
  return {
    id: 's1',
    isDeleted: false,
    title: 'The kite',
    body: 'Dad built a kite from newspaper.',
    occurred: null as unknown as LiveStory['occurred'],
    tellerProfileId: 'me',
    createdAt: '2026-12-01T00:00:00Z',
    createdByName: 'Alex Rivera',
    createdByMe: true,
    versionCount: 1,
    lastEditedAt: '2026-12-01T00:00:00Z',
    lastEditorName: 'Alex Rivera',
    lastEditedByMe: true,
    currentVersionId: 'v1',
    people: [
      { id: 'me', displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
      { id: 'dad', displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
    ],
    access: 'coowner',
    canShare: true,
    canChange: true,
    canPurge: true,
    lookedAfterBy: [],
  };
}

const TOKEN = 'a'.repeat(64);

beforeEach(async () => {
  mockReplace.mockReset();
  mockCreate.mockReset().mockResolvedValue({ token: TOKEN, code: 'K7QM-3XTP' });
  mockAccept.mockReset();
  await forgetPendingInvite();
});

describe('Send a link', () => {
  it('US-INVITE-01 makes a link and opens the share sheet with no story text in the message', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    mockParams.current = { id: 's1' };
    await render(<ShareScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send a link' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(mockCreate).toHaveBeenCalledWith('s1');
    const { message } = share.mock.calls[0][0] as { message: string };
    // ACT-R4-01: also how to get in without the app, with the code to type.
    expect(message).toBe(
      `Here's a story for you in Stories. If you have the app, open this link: stories://invite/${TOKEN}. ` +
        'If not, get Stories, tap "Someone sent me a code", and type: K7QM-3XTP.',
    );
    expect(message).not.toContain('kite');
    expect(message).not.toContain('Dad');
    share.mockRestore();
  });
});

describe('the invite route', () => {
  it('US-INVITE-03 signed out: keeps the token and goes to sign-in, accepting nothing yet', async () => {
    mockSession.current = { status: 'signedOut' };
    mockParams.current = { token: TOKEN };
    await render(<InviteScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/sign-in'));
    expect(await peekPendingInvite()).toBe(TOKEN);
    expect(mockAccept).not.toHaveBeenCalled();
  });

  it('signed in and set up: accepts and opens the story', async () => {
    mockSession.current = { status: 'ready' };
    mockParams.current = { token: TOKEN };
    mockAccept.mockResolvedValue('s1');
    await render(<InviteScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/story/s1'));
    expect(mockAccept).toHaveBeenCalledTimes(1);
    expect(await peekPendingInvite()).toBeNull();
  });

  it('US-INVITE-07 a used link says so plainly, naming no story', async () => {
    mockSession.current = { status: 'ready' };
    mockParams.current = { token: TOKEN };
    mockAccept.mockRejectedValue(new ApiError('invalid', 'This invite link has expired or was already used.'));
    await render(<InviteScreen />);
    expect(await screen.findByText('This invite link has expired or was already used.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go to Home' })).toBeTruthy();
  });
});

describe('a remembered invite', () => {
  it('is accepted once after onboarding', async () => {
    await rememberInvite(TOKEN);
    const accept = jest.fn(() => Promise.resolve('s1'));
    const open = jest.fn();
    expect(await acceptPendingInvite(accept, open, jest.fn())).toBe(true);
    expect(await acceptPendingInvite(accept, open, jest.fn())).toBe(false);
    await waitFor(() => expect(open).toHaveBeenCalledWith('s1'));
    expect(accept).toHaveBeenCalledTimes(1);
  });
});

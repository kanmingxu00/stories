import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import InviteCodeScreen from '@/app/invite/code';
import { acceptPendingInvite, forgetPendingInvite, inviteMessage, normaliseInviteCode, peekPendingInvite } from '@/auth/pendingInvite';
import { InviteLinks } from '@/ui/InviteLinks';

// ACT-R4-01 (owner decision 2026-12-13): an invite carries a short code to type
// after installing, because a stories:// link opens nothing without the app.

const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockAcceptCode = jest.fn();
const mockCreate = jest.fn();
const mockSession: { current: { status: string } } = { current: { status: 'ready' } };

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: (...args: unknown[]) => mockReplace(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
  },
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/auth/SessionProvider', () => ({ useSession: () => mockSession.current }));
jest.mock('@/api/hooks', () => ({
  useAcceptStoryInviteCode: () => ({ mutateAsync: (code: string) => mockAcceptCode(code), isPending: false }),
  useCreateStoryInvite: () => ({ mutateAsync: (id: string) => mockCreate(id), isPending: false }),
  useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
  useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

const TOKEN = 'b'.repeat(64);
const NEUTRAL = "That code didn't work. Check it, or ask whoever sent it for a new one.";

beforeEach(async () => {
  mockReplace.mockReset();
  mockDismissTo.mockReset();
  mockAcceptCode.mockReset();
  mockCreate.mockReset().mockResolvedValue({ token: TOKEN, code: 'K7QM-3XTP' });
  mockSession.current = { status: 'ready' };
  await forgetPendingInvite();
});

describe('normalising a typed code', () => {
  it('ignores case, dashes and spaces', () => {
    expect(normaliseInviteCode(' k7qm-3xtp ')).toBe('K7QM3XTP');
    expect(normaliseInviteCode('K7QM 3XTP')).toBe('K7QM3XTP');
    expect(normaliseInviteCode('k7qm—3xtp')).toBe('K7QM3XTP');
  });
});

describe('US-INVITE-01 the code screen', () => {
  it('has one field that types capitals, and Done accepts the normalised code and opens the story', async () => {
    mockAcceptCode.mockResolvedValue('s1');
    await render(<InviteCodeScreen />);
    const field = screen.getByLabelText('Code');
    expect(field.props.autoCapitalize).toBe('characters');
    await fireEvent.changeText(field, 'k7qm 3xtp');
    await fireEvent(field, 'submitEditing');
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/story/s1'));
    expect(mockAcceptCode).toHaveBeenCalledWith('K7QM3XTP');
  });

  it('shows the one neutral sentence when the code does not work, and stays put', async () => {
    mockAcceptCode.mockRejectedValue(new Error(NEUTRAL));
    await render(<InviteCodeScreen />);
    await fireEvent.changeText(screen.getByLabelText('Code'), 'AAAA-BBBB');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByText(NEUTRAL)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('cannot be sent while it is too short to be a code', async () => {
    await render(<InviteCodeScreen />);
    await fireEvent.changeText(screen.getByLabelText('Code'), 'K7Q');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(mockAcceptCode).not.toHaveBeenCalled();
  });

  it('before the name step: keeps the code on the device and returns to welcome; it is accepted once after', async () => {
    mockSession.current = { status: 'needsOnboarding' };
    await render(<InviteCodeScreen />);
    await fireEvent.changeText(screen.getByLabelText('Code'), 'k7qm-3xtp');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/welcome'));
    expect(mockAcceptCode).not.toHaveBeenCalled();

    const acceptLink = jest.fn();
    const acceptCode = jest.fn().mockResolvedValue('s9');
    const open = jest.fn();
    expect(await acceptPendingInvite(acceptLink, open, jest.fn(), acceptCode)).toBe(true);
    await waitFor(() => expect(open).toHaveBeenCalledWith('s9'));
    expect(acceptCode).toHaveBeenCalledWith('K7QM3XTP');
    expect(acceptLink).not.toHaveBeenCalled();
    expect(await acceptPendingInvite(acceptLink, open, jest.fn(), acceptCode)).toBe(false);
  });

  it('US-INVITE-03 signed out: keeps the code on the device and goes back to sign in, asking the server nothing', async () => {
    mockSession.current = { status: 'signedOut' };
    await render(<InviteCodeScreen />);
    await fireEvent.changeText(screen.getByLabelText('Code'), 'k7qm-3xtp');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/sign-in'));
    expect(mockAcceptCode).not.toHaveBeenCalled();
    expect(await peekPendingInvite()).toBe('code:K7QM3XTP');
  });
});

describe('US-INVITE-01 the share message', () => {
  // The exact sentence is pinned beside inviteMessage, in src/auth/__tests__.
  it('gives the link and the code, with no story text and no URL other than stories://', () => {
    const message = inviteMessage(TOKEN, 'K7QM-3XTP');
    expect(message).toContain(`open this link: stories://invite/${TOKEN}. `);
    expect(message).toMatch(/K7QM-3XTP\.$/);
    const urls = message.match(/[a-z][a-z0-9+.-]*:\/\/\S+/gi) ?? [];
    expect(urls).toEqual([`stories://invite/${TOKEN}.`]);
    expect(message).not.toMatch(/https?:/);
  });

  it('is what Send a link sends, never with the story title or people', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await render(<InviteLinks storyId="s1" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send a link' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toBe(inviteMessage(TOKEN, 'K7QM-3XTP'));
    expect(message).not.toMatch(/kite|Walter|Rivera|Dad/i);
    share.mockRestore();
  });
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { ApiError } from '@/api/contract';
import InviteScreen from '@/app/invite/[token]';
import { acceptPendingInvite, forgetPendingInvite, peekPendingInvite, rememberInvite } from '@/auth/pendingInvite';

// REL-7 (US-INVITE-03): a link opened by someone already signed in outlives a dropped connection.

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockReplace = jest.fn();
const mockAccept = jest.fn();
let mockSession: { status: string; userId?: string };
jest.mock('expo-router', () => ({
  router: { replace: (...args: unknown[]) => mockReplace(...args) },
  useLocalSearchParams: () => ({ token: 'tok' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/auth/SessionProvider', () => ({ useSession: () => mockSession }));
jest.mock('@/api/hooks', () => ({ useAcceptStoryInvite: () => ({ mutateAsync: mockAccept }) }));

const offline = new ApiError('network', "Can't reach the server. Check your connection.");
const JUST_NOW = "We couldn't open your story just now.";
let comeBack: (() => void) | undefined;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

beforeEach(async () => {
  mockSession = { status: 'ready', userId: 'acc-priya' };
  mockReplace.mockReset();
  mockAccept.mockReset();
  comeBack = undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    comeBack = () => (listener as (s: string) => void)('active');
    return { remove: () => (comeBack = undefined) } as never;
  });
  await forgetPendingInvite();
});
afterEach(() => jest.restoreAllMocks());

const openOffline = async () => {
  mockAccept.mockRejectedValueOnce(offline);
  const view = await render(<InviteScreen />);
  await settle();
  return view;
};

describe('US-INVITE-03 an invite opened while signed in, with no signal', () => {
  it('US-INVITE-03 keeps the invite and offers Try again, which opens the story', async () => {
    await openOffline();
    expect(screen.getByText(JUST_NOW)).toBeOnTheScreen();
    expect(screen.queryByText("Can't open this invite")).toBeNull();
    expect(await peekPendingInvite()).toBe('tok');
    mockAccept.mockResolvedValueOnce('s1');
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    expect(mockReplace).toHaveBeenCalledWith('/story/s1');
    expect(mockAccept).toHaveBeenCalledTimes(2);
    expect(await peekPendingInvite()).toBeNull();
  });

  it.each(['unknown', 'unauthenticated'] as const)('US-INVITE-03 an answer that is not about the invite (%s) keeps it too', async (kind) => {
    mockAccept.mockRejectedValueOnce(new ApiError(kind, 'Something went wrong.'));
    await render(<InviteScreen />);
    await settle();
    expect(screen.getByText(JUST_NOW)).toBeOnTheScreen();
    expect(await peekPendingInvite()).toBe('tok');
  });

  it('US-INVITE-03 Later goes Home and the invite stays for the next time the app is opened', async () => {
    await openOffline();
    await fireEvent.press(screen.getByRole('button', { name: 'Later' }));
    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(await peekPendingInvite()).toBe('tok');
  });

  it('US-INVITE-03 Later during a try leaves the invite, and does not open the story over Home', async () => {
    await openOffline();
    let reply: (id: string) => void = () => {};
    mockAccept.mockReturnValueOnce(new Promise((r) => (reply = r)));
    await act(async () => comeBack!());
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Later' }));
    await act(async () => reply('s1'));
    await settle();
    expect(mockReplace.mock.calls).toEqual([['/']]);
    expect(await peekPendingInvite()).toBe('tok');
  });

  it('US-INVITE-03 coming back to the app tries once, even with the root trying too, and opens one story', async () => {
    await openOffline();
    mockAccept.mockResolvedValue('s1');
    const rootOpens = jest.fn();
    await act(async () => {
      // What useWaitingInvite does on the same event.
      void acceptPendingInvite(mockAccept, rootOpens, jest.fn());
      comeBack!();
    });
    await settle();
    expect(rootOpens).not.toHaveBeenCalled();
    expect(mockReplace.mock.calls).toEqual([['/story/s1']]);
  });

  it('US-INVITE-07 a refusal after that ends it: nothing is kept', async () => {
    await openOffline();
    mockAccept.mockRejectedValueOnce(new ApiError('invalid', 'This invite link has expired or was already used.'));
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    expect(screen.getByText("Can't open this invite")).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(await peekPendingInvite()).toBeNull();
  });

  it('US-INVITE-03 opening another link does not lose one already waiting', async () => {
    await rememberInvite('older');
    mockAccept.mockResolvedValueOnce('s1');
    await render(<InviteScreen />);
    await settle();
    expect(mockReplace).toHaveBeenCalledWith('/story/s1');
    expect(await peekPendingInvite()).toBe('older');
  });

  it('US-AUTH-03 signed out while it is open: goes to sign-in, and nothing is kept for the next account', async () => {
    const view = await openOffline();
    await forgetPendingInvite();
    mockSession = { status: 'signedOut' };
    await view.rerender(<InviteScreen />);
    await settle();
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
    expect(await peekPendingInvite()).toBeNull();
  });
});

import { act, renderHook } from '@testing-library/react-native';
import { Alert, AppState, type AlertButton } from 'react-native';

import { ApiError } from '@/api/contract';
import { forgetPendingInvite, peekPendingInvite, rememberInvite, rememberInviteCode } from '@/auth/pendingInvite';
import { useWaitingInvite } from '@/auth/useWaitingInvite';

// REL-7, NEW-11 (US-INVITE-03): an invite outlives a dropped connection.

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockLink = jest.fn();
const mockCode = jest.fn();
jest.mock('@/api/hooks', () => ({
  useAcceptStoryInvite: () => ({ mutateAsync: mockLink }),
  useAcceptStoryInviteCode: () => ({ mutateAsync: mockCode }),
}));

const offline = new ApiError('network', "Can't reach the server. Check your connection.");
const open = jest.fn();
let comeBack: () => void;
let alert: jest.SpyInstance;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const start = async () => {
  await renderHook(() => useWaitingInvite(true, open));
  await settle();
};
const answer = async (label: string) => {
  const buttons = alert.mock.calls.at(-1)[2] as AlertButton[];
  await act(async () => buttons.find((b) => b.text === label)!.onPress?.());
  await settle();
};

beforeEach(async () => {
  mockLink.mockReset();
  mockCode.mockReset();
  open.mockReset();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    comeBack = () => (listener as (s: string) => void)('active');
    return { remove: jest.fn() } as never;
  });
  await forgetPendingInvite();
  await rememberInvite('tok');
});
afterEach(() => jest.restoreAllMocks());

describe('US-INVITE-03 an invite when the connection drops', () => {
  it('US-INVITE-03: says it could not open it just now, and Try again opens it', async () => {
    mockLink.mockRejectedValueOnce(offline).mockResolvedValueOnce('s1');
    await start();
    expect(alert).toHaveBeenCalledWith("We couldn't open your story just now.", undefined, [
      expect.objectContaining({ text: 'Later' }),
      expect.objectContaining({ text: 'Try again' }),
    ]);
    await answer('Try again');
    expect(open).toHaveBeenCalledWith('s1');
    expect(await peekPendingInvite()).toBeNull();
  });

  it('US-INVITE-03: after Later, tries once more when the app comes back, without asking again', async () => {
    mockLink.mockRejectedValueOnce(offline).mockRejectedValueOnce(offline).mockResolvedValueOnce('s1');
    await start();
    // Not while the question is still up.
    comeBack();
    await settle();
    expect(mockLink).toHaveBeenCalledTimes(1);
    await answer('Later');
    comeBack();
    await settle();
    expect(mockLink).toHaveBeenCalledTimes(2);
    expect(alert).toHaveBeenCalledTimes(1);
    comeBack();
    await settle();
    expect(open).toHaveBeenCalledWith('s1');
  });

  it('US-INVITE-07: says why when the server refuses, and does not try again', async () => {
    mockLink.mockRejectedValue(new ApiError('invalid', 'This invite link has expired or was already used.'));
    await start();
    expect(alert).toHaveBeenCalledWith("Couldn't open the invite", 'This invite link has expired or was already used.');
    comeBack();
    await settle();
    expect(mockLink).toHaveBeenCalledTimes(1);
  });

  it('US-INVITE-03: a typed code goes to the code call; one try at a time', async () => {
    await rememberInviteCode('k7qm-3xtp');
    mockCode.mockImplementation(() => new Promise(() => {}));
    await start();
    comeBack();
    await settle();
    expect(mockCode).toHaveBeenCalledTimes(1);
    expect(mockCode).toHaveBeenCalledWith('K7QM3XTP');
    expect(mockLink).not.toHaveBeenCalled();
  });
});

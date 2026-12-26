import { act, renderHook } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { useSignOut } from '@/auth/useSignOut';

const mockSignOut = jest.fn();
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { signOut: () => mockSignOut() } }) }));

afterEach(() => jest.restoreAllMocks());

describe('US-AUTH-03 signing out', () => {
  it('US-AUTH-03: asks first, then is busy until it is done, and only once', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let finish: () => void = () => {};
    mockSignOut.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const { result } = await renderHook(() => useSignOut());
    await act(async () => result.current.askToSignOut());
    expect(mockSignOut).not.toHaveBeenCalled();
    const [title, body, buttons] = alert.mock.calls[0] as [string, undefined, AlertButton[]];
    expect([title, body, buttons.map((b) => b.text)]).toEqual(['Sign out?', undefined, ['Cancel', 'Yes, sign out']]);
    await act(async () => buttons[1].onPress!());
    expect(result.current.busy).toBe(true);
    await act(async () => void result.current.signOut());
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(result.current.busy).toBe(false);
  });
});

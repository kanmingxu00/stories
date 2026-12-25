import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

  // You and Welcome move to useSignOut in wave 2 (batch 2E); then this list is empty.
  const NOT_YET = ['src/app/(auth)/welcome.tsx', 'src/app/(tabs)/you.tsx'];
  it('US-AUTH-03: no other screen signs out by itself', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.name === '__tests__' ? [] : e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
      );
    const direct = [...files('src/app'), ...files('src/ui')].filter((f) => readFileSync(f, 'utf8').includes('auth.signOut('));
    expect(direct.filter((f) => !NOT_YET.includes(f))).toEqual([]);
  });
});

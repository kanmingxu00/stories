import { act, renderHook } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { useLeaveGuard, type LeaveGuard } from '../useLeaveGuard';

// The navigator's side: what it was last told, and an attempt to leave.
type Callback = (o: { repeat: () => void }) => void;
const mockPrevent: { prevent: boolean; callback?: Callback } = { prevent: false };
const mockDisable = jest.fn();
jest.mock('expo-router', () => ({
  usePreventRemove: (prevent: boolean, callback: Callback) => {
    Object.assign(mockPrevent, { prevent, callback });
    return mockDisable;
  },
}));

const guard: LeaveGuard = { when: true, title: 'Leave without saving?', body: "Your changes won't be kept.", stay: 'Stay', leave: 'Leave' };

let alert: jest.SpyInstance;
const repeat = jest.fn();
const tryToLeave = () => act(async () => mockPrevent.callback?.({ repeat }));
const buttons = () => alert.mock.calls.at(-1)![2] as AlertButton[];
const press = (text: string) => act(async () => buttons().find((b) => b.text === text)!.onPress?.());

beforeEach(() => {
  mockDisable.mockReset();
  repeat.mockReset();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

describe('US-OFFLINE-02: useLeaveGuard asks before words are lost', () => {
  it('guards only while there is something to lose', async () => {
    const { rerender } = await renderHook((p: LeaveGuard) => useLeaveGuard(p), { initialProps: { ...guard, when: false } });
    expect(mockPrevent.prevent).toBe(false);
    await rerender(guard);
    expect(mockPrevent.prevent).toBe(true);
  });

  it('asks with staying first; Stay changes nothing', async () => {
    await renderHook(() => useLeaveGuard(guard));
    await tryToLeave();
    expect(alert).toHaveBeenCalledWith(guard.title, guard.body, expect.any(Array));
    expect(buttons().map(({ text, style }) => [text, style])).toEqual([
      ['Stay', 'cancel'],
      ['Leave', 'destructive'],
    ]);
    await press('Stay');
    expect(repeat).not.toHaveBeenCalled();
    expect(mockPrevent.prevent).toBe(true);
  });

  it('Leave takes the guard off and finishes the same way out', async () => {
    await renderHook(() => useLeaveGuard(guard));
    await tryToLeave();
    await press('Leave');
    expect(mockPrevent.prevent).toBe(false);
    expect(repeat).toHaveBeenCalledTimes(1);
  });

  it('with "Keep for later": it leaves without deleting; deleting runs its work first', async () => {
    const onPress = jest.fn(() => expect(repeat).not.toHaveBeenCalled());
    const kept: LeaveGuard = { ...guard, stay: 'Keep writing', later: 'Keep for later', leave: { label: 'Delete it', onPress } };
    await renderHook(() => useLeaveGuard(kept));
    await tryToLeave();
    expect(buttons().map(({ text, style }) => [text, style])).toEqual([
      ['Keep writing', 'cancel'],
      ['Keep for later', 'default'],
      ['Delete it', 'destructive'],
    ]);
    await press('Keep for later');
    expect(onPress).not.toHaveBeenCalled();
    expect(repeat).toHaveBeenCalledTimes(1);
    repeat.mockReset();
    await press('Delete it');
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(repeat).toHaveBeenCalledTimes(1);
  });

  it('with no way out offered (still saving) it only says so', async () => {
    await renderHook(() => useLeaveGuard({ when: true, title: 'Still saving', body: 'One moment.', stay: 'OK' }));
    await tryToLeave();
    expect(buttons().map((b) => b.text)).toEqual(['OK']);
  });

  it('leaveNow takes the guard off, and it comes back for the next change', async () => {
    const { result, rerender } = await renderHook((p: LeaveGuard) => useLeaveGuard(p), { initialProps: guard });
    await act(async () => result.current());
    expect(mockDisable).toHaveBeenCalledTimes(1);
    expect(mockPrevent.prevent).toBe(false);
    await rerender({ ...guard, when: false });
    await rerender(guard);
    expect(mockPrevent.prevent).toBe(true);
  });
});

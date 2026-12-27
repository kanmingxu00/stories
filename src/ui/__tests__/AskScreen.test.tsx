import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Alert } from 'react-native';

import { ApiError } from '@/api/contract';
import AskScreen from '@/app/ask/[id]';

const mockBack = jest.fn();
const mockFrom: { current: { kind?: string } } = { current: {} };
const mockPrevent: { current: { prevent: boolean; callback?: (o: { repeat: () => void }) => void } } = { current: { prevent: false } };
jest.mock('expo-router', () => ({
  Stack: { Screen: (p: { options: { headerLeft?: () => unknown } }) => p.options.headerLeft?.() ?? null },
  router: { back: () => mockBack(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '00000000-0000-4000-8000-000000000004', name: 'June Rivera', ...mockFrom.current }),
  usePreventRemove: (prevent: boolean, callback: (o: { repeat: () => void }) => void) => {
    mockPrevent.current = { prevent, callback };
    return jest.fn();
  },
}));

let mockAsk: Record<string, unknown>;
let mockRemembered: { data?: boolean; isPending?: boolean };
let mockFace: string | undefined;
let mockBio: string | undefined;
jest.mock('@/api/hooks', () => ({
  useRequestProfile: () => mockAsk,
  useIsRemembered: () => mockRemembered,
  useProfiles: () => ({ data: [{ id: 'me', isSelf: true, face: mockFace, bio: mockBio }] }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockBack.mockClear();
  mockFrom.current = {};
  mockRemembered = { data: false };
  mockFace = undefined;
  mockBio = undefined;
  mockAsk = { isSuccess: false, isPending: false, error: null, mutateAsync: jest.fn(async () => 'r1') };
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Ask about someone', () => {
  it('US-CLAIM-06 names the request in the title, not the person alone', async () => {
    await render(<AskScreen />);
    expect(screen.getByText('Ask about June Rivera')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send request' })).toBeTruthy();
  });

  it('US-A11Y-07 the "Sent" confirmation stays until Done is tapped', async () => {
    mockAsk = { ...mockAsk, isSuccess: true };
    await render(<AskScreen />);
    expect(screen.getByText(/^Sent\./)).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.getByText(/^Sent\./)).toBeTruthy();
    // The top button too: there is nothing left to cancel.
    expect(screen.getAllByRole('button', { name: 'Done' })).toHaveLength(2);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Done' })[1]);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('US-A11Y-07 sending does not close the sheet on a timer', async () => {
    await render(<AskScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Let me help look after them' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    await act(async () => {
      jest.advanceTimersByTime(5_000);
    });
    expect(mockAsk.mutateAsync).toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('US-A11Y-07: once sent, only Done stays active', async () => {
    mockAsk = { ...mockAsk, isSuccess: true };
    await render(<AskScreen />);
    expect(screen.getByTestId('ask-note').props.editable).toBe(false);
    for (const option of screen.getAllByRole('tab')) expect(option).toBeDisabled();
    for (const done of screen.getAllByRole('button', { name: 'Done' })) expect(done).toBeEnabled();
  });

  it('US-CLAIM-06: nothing is chosen for you, and nothing is sent until you choose', async () => {
    await render(<AskScreen />);
    expect(screen.getByRole('header', { name: 'What are you asking?' })).toBeTruthy();
    expect(screen.getAllByRole('tab').map((o) => o.props.accessibilityState.selected)).toEqual([false, false]);
    expect(screen.getByTestId('send-ask')).toBeDisabled();
    await fireEvent.press(screen.getByRole('tab', { name: 'This is me' }));
    await fireEvent.press(screen.getByTestId('send-ask'));
    expect(mockAsk.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ kind: 'claim' }));
  });

  it('US-CLAIM-06: "Is one of these people you?" arrives with "This is me" chosen', async () => {
    mockFrom.current = { kind: 'claim' };
    await render(<AskScreen />);
    expect(screen.getByRole('tab', { name: 'This is me' })).toBeSelected();
    expect(screen.getByTestId('send-ask')).toBeEnabled();
  });

  it('US-CLAIM-06: a link that asks for something else chooses nothing', async () => {
    mockFrom.current = { kind: 'owner' };
    await render(<AskScreen />);
    expect(screen.getByTestId('send-ask')).toBeDisabled();
  });

  it('US-MEMORIAL-01: someone remembered: "this is me" becomes a request to help, and says so', async () => {
    mockFrom.current = { kind: 'claim' };
    mockRemembered = { data: true };
    await render(<AskScreen />);
    expect(screen.queryByRole('tab', { name: 'This is me' })).toBeNull();
    expect(screen.getByText("June Rivera is remembered here, so nobody can say this page is theirs.")).toBeTruthy();
    expect(screen.getByText("You're asking to help look after June Rivera's page.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId('send-ask'));
    expect(mockAsk.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ kind: 'manage' }));
  });

  it('US-MEMORIAL-01: someone remembered, without having said "this is me": only says what is asked', async () => {
    mockRemembered = { data: true };
    await render(<AskScreen />);
    expect(screen.getByText("You're asking to help look after June Rivera's page.")).toBeTruthy();
    expect(screen.queryByText(/nobody can say this page is theirs/)).toBeNull();
  });

  it('US-MEMORIAL-01: nothing can be sent until it is known whether they are remembered, so the request never changes under a tap', async () => {
    mockFrom.current = { kind: 'claim' };
    mockRemembered = { isPending: true };
    const { rerender } = await render(<AskScreen />);
    expect(screen.getByTestId('send-ask')).toBeDisabled();
    // Not knowing (no connection) doesn't block: the server refuses a claim on someone remembered.
    mockRemembered = { isPending: false };
    await rerender(<AskScreen />);
    expect(screen.getByTestId('send-ask')).toBeEnabled();
  });

  it('US-OFFLINE-02: asks before a note is lost, and not once it is sent', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { rerender } = await render(<AskScreen />);
    expect(mockPrevent.current.prevent).toBe(false);
    await fireEvent.changeText(screen.getByTestId('ask-note'), 'We met at the lake.');
    expect(mockPrevent.current.prevent).toBe(true);
    await act(async () => mockPrevent.current.callback?.({ repeat: jest.fn() }));
    expect(alert).toHaveBeenCalledWith('Leave without sending?', "What you typed won't be kept.", expect.any(Array));
    expect(alert.mock.calls[0][2]?.map((b) => b.text)).toEqual(['Stay', 'Leave']);
    mockAsk = { ...mockAsk, isSuccess: true };
    await rerender(<AskScreen />);
    expect(mockPrevent.current.prevent).toBe(false);
    alert.mockRestore();
  });

  it("US-OFFLINE-01: says it couldn't send without a connection, and gives the server's own reason otherwise", async () => {
    mockAsk = { ...mockAsk, error: new ApiError('network', "Can't reach the server.") };
    const heard = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    const { rerender } = await render(<AskScreen />);
    expect(heard).toHaveBeenCalledWith("Couldn't send. Check your connection and try again.", { queue: true });
    heard.mockRestore();
    expect(screen.getByText("Couldn't send. Check your connection and try again.").props.accessibilityLiveRegion).toBe('polite');
    mockAsk = { ...mockAsk, error: new ApiError('invalid', 'That profile already belongs to someone.') };
    await rerender(<AskScreen />);
    expect(screen.getByText('That profile already belongs to someone.')).toBeTruthy();
  });
});

describe('US-SELF-04: saying "this is me" when my own page has a photo', () => {
  const LOST = "If they say yes, the photo on your page now won't move to this one and may be erased. You can choose a photo again once this page is yours.";

  it('US-SELF-04: says before it is sent that the photo is left behind, and only then', async () => {
    mockFace = 'my-face';
    await render(<AskScreen />);
    expect(screen.queryByText(LOST)).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'This is me' }));
    expect(screen.getByText(LOST)).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Let me help look after them' }));
    expect(screen.queryByText(LOST)).toBeNull();
  });

  it('US-CLAIM-11: says before it is sent what happens to a note on my own page', async () => {
    mockBio = 'I fix bikes.';
    await render(<AskScreen />);
    expect(screen.queryByText(/note on your page/)).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'This is me' }));
    expect(
      screen.getByText("If they say yes, the note on your page now moves to this one. If this page has a note already, yours won't and may be erased, so copy it first."),
    ).toBeTruthy();
  });

  it('US-SELF-04: says nothing when there is none', async () => {
    mockFrom.current = { kind: 'claim' };
    await render(<AskScreen />);
    expect(screen.queryByText(/photo|note on your page/)).toBeNull();
  });
});

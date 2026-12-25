import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';

import { ApiError } from '@/api/contract';
import GiveProfileScreen from '@/app/person/[id]/give';
import { palettes } from '@/ui/theme';

const mockOffer = jest.fn();
const mockError: { current: Error | null } = { current: null };
const mockScale = { current: 1 };
// The navigator's side: what it was last told, and an attempt to leave.
const mockPrevent: { on: boolean; leave?: (o: { repeat: () => void }) => void } = { on: false };

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  Stack: { Screen: () => null },
  usePreventRemove: (on: boolean, leave: (o: { repeat: () => void }) => void) => {
    Object.assign(mockPrevent, { on, leave });
    return jest.fn();
  },
  useLocalSearchParams: () => ({ id: '00000000-0000-4000-8000-000000000002' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/api/hooks', () => ({
  useProfile: () => ({
    isPending: false,
    error: null,
    data: { id: '00000000-0000-4000-8000-000000000002', name: 'Walter Rivera', label: 'Dad' },
  }),
  useOfferProfile: () => ({ mutateAsync: mockOffer, error: mockError.current, isPending: false }),
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => ({ width: 375, height: 812, scale: 3, fontScale: mockScale.current }),
}));

beforeEach(() => {
  mockOffer.mockReset().mockResolvedValue(undefined);
  jest.mocked(router.back).mockClear();
  mockError.current = null;
  mockScale.current = 1;
});

describe('Give sheet (US-CLAIM-06, US-CLAIM-01)', () => {
  it('opens with the keyboard on the email, its only required field', async () => {
    await render(<GiveProfileScreen />);
    expect(screen.getByTestId('give-email').props.autoFocus).toBe(true);
  });

  it('names the hand-over without a pronoun and offers Dad or someone to look after him', async () => {
    await render(<GiveProfileScreen />);
    expect(screen.getAllByText("Hand over Dad's page").length).toBeGreaterThan(0);
    expect(screen.queryByText(/their profile|themselves|Someone else/)).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Someone to look after Dad' }));
    expect(screen.getByRole('tab', { name: 'Someone to look after Dad' })).toBeSelected();
  });
});

describe('VIS-1 the switch that keeps you as a helper', () => {
  it('US-A11Y-02: is named, said once, and can be turned off by that name', async () => {
    await render(<GiveProfileScreen />);
    const toggle = screen.getByRole('switch', { name: 'Keep helping look after them' });
    expect(toggle.props.value).toBe(true);
    expect(screen.queryByText('Keep helping look after them')).toBeNull();
    expect(screen.getByText('Keep helping look after them', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent(toggle, 'valueChange', false);
    await fireEvent.changeText(screen.getByTestId('give-email'), 'walter@example.com');
    await fireEvent.press(screen.getByTestId('send-offer'));
    expect(mockOffer).toHaveBeenCalledWith(expect.objectContaining({ keepMe: false }));
  });

  it('US-A11Y-03: its track has its own colour', async () => {
    await render(<GiveProfileScreen />);
    expect(JSON.stringify(screen.getByTestId('keep-me').props)).toContain(palettes.light.switchTrack);
  });
});

describe('US-A11Y-01 large text', () => {
  it('the keyboard waits, so the heading stays in view', async () => {
    mockScale.current = 3;
    await render(<GiveProfileScreen />);
    expect(screen.getByTestId('give-email').props.autoFocus).toBe(false);
  });
});

describe('US-OFFLINE-02 leaving with an email typed', () => {
  it('asks first; once sent it leaves by itself', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<GiveProfileScreen />);
    expect(mockPrevent.on).toBe(false);
    await fireEvent.changeText(screen.getByTestId('give-email'), 'walter@example.com');
    expect(mockPrevent.on).toBe(true);
    await act(async () => mockPrevent.leave?.({ repeat: jest.fn() }));
    const [title, body, buttons] = alert.mock.calls[0];
    expect([title, body]).toEqual(['Leave without sending?', "What you typed won't be kept."]);
    expect((buttons as AlertButton[]).map((b) => b.text)).toEqual(['Stay', 'Leave']);
    alert.mockRestore();
    await fireEvent.press(screen.getByTestId('send-offer'));
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(mockPrevent.on).toBe(false);
  });

  it('left while it was sending, it does not also close the screen underneath', async () => {
    let done = () => {};
    mockOffer.mockReturnValue(new Promise<void>((resolve) => (done = resolve)));
    const view = await render(<GiveProfileScreen />);
    await fireEvent.changeText(screen.getByTestId('give-email'), 'walter@example.com');
    // Not awaited: the press only settles once the offer has been sent.
    const sending = fireEvent.press(screen.getByTestId('send-offer'));
    await waitFor(() => expect(mockOffer).toHaveBeenCalled());
    await view.unmount();
    done();
    await sending;
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('US-OFFLINE-01 an offer that could not be sent', () => {
  it.each([
    ['says so in plain words without a connection', new ApiError('network', "Can't reach the server."), "Couldn't send. Check your connection and try again."],
    ["keeps the server's sentence otherwise", new ApiError('invalid', "That's your own email."), "That's your own email."],
  ])('%s', async (_name, error, words) => {
    mockError.current = error;
    await render(<GiveProfileScreen />);
    expect(screen.getByText(words)).toHaveProp('accessibilityLiveRegion', 'polite');
  });
});

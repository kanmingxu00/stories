import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import SignInScreen from '@/app/(auth)/sign-in';
import AskScreen from '@/app/ask/[id]';
import GiveProfileScreen from '@/app/person/[id]/give';
import { ApiError } from '@/api/contract';
import { Announced } from '@/ui/Announced';
import { Field } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { OccurredPicker } from '@/ui/OccurredPicker';

/**
 * US-A11Y-02: React Native's live regions are Android only. On iPhone a line
 * that appears by itself is heard only if VoiceOver is told.
 */
const mockSendCode = jest.fn();
const mockError: { current: Error | null } = { current: null };

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  usePreventRemove: () => jest.fn(),
  useLocalSearchParams: () => ({ id: 'dad', name: 'Walter' }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { sendCode: () => mockSendCode() } }) }));
jest.mock('@/ui/useLeaveGuard', () => ({ useLeaveGuard: () => jest.fn() }));
jest.mock('@/api/hooks', () => {
  const failed = () => ({ mutateAsync: jest.fn(), error: mockError.current, isPending: false, isSuccess: false });
  return {
    useProfiles: () => ({ data: [] }),
    useIsRemembered: () => ({ data: false, isPending: false }),
    useProfile: () => ({ data: { name: 'Walter', label: 'Dad' } }),
    useRequestProfile: failed,
    useOfferProfile: failed,
  };
});

const say = AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
const said = () => say.mock.calls.map(([line]) => line);

beforeEach(() => {
  jest.clearAllMocks();
  mockError.current = new ApiError('network', 'x');
});

describe('US-A11Y-02: messages that appear by themselves are spoken on iPhone', () => {
  it('once for each new sentence', async () => {
    const page = await render(<Announced>One</Announced>);
    await page.rerender(<Announced>One</Announced>);
    await page.rerender(<Announced>Two</Announced>);
    expect(said()).toEqual(['One', 'Two']);
  });

  it('a field’s problem, but not its hint', async () => {
    const page = await render(<Field label="Year" hint="Four digits" />);
    expect(said()).toEqual([]);
    await page.rerender(<Field label="Year" hint="Four digits" error="Too short." />);
    expect(said()).toEqual(['Too short.']);
  });

  it('a list that did not load', async () => {
    await render(<LoadError what="stories" onRetry={jest.fn()} />);
    expect(screen.getByText("Couldn't load stories. Check your connection.")).toBeOnTheScreen();
    expect(said()).toEqual(["Couldn't load stories. Check your connection."]);
  });

  it('a day with no month, and a date that can’t be', async () => {
    const page = await render(<OccurredPicker value={{ from: { year: 1999 } }} onChange={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Exact day' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '4');
    await fireEvent(screen.getByLabelText('Day'), 'blur');
    expect(said()).toEqual(['Choose the month too, or clear the day.']);
    await page.unmount();
    say.mockClear();
    await render(<OccurredPicker value={{ from: { year: 1999, month: 2, day: 31 } }} onChange={jest.fn()} />);
    expect(said()).toEqual(['The date has an invalid day.']);
  });

  it('a sign-in code that could not be sent', async () => {
    mockSendCode.mockRejectedValue(new Error("Can't reach the server. Check your connection."));
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByTestId('email'), 'alex@example.com');
    await fireEvent.press(screen.getByTestId('send-code'));
    expect(said()).toEqual(["Can't reach the server. Check your connection."]);
  });

  it.each([
    ['asking', AskScreen],
    ['handing over', GiveProfileScreen],
  ])('a request that was not sent (%s)', async (_, ScreenUnderTest) => {
    await render(<ScreenUnderTest />);
    expect(said()).toEqual(["Couldn't send. Check your connection and try again."]);
  });
});

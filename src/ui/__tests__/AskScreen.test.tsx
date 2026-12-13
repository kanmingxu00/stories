import { act, fireEvent, render, screen } from '@testing-library/react-native';

import AskScreen from '@/app/ask/[id]';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '00000000-0000-4000-8000-000000000004', name: 'June Rivera' }),
}));

let mockAsk: Record<string, unknown>;
jest.mock('@/api/hooks', () => ({ useRequestProfile: () => mockAsk, useIsRemembered: () => ({ data: false }) }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockBack.mockClear();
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
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('US-A11Y-07 sending does not close the sheet on a timer', async () => {
    await render(<AskScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    await act(async () => {
      jest.advanceTimersByTime(5_000);
    });
    expect(mockAsk.mutateAsync).toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });
});

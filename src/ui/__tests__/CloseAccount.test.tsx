import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { AccountClosure } from '@/api/contract';
import CloseAccountScreen from '@/app/close-account';
import YouScreen from '@/app/(tabs)/you';

const mockPush = jest.fn();
const mockRequest = jest.fn();
const mockErase = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'me' }),
}));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { signOut: jest.fn() } }) }));
jest.mock('@/ui/Waiting', () => ({ WaitingList: () => null }));

let mockClosure: AccountClosure;
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: [], isPending: false, refetch: jest.fn() }),
  useAccountClosure: () => ({ data: mockClosure, error: null, isPending: false, refetch: jest.fn() }),
  useRequestAccountClosure: () => ({ mutate: () => mockRequest(), error: null, isPending: false }),
  useErasePage: () => ({ mutate: (id: string) => mockErase(id), error: null, isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockClosure = { needsHome: [] };
});

describe('US-SELF-07 closing an account', () => {
  it('You offers a quiet way to close the account', async () => {
    await render(<YouScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Close my account' }));
    expect(mockPush).toHaveBeenCalledWith('/close-account');
  });

  it('lists a page that needs a home, with its choices, and blocks closing until it has one', async () => {
    mockClosure = {
      needsHome: [{ profileId: 'june', name: 'Grandma', isSelf: false, offerPending: false }],
    };
    await render(<CloseAccountScreen />);
    expect(screen.getByText('Grandma')).toBeOnTheScreen();
    const close = screen.getByTestId('close-account-confirm');
    expect(close).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Hand over' }));
    expect(mockPush).toHaveBeenCalledWith('/person/june/give');

    const alert = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByRole('button', { name: 'Erase this page' }));
    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe("Erase Grandma's page?");
    buttons!.find((b) => b.text === 'Yes, erase')!.onPress!();
    expect(mockErase).toHaveBeenCalledWith('june');
    alert.mockRestore();
  });

  it('asks for a helper, not a hand-over, for your own page', async () => {
    mockClosure = { needsHome: [{ profileId: 'me', name: 'Alex Rivera', isSelf: true, offerPending: false }] };
    await render(<CloseAccountScreen />);
    expect(screen.queryByRole('button', { name: 'Hand over' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ask someone to help' }));
    expect(mockPush).toHaveBeenCalledWith('/person/me');
  });

  it('closes only after a final confirmation once every page has a home', async () => {
    await render(<CloseAccountScreen />);
    const close = screen.getByTestId('close-account-confirm');
    expect(close).not.toBeDisabled();
    const alert = jest.spyOn(Alert, 'alert');
    await fireEvent.press(close);
    expect(mockRequest).not.toHaveBeenCalled();
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe('Close your account?');
    expect(body).toMatch(/14 days/);
    buttons!.find((b) => b.text === 'Yes, close my account')!.onPress!();
    expect(mockRequest).toHaveBeenCalled();
    alert.mockRestore();
  });

  it('never promises anything about backups or "forever"', async () => {
    await render(<CloseAccountScreen />);
    expect(screen.queryByText(/forever|backup/i)).toBeNull();
  });
});

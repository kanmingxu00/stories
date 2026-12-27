import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignInScreen from '@/app/(auth)/sign-in';
import { forgetPendingInvite, rememberInvite, rememberInviteCode } from '@/auth/pendingInvite';

const mockAuth = {
  sendCode: jest.fn(async (_email: string) => {}),
  verifyCode: jest.fn(async (_email: string, _code: string) => {}),
};

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...args: unknown[]) => mockPush(...args) } }));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: mockAuth }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const EMAIL = 'alex@example.com';

async function toCodeStep() {
  await render(<SignInScreen />);
  await fireEvent.changeText(screen.getByTestId('email'), EMAIL);
  await fireEvent.press(screen.getByTestId('send-code'));
  await waitFor(() => expect(screen.getByTestId('code')).toBeOnTheScreen());
}

beforeEach(async () => {
  await forgetPendingInvite();
  mockPush.mockReset();
  mockAuth.sendCode.mockReset().mockResolvedValue(undefined);
  mockAuth.verifyCode.mockReset().mockResolvedValue(undefined);
});

describe('SignInScreen', () => {
  it('US-AUTH-01: focuses the email field, then the code field', async () => {
    await render(<SignInScreen />);
    expect(screen.getByTestId('email').props.autoFocus).toBe(true);

    await fireEvent.changeText(screen.getByTestId('email'), EMAIL);
    await fireEvent.press(screen.getByTestId('send-code'));
    await waitFor(() => expect(screen.getByTestId('code')).toBeOnTheScreen());
    expect(screen.getByTestId('code').props.autoFocus).toBe(true);
    // The code step leads with the code, not the tagline.
    expect(screen.queryByText('Keep the stories of the people you love.')).toBeNull();
  });

  it('US-A11Y-04: the 6th digit signs in once, with no extra tap', async () => {
    await toCodeStep();
    await fireEvent.changeText(screen.getByTestId('code'), '12345');
    expect(mockAuth.verifyCode).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('code'), '123456');
    await waitFor(() => expect(mockAuth.verifyCode).toHaveBeenCalledTimes(1));
    expect(mockAuth.verifyCode).toHaveBeenCalledWith(EMAIL, '123456');
  });

  it('keeps the Sign in button for a retry after a wrong code', async () => {
    mockAuth.verifyCode.mockRejectedValueOnce(new Error('That code did not work. Try again.'));
    await toCodeStep();
    await fireEvent.changeText(screen.getByTestId('code'), '123456');
    expect(await screen.findByText('That code did not work. Try again.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('verify-code'));
    await waitFor(() => expect(mockAuth.verifyCode).toHaveBeenCalledTimes(2));
    expect(mockAuth.verifyCode).toHaveBeenLastCalledWith(EMAIL, '123456');
  });
});

describe('SignInScreen with an invite waiting', () => {
  const WAITING = 'Someone shared a story with you. Sign in to read it.';

  it('US-INVITE-03 says a story is waiting, naming nothing about it', async () => {
    await rememberInvite('a'.repeat(64));
    await render(<SignInScreen />);
    expect(await screen.findByText(WAITING)).toBeOnTheScreen();
    expect(screen.queryByText('Keep the stories of the people you love.')).toBeNull();
  });

  it('CL-3: a typed code is not yet a story, so it only says the code will be checked', async () => {
    await rememberInviteCode('K7QM-3XTR');
    await render(<SignInScreen />);
    expect(await screen.findByText("Sign in and we'll check your code.")).toBeOnTheScreen();
    expect(screen.queryByText(WAITING)).toBeNull();
  });

  it('US-INVITE-03 says nothing of the kind when no invite is waiting', async () => {
    await render(<SignInScreen />);
    expect(await screen.findByText('Keep the stories of the people you love.')).toBeOnTheScreen();
    expect(screen.queryByText(WAITING)).toBeNull();
  });
});

describe('US-INVITE-03: a code from a message has a place on the first screen (NEW-6)', () => {
  it('"Someone sent me a code" opens the code screen and promises no story', async () => {
    await render(<SignInScreen />);
    const button = screen.getByTestId('have-a-code');
    expect(button).toHaveTextContent('Someone sent me a code');
    await fireEvent.press(button);
    expect(mockPush).toHaveBeenCalledWith('/invite/code');
    expect(screen.queryByText(/shared a story/)).toBeNull();
  });

  it('says "Change code" once one is waiting', async () => {
    await rememberInviteCode('K7QM-3XTP');
    await render(<SignInScreen />);
    expect(await screen.findByText("Sign in and we'll check your code.")).toBeOnTheScreen();
    expect(screen.getByTestId('have-a-code')).toHaveTextContent('Change code');
  });

  it('is not offered when a link is already waiting', async () => {
    await rememberInvite('a'.repeat(64));
    await render(<SignInScreen />);
    expect(await screen.findByText(/Someone shared a story with you/)).toBeOnTheScreen();
    expect(screen.queryByTestId('have-a-code')).toBeNull();
  });

  it('US-A11Y-04: the second step asks for the code from your email, and offers no other code', async () => {
    await toCodeStep();
    expect(screen.getByLabelText('Code from your email')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Code')).toBeNull();
    expect(screen.queryByTestId('have-a-code')).toBeNull();
  });
});

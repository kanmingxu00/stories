import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';

import WelcomeScreen from '@/app/(auth)/welcome';
import type { IncomingOffer, Me, Waiting } from '@/api/contract';
import { forgetPendingInvite, rememberInvite, rememberInviteCode } from '@/auth/pendingInvite';
import { takePendingArrival } from '@/ui/arrival';

const DAD = '00000000-0000-4000-8000-000000000002';

const mockApi = {
  completeOnboarding: jest.fn(async (displayName: string, _full?: string, _claim?: string): Promise<Me> => ({
    id: 'acct',
    displayName,
    selfProfileId: DAD,
    email: 'walter@example.com',
  })),
};
const mockRespond = jest.fn(async (_args: { offerId: string; accept: boolean }) => {});
let mockWaiting: Waiting;

// Waiting keeps put-aside offers on the device (TAP-R4-07).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockSignOut = jest.fn(async () => {});
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ api: mockApi, auth: { signOut: mockSignOut } }) }));
jest.mock('@/api/hooks', () => ({
  ...jest.requireActual('@/api/hooks'),
  useWaiting: () => ({ data: mockWaiting, isPending: false }),
  useRespondOffer: () => ({ mutateAsync: mockRespond }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const offer = (over: Partial<IncomingOffer> = {}): IncomingOffer => ({
  id: 'o1',
  kind: 'claim',
  profileId: DAD,
  profileName: 'Walter Rivera',
  fromName: 'Alex',
  keepSender: true,
  storyCount: 6,
  expiresAt: '2027-01-01T00:00:00Z',
  ...over,
});

async function renderWelcome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <WelcomeScreen />
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await forgetPendingInvite();
  mockApi.completeOnboarding.mockClear();
  mockRespond.mockReset().mockResolvedValue(undefined);
  mockWaiting = { offers: [offer()], requests: [], myRequests: [] };
  takePendingArrival();
});

describe('WelcomeScreen claim card', () => {
  // US-CONSENT-05 (ACT-08, JOY-06): says the page becomes theirs and whether the sender stays; no count.
  it('US-CONSENT-05: says the page becomes theirs and that the sender stays on, with no story count', async () => {
    await renderWelcome();
    expect(screen.getByText('Alex has been keeping stories about Walter Rivera')).toBeOnTheScreen();
    expect(screen.getByText(/this page becomes yours to look after/i)).toBeOnTheScreen();
    expect(screen.getByText(/Alex stays on to help/)).toBeOnTheScreen();
    expect(screen.queryByText(/\d/)).toBeNull();
    expect(screen.queryByText(/so far/)).toBeNull();
  });

  it('US-CONSENT-05: says when the sender steps away', async () => {
    mockWaiting = { offers: [offer({ keepSender: false })], requests: [], myRequests: [] };
    await renderWelcome();
    expect(screen.queryByText(/stays on to help/)).toBeNull();
    expect(screen.getByText(/Alex won't look after it any more/)).toBeOnTheScreen();
  });

  // US-MANAGE-08 (G3.9): "Not me" is never the visually weaker choice.
  it('gives "Not me" the same weight as "That\'s me"', async () => {
    await renderWelcome();
    const weight = (id: string) => {
      const { backgroundColor, borderColor, paddingVertical, minHeight } = StyleSheet.flatten(screen.getByTestId(id).props.style);
      return { backgroundColor, borderColor, paddingVertical, minHeight };
    };
    expect(weight('claim-no')).toEqual(weight('claim-yes'));
  });

  // US-CLAIM-06 (JOY-01): "Not me" is a refusal and is recorded, not just hidden for this session.
  it('US-CLAIM-06: "Not me" declines the offer on the server and says so', async () => {
    await renderWelcome();
    await fireEvent.press(screen.getByTestId('claim-no'));
    await waitFor(() => expect(mockRespond).toHaveBeenCalledWith({ offerId: 'o1', accept: false }));
    expect(screen.getByTestId('display-name')).toBeOnTheScreen();
    expect(screen.getByText(/won't ask you about this again/)).toBeOnTheScreen();
  });

  // US-CLAIM-11 (ACT-09, JOY-09): after a claim, arrive on the claimed page.
  it('US-CLAIM-11: a claim leads to the claimed profile with one acknowledgement', async () => {
    await renderWelcome();
    await fireEvent.press(screen.getByTestId('claim-yes'));
    await fireEvent.press(screen.getByTestId('finish-onboarding'));
    await waitFor(() => expect(mockApi.completeOnboarding).toHaveBeenCalledWith('Walter', undefined, 'o1'));
    expect(takePendingArrival()).toEqual({ profileId: DAD, name: 'Walter', fromName: 'Alex', keepSender: true });
  });

  it('US-CLAIM-11: says whose page is being taken over until Start, and a slip can be taken back', async () => {
    await renderWelcome();
    await fireEvent.press(screen.getByTestId('claim-yes'));
    expect(screen.getByText("You're taking over the page Alex kept for Walter Rivera.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('claim-undo'));
    expect(screen.queryByText(/taking over/)).toBeNull();
    // Asked again; nothing was sent either way.
    expect(screen.getByTestId('claim-yes')).toBeOnTheScreen();
    expect(mockRespond).not.toHaveBeenCalled();
    expect(mockApi.completeOnboarding).not.toHaveBeenCalled();
  });

  it('no arrival is queued without a claim', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [] };
    await renderWelcome();
    await fireEvent.changeText(screen.getByTestId('display-name'), 'Priya');
    await fireEvent.press(screen.getByTestId('finish-onboarding'));
    await waitFor(() => expect(mockApi.completeOnboarding).toHaveBeenCalled());
    expect(takePendingArrival()).toBeNull();
  });
});

describe('WelcomeScreen when the page has only a nickname (NEW-3)', () => {
  beforeEach(() => {
    mockWaiting = { offers: [offer({ profileName: 'Dad', nameIsNickname: true })], requests: [], myRequests: [] };
  });

  it('US-CLAIM-11 asks about "someone they call Dad", and the name field starts empty', async () => {
    await renderWelcome();
    const question = 'Alex has been keeping stories about someone they call Dad. Is that you?';
    expect(screen.getByRole('header', { name: question })).toBeOnTheScreen();
    expect(screen.queryByText('Is that you?')).toBeNull();
    await fireEvent.press(screen.getByTestId('claim-yes'));
    expect(screen.getByTestId('display-name').props.value).toBe('');
    expect(screen.getByTestId('finish-onboarding')).toBeDisabled();
    // Return on an empty field sends nothing.
    await fireEvent(screen.getByTestId('display-name'), 'submitEditing');
    expect(mockApi.completeOnboarding).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('display-name'), 'Walter');
    await fireEvent.press(screen.getByTestId('finish-onboarding'));
    await waitFor(() => expect(mockApi.completeOnboarding).toHaveBeenCalledWith('Walter', undefined, 'o1'));
  });

  it('US-CLAIM-11 a real name is still filled in', async () => {
    mockWaiting = { offers: [offer()], requests: [], myRequests: [] };
    await renderWelcome();
    expect(screen.getByRole('header', { name: 'Alex has been keeping stories about Walter Rivera' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('claim-yes'));
    expect(screen.getByTestId('display-name').props.value).toBe('Walter');
  });
});

describe('WelcomeScreen sign out', () => {
  it('US-AUTH-03 asks first, as everywhere, and says so when the phone could not', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockWaiting = { offers: [], requests: [], myRequests: [] };
    mockSignOut.mockRejectedValueOnce(new Error('storage'));
    await renderWelcome();
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toBe('Sign out?');
    alert.mock.calls[0][2]!.find((b) => b.text === 'Yes, sign out')!.onPress!();
    await waitFor(() => expect(alert).toHaveBeenLastCalledWith("Couldn't sign out", 'Try again. Nothing was deleted.'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });
});

describe('WelcomeScreen with an invite waiting', () => {
  const WAITING = 'Someone shared a story with you. Add your name to read it.';

  it('US-INVITE-03 says a story is waiting, naming nothing about it', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [] };
    await rememberInvite('a'.repeat(64));
    await renderWelcome();
    expect(await screen.findByText(WAITING)).toBeOnTheScreen();
    expect(screen.getByTestId('display-name')).toBeOnTheScreen();
  });

  it('keeps Someone sent me a code out of the way of a link', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [] };
    await rememberInvite('a'.repeat(64));
    await renderWelcome();
    expect(await screen.findByText(WAITING)).toBeOnTheScreen();
    expect(screen.queryByTestId('have-a-code')).toBeNull();
  });

  it('CL-3: a typed code is not yet a story: says it will be checked, and the code can be changed', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [] };
    await rememberInviteCode('K7QM-3XTR');
    await renderWelcome();
    expect(await screen.findByText("Add your name and we'll check your code.")).toBeOnTheScreen();
    expect(screen.queryByText(WAITING)).toBeNull();
    expect(screen.queryByText(/shared a story/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Change code' })).toBeOnTheScreen();
  });

  it('US-INVITE-03 says nothing of the kind when no invite is waiting', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [] };
    await renderWelcome();
    await waitFor(() => expect(screen.getByTestId('display-name')).toBeOnTheScreen());
    expect(screen.queryByText(WAITING)).toBeNull();
  });
});

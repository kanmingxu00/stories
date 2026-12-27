import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import WelcomeScreen from '@/app/(auth)/welcome';
import type { IncomingOffer, Waiting } from '@/api/contract';
import { arrive } from '@/ui/arrival';
import { WaitingBanner, WaitingList } from '@/ui/Waiting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/ui/arrival', () => ({ arrive: jest.fn(), arriveWhenReady: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/auth/SessionProvider', () => ({
  ...jest.requireActual('@/auth/SessionProvider'),
  useMeOrThrow: () => ({ id: 'acc-walter', selfProfileId: 'me' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let mockWaiting: Waiting;
const mockRespondOffer = jest.fn(async (_args: { offerId: string; accept: boolean }) => {});
const mockMutation = () => ({ mutateAsync: jest.fn(async (_args?: unknown) => {}) });
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ api: { completeOnboarding: jest.fn() }, auth: { signOut: jest.fn() } }) }));
jest.mock('@/api/hooks', () => ({
  ...jest.requireActual('@/api/hooks'),
  useWaiting: () => ({ data: mockWaiting, isPending: false }),
  useProfiles: () => ({ data: [] }),
  useRespondOffer: () => ({ mutateAsync: mockRespondOffer }),
  useRespondRequest: () => mockMutation(),
  useWithdrawRequest: () => mockMutation(),
}));

const DAD = '00000000-0000-4000-8000-000000000002';
const offer = (over: Partial<IncomingOffer> = {}): IncomingOffer => ({
  id: 'o1',
  kind: 'manager',
  profileId: DAD,
  profileName: 'Walter Rivera',
  fromName: 'Alex',
  keepSender: true,
  storyCount: 3,
  expiresAt: '2027-01-01T00:00:00Z',
  ...over,
});

beforeEach(() => {
  mockRespondOffer.mockReset().mockResolvedValue(undefined);
  (arrive as jest.Mock).mockClear();
  mockWaiting = { offers: [offer()], requests: [], myRequests: [] };
});

describe('FN-12 an offer to help look after someone', () => {
  it('US-MANAGE-08 asks in warm words and says what yes means', async () => {
    await render(<WaitingList />);
    expect(screen.getByText('Alex asked you to help look after Walter Rivera')).toBeOnTheScreen();
    expect(screen.getByText(/you can add and change stories about Walter Rivera/)).toBeOnTheScreen();
    expect(screen.getByText(/Alex still looks after the page/)).toBeOnTheScreen();
    expect(screen.queryByText(/Owner|Manager|manage/)).toBeNull();
  });

  // JOY-R4-06: saying yes is acknowledged once on the page, in helper words, never as "your page".
  it('US-MANAGE-08 accepts with a one-time helper arrival line, or says no thanks', async () => {
    await render(<WaitingList />);
    await fireEvent.press(screen.getByTestId('accept-offer-Walter Rivera'));
    await waitFor(() => expect(mockRespondOffer).toHaveBeenCalledWith({ offerId: 'o1', accept: true }));
    await waitFor(() =>
      expect(arrive).toHaveBeenCalledWith({ profileId: DAD, name: 'Walter Rivera', fromName: 'Alex', keepSender: true, role: 'manager' }),
    );
    await fireEvent.press(screen.getByTestId('decline-offer-Walter Rivera'));
    expect(mockRespondOffer).toHaveBeenCalledWith({ offerId: 'o1', accept: false });
  });

  it('is named on Home without a count', async () => {
    await render(<WaitingBanner />);
    expect(screen.getByText('Alex asked you to help look after Walter Rivera')).toBeOnTheScreen();
  });
});

const JOINING = "Joining two pages isn't built yet. Ask Alex to add you as a helper for now.";

describe('ACT-12 a "this is you" offer when my own page already has stories', () => {
  it('US-CLAIM-08 Waiting hides "That\'s me" and says plainly why', async () => {
    mockWaiting = { offers: [offer({ kind: 'claim', selfHasStories: true })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.queryByTestId('accept-offer-Walter Rivera')).toBeNull();
    expect(screen.queryByText("That's me")).toBeNull();
    expect(screen.getByText(JOINING)).toBeOnTheScreen();
    // Still a real answer: No thanks.
    expect(screen.getByTestId('decline-offer-Walter Rivera')).toBeOnTheScreen();
  });

  it('US-CLAIM-08 Waiting still offers "That\'s me" when my page is empty', async () => {
    mockWaiting = { offers: [offer({ kind: 'claim' })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByText("That's me")).toBeOnTheScreen();
    expect(screen.queryByText(JOINING)).toBeNull();
  });

  it('US-CLAIM-08 welcome hides "That\'s me" too', async () => {
    mockWaiting = { offers: [offer({ kind: 'claim', selfHasStories: true })], requests: [], myRequests: [] };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <WelcomeScreen />
      </QueryClientProvider>,
    );
    expect(screen.queryByTestId('claim-yes')).toBeNull();
    expect(screen.getByText(JOINING)).toBeOnTheScreen();
    expect(screen.getByTestId('claim-no')).toBeOnTheScreen();
  });
});

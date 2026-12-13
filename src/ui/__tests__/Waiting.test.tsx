import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import type { IncomingOffer, IncomingRequest, MyRequest, ProfileSummary, Waiting } from '@/api/contract';
import { arrive } from '@/ui/arrival';
import { WaitingBanner, WaitingList } from '@/ui/Waiting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/ui/arrival', () => ({ arrive: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-june', selfProfileId: 'me' }) }));

let mockWaiting: Waiting | undefined;
let mockProfiles: ProfileSummary[] = [];
const mockMutation = () => ({ mutateAsync: jest.fn(async (_args?: unknown) => {}) });
const mockRespondOffer = jest.fn(async (_args: { offerId: string; accept: boolean }) => {});
jest.mock('@/api/hooks', () => ({
  useWaiting: () => ({ data: mockWaiting }),
  useProfiles: () => ({ data: mockProfiles }),
  useRespondOffer: () => ({ mutateAsync: mockRespondOffer }),
  useRespondRequest: () => mockMutation(),
  useWithdrawRequest: () => mockMutation(),
}));

const JUNE = '00000000-0000-4000-8000-000000000004';
const offer = (over: Partial<IncomingOffer> = {}): IncomingOffer => ({
  id: 'o1',
  kind: 'owner',
  profileId: JUNE,
  profileName: 'June Rivera',
  fromName: 'Sam Rivera',
  keepSender: false,
  storyCount: 1,
  expiresAt: '2027-01-01T00:00:00Z',
  ...over,
});
const request = (over: Partial<IncomingRequest> = {}): IncomingRequest => ({
  id: 'r1',
  kind: 'manage',
  profileId: JUNE,
  profileName: 'June Rivera',
  fromName: 'Priya',
  note: '',
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});
const mine = (over: Partial<MyRequest> = {}): MyRequest => ({
  id: 'm1',
  kind: 'manage',
  profileId: JUNE,
  profileName: null,
  status: 'pending',
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});

beforeEach(() => {
  mockWaiting = undefined;
  mockProfiles = [];
  mockRespondOffer.mockReset().mockResolvedValue(undefined);
  (arrive as jest.Mock).mockClear();
});

/** What makes a button look strong or weak: fill, border and size. */
function weight(testID: string) {
  const { backgroundColor, borderColor, paddingVertical, paddingHorizontal, minHeight } = StyleSheet.flatten(
    screen.getByTestId(testID).props.style,
  );
  return { backgroundColor, borderColor, paddingVertical, paddingHorizontal, minHeight };
}

describe('WaitingList', () => {
  // US-NOTIF-02 / US-REQ-03: the asker sees the answer under You, as the ask screen promises.
  it('shows a declined request to the person who asked', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [mine({ status: 'declined' })] };
    await render(<WaitingList />);
    expect(screen.getByText(/^No thanks to your request/)).toBeOnTheScreen();
  });

  // FN-R2-01 / JOY-R2-02: the asker can't open June's page, so the name comes with the answer.
  it('US-NOTIF-02 names the person in a declined request, using the name the asker saw', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [mine({ status: 'declined', profileName: 'June Rivera' })] };
    await render(<WaitingList />);
    expect(screen.getByText("No thanks to your request about June Rivera's page.")).toBeOnTheScreen();
    expect(screen.queryByText(/them$/)).toBeNull();
  });

  // JOY-R2-02: a refusal names the page, never who said no.
  it('US-NOTIF-02 a declined "this is me" names the page, not the person who decided', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [mine({ kind: 'claim', status: 'declined', profileName: 'June Rivera' })] };
    await render(<WaitingList />);
    expect(screen.getByText("No thanks to your request about June Rivera's page.")).toBeOnTheScreen();
    expect(screen.queryByText(/They said|Sam|Alex/)).toBeNull();
  });

  it('US-NOTIF-02 a declined request with no name still names no one', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [mine({ status: 'declined' })] };
    await render(<WaitingList />);
    expect(screen.getByText('No thanks to your request about this page.')).toBeOnTheScreen();
    expect(screen.queryByText(/They said|them/)).toBeNull();
  });

  // FN-R2-06: a request closed because the person was marked remembered reads neutrally, and never says why.
  it('US-MEMORIAL-01 a request closed by marking someone remembered says only that it is closed', async () => {
    mockWaiting = {
      offers: [],
      requests: [],
      myRequests: [mine({ kind: 'claim', status: 'declined', profileName: 'June Rivera', closedReason: 'closed' })],
    };
    await render(<WaitingList />);
    expect(screen.getByText('This request is closed.')).toBeOnTheScreen();
    expect(screen.queryByText(/no thanks|remember|passed|died/i)).toBeNull();
  });

  it('US-NOTIF-02 names the person in a pending request', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [mine({ profileName: 'June Rivera' })] };
    await render(<WaitingList />);
    expect(screen.getByText(/You asked to help look after June Rivera · waiting/)).toBeOnTheScreen();
  });

  it('shows an approved request, naming the person when known', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [mine({ status: 'approved' })] };
    mockProfiles = [
      { id: JUNE, name: 'June Rivera', bio: '', label: null, role: 'manager', isGhost: true, isSelf: false, storyCount: 0 },
    ];
    await render(<WaitingList />);
    expect(screen.getByText(/now help look after June Rivera/)).toBeOnTheScreen();
  });

  // US-MANAGE-08 (G3.9): the more private choice is never the visually weaker one.
  it('gives the refusal the same weight as accepting', async () => {
    mockWaiting = { offers: [offer()], requests: [request()], myRequests: [] };
    await render(<WaitingList />);
    expect(weight('decline-offer-June Rivera')).toEqual(weight('accept-offer-June Rivera'));
    expect(weight('decline-request-Priya')).toEqual(weight('approve-request-Priya'));
  });

  // US-MANAGE-01 (D9): one word for one act.
  it('uses one refusal label on offer and request cards', async () => {
    mockWaiting = { offers: [offer()], requests: [request()], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getAllByRole('button', { name: 'No thanks' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull();
  });
});

describe('OfferCard', () => {
  // US-CONSENT-05 (ACT-08, JOY-06): what saying yes means, and no story count.
  it('US-CONSENT-05: a claim says the page becomes theirs and who stays on, with no count', async () => {
    mockWaiting = { offers: [offer({ kind: 'claim', profileName: 'Walter Rivera', fromName: 'Alex', keepSender: true, storyCount: 6 })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByText('Alex has been keeping stories about Walter Rivera')).toBeOnTheScreen();
    expect(screen.getByText(/this page becomes yours to look after/i)).toBeOnTheScreen();
    expect(screen.getByText(/Alex stays on to help/)).toBeOnTheScreen();
    expect(screen.queryByText(/\d/)).toBeNull();
  });

  it('says when the giver steps away, with no count', async () => {
    mockWaiting = { offers: [offer({ storyCount: 3 })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByText(/Sam Rivera won't look after it any more/)).toBeOnTheScreen();
    expect(screen.queryByText(/\d/)).toBeNull();
  });

  // US-CLAIM-11 (ACT-09, JOY-09): saying "That's me" from You arrives on the claimed page.
  it('US-CLAIM-11: accepting a claim goes to the claimed page', async () => {
    mockWaiting = { offers: [offer({ kind: 'claim', profileName: 'Walter Rivera', fromName: 'Alex', keepSender: true })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    await fireEvent.press(screen.getByTestId('accept-offer-Walter Rivera'));
    await waitFor(() => expect(mockRespondOffer).toHaveBeenCalledWith({ offerId: 'o1', accept: true }));
    await waitFor(() =>
      expect(arrive).toHaveBeenCalledWith({ profileId: JUNE, firstName: 'Walter', fromName: 'Alex', keepSender: true }),
    );
  });

  // JOY-R4-06: a hand-over said yes to is acknowledged once, on the page.
  it('US-MANAGE-08 accepting a hand-over arrives on the page with a one-time line', async () => {
    mockWaiting = { offers: [offer()], requests: [], myRequests: [] };
    await render(<WaitingList />);
    await fireEvent.press(screen.getByTestId('accept-offer-June Rivera'));
    await waitFor(() => expect(mockRespondOffer).toHaveBeenCalled());
    await waitFor(() =>
      expect(arrive).toHaveBeenCalledWith({ profileId: JUNE, firstName: 'June', fromName: 'Sam Rivera', keepSender: false, role: 'owner' }),
    );
  });

  // VC-R4-13: the button uses the words of the sentence above it ("If you say yes").
  it('US-CONSENT-05 the yes button says yes, as the sentence above it does', async () => {
    mockWaiting = { offers: [offer(), offer({ id: 'o2', kind: 'manager', profileName: 'Ray Rivera' })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getAllByText(/If you say yes/)).toHaveLength(2);
    expect(screen.queryByText('Accept')).toBeNull();
    expect(screen.getByTestId('accept-offer-June Rivera')).toHaveTextContent(/^Yes, /);
    expect(screen.getByTestId('accept-offer-Ray Rivera')).toHaveTextContent(/^Yes, /);
  });
});

describe('WaitingBanner', () => {
  // US-HOME-03 (D8): names, not numbers.
  it('names who is waiting for one item, with no number', async () => {
    mockWaiting = { offers: [], requests: [request({ fromName: 'Sam Rivera' })], myRequests: [] };
    await render(<WaitingBanner />);
    expect(screen.getByText('Sam Rivera asks to help look after June Rivera')).toBeOnTheScreen();
    expect(screen.queryByText(/\d/)).toBeNull();
  });

  it('lists the names when several are waiting, with no number', async () => {
    mockWaiting = {
      offers: [offer({ fromName: 'Sam Rivera' })],
      requests: [request({ fromName: 'Priya' }), request({ id: 'r2', fromName: 'Priya' })],
      myRequests: [],
    };
    await render(<WaitingBanner />);
    expect(screen.getByText('Sam Rivera and Priya asked you something')).toBeOnTheScreen();
    expect(screen.queryByText(/\d|things? (is|are) waiting/)).toBeNull();
  });

  // VC-R4-09 (D9): the banner says in words what tapping it does.
  it('US-NOTIF-02 has a visible action label and still opens You', async () => {
    mockWaiting = { offers: [], requests: [request({ fromName: 'Sam Rivera' })], myRequests: [] };
    await render(<WaitingBanner />);
    expect(screen.getByText("See what's waiting")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /Sam Rivera asks to help look after June Rivera/ }));
    expect(router.push).toHaveBeenCalledWith('/you');
  });
});

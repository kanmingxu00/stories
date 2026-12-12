import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { IncomingOffer, IncomingRequest, MyRequest, ProfileSummary, Waiting } from '@/api/contract';
import { WaitingBanner, WaitingList } from '@/ui/Waiting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

let mockWaiting: Waiting | undefined;
let mockProfiles: ProfileSummary[] = [];
const mockMutation = () => ({ mutateAsync: jest.fn(async () => {}) });
jest.mock('@/api/hooks', () => ({
  useWaiting: () => ({ data: mockWaiting }),
  useProfiles: () => ({ data: mockProfiles }),
  useRespondOffer: () => mockMutation(),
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
  status: 'pending',
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});

beforeEach(() => {
  mockWaiting = undefined;
  mockProfiles = [];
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
    expect(screen.getByText(/said no thanks/i)).toBeOnTheScreen();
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
});

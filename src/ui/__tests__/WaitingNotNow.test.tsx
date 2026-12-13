import { fireEvent, render, screen } from '@testing-library/react-native';

import type { IncomingOffer, Waiting } from '@/api/contract';
import { WaitingBanner, WaitingList } from '@/ui/Waiting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/ui/arrival', () => ({ arrive: jest.fn() }));

let mockWaiting: Waiting;
const mockRespondOffer = jest.fn(async (_args: { offerId: string; accept: boolean }) => {});
const mockMutation = () => ({ mutateAsync: jest.fn(async (_args?: unknown) => {}) });
jest.mock('@/api/hooks', () => ({
  useWaiting: () => ({ data: mockWaiting }),
  useProfiles: () => ({ data: [] }),
  useRespondOffer: () => ({ mutateAsync: mockRespondOffer }),
  useRespondRequest: () => mockMutation(),
  useWithdrawRequest: () => mockMutation(),
}));

let next = 0;
const claim = (over: Partial<IncomingOffer> = {}): IncomingOffer => ({
  id: `o${++next}`,
  kind: 'claim',
  profileId: '00000000-0000-4000-8000-000000000002',
  profileName: 'Walter Rivera',
  fromName: 'Alex',
  keepSender: true,
  storyCount: 3,
  expiresAt: '2027-01-01T00:00:00Z',
  selfHasStories: true,
  ...over,
});
const TITLE = 'Alex has been keeping stories about Walter Rivera';

beforeEach(() => {
  mockRespondOffer.mockReset().mockResolvedValue(undefined);
});

describe('ux/F3 when joining two pages is not possible', () => {
  it('offers Not now, which hides the card without answering', async () => {
    mockWaiting = { offers: [claim()], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.queryByText('No thanks')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(mockRespondOffer).not.toHaveBeenCalled();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('stays hidden on Home too', async () => {
    mockWaiting = { offers: [claim()], requests: [], myRequests: [] };
    const list = await render(<WaitingList />);
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    await list.unmount();
    await render(<WaitingBanner />);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('still lets someone who is not Walter say so', async () => {
    const offer = claim();
    mockWaiting = { offers: [offer], requests: [], myRequests: [] };
    await render(<WaitingList />);
    await fireEvent.press(screen.getByRole('button', { name: 'Not me' }));
    expect(mockRespondOffer).toHaveBeenCalledWith({ offerId: offer.id, accept: false });
  });

  it('keeps No thanks when joining is possible', async () => {
    mockWaiting = { offers: [claim({ selfHasStories: false })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByText('No thanks')).toBeOnTheScreen();
    expect(screen.queryByText('Not now')).toBeNull();
  });
});

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { IncomingOffer, Waiting } from '@/api/contract';
import { WaitingBanner, WaitingList } from '@/ui/Waiting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/ui/arrival', () => ({ arrive: jest.fn() }));
// The device's storage outlives the module, as it outlives the app (TAP-R4-07).
const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockStore.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  },
}));
let mockAccount = 'acc-walter';
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: mockAccount, selfProfileId: 'me' }) }));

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
  // A new account each test, so nothing put aside earlier carries over.
  mockAccount = `acc-walter-${next}`;
});

describe('ux/F3 when joining two pages is not possible', () => {
  it('offers Not now, which hides the card without answering', async () => {
    mockWaiting = { offers: [claim()], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.queryByText('No thanks')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^Not now/ }));
    expect(mockRespondOffer).not.toHaveBeenCalled();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('stays hidden on Home too', async () => {
    mockWaiting = { offers: [claim()], requests: [], myRequests: [] };
    const list = await render(<WaitingList />);
    await fireEvent.press(screen.getByRole('button', { name: /^Not now/ }));
    await list.unmount();
    await render(<WaitingBanner />);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('still lets someone who is not Walter say so', async () => {
    const offer = claim();
    mockWaiting = { offers: [offer], requests: [], myRequests: [] };
    await render(<WaitingList />);
    await fireEvent.press(screen.getByRole('button', { name: /^Not me/ }));
    expect(mockRespondOffer).toHaveBeenCalledWith({ offerId: offer.id, accept: false });
  });

  // VC-R4-08 / JOY-R4-05: the claim refusal is "Not me" whether or not joining is possible.
  it('US-CLAIM-06 says Not me, not No thanks, when joining is possible', async () => {
    mockWaiting = { offers: [claim({ selfHasStories: false })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByRole('button', { name: /^Not me/ })).toBeOnTheScreen();
    expect(screen.queryByText('No thanks')).toBeNull();
    expect(screen.queryByText('Not now')).toBeNull();
  });

  it('US-CLAIM-06 says who is told: Not me tells the sender, Not now tells nobody', async () => {
    mockWaiting = { offers: [claim()], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByText('Not me tells Alex. Not now tells nobody.')).toBeOnTheScreen();
  });

  it('US-CLAIM-06 Not now looks different from Not me, which the sender is told', async () => {
    mockWaiting = { offers: [claim()], requests: [], myRequests: [] };
    await render(<WaitingList />);
    const bg = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor;
    expect(bg('not-now-offer-Walter Rivera')).not.toEqual(bg('decline-offer-Walter Rivera'));
  });
});

// TAP-R4-07: a put-aside offer stays put after the app is closed and opened again.
describe('US-CONSENT-05 Not now on this device', () => {
  const offer = claim({ id: 'kept-aside' });
  const freshModule = () => {
    // A fresh copy of Waiting (its memory is empty, as after a cold start), sharing React with the renderer.
    const react = jest.requireActual('react');
    const native = jest.requireActual('react-native');
    let fresh: typeof import('@/ui/Waiting') | undefined;
    jest.isolateModules(() => {
      jest.doMock('react', () => react);
      jest.doMock('react-native', () => native);
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh module copy needs require
      fresh = require('@/ui/Waiting');
    });
    return fresh!;
  };

  it('survives a cold start, and nothing is sent', async () => {
    mockAccount = 'acc-walter-cold';
    mockWaiting = { offers: [offer], requests: [], myRequests: [] };
    const first = freshModule();
    const view = await render(<first.WaitingList />);
    await fireEvent.press(screen.getByRole('button', { name: /^Not now/ }));
    await view.unmount();

    const second = freshModule();
    await render(<second.WaitingBanner />);
    await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
    expect(mockRespondOffer).not.toHaveBeenCalled();
  });

  it('is kept per account', async () => {
    mockAccount = 'acc-walter-cold';
    mockWaiting = { offers: [offer], requests: [], myRequests: [] };
    mockStore.set('stories.waiting.notNow.acc-walter-cold', JSON.stringify(['kept-aside']));
    mockAccount = 'acc-sam';
    const fresh = freshModule();
    await render(<fresh.WaitingBanner />);
    await waitFor(() => expect(screen.getByText(TITLE)).toBeOnTheScreen());
  });
});

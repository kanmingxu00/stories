import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render as rntlRender, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { ProfileDetail, SentOffer } from '@/api/contract';
import PersonScreen from '@/app/person/[id]/index';
import { noteArrival } from '@/ui/arrival';

const DAD_ID = '00000000-0000-4000-8000-000000000002';
const ME = { id: 'acc-alex', selfProfileId: '00000000-0000-4000-8000-000000000001' };

const mockProfile: { current: ProfileDetail } = { current: undefined as unknown as ProfileDetail };
const mockCancel = jest.fn();
const mockRefetch = jest.fn();

/** Real react-query, so a failed cancel surfaces as mutation.error the way it does in the app. */
const render = (ui: ReactElement) =>
  rntlRender(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } })}>{ui}</QueryClientProvider>);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: '00000000-0000-4000-8000-000000000002' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: '00000000-0000-4000-8000-000000000001' }),
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  const story = (n: number) => ({
    id: `s${n}`,
    title: `Fishing trip ${n}`,
    body: 'We went fishing.',
    occurred: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    teller: { id: 't', name: 'Alex Rivera' },
    mentions: [],
  });
  return {
    useProfile: () => ({ isPending: false, data: mockProfile.current, error: null, refetch: mockRefetch }),
    useStories: () => ({
      data: { pages: [{ items: [story(1), story(2), story(3)] }] },
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: jest.fn(),
      refetch: jest.fn(),
    }),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    useCancelOffer: () => require('@tanstack/react-query').useMutation({ mutationFn: (args: unknown) => mockCancel(args) }),
    useGrantManager: idle,
    useRevokeManager: idle,
    useSetLabel: idle,
    useSetRemembered: idle,
    useTransferOwnership: idle,
    useUpdateProfile: idle,
  };
});

jest.mock('@/ui/story', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    StoryList: ({ pages }: { pages?: { items: { id: string; title: string }[] }[] }) =>
      (pages ?? []).flatMap((p) => p.items).map((s) => <Text key={s.id} testID="story-card">{s.title}</Text>),
  };
});

const dad = (over: Partial<ProfileDetail> = {}): ProfileDetail => ({
  id: DAD_ID,
  name: 'Walter Rivera',
  bio: '',
  label: 'Dad',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 3,
  owner: { id: ME.id, displayName: 'Alex Rivera' },
  managers: [],
  pendingOffer: null,
  ...over,
});

const offer = (over: Partial<SentOffer> = {}): SentOffer => ({
  id: 'offer-1',
  email: 'walter@example.com',
  kind: 'claim',
  keepSender: true,
  expiresAt: '2026-12-26T00:00:00Z',
  ...over,
});

type Node = { props?: { testID?: string }; children?: (Node | string)[] | null };

/** Order of testIDs in the rendered tree, top to bottom. */
function order(...ids: string[]) {
  const seen: string[] = [];
  const walk = (n: Node | Node[] | string | null) => {
    if (!n || typeof n === 'string') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const id = n.props?.testID;
    if (id && ids.includes(id) && !seen.includes(id)) seen.push(id);
    (n.children ?? []).forEach(walk);
  };
  walk(screen.toJSON() as Node | Node[] | null);
  return seen;
}

beforeEach(() => {
  mockCancel.mockReset();
  mockRefetch.mockReset();
});

describe('Person page (US-EXPORT-03, US-CLAIM-06)', () => {
  it('puts Make a book and Give above the stories', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    expect(order('make-book', 'give-profile', 'story-card')).toEqual(['make-book', 'give-profile', 'story-card']);
  });

  it('names the person without an account-status label (US-GHOST-01)', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    expect(screen.getByText('Walter Rivera')).toBeOnTheScreen();
    expect(screen.queryByText(/No account yet|Has an account/)).toBeNull();
  });

  it('keeps order and filter behind one control, newest first by default (RD-06)', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    expect(screen.queryByLabelText('Order')).toBeNull();
    expect(screen.queryByLabelText('Which stories')).toBeNull();
    await fireEvent.press(screen.getByTestId('story-options'));
    const sort = screen.getByLabelText('Order');
    expect(within(sort).getByRole('tab', { name: 'Newest' })).toBeSelected();
    expect(within(screen.getByLabelText('Which stories')).getByRole('tab', { name: 'All' })).toBeSelected();
  });

  it('leads the pending offer with the person and says nothing was sent', async () => {
    mockProfile.current = dad({ pendingOffer: offer() });
    await render(<PersonScreen />);
    expect(screen.getByText('Offered to Dad')).toBeOnTheScreen();
    expect(screen.getByText('For walter@example.com')).toBeOnTheScreen();
    expect(screen.getByText(/We don't send them anything/)).toBeOnTheScreen();
    expect(screen.queryByText(/Offered to walter@example.com/)).toBeNull();
    expect(screen.queryByText(/waiting for them to accept/)).toBeNull();
  });

  it('names the role for an offer to look after them', async () => {
    mockProfile.current = dad({ pendingOffer: offer({ kind: 'owner', email: 'sam@example.com' }) });
    await render(<PersonScreen />);
    expect(screen.getByText('Offer to look after Dad')).toBeOnTheScreen();
    expect(screen.getByText('For sam@example.com')).toBeOnTheScreen();
  });

  it('shows a cancel offer error instead of swallowing it', async () => {
    mockProfile.current = dad({ pendingOffer: offer() });
    mockCancel.mockRejectedValueOnce(new Error('No connection. Try again.'));
    await render(<PersonScreen />);
    await fireEvent.press(screen.getByText('Cancel offer'));
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith({ offerId: 'offer-1', profileId: DAD_ID }));
    expect(await screen.findByText('No connection. Try again.')).toBeOnTheScreen();
  });

  // ACT-R2-01 (US-CLAIM-06): the sender hears a refusal, once, in plain words, and can offer again.
  it('US-CLAIM-06 tells the sender when a "this is you" offer was refused', async () => {
    mockProfile.current = dad({ lastOfferAnswer: { kind: 'claim', who: 'walter@example.com', decidedAt: '2026-12-10T00:00:00Z' } });
    await render(<PersonScreen />);
    expect(screen.getByText("walter@example.com said they're not Dad.")).toBeOnTheScreen();
    expect(screen.getByTestId('give-profile')).toBeOnTheScreen();
  });

  it('US-CLAIM-06 tells the sender when an offer to look after them was refused', async () => {
    mockProfile.current = dad({ lastOfferAnswer: { kind: 'owner', who: 'sam@example.com', decidedAt: '2026-12-10T00:00:00Z' } });
    await render(<PersonScreen />);
    expect(screen.getByText('sam@example.com said no thanks to looking after Dad.')).toBeOnTheScreen();
  });

  it('says nothing about a refusal while a new offer is waiting', async () => {
    mockProfile.current = dad({ pendingOffer: offer(), lastOfferAnswer: null });
    await render(<PersonScreen />);
    expect(screen.queryByText(/said no thanks|said they're not/)).toBeNull();
  });
});

const helperAsk = { id: 'h1', email: 'priya@example.com', kind: 'manager' as const, keepSender: true, expiresAt: '2027-01-01T00:00:00Z' };

describe('Who looks after Dad, from the header (TAP-R4-08, FN-R4-06, VC-R4-14)', () => {
  it('US-MANAGE-01 the roles line brings the helper section up above the stories, without scrolling', async () => {
    mockProfile.current = dad({ managers: [{ id: 'acc-sam', displayName: 'Sam Rivera' }] });
    await render(<PersonScreen />);
    expect(order('access-email', 'story-card')).toEqual(['story-card', 'access-email']);
    const roles = screen.getByTestId('profile-roles');
    expect(roles).toHaveTextContent('Looked after by you and Sam Rivera');
    await fireEvent.press(roles);
    expect(order('profile-roles', 'access-email', 'story-card')).toEqual(['profile-roles', 'access-email', 'story-card']);
    expect(screen.getAllByTestId('access-email')).toHaveLength(1);
  });

  it('US-MANAGE-08 a failed Cancel ask shows the server message and refreshes the row away', async () => {
    mockProfile.current = dad({ pendingHelpers: [helperAsk] });
    mockCancel.mockRejectedValueOnce(new Error('This offer has ended.'));
    mockRefetch.mockImplementation(async () => {
      mockProfile.current = dad({ pendingHelpers: [], managers: [{ id: 'acc-priya', displayName: 'Priya Rivera' }] });
    });
    const view = await render(<PersonScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel ask' }));
    expect(await screen.findByText('This offer has ended.')).toBeOnTheScreen();
    await waitFor(() => expect(mockRefetch).toHaveBeenCalled());
    await view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <PersonScreen />
      </QueryClientProvider>,
    );
    expect(screen.queryByText(/Asked priya@example.com to help/)).toBeNull();
  });

  it('names the helper ask Cancel ask, not a bare Cancel', async () => {
    mockProfile.current = dad({ pendingHelpers: [helperAsk] });
    await render(<PersonScreen />);
    expect(screen.getByRole('button', { name: 'Cancel ask' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
});

describe('Arrival note (VC-R4-15)', () => {
  it('US-CLAIM-11 Got it is a quiet ghost link, not a primary button', async () => {
    mockProfile.current = dad();
    noteArrival({ profileId: DAD_ID, firstName: 'Walter', fromName: 'Alex', keepSender: true });
    await render(<PersonScreen />);
    expect(screen.getByText('This is your page now, Walter')).toBeOnTheScreen();
    expect(screen.getByTestId('arrival-ok')).toHaveStyle({ backgroundColor: 'transparent' });
  });
});

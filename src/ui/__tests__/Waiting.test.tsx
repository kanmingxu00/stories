import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, StyleSheet } from 'react-native';

import type { GoingStory, IncomingOffer, IncomingRequest, MyRequest, ProfileSummary, Waiting } from '@/api/contract';
import { arrive } from '@/ui/arrival';
import { WaitingBanner, WaitingList } from '@/ui/Waiting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/ui/arrival', () => ({ arrive: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-june', displayName: 'Walter Rivera', selfProfileId: 'me' }) }));

let mockWaiting: Waiting | undefined;
let mockProfiles: ProfileSummary[] = [];
const mockMutation = () => ({ mutateAsync: jest.fn(async (_args?: unknown) => {}) });
const mockRespondOffer = jest.fn(async (_args: { offerId: string; accept: boolean }) => {});
const mockRespondRequest = jest.fn(async (_args: { requestId: string; approve: boolean }) => {});
const mockDismiss = jest.fn(async (_id: string) => {});
jest.mock('@/api/hooks', () => ({
  useWaiting: () => ({ data: mockWaiting }),
  useProfiles: () => ({ data: mockProfiles }),
  useRespondOffer: () => ({ mutateAsync: mockRespondOffer }),
  useRespondRequest: () => ({ mutateAsync: mockRespondRequest }),
  useDismissStoryNotice: () => ({ mutateAsync: mockDismiss, isPending: false }),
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

const going = (over: Partial<GoingStory> = {}): GoingStory => ({
  storyId: 's1',
  title: 'Fishing at the lake',
  about: 'Dad',
  byName: 'Sam',
  erasesAt: '2027-01-24T18:00:00Z',
  ...over,
});

beforeEach(() => {
  mockWaiting = undefined;
  mockProfiles = [];
  mockRespondOffer.mockReset().mockResolvedValue(undefined);
  mockRespondRequest.mockReset().mockResolvedValue(undefined);
  mockDismiss.mockReset().mockResolvedValue(undefined);
  (router.push as jest.Mock).mockClear();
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
    expect(screen.getAllByText('No thanks')).toHaveLength(2);
    expect(screen.queryByText('Decline')).toBeNull();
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
      expect(arrive).toHaveBeenCalledWith({ profileId: JUNE, name: 'Walter', fromName: 'Alex', keepSender: true }),
    );
  });

  // JOY-R4-06: a hand-over said yes to is acknowledged once, on the page.
  it('US-MANAGE-08 accepting a hand-over arrives on the page with a one-time line', async () => {
    mockWaiting = { offers: [offer()], requests: [], myRequests: [] };
    await render(<WaitingList />);
    await fireEvent.press(screen.getByTestId('accept-offer-June Rivera'));
    await waitFor(() => expect(mockRespondOffer).toHaveBeenCalled());
    await waitFor(() =>
      expect(arrive).toHaveBeenCalledWith({ profileId: JUNE, name: 'June Rivera', fromName: 'Sam Rivera', keepSender: false, role: 'owner' }),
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

describe('Saying yes to someone who asked (NEW-9)', () => {
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alert.mockRestore());
  const press = (text: string) => (alert.mock.calls[0][2] as { text: string; onPress?: () => void }[]).find((b) => b.text === text)!.onPress?.();

  it('US-REQ-03 says that a helper can read and change every story, before the buttons', async () => {
    mockWaiting = { offers: [], requests: [request({ fromName: 'Sam', profileName: 'Dad' })], myRequests: [] };
    await render(<WaitingList />);
    expect(
      screen.getByText(
        'If you say yes, Sam can read and change every story with Dad in it, including ones you wrote, and memories Dad told. Other memories can only be changed by whoever told them, or by someone who looks after that person\'s page.',
      ),
    ).toBeOnTheScreen();
    // Someone else's page: one yes is enough.
    await fireEvent.press(screen.getByTestId('approve-request-Sam'));
    expect(alert).not.toHaveBeenCalled();
    expect(mockRespondRequest).toHaveBeenCalledWith({ requestId: 'r1', approve: true });
  });

  it('US-CONSENT-05 letting someone help with your own page is about you, and asks again', async () => {
    mockWaiting = { offers: [], requests: [request({ fromName: 'Sam', profileId: 'me', profileName: 'Walter Rivera' })], myRequests: [] };
    await render(<WaitingList />);
    // The server lets a helper change the memories told by the person they help (app.may_change_story).
    const meaning =
      "If you say yes, Sam can read and change every story with you in it, including ones you wrote and memories you told. Other memories can only be changed by whoever told them, or by someone who looks after that person's page.";
    expect(screen.getByText(meaning)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('approve-request-Sam'));
    expect(mockRespondRequest).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toBe('Let Sam look after your page?');
    expect(alert.mock.calls[0][1]).toBe(meaning);
    expect(alert.mock.calls[0][2][0]).toMatchObject({ text: 'Cancel', style: 'cancel' });
    press('Let them help');
    expect(mockRespondRequest).toHaveBeenCalledWith({ requestId: 'r1', approve: true });
  });

  it('US-REQ-03 giving the page away says what changes, and asks again', async () => {
    mockWaiting = { offers: [], requests: [request({ kind: 'claim', fromName: 'Walter', profileName: 'Dad' })], myRequests: [] };
    await render(<WaitingList />);
    const meaning = "If you say yes, this page becomes Walter's. They decide who else looks after it. You stay on to help, unless they change that.";
    expect(screen.getByText(meaning)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('approve-request-Walter'));
    expect(mockRespondRequest).not.toHaveBeenCalled();
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe("Give Dad's page to Walter?");
    expect(body).toBe(meaning);
    expect(buttons[0]).toMatchObject({ text: 'Cancel', style: 'cancel' });
    press('Cancel');
    expect(mockRespondRequest).not.toHaveBeenCalled();
    press('Give it to them');
    expect(mockRespondRequest).toHaveBeenCalledWith({ requestId: 'r1', approve: true });
  });
});

describe('Names for VoiceOver (VIS-2, VIS-3)', () => {
  it('US-A11Y-02 every button says whose it is, starting with its visible words', async () => {
    mockWaiting = {
      offers: [offer(), offer({ id: 'o2', kind: 'claim', profileName: 'Dad', fromName: 'Alex' })],
      requests: [
        request({ fromName: 'Sam', profileName: 'Grandma' }),
        request({ id: 'r2', fromName: 'Sam', profileName: 'Uncle Ray' }),
        request({ id: 'r3', kind: 'claim', fromName: 'Walter', profileName: 'Dad' }),
      ],
      myRequests: [mine({ profileName: 'June' }), mine({ id: 'm2', profileName: 'Ray' })],
    };
    await render(<WaitingList />);
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(
      expect.arrayContaining([
        'Let them help: Sam, with Grandma',
        'No thanks to Sam, about Grandma',
        'No thanks to Sam, about Uncle Ray',
        "Give it to them: Walter, Dad's page",
        "That's me: Alex, about Dad",
        'Withdraw your request about June',
      ]),
    );
    for (const b of screen.getAllByRole('button')) {
      const visible = within(b).getByText(/./).props.children as string;
      expect((b.props.accessibilityLabel as string).startsWith(visible)).toBe(true);
    }
  });

  it('US-A11Y-02 the section and each card are headings', async () => {
    mockWaiting = { offers: [offer()], requests: [request()], myRequests: [], goingStories: [going()] };
    await render(<WaitingList />);
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual([
      'Waiting for you',
      "Sam Rivera wants to hand over June Rivera's page to you",
      'Priya asks to help look after June Rivera',
      'Sam is erasing “Fishing at the lake” on January 24, 2027.',
    ]);
  });
});

describe('A name only the sender uses (NEW-3)', () => {
  it('US-CLAIM-11 is not put to the person as theirs, and the page greets them by their own', async () => {
    mockWaiting = { offers: [offer({ kind: 'claim', profileName: 'Dad', fromName: 'Alex', nameIsNickname: true })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.getByText('Alex has been keeping stories about someone they call Dad')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('accept-offer-Dad'));
    await waitFor(() => expect(arrive).toHaveBeenCalledWith(expect.objectContaining({ name: 'Walter' })));
  });
});

describe('A story someone is erasing (SEC-6)', () => {
  it('US-DELETE-09 says who, what and when; it can be read in History', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [], goingStories: [going()] };
    await render(<WaitingList />);
    expect(screen.getByText('Sam is erasing “Fishing at the lake” on January 24, 2027.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Read it in History: “Fishing at the lake”, Sam, January 24, 2027' }));
    expect(router.push).toHaveBeenCalledWith('/story/s1/history');
    expect(mockDismiss).not.toHaveBeenCalled();
  });

  it('US-A11Y-02 notices for untitled stories have different spoken names, by who, when, and then place', async () => {
    const untitled = (over: Partial<GoingStory>) => going({ title: '', ...over });
    mockWaiting = {
      offers: [],
      requests: [],
      myRequests: [],
      goingStories: [
        untitled({}),
        untitled({ storyId: 's2' }),
        untitled({ storyId: 's3', byName: 'Priya' }),
        untitled({ storyId: 's4', erasesAt: '2027-01-26T18:00:00Z' }),
      ],
    };
    await render(<WaitingList />);
    const names = screen.getAllByRole('button', { name: /^OK/ }).map((b) => b.props.accessibilityLabel as string);
    expect(names).toEqual([
      'OK: a story about Dad, Sam, January 24, 2027, 1 of 2',
      'OK: a story about Dad, Sam, January 24, 2027, 2 of 2',
      'OK: a story about Dad, Priya, January 24, 2027',
      'OK: a story about Dad, Sam, January 26, 2027',
    ]);
    const all = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
    expect(new Set(all).size).toBe(8);
  });

  it('US-DELETE-09 OK puts the notice away; if that fails it stays and says so', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockWaiting = { offers: [], requests: [], myRequests: [], goingStories: [going({ title: '' })] };
    mockDismiss.mockRejectedValue(new Error("Can't reach the server. Check your connection."));
    await render(<WaitingList />);
    expect(screen.getByText('Sam is erasing a story about Dad on January 24, 2027.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('going-ok-s1'));
    expect(mockDismiss).toHaveBeenCalledWith('s1');
    await waitFor(() => expect(alert).toHaveBeenCalledWith("Couldn't do that", "Can't reach the server. Check your connection."));
    alert.mockRestore();
  });

  it('US-DELETE-09 Home says so too, and never as something asked', async () => {
    mockWaiting = { offers: [], requests: [], myRequests: [], goingStories: [going()] };
    const one = await render(<WaitingBanner />);
    expect(screen.getByText('Sam is erasing “Fishing at the lake” on January 24, 2027')).toBeOnTheScreen();
    await one.unmount();
    mockWaiting = { offers: [], requests: [request()], myRequests: [], goingStories: [going(), going({ storyId: 's2' })] };
    await render(<WaitingBanner />);
    expect(screen.getByText('Priya asks to help look after June Rivera. Sam is erasing some stories')).toBeOnTheScreen();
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

describe('US-CLAIM-11: a claim says what happens to the note on my own page', () => {
  const me = (bio: string) => ({ id: 'me', name: 'Walter Rivera', isSelf: true, bio }) as unknown as ProfileSummary;
  it.each([
    ['it moves to a page with none', 'I fix bikes.', { pageHasNote: false }, 'The note on your page now moves to this one. Whoever helps look after it can read it.'],
    [
      'a page with one keeps its own',
      'I fix bikes.',
      { pageHasNote: true },
      "This page has a note already, so the note on your page now won't move to it and may be erased. Copy it first if you want to keep it.",
    ],
    ['I have none', ' ', { pageHasNote: true }, null],
    ['the page is someone else’s', 'I fix bikes.', { kind: 'owner' as const, pageHasNote: true }, null],
  ])('US-CLAIM-11: %s', async (_what, bio, over, line) => {
    mockProfiles = [me(bio)];
    mockWaiting = { offers: [offer({ kind: 'claim', ...over })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    if (line) expect(screen.getByText(line)).toBeOnTheScreen();
    else expect(screen.queryByText(/note/)).toBeNull();
  });
});

describe('US-SELF-04: a claim leaves the photo of my own page behind', () => {
  const LOST = "The photo on your page now won't move to this one and may be erased. You can choose a photo again once this page is yours.";
  const me = (face?: string) => ({ id: 'me', name: 'Walter Rivera', isSelf: true, face }) as unknown as ProfileSummary;

  it.each([
    ['my page has a photo', me('my-face'), {}, true],
    ['it has none', me(), {}, false],
    ['the page is someone else’s', me('my-face'), { kind: 'owner' as const }, false],
    ['saying yes isn’t possible yet', me('my-face'), { selfHasStories: true }, false],
  ])('US-SELF-04: %s', async (_what, page, over, said) => {
    mockProfiles = [page];
    mockWaiting = { offers: [offer({ kind: 'claim', ...over })], requests: [], myRequests: [] };
    await render(<WaitingList />);
    expect(screen.queryByText(LOST) !== null).toBe(said);
  });
});

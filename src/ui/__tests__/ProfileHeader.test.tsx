import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Alert, StyleSheet } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import PersonScreen from '@/app/person/[id]/index';
import { arrive, noteArrival, takeArrival } from '@/ui/arrival';
import { palettes } from '@/ui/theme';

/**
 * RD-05, TAP-05: a person's page reads like a profile (avatar, name, who looks
 * after them in warm words, a row of actions; no counts).
 * RD-06: ordering and "With you" live behind one control here, and what is
 * applied stays visible once it is closed (FN-R2-03).
 * JOY-R2-04: after a claim, the arrival is said inline on the page, not in an alert.
 */

const DAD_ID = '00000000-0000-4000-8000-000000000002';
const SELF_ID = '00000000-0000-4000-8000-000000000001';
const SETTINGS = { pathname: '/person/[id]/settings', params: { id: DAD_ID } };

const mockParams: { current: Record<string, string> } = { current: { id: DAD_ID } };
const mockProfile: { current: ProfileDetail } = { current: undefined as unknown as ProfileDetail };
const mockMe = { current: { id: 'acc-alex', selfProfileId: SELF_ID as string | null } };
const mockStories = jest.fn();
const mockPush = jest.fn();
const mockRefetchProfile = jest.fn();
const mockRefetchStories = jest.fn();
const mockOpenWrite = jest.fn();
/** What the screen last told the top bar. */
const mockHeader: { current: { title?: string; headerRight?: () => ReactElement } } = { current: {} };
const mockState: { current: { isPending: boolean; error: Error | null } } = { current: { isPending: false, error: null } };
const mockScale = { current: 1 };

jest.mock('@/ui/openWrite', () => ({ openWrite: (to: unknown) => mockOpenWrite(to) }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => ({ width: 375, height: 812, scale: 3, fontScale: mockScale.current }),
}));

jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn(), setParams: jest.fn() },
  Stack: {
    Screen: ({ options }: { options: typeof mockHeader.current }) => {
      mockHeader.current = options;
      return null;
    },
  },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => mockMe.current,
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useProfile: () => ({ ...mockState.current, data: mockProfile.current, refetch: mockRefetchProfile }),
    useStories: (args: unknown) => {
      mockStories(args);
      return {
        data: { pages: [{ items: [{ id: 's1', title: 'Fishing at the lake' }] }] },
        hasNextPage: false,
        isFetchingNextPage: false,
        fetchNextPage: jest.fn(),
        refetch: mockRefetchStories,
      };
    },
    useCancelOffer: idle,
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
  bio: 'Fixed every bike on Elm Street.',
  label: 'Dad',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 7,
  owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
  managers: [{ id: 'acc-sam', displayName: 'Sam Rivera' }],
  pendingOffer: null,
  ...over,
});

beforeEach(() => {
  mockParams.current = { id: DAD_ID };
  mockMe.current = { id: 'acc-alex', selfProfileId: SELF_ID };
  mockStories.mockClear();
  mockPush.mockClear();
  mockOpenWrite.mockClear();
  mockRefetchProfile.mockReset().mockResolvedValue(undefined);
  mockRefetchStories.mockReset().mockResolvedValue(undefined);
  mockHeader.current = {};
  mockState.current = { isPending: false, error: null };
  mockScale.current = 1;
});

describe('RD-05 / TAP-05: profile header', () => {
  it('shows the avatar, the name, the bio and who looks after them in warm words', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    const header = screen.getByTestId('profile-header');
    expect(within(header).getByTestId('profile-avatar')).toBeTruthy();
    expect(within(header).getByRole('header', { name: 'Dad' })).toBeTruthy();
    expect(within(header).getByText('Walter Rivera')).toBeTruthy();
    expect(within(header).getByText('Fixed every bike on Elm Street.')).toBeTruthy();
    expect(within(header).getByTestId('profile-roles')).toHaveTextContent('Looked after by you and Sam Rivera');
  });

  it('never uses Owner:/Manager: nouns or any number in the header', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    const header = screen.getByTestId('profile-header');
    const text = within(header).queryAllByText(/./).map((n) => String(n.props.children)).join(' ');
    expect(text).not.toMatch(/Owner:|Manager:/);
    expect(text).not.toMatch(/\d/);
  });

  it('says it is your page, and who helps, on your own profile', async () => {
    mockParams.current = { id: SELF_ID };
    mockProfile.current = dad({
      id: SELF_ID,
      label: null,
      isSelf: true,
      isGhost: false,
      owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
      managers: [{ id: 'acc-sam', displayName: 'Sam Rivera' }],
    });
    await render(<PersonScreen />);
    expect(screen.getByTestId('profile-roles')).toHaveTextContent('Sam Rivera helps look after your page');
  });

  it('US-MANAGE-01: the roles line opens settings', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    const roles = screen.getByTestId('profile-roles');
    expect(roles).toHaveProp('accessibilityHint', 'Opens settings for this page');
    await fireEvent.press(roles);
    expect(mockPush).toHaveBeenCalledWith(SETTINGS);
  });

  it("VIS-9: the badge has the initials of what I call them, as beside their stories", async () => {
    mockProfile.current = dad();
    const first = await render(<PersonScreen />);
    expect(within(screen.getByTestId('profile-avatar')).getByText('D', { includeHiddenElements: true })).toBeTruthy();
    await first.unmount();
    mockProfile.current = dad({ label: null });
    await render(<PersonScreen />);
    expect(within(screen.getByTestId('profile-avatar')).getByText('WR', { includeHiddenElements: true })).toBeTruthy();
  });

  it('US-OFFLINE-01: pulling down reloads the person as well as their stories (REL-12)', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    await act(async () => screen.getByTestId('screen-scroll').props.refreshControl.props.onRefresh());
    expect(mockRefetchProfile).toHaveBeenCalledTimes(1);
    expect(mockRefetchStories).toHaveBeenCalledTimes(1);
  });
});

describe('RD-06: filtering lives on the person page', () => {
  it('offers Newest, When it happened and With you, newest first by default', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    expect(mockStories).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'created', direction: 'desc' }));
    await fireEvent.press(screen.getByTestId('story-options'));
    const order = screen.getByLabelText('Order');
    expect(within(order).getByRole('tab', { name: 'Newest' })).toBeSelected();
    expect(within(order).getByRole('tab', { name: 'When it happened' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'With you' })).toBeTruthy();
  });

  it('When it happened lists oldest first and stays visible once closed', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    await fireEvent.press(screen.getByTestId('story-options'));
    await fireEvent.press(screen.getByRole('tab', { name: 'When it happened' }));
    await fireEvent.press(screen.getByTestId('story-options'));
    expect(mockStories).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'occurred', direction: 'asc' }));
    expect(screen.getByTestId('story-options-summary')).toHaveTextContent(/when it happened/i);
  });

  it('US-A11Y-01: its quiet buttons end at the page edge, and start there at large text (VIS-10)', async () => {
    const edges = (button: { props: Record<string, any> }) => {
      const { marginLeft, marginRight } = StyleSheet.flatten(button.props.style);
      return { marginLeft, marginRight };
    };
    mockProfile.current = dad();
    const first = await render(<PersonScreen />);
    expect(edges(screen.getByTestId('story-options'))).toEqual({ marginLeft: undefined, marginRight: -16 });
    await fireEvent.press(screen.getByTestId('story-options'));
    await fireEvent.press(screen.getByRole('tab', { name: 'When it happened' }));
    await fireEvent.press(screen.getByTestId('story-options'));
    expect(edges(screen.getByRole('button', { name: 'Clear' }))).toEqual({ marginLeft: undefined, marginRight: -16 });
    await first.unmount();
    mockScale.current = 3;
    await render(<PersonScreen />);
    expect(edges(screen.getByTestId('story-options'))).toEqual({ marginLeft: -16, marginRight: undefined });
  });
});

describe('JOY-R2-04: arriving on your page after a claim', () => {
  it('arrive() opens the page with only its id in the link, no alert', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    arrive({ profileId: DAD_ID, firstName: 'Walter', fromName: 'Alex', keepSender: true });
    expect(alert).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/person/[id]', params: { id: DAD_ID } });
    alert.mockRestore();
  });

  it('a link alone cannot make the page say it is yours', async () => {
    takeArrival(DAD_ID); // nothing left over from arrive() above
    mockParams.current = { id: DAD_ID, arrived: '1', first: 'Walter', from: 'Alex', keep: '1' };
    mockProfile.current = dad({ isSelf: true, label: null, managers: [] });
    await render(<PersonScreen />);
    expect(screen.queryByText(/This is your page now/)).toBeNull();
  });

  it('says it inline at the top of the page until Got it', async () => {
    mockParams.current = { id: DAD_ID };
    noteArrival({ profileId: DAD_ID, firstName: 'Walter', fromName: 'Alex', keepSender: true });
    mockMe.current = { id: 'acc-walter', selfProfileId: DAD_ID };
    mockProfile.current = dad({
      label: null,
      isSelf: true,
      isGhost: false,
      owner: { id: 'acc-walter', displayName: 'Walter Rivera' },
      managers: [{ id: 'acc-alex', displayName: 'Alex Rivera' }],
    });
    await render(<PersonScreen />);
    expect(screen.getByText('This is your page now, Walter')).toBeTruthy();
    expect(screen.getByText('Alex stays on to help.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByText('This is your page now, Walter')).toBeNull();
  });

  it('says nothing about Alex staying when they did not', async () => {
    mockParams.current = { id: DAD_ID };
    noteArrival({ profileId: DAD_ID, firstName: 'Walter', fromName: 'Alex', keepSender: false });
    mockProfile.current = dad({ isSelf: true, label: null, managers: [] });
    await render(<PersonScreen />);
    expect(screen.getByText('This is your page now, Walter')).toBeTruthy();
    expect(screen.queryByText(/stays on to help/)).toBeNull();
  });
});

describe('VIS-7: one main action, then a pair', () => {
  const actions = () => within(screen.getByTestId('profile-actions'));
  const style = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

  it('US-COMPOSE-01: writing about them is the main button, and goes to the one Write there is', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    const write = actions().getByRole('button', { name: 'Write a story about Dad' });
    expect(StyleSheet.flatten(write.props.style)).toMatchObject({ backgroundColor: palettes.light.accent, minHeight: 48 });
    await fireEvent.press(write);
    expect(mockOpenWrite).toHaveBeenLastCalledWith({ about: DAD_ID });
    await fireEvent.press(actions().getByRole('button', { name: 'Write down a story Dad told' }));
    expect(mockOpenWrite).toHaveBeenLastCalledWith({ teller: DAD_ID });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('US-A11Y-01: the two quiet ones share a row equally, and stack at large text', async () => {
    mockProfile.current = dad();
    const first = await render(<PersonScreen />);
    const pair = within(screen.getByTestId('profile-actions-pair')).getAllByRole('button');
    expect(pair.map((b) => StyleSheet.flatten(b.props.style).flex)).toEqual([1, 1]);
    expect(style('profile-actions-pair')).toMatchObject({ flexDirection: 'row', alignItems: 'stretch' });
    await first.unmount();
    mockScale.current = 3;
    await render(<PersonScreen />);
    expect(style('profile-actions-pair')).toMatchObject({ flexDirection: 'column', alignItems: 'stretch' });
    expect(style('make-book').flex).toBeUndefined();
  });

  it('US-EXPORT-03: someone with an account has no "Write down", and Make a book stands alone', async () => {
    mockProfile.current = dad({ isGhost: false });
    await render(<PersonScreen />);
    expect(actions().getAllByRole('button')).toHaveLength(2);
    expect(actions().queryByText(/Write down/)).toBeNull();
    await fireEvent.press(actions().getByRole('button', { name: 'Make a book' }));
    expect(mockPush).toHaveBeenCalledWith(`/person/${DAD_ID}/book`);
  });

  it('US-SELF-02: my own page offers only Make a book', async () => {
    mockProfile.current = dad({ id: SELF_ID, isSelf: true, isGhost: false, label: null });
    await render(<PersonScreen />);
    expect(actions().getAllByRole('button').map((b) => b.props.testID)).toEqual(['make-book']);
  });
});

describe('Settings is one tap from the page, and nothing administrative is on it', () => {
  it('US-MANAGE-06: for everyone who can open the page, the owner or a helper', async () => {
    for (const role of ['owner', 'manager'] as const) {
      mockPush.mockClear();
      mockProfile.current = dad({ role });
      const page = await render(<PersonScreen />);
      await page.unmount();
      const bar = await render(mockHeader.current.headerRight!());
      await fireEvent.press(screen.getByRole('button', { name: "Settings for Dad's page" }));
      expect(screen.getByTestId('person-settings')).toHaveTextContent('Settings');
      expect(mockPush).toHaveBeenCalledWith(SETTINGS);
      await bar.unmount();
    }
  });

  it('US-SELF-02: my own page says "your page"', async () => {
    mockProfile.current = dad({ isSelf: true, isGhost: false, label: null });
    const page = await render(<PersonScreen />);
    await page.unmount();
    await render(mockHeader.current.headerRight!());
    expect(screen.getByRole('button', { name: 'Settings for your page' })).toBeOnTheScreen();
  });

  it('US-AUD-04: no Settings while loading, or on a page that cannot be opened', async () => {
    mockProfile.current = undefined as unknown as ProfileDetail;
    mockState.current = { isPending: true, error: null };
    const page = await render(<PersonScreen />);
    expect(mockHeader.current).toHaveProperty('headerRight', undefined);
    mockState.current = { isPending: false, error: new Error("This isn't available.") };
    await page.rerender(<PersonScreen />);
    expect(screen.getByText("We can't open this")).toBeOnTheScreen();
    expect(mockHeader.current).toHaveProperty('headerRight', undefined);
  });

  it('US-MANAGE-06: nothing comes after the stories', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    expect(screen.getAllByText(/./).at(-1)).toHaveTextContent('Fishing at the lake');
    expect(screen.queryByTestId('access-email')).toBeNull();
    expect(screen.queryByTestId('give-profile')).toBeNull();
    expect(screen.queryByLabelText('What you call them')).toBeNull();
    expect(screen.queryByTestId('mark-remembered')).toBeNull();
  });
});

describe('US-CLAIM-06: one line says what the owner is waiting for', () => {
  const at = '2026-12-10T00:00:00Z';
  const offer = (kind: 'claim' | 'owner') => ({ id: 'o1', email: 'walter@example.com', kind, keepSender: true, expiresAt: at });
  const no = (kind: 'claim' | 'owner' | 'manager', who: string) => ({ kind, who, decidedAt: at });
  const notice = async (over: Partial<ProfileDetail>) => {
    mockProfile.current = dad(over);
    await render(<PersonScreen />);
    return screen.queryByTestId('page-notice');
  };

  it.each<[string, Partial<ProfileDetail>, string]>([
    ['US-CLAIM-06 offered to them', { pendingOffer: offer('claim') }, 'Offered to Dad. Waiting for an answer.'],
    ['US-CLAIM-06 offered to someone else', { pendingOffer: offer('owner') }, 'You asked someone to look after Dad. Waiting for an answer.'],
    ['US-CLAIM-06 they said no', { lastOfferAnswer: no('claim', 'walter@example.com') }, "walter@example.com said they're not Dad."],
    ['US-MANAGE-08 a helper said no', { lastHelperAnswer: no('manager', 'priya@example.com') }, 'priya@example.com said no thanks to helping look after Dad.'],
    [
      'US-MANAGE-08 a helper said no on my own page',
      { isSelf: true, isGhost: false, label: null, lastHelperAnswer: no('manager', 'priya@example.com') },
      'priya@example.com said no thanks to helping look after your page.',
    ],
    [
      'US-CLAIM-06 a waiting offer comes before a refusal',
      { pendingOffer: offer('claim'), lastHelperAnswer: no('manager', 'priya@example.com') },
      'Offered to Dad. Waiting for an answer.',
    ],
    [
      'US-CLAIM-06 a refused hand-over comes before a refused ask',
      { lastOfferAnswer: no('owner', 'sam@example.com'), lastHelperAnswer: no('manager', 'priya@example.com') },
      'sam@example.com said no thanks to looking after Dad.',
    ],
    [
      'US-MEMORIAL-03 on a remembered page only the helper answer is told',
      { isRemembered: true, lastOfferAnswer: no('claim', 'walter@example.com'), lastHelperAnswer: no('manager', 'priya@example.com') },
      'priya@example.com said no thanks to helping look after Dad.',
    ],
  ])('%s', async (_name, over, words) => {
    const line = await notice(over);
    expect(line).toHaveTextContent(words);
    await fireEvent.press(line!);
    expect(mockPush).toHaveBeenCalledWith(SETTINGS);
  });

  it('US-CLAIM-06: nothing when nothing is waiting, and nothing for a helper', async () => {
    expect(await notice({})).toBeNull();
    await screen.unmount();
    expect(await notice({ role: 'manager', lastHelperAnswer: no('manager', 'priya@example.com') })).toBeNull();
  });
});

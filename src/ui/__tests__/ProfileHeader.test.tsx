import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import PersonScreen from '@/app/person/[id]/index';
import { arrive, noteArrival, takeArrival } from '@/ui/arrival';

/**
 * RD-05, TAP-05: a person's page reads like a profile (avatar, name, who looks
 * after them in warm words, a row of actions; no counts).
 * RD-06: ordering and "With you" live behind one control here, and what is
 * applied stays visible once it is closed (FN-R2-03).
 * JOY-R2-04: after a claim, the arrival is said inline on the page, not in an alert.
 */

const DAD_ID = '00000000-0000-4000-8000-000000000002';
const SELF_ID = '00000000-0000-4000-8000-000000000001';

const mockParams: { current: Record<string, string> } = { current: { id: DAD_ID } };
const mockProfile: { current: ProfileDetail } = { current: undefined as unknown as ProfileDetail };
const mockMe = { current: { id: 'acc-alex', selfProfileId: SELF_ID as string | null } };
const mockStories = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn(), setParams: jest.fn() },
  Stack: { Screen: () => null },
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
    useProfile: () => ({ isPending: false, data: mockProfile.current, error: null }),
    useStories: (args: unknown) => {
      mockStories(args);
      return {
        data: { pages: [{ items: [{ id: 's1', title: 'Fishing at the lake' }] }] },
        hasNextPage: false,
        isFetchingNextPage: false,
        fetchNextPage: jest.fn(),
        refetch: jest.fn(),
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

  it('puts the actions in one row under the header, above the stories', async () => {
    mockProfile.current = dad();
    await render(<PersonScreen />);
    const actions = screen.getByTestId('profile-actions');
    expect(within(actions).getByRole('button', { name: 'Write a story about Dad' })).toBeTruthy();
    expect(within(actions).getByRole('button', { name: 'Write down a story Dad told' })).toBeTruthy();
    expect(within(actions).getByTestId('make-book')).toBeTruthy();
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

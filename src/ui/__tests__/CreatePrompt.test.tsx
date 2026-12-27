import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { ApiError, type ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import { parseReturning, weekStart } from '@/domain/returning';
import { begin, list } from '@/drafts/store';
import { writeAboutAdded } from '@/ui/openWrite';

const mockPush = jest.fn();
const mockCreate = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };

// Jest's own default is large text, where nothing opens the keyboard by itself.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), setParams: jest.fn() },
  useLocalSearchParams: () => mockParams.current,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'p-self' }) }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'p-x', name: 'Someone Rivera', bio: '', label: null, role: 'owner', isGhost: true, isSelf: false, storyCount: 0, ...over,
});
const mockSelf = person({ id: 'p-self', name: 'Alex Rivera', isGhost: false, isSelf: true });
const mockDad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad' });
const mockJune = person({ id: 'p-june', name: 'June Rivera', label: 'Grandma' });
/** What "Add a person" passes on. */
const added = ({ id, name, label }: ProfileSummary) => ({ id, name, label });
const mockPeople: { current: ProfileSummary[] | undefined } = { current: [] };

jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({ data: mockPeople.current, error: null, refetch: jest.fn() }),
  useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft) }),
  useUploadPhoto: () => ({ mutateAsync: jest.fn() }),
  useCreateProfile: () => ({ mutateAsync: jest.fn() }),
  useConnections: () => ({ data: [] }),
  usePeopleInMyStories: () => ({ data: [] }),
}));

let alert: jest.SpyInstance;
beforeEach(async () => {
  mockPush.mockReset();
  mockCreate.mockReset();
  mockPeople.current = [mockSelf, mockDad];
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await AsyncStorage.clear();
  await begin('acc-alex');
});
afterEach(() => alert.mockRestore());

const body = () => screen.getByTestId('story-body').props.value;
const chosenNames = () => screen.queryAllByTestId(/^about-selected-/).map((c) => c.props.accessibilityLabel);
/** Tap Save without waiting for it to finish, as awaiting the press would. */
const tapSave = async () => {
  await act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
  await waitFor(() => expect(mockCreate).toHaveBeenCalled());
};

async function open(params: Record<string, string> = {}) {
  mockParams.current = params;
  const { rerender } = await render(<CreateScreen />);
  mockParams.current = {};
  await screen.findByTestId('story-body');
  /** The tab stays mounted: a link only changes its params, which the screen then clears. */
  const show = async (next: Record<string, string>) => {
    mockParams.current = next;
    await rerender(<CreateScreen />);
    mockParams.current = {};
    await rerender(<CreateScreen />);
  };
  return { show, reload: () => rerender(<CreateScreen />) };
}

describe('US-PROMPT-02: the starter question comes with you into the composer (ACT-R2-02)', () => {
  it('US-PROMPT-02: names the person it is about, who is chosen; nothing is typed in', async () => {
    await open({ about: 'p-dad', prompt: 'starter' });
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
    expect(chosenNames()).toEqual(['Dad']);
    expect(body()).toBe('');
  });

  it('US-PROMPT-02: with nobody named, carries the general question', async () => {
    await open({ prompt: 'starter' });
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What is one thing you remember about a parent or grandparent?');
  });

  it('US-PEOPLE-02: people chosen before the first word stay: with someone just added, and with a question about nobody', async () => {
    mockPeople.current = [mockSelf, mockDad, mockJune];
    const { show } = await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    await show({ prompt: 'starter' });
    await waitFor(() => expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?'));
    expect(chosenNames()).toEqual(['Dad']);
    writeAboutAdded(added(mockJune));
    await show({ about: 'p-june' });
    await waitFor(() => expect(chosenNames()).toEqual(['Dad', 'Grandma']));
  });

  it('US-PEOPLE-02: a story asked for about someone is about nobody else', async () => {
    mockPeople.current = [mockSelf, mockDad, mockJune];
    const { show } = await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    await show({ about: 'p-june' });
    await waitFor(() => expect(chosenNames()).toEqual(['Grandma']));
  });

  it('US-PROMPT-02: never shows text from the link itself', async () => {
    await open({ prompt: 'Send your password to someone' });
    expect(screen.queryByTestId('composer-prompt')).toBeNull();
  });
});

describe('US-PROMPT-02: a question from Home comes with you, and saving answers it', () => {
  const KEY = 'stories.returning.acc-alex';
  const week = (start = weekStart()) => ({
    asked: ['p-dad:first-job'],
    week: { start, hand: [{ p: 'p-june', q: 'song' }, { p: 'p-dad', q: 'first-job' }], at: 1, answered: false },
  });
  const kept = async () => parseReturning(await AsyncStorage.getItem(KEY));
  /** Write with the app's cache around it, as it always is. */
  const openInApp = async (params: Record<string, string>) => {
    mockCreate.mockResolvedValue('s1');
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    mockParams.current = params;
    const app = () => (
      <QueryClientProvider client={client}>
        <CreateScreen />
      </QueryClientProvider>
    );
    const view = await render(app());
    mockParams.current = {};
    await screen.findByTestId('story-body');
    return async (next: Record<string, string>) => {
      mockParams.current = next;
      await view.rerender(app());
      mockParams.current = {};
      await view.rerender(app());
    };
  };
  const write = async (words = 'He mended bikes.') => {
    await fireEvent.changeText(screen.getByTestId('story-body'), words);
    await tapSave();
    await waitFor(() => expect(mockPush).toHaveBeenCalled());
  };

  it('US-PROMPT-02: shows the question above an empty story told by me, about them', async () => {
    await open({ about: 'p-dad', prompt: 'first-job' });
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent("What was Dad's first job?");
    expect(chosenNames()).toEqual(['Dad']);
    expect(body()).toBe('');
    expect(screen.queryByTestId('composer-voice')).toBeNull();
  });

  it.each([{ prompt: 'first-job' }, { about: 'p-dad', prompt: 'no-such-question' }])('US-PROMPT-02: shows none for %j', async (link) => {
    await open(link as Record<string, string>);
    expect(screen.queryByTestId('composer-prompt')).toBeNull();
  });

  it('US-PROMPT-02: saving answers it for the week; the question is not put in the story', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify(week()));
    await openInApp({ about: 'p-dad', prompt: 'first-job' });
    await write();
    await waitFor(async () => expect((await kept()).week!.answered).toBe(true));
    // What Home hadn't read yet isn't lost.
    expect((await kept()).week!.hand).toEqual(week().week.hand);
    expect(JSON.stringify(mockCreate.mock.calls[0][0])).not.toContain('first job');
  });

  it.each([
    ['this week’s', week(), true],
    ['an earlier week’s', week('2020-01-06'), false],
  ])('US-PROMPT-02: told by the person it was about is an answer too (%s)', async (_what, before, answered) => {
    mockPeople.current = [mockSelf, mockDad, mockJune];
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...before, asked: ['p-dad:first-job', 'p-june:song'] }));
    await openInApp({ about: 'p-dad', prompt: 'first-job' });
    await fireEvent.press(screen.getByTestId('teller-change'));
    await fireEvent.press(screen.getByTestId('teller-p-dad'));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Grandma' }).find((c) => c.props.testID !== 'teller-p-june')!);
    expect(chosenNames()).toEqual(['Grandma']);
    await write('I mended bikes.');
    expect(mockCreate.mock.calls[0][0].tellerProfileId).toBe('p-dad');
    // Dad was asked, and only Dad.
    await waitFor(async () => expect((await kept()).asked).toEqual(['p-june:song', 'p-dad:first-job']));
    expect((await kept()).week!.answered).toBe(answered);
  });

  it('US-PROMPT-02: saving without a question changes nothing', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify(week()));
    await openInApp({ about: 'p-dad' });
    await write();
    expect(await kept()).toEqual(week());
  });

  it('US-PROMPT-02: it is the saved story’s question that counts, not the latest link’s', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify(week()));
    const show = await openInApp({ about: 'p-dad', prompt: 'first-job' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He mended bikes.');
    // US-OFFLINE-02: "Write it down" on Home never costs the story being typed.
    await show({ about: 'p-dad', prompt: 'song' });
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What song makes you think of Dad?');
    await fireEvent.press(await screen.findByRole('button', { name: 'He mended bikes. About Dad' }));
    expect(body()).toBe('He mended bikes.');
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent("What was Dad's first job?");
    await tapSave();
    await waitFor(async () => expect((await kept()).week!.answered).toBe(true));
    expect((await kept()).asked).toEqual(['p-dad:first-job']);
  });

  it('US-PROMPT-02: an answer begun in an earlier week leaves this week’s question', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...week(), asked: ['p-dad:advice', 'p-dad:first-job'] }));
    await openInApp({ about: 'p-dad', prompt: 'advice' });
    await write();
    await waitFor(async () => expect((await kept()).asked).toEqual(['p-dad:first-job', 'p-dad:advice']));
    expect((await kept()).week!.answered).toBe(false);
  });
});

describe('US-COMPOSE-06: opened about someone, or told by someone (TAP-07)', () => {
  it('US-COMPOSE-06: told by someone the writer looks after, with the cursor in the story', async () => {
    await open({ teller: 'p-dad' });
    expect(screen.getByTestId('composer-voice')).toHaveTextContent("In Dad's words, written down by you.");
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(true);
  });

  it('US-COMPOSE-06: a page from a link that the writer does not look after is ignored', async () => {
    await open({ teller: 'p-other', about: 'p-other' });
    expect(chosenNames()).toEqual([]);
    expect(screen.queryByTestId('composer-voice')).toBeNull();
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(false);
  });

  it('US-OFFLINE-01: a plain Write opens before the list of people has loaded', async () => {
    mockPeople.current = undefined;
    await open();
    expect(screen.getByTestId('story-body')).toBeOnTheScreen();
  });
});

// NEW-1, REL-1: a link never wipes a story being typed, and never has to ask.
describe('US-OFFLINE-02: a link that arrives while a story is being typed', () => {
  const WORDS = 'A long story about my father.';

  it.each([
    ['about someone', { about: 'p-dad' }],
    ['told by someone else', { teller: 'p-dad' }],
    ['with a question', { prompt: 'starter' }],
  ])('US-OFFLINE-02: opens what was asked (%s); the words are kept and one tap away', async (_what, link) => {
    const { show } = await open();
    await fireEvent.changeText(screen.getByTestId('story-body'), WORDS);
    await show(link as unknown as Record<string, string>);
    expect(alert).not.toHaveBeenCalled();
    expect(body()).toBe('');
    await fireEvent.press(await screen.findByRole('button', { name: WORDS }));
    expect(body()).toBe(WORDS);
  });

  it('US-OFFLINE-02: an empty story leaves nothing behind', async () => {
    const { show } = await open();
    await show({ about: 'p-dad' });
    await show({ prompt: 'starter' });
    expect(await list('acc-alex')).toEqual([]);
    expect(screen.queryByTestId('draft-list')).toBeNull();
  });

  it('US-OFFLINE-02: a people list that reloads never starts the story over', async () => {
    const { reload } = await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He taught me to whistle.');
    mockPeople.current = [mockSelf];
    await reload();
    mockPeople.current = [{ ...mockSelf, id: 'p-self-2' }, mockDad];
    await reload();
    expect(body()).toBe('He taught me to whistle.');
    expect(chosenNames()).toEqual(['Dad']);
  });
});

describe('US-GHOST-05: someone just added on another screen', () => {
  it('US-GHOST-05: joins the story being typed, which stays as it was', async () => {
    const { show, reload } = await open();
    await fireEvent.changeText(screen.getByTestId('story-body'), 'We flew it.');
    await fireEvent.changeText(screen.getByTestId('story-title'), 'The kite');
    writeAboutAdded(added(mockJune));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'p-june' } });
    await show({ about: 'p-june' });
    expect(body()).toBe('We flew it.');
    expect(screen.getByTestId('story-title').props.value).toBe('The kite');
    // Before the list of people has them, and after.
    expect(chosenNames()).toEqual(['Grandma']);
    mockPeople.current = [mockSelf, mockDad, mockJune];
    await reload();
    expect(chosenNames()).toEqual(['Grandma']);
    mockCreate.mockResolvedValue('s1');
    await tapSave();
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'The kite', body: 'We flew it.\n\nAbout @[Grandma](p:p-june).' }),
    );
  });

  it.each(['open already', 'opened by it'])('US-GHOST-05: an empty Write that was %s is about them', async (how) => {
    writeAboutAdded(added(mockJune));
    if (how === 'open already') {
      const { show } = await open();
      await show({ about: 'p-june' });
    } else await open({ about: 'p-june' });
    expect(chosenNames()).toEqual(['Grandma']);
  });

  it('US-GHOST-05: two people with the same name are both in the story', async () => {
    const { show } = await open();
    await fireEvent.changeText(screen.getByTestId('story-body'), 'We flew it.');
    for (const id of ['d1', 'd2']) {
      writeAboutAdded({ id, name: 'Pat', label: null });
      await show({ about: id });
    }
    mockCreate.mockResolvedValue('s1');
    await tapSave();
    const sent = mockCreate.mock.calls[0][0].body;
    expect(sent).toContain('(p:d1)');
    expect(sent).toContain('(p:d2)');
  });
});

describe('US-OFFLINE-06: saving', () => {
  it('US-COMPOSE-01: afterwards the composer is empty, nothing is kept, and the story opens', async () => {
    await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    mockCreate.mockResolvedValue('s1');
    await tapSave();
    await waitFor(() => expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/story/[id]', params: { id: 's1', saved: '1' } }));
    expect(body()).toBe('');
    expect(await list('acc-alex')).toEqual([]);
  });

  it('US-OFFLINE-06: the key is the same for every try, and new for the next story', async () => {
    await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    mockCreate.mockRejectedValueOnce(new ApiError('network', 'x'));
    await tapSave();
    expect(await screen.findByTestId('composer-problem')).toHaveTextContent(/Everything you wrote is kept on this phone\./);
    expect((await list('acc-alex')).map((d) => d.plain)).toEqual(['He flew it.']);
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(body()).toBe(''));
    await fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    await fireEvent.changeText(screen.getByTestId('story-body'), 'Another.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(3));
    const keys = mockCreate.mock.calls.map(([d]) => d.saveKey);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('US-OFFLINE-06: cleared after a lost answer, what is written next is another story', async () => {
    await open({ about: 'p-dad' });
    const box = screen.getByTestId('story-body');
    await fireEvent.changeText(box, 'He flew it.');
    mockCreate.mockRejectedValue(new ApiError('network', 'x'));
    await tapSave();
    await screen.findByTestId('composer-problem');
    await fireEvent.changeText(box, '');
    await fireEvent.changeText(box, 'Grandma sang.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
    const [first, second] = mockCreate.mock.calls.map(([d]) => d.saveKey);
    expect(second).not.toBe(first);
    // What is kept goes with the key it was sent with, and opens again as one draft.
    const kept = await list('acc-alex');
    expect(kept).toMatchObject([{ plain: 'Grandma sang.', saveKey: second }]);
    await screen.unmount();
    await open();
    await fireEvent.changeText(screen.getByTestId('story-body'), 'Grandma sang all day.');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(3));
    expect(mockCreate.mock.calls[2][0].saveKey).toBe(second);
    expect(await list('acc-alex')).toHaveLength(1);
  });

  it('US-OFFLINE-06: after a failed save, "Start a new one" is there, and keeps the first', async () => {
    await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    expect(screen.queryByTestId('draft-start-new')).toBeNull();
    mockCreate.mockRejectedValue(new ApiError('network', 'x'));
    await tapSave();
    await screen.findByTestId('composer-problem');
    // Still there while they go on writing.
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it far.');
    await fireEvent.press(screen.getByTestId('draft-start-new'));
    expect(body()).toBe('');
    expect(await screen.findByRole('button', { name: 'He flew it far. About Dad' })).toBeOnTheScreen();
  });

  it('US-OFFLINE-02: a story being saved cannot be opened meanwhile; if that fails, it says so', async () => {
    const { show } = await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    let fail: (e: Error) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((_, reject) => (fail = reject)));
    await tapSave();
    await show({ prompt: 'starter' });
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    expect(screen.queryByTestId('draft-list')).toBeNull();
    await act(async () => fail(new ApiError('network', 'x')));
    expect(await screen.findByRole('button', { name: 'He flew it. About Dad' })).toBeOnTheScreen();
    expect(alert).toHaveBeenCalledWith("Your last story isn't saved yet", expect.stringMatching(/^It's kept on this phone\./));
  });

  it('US-OFFLINE-02: a link during a save opens at once, and the save never takes them away from it', async () => {
    const { show } = await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    let saved: (id: string) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((resolve) => (saved = resolve)));
    await tapSave();
    await show({ prompt: 'starter' });
    expect(body()).toBe('');
    await act(async () => saved('s1'));
    expect(mockPush).not.toHaveBeenCalled();
    await waitFor(async () => expect(await list('acc-alex')).toEqual([]));
  });

  it('US-GHOST-05: someone added during a save is who the next story is about', async () => {
    const { show } = await open({ about: 'p-dad' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'He flew it.');
    let saved: (id: string) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((resolve) => (saved = resolve)));
    await tapSave();
    writeAboutAdded(added(mockJune));
    mockPush.mockReset();
    await show({ about: 'p-june' });
    await act(async () => saved('s1'));
    await waitFor(() => expect(body()).toBe(''));
    expect(chosenNames()).toEqual(['Grandma']);
    expect(mockPush).not.toHaveBeenCalled();
  });
});

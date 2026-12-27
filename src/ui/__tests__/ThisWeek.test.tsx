import AsyncStorage from '@react-native-async-storage/async-storage';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AccessibilityInfo, Alert, Share, StyleSheet, type AlertButton } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type LiveStory, type ProfileSummary, type StoriesApi } from '@/api/contract';
import { useSetHomeQuiet, useSetRemembered } from '@/api/hooks';
import { parseReturning, weekStart } from '@/domain/returning';
import { ThisWeek } from '@/ui/ThisWeek';

/** Home's card with the real hooks over a server we control: what shows depends on how they behave together. */

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockScale = { current: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => ({ width: 375, height: 812, scale: 3, fontScale: mockScale.current }),
}));
// Tell hooks in the same turn, so their updates land inside act().
notifyManager.setScheduler(queueMicrotask);

const KEY = 'stories.returning.acc-alex';
const now = new Date();
const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'x', name: 'Someone', bio: '', label: null, role: 'owner', isGhost: true, isSelf: false, storyCount: 0, ...over,
});
const self = person({ id: 'me', name: 'Alex Rivera', isSelf: true, isGhost: false });
const dad = person({ id: 'dad', name: 'Walter Rivera', label: 'Dad' });
const june = person({ id: 'june', name: 'June Rivera', label: 'Grandma', storyCount: 3 });

const inPerson = (p: ProfileSummary, isTeller = false) => ({
  id: p.id, displayName: p.label ?? p.name, isTeller, isSelf: p.isSelf, canOpen: true,
});
const older = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's-bike',
  isDeleted: false,
  title: 'No more training wheels',
  body: '@[Dad](p:dad) ran behind my bike.',
  occurred: { from: { year: 1998, month: now.getMonth() + 1 } },
  tellerProfileId: 'me',
  createdAt: '2026-01-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: true,
  writerIsTeller: true,
  versionCount: 1,
  lastEditedAt: '2026-01-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: true,
  currentVersionId: 'v1',
  people: [inPerson(self, true), inPerson(dad)],
  access: 'coowner',
  canShare: true,
  canChange: true,
  canPurge: false,
  ...over,
});

let people: ProfileSummary[];
const api = {
  me: jest.fn(async () => ({ id: 'acc-alex', displayName: 'Alex Rivera', selfProfileId: 'me', email: 'alex@example.com' })),
  listProfiles: jest.fn(async () => people),
  homeQuiet: jest.fn(async (): Promise<string[]> => []),
  storyFromThisMonth: jest.fn(async (_today: string): Promise<LiveStory | null> => null),
  dontBringBack: jest.fn(async (_id: string) => {}),
  setHomeQuiet: jest.fn(async (_id: string, _quiet: boolean) => {}),
  setRemembered: jest.fn(async () => {}),
};
let client: QueryClient;
let alert: jest.SpyInstance;
let share: jest.SpyInstance;
beforeEach(async () => {
  people = [self, dad, june];
  mockScale.current = 1;
  mockPush.mockReset();
  api.homeQuiet.mockReset().mockResolvedValue([]);
  api.storyFromThisMonth.mockReset().mockResolvedValue(null);
  api.dontBringBack.mockReset().mockResolvedValue(undefined);
  api.setHomeQuiet.mockReset().mockResolvedValue(undefined);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction', activityType: undefined });
  await AsyncStorage.clear();
});
afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

/** What a page's own Settings can do while Home stays mounted behind it. */
const settings: { current: { setQuiet: ReturnType<typeof useSetHomeQuiet>; setRemembered: ReturnType<typeof useSetRemembered> } | null } = { current: null };
function Settings() {
  const setQuiet = useSetHomeQuiet();
  const setRemembered = useSetRemembered();
  useEffect(() => {
    settings.current = { setQuiet, setRemembered };
  });
  return null;
}
const app = (busy = false) => (
  <ApiProvider value={{ api: api as unknown as StoriesApi, auth: {} as AuthApi }}>
    <QueryClientProvider client={client}>
      <ThisWeek quietWhenBusy={busy} />
      <Settings />
    </QueryClientProvider>
  </ApiProvider>
);
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));
async function show({ busy = false } = {}) {
  client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const view = await render(app(busy));
  await settle();
  return view;
}
const question = () => within(screen.getByTestId('week-question')).getByRole('header');
const kept = async () => parseReturning(await AsyncStorage.getItem(KEY));
/** Every word on screen. */
const words = () => JSON.stringify(screen.toJSON());

describe('US-PROMPT-01: a question for this week', () => {
  it('US-PROMPT-01: one question, naming one person; no number, nothing about what wasn’t done', async () => {
    await show();
    expect(screen.getByText('A question for this week')).toBeOnTheScreen();
    expect(question()).toHaveTextContent('What is the funniest thing that ever happened to Dad?');
    const shown = screen.getAllByText(/./).map((n) => n.props.children).join(' ');
    expect(shown).not.toMatch(/\d/);
    expect(shown).not.toMatch(/streak|missed|waiting|still|yet|today|don't forget/i);
    expect(screen.queryByTestId('home-next-step')).toBeNull();
  });

  it('US-PROMPT-01: it is the same after Home opens again, and the week and question are kept in one write', async () => {
    const set = jest.mocked(AsyncStorage.setItem);
    set.mockClear();
    const view = await show();
    expect(set).toHaveBeenCalledTimes(1);
    expect(await kept()).toMatchObject({ week: { start: weekStart(), at: 0, answered: false }, asked: ['dad:funniest'] });
    await view.unmount();
    await show();
    expect(question()).toHaveTextContent('What is the funniest thing that ever happened to Dad?');
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('US-PROMPT-02: "Write it down" opens Write about them, with the question', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Write it down' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'dad', prompt: 'funniest' } });
  });

  it('US-PROMPT-02: once answered, the quiet way to write takes its place; not when something else is above the feed', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ asked: [], week: { start: weekStart(), hand: [{ p: 'dad', q: 'song' }], at: 0, answered: true } }));
    const view = await show();
    expect(screen.queryByTestId('week-question')).toBeNull();
    expect(screen.getByRole('button', { name: 'Write a story about Dad' })).toBeOnTheScreen();
    await view.rerender(app(true));
    expect(screen.toJSON()).toBeNull();
  });

  it('US-PROMPT-01: the question shows beside one other thing', async () => {
    await show({ busy: true });
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
  });

  it('US-PROMPT-04: goes round four and back, and VoiceOver goes to the new one', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
    await show();
    const seen: string[] = [];
    const text = () => within(question()).getByText(/\?$/).props.children as string;
    expect(focus).not.toHaveBeenCalled();
    for (let i = 0; i < 4; i++) {
      seen.push(text());
      await fireEvent.press(screen.getByRole('button', { name: 'Another question' }));
      await settle();
      expect(focus).toHaveBeenCalledTimes(i + 1);
    }
    expect(focus).toHaveBeenLastCalledWith(expect.anything(), 'focus');
    expect(new Set(seen).size).toBe(4);
    expect(seen.join()).toMatch(/Grandma/);
    expect(text()).toBe(seen[0]);
  });
});

describe('US-PROMPT-03: ask this question', () => {
  const press = async (name: string) => {
    await fireEvent.press(screen.getByRole('button', { name }));
    await settle();
  };

  it('US-PROMPT-03: asks who, in the card, and sends the words for them; nothing else changes', async () => {
    await show();
    await press('Ask this question');
    expect(screen.getByText('Who are you asking?')).toBeOnTheScreen();
    expect(screen.queryByTestId('week-question-write')).toBeNull();
    expect(alert).not.toHaveBeenCalled();
    expect(screen.getByTestId('week-question-ask-them')).toHaveTextContent('Dad');
    await press('Ask Dad');
    expect(share).toHaveBeenCalledWith({
      message: "I have a question for you. What is the funniest thing that ever happened to you? I'd love to write down your answer.",
    });
    expect(screen.getByTestId('week-question-write')).toBeOnTheScreen();
    expect((await kept()).week!.answered).toBe(false);
  });

  it('US-PROMPT-03: or the words for someone else; no link either way', async () => {
    await show();
    await press('Ask this question');
    await press('Ask someone else about Dad');
    expect(share).toHaveBeenCalledWith({
      message:
        "I've been thinking about Dad. What is the funniest thing that ever happened to Dad? I'd love to write down what you remember.",
    });
    expect(share.mock.calls[0][0].message).not.toMatch(/:\/\/|Stories/);
  });

  it('US-PROMPT-05: Cancel brings the buttons back and sends nothing', async () => {
    await show();
    await press('Ask this question');
    await press('Cancel');
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByTestId('week-question-another')).toBeOnTheScreen();
  });

  it('US-PROMPT-05: someone remembered is asked about, and never offered as the one to ask', async () => {
    people = [self, { ...dad, isRemembered: true, passedYear: 1999 }];
    await show();
    await press('Ask this question');
    expect(screen.queryByText('Who are you asking?')).toBeNull();
    expect(share).toHaveBeenCalledWith({ message: expect.stringMatching(/^I've been thinking about Dad\./) });
  });

  it('US-PROMPT-05: marked as remembered while the choice is open: no longer offered as the one to ask', async () => {
    await show();
    await press('Ask this question');
    expect(screen.getByRole('button', { name: 'Ask Dad' })).toBeOnTheScreen();
    people = [self, { ...dad, isRemembered: true, passedYear: 1999 }, june];
    await act(() => client.invalidateQueries({ queryKey: ['profiles'] }));
    await settle();
    expect(question()).toHaveTextContent(/Dad/);
    expect(screen.queryByText('Who are you asking?')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ask Dad' })).toBeNull();
    await press('Ask this question');
    expect(share).toHaveBeenCalledWith({ message: expect.stringMatching(/^I've been thinking about Dad\./) });
  });

  it('US-PROMPT-05: an open choice is about that question only, not the next one', async () => {
    people = [self, dad, { ...june, isRemembered: true, passedYear: 1999 }, person({ id: 'lou', name: 'Lou' })];
    await show();
    await press('Ask this question');
    for (const quiet of [['dad'], ['dad', 'june']]) {
      await act(async () => void client.setQueryData(['home-quiet'], quiet));
      await settle();
      expect(question()).not.toHaveTextContent(/Dad/);
      expect(screen.queryByText('Who are you asking?')).toBeNull();
      expect(screen.getByRole('button', { name: 'Ask this question' })).toBeOnTheScreen();
    }
  });

  it('US-PROMPT-03: says so when sharing can’t open', async () => {
    share.mockRejectedValue(new Error('x'));
    await show();
    await press('Ask this question');
    await press('Ask Dad');
    expect(screen.getByText("Couldn't open sharing. Try again.")).toBeOnTheScreen();
  });
});

describe('US-RESURF-01: a story from this month', () => {
  beforeEach(() => api.storyFromThisMonth.mockResolvedValue(older()));
  const alertButtons = () => alert.mock.calls[alert.mock.calls.length - 1][2] as AlertButton[];
  const choose = async (text: string) => {
    await fireEvent.press(screen.getByRole('button', { name: /^Not this one: / }));
    await act(async () => alertButtons().find((b) => b.text === text)!.onPress!());
    await settle();
  };

  it('US-RESURF-01: comes before the question: when, what, who told it, and its first words', async () => {
    await show({ busy: true });
    const card = within(screen.getByTestId('older-story'));
    expect(card.getByText('This month in 1998')).toBeOnTheScreen();
    expect(card.getByRole('header')).toHaveTextContent('No more training wheels');
    expect(card.getByText('Told by you · about Dad')).toBeOnTheScreen();
    expect(words()).toMatch(/ran behind my bike/);
    expect(screen.queryByTestId('week-question')).toBeNull();
    // This phone's date.
    expect(api.storyFromThisMonth).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
    // The question wasn't on screen, so it wasn't asked.
    expect((await kept()).asked).toEqual([]);
    expect((await kept()).month).toMatchObject({ storyId: 's-bike', done: false });
  });

  it('US-RESURF-01: an untitled story isn’t said twice; who wrote it down is (US-HOME-07)', async () => {
    api.storyFromThisMonth.mockResolvedValue(
      older({ title: '', people: [inPerson(dad, true), inPerson(june)], tellerProfileId: 'dad', writerIsTeller: false, createdByMe: false, createdByName: 'Sam' }),
    );
    await show();
    expect(screen.getByRole('header')).toHaveTextContent('Dad ran behind my bike.');
    expect(screen.getAllByText(/ran behind/)).toHaveLength(1);
    expect(screen.getByText('Told by Dad, written down by Sam · about Grandma')).toBeOnTheScreen();
  });

  it('US-RESURF-03: "Read it" opens it, and the question takes its place until next month', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Read it: No more training wheels' }));
    await settle();
    expect(mockPush).toHaveBeenCalledWith('/story/s-bike');
    expect(screen.queryByTestId('older-story')).toBeNull();
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
    expect((await kept()).month!.done).toBe(true);
    await screen.unmount();
    api.storyFromThisMonth.mockClear();
    await show();
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
    expect(api.storyFromThisMonth).not.toHaveBeenCalled();
  });

  it('US-RESURF-04: "Not this one" offers the story or the person, and says who sees it', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: /^Not this one: / }));
    expect(alert.mock.calls[0].slice(0, 2)).toEqual([
      'Put this story away?',
      "Home won't bring it up again. It stays everywhere else, and only you see this change.",
    ]);
    expect(alertButtons().map((b) => b.text)).toEqual(['Not this story', 'Nothing about Dad', 'Cancel']);
    expect(api.dontBringBack).not.toHaveBeenCalled();
  });

  it.each([
    ['someone remembered first', [inPerson(self, true), inPerson(dad), inPerson(june)], 'Grandma'],
    ['then someone it is about', [inPerson(dad, true), inPerson({ ...dad, id: 'lou', label: 'Lou' })], 'Lou'],
    ['then its teller', [inPerson(dad, true), inPerson(self)], 'Dad'],
    ['nobody when I look after none of them', [inPerson(person({ id: 'z', name: 'Zed' }), true), inPerson(self)], null],
  ])('US-RESURF-04: names %s', async (_what, inIt, name) => {
    people = [self, dad, { ...june, isRemembered: true }, person({ id: 'lou', name: 'Lou Rivera', label: 'Lou' })];
    api.storyFromThisMonth.mockResolvedValue(older({ people: inIt }));
    await show();
    await fireEvent.press(screen.getByRole('button', { name: /^Not this one: / }));
    expect(alertButtons().map((b) => b.text)).toEqual(['Not this story', ...(name ? [`Nothing about ${name}`] : []), 'Cancel']);
  });

  it('US-RESURF-04: "Not this story" puts it away, and no second one ever shows', async () => {
    await show();
    api.storyFromThisMonth.mockResolvedValue(older({ id: 's-two', title: 'The second story' }));
    const seen: string[] = [];
    const stop = client.getQueryCache().subscribe(() => seen.push(words()));
    await choose('Not this story');
    stop();
    expect(api.dontBringBack).toHaveBeenCalledWith('s-bike');
    expect(seen.join()).not.toContain('The second story');
    expect(screen.queryByTestId('older-story')).toBeNull();
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
  });

  it('US-RESURF-04: "Nothing about Dad": no question names him either, even before the list reloads', async () => {
    people = [self, dad];
    await show();
    // The list takes its time to come back.
    api.homeQuiet.mockImplementation(() => new Promise(() => {}));
    await choose('Nothing about Dad');
    expect(api.setHomeQuiet).toHaveBeenCalledWith('dad', true);
    expect(words() ?? '').not.toMatch(/Dad/);
  });

  describe('US-RESURF-04: someone in it is made quiet from their own page', () => {
    const reloads = {
      'is still running': () => new Promise<never>(() => {}),
      fails: () => Promise.reject(new ApiError('network', 'x')),
    };
    it.each(Object.keys(reloads) as (keyof typeof reloads)[])('US-RESURF-04: it goes at once, when the reload %s', async (how) => {
      await show();
      expect(screen.getByText('Told by you · about Dad')).toBeOnTheScreen();
      api.storyFromThisMonth.mockImplementation(reloads[how]);
      api.homeQuiet.mockResolvedValue(['dad']);
      await act(() => settings.current!.setQuiet.mutateAsync({ profileId: 'dad', quiet: true }));
      await settle();
      expect(screen.queryByTestId('older-story')).toBeNull();
      expect(words() ?? '').not.toMatch(/Dad/);
      // Nothing that may have to give way to another older story; without one, the question.
      if (how === 'fails') expect(question()).toHaveTextContent(/Grandma/);
      else expect(screen.toJSON()).toBeNull();
    });

    it.each(Object.keys(reloads) as (keyof typeof reloads)[])('US-RESURF-04: or marked as having died, when each reload %s: nothing names them', async (how) => {
      await show();
      api.storyFromThisMonth.mockImplementation(reloads[how]);
      api.homeQuiet.mockImplementation(reloads[how]);
      await act(async () => void settings.current!.setRemembered.mutate({ profileId: 'dad', remembered: true }));
      await settle();
      expect(words() ?? '').not.toMatch(/Dad/);
    });
  });

  it('US-RESURF-04: when that can’t be saved the card stays and says so', async () => {
    api.dontBringBack.mockRejectedValue(new ApiError('network', 'x'));
    await show();
    await choose('Not this story');
    expect(screen.getByText("Couldn't save that. Try again.")).toBeOnTheScreen();
    expect(screen.getByTestId('older-story')).toBeOnTheScreen();
    expect((await kept()).month!.done).toBe(false);
  });

  it('US-RESURF-01: after 7 days on show it gives way', async () => {
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const firstShown = new Date(now.getTime() - 8 * 86_400_000).toISOString();
    await AsyncStorage.setItem(KEY, JSON.stringify({ asked: [], month: { key: month, storyId: 's-bike', firstShown, done: false } }));
    await show();
    expect(screen.queryByTestId('older-story')).toBeNull();
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
  });
});

describe('US-RESURF-04, US-OFFLINE-01: nothing appears that may have to go', () => {
  it.each(['listProfiles', 'homeQuiet', 'storyFromThisMonth'] as const)('US-PROMPT-01: nothing at all until %s has answered', async (slow) => {
    let answer: (v: never) => void = () => {};
    api[slow].mockImplementationOnce(() => new Promise((resolve) => (answer = resolve as typeof answer)) as never);
    await show();
    expect(screen.toJSON()).toBeNull();
    await act(async () => answer((slow === 'listProfiles' ? people : slow === 'homeQuiet' ? [] : null) as never));
    await settle();
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
  });

  it('US-RESURF-04: nobody is named when the quiet list can’t be had', async () => {
    api.homeQuiet.mockRejectedValue(new ApiError('network', 'x'));
    await show();
    expect(screen.toJSON()).toBeNull();
  });

  it('US-RESURF-04: nor when it can’t be had again', async () => {
    await show();
    expect(screen.getByTestId('week-question')).toBeOnTheScreen();
    api.homeQuiet.mockRejectedValue(new ApiError('network', 'x'));
    await act(() => client.invalidateQueries({ queryKey: ['home-quiet'] }));
    await settle();
    expect(screen.toJSON()).toBeNull();
  });

  it('US-RESURF-01: without an older story’s answer there is still a question', async () => {
    api.storyFromThisMonth.mockRejectedValue(new ApiError('network', 'x'));
    await show();
    await waitFor(() => expect(screen.getByTestId('week-question')).toBeOnTheScreen());
    expect(screen.queryByText(/x|Couldn't/)).toBeNull();
  });

  it('US-RESURF-04: never asks about someone Home is quiet about, nor suggests them', async () => {
    api.homeQuiet.mockResolvedValue(['dad']);
    await show();
    for (let i = 0; i < 4; i++) {
      expect(words()).not.toMatch(/Dad/);
      await fireEvent.press(screen.getByRole('button', { name: 'Another question' }));
      await settle();
    }
    await screen.unmount();
    api.homeQuiet.mockResolvedValue(['dad', 'june']);
    await show();
    expect(screen.toJSON()).toBeNull();
  });
});

describe('US-A11Y-01: at the largest text sizes', () => {
  it('US-A11Y-01: the buttons go one under another', async () => {
    mockScale.current = 2;
    await show();
    const row = screen.getByTestId('week-question-ask').parent!;
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('column');
    // And one under another, not one in the middle.
    for (const id of ['week-question-ask', 'week-question-another']) {
      const { style } = screen.getByTestId(id).props;
      expect(StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false }) : style).alignItems).toBe('flex-start');
    }
  });
});

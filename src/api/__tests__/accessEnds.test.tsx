import { notifyManager, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type ApiErrorKind, type AuthApi, type StoriesApi } from '@/api/contract';
import {
  keys,
  useMemories,
  usePeopleInMyStories,
  useProfile,
  useSearchStoriesPage,
  useStories,
  useStory,
  useStoryFromThisMonth,
  useStoryHistory,
  useStoryInvites,
} from '@/api/hooks';
import { makeQueryClient } from '@/app/_layout';

// US-AUD-04, owner decision 2026-12-26: when access to a story ends, its card
// leaves the lists already on the phone, as soon as the app learns of it. The
// app's own query client and hooks, over a server we control.

notifyManager.setScheduler(queueMicrotask);

jest.mock('expo-router', () => ({
  router: {},
  Stack: Object.assign(() => null, { Screen: () => null, Protected: () => null }),
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  ThemeProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/api/default', () => ({ defaultApis: {} }));
jest.mock('@/auth/SessionProvider', () => ({}));

const s = (id: string) => ({ id, isDeleted: false, title: id });
/** Two pages, so a card further down goes too. */
const page = async (cursor?: unknown) => (cursor ? { items: [s('gone'), s('c')], nextCursor: null } : { items: [s('a'), s('b')], nextCursor: { id: 'b' } });
const api = {
  getStory: jest.fn(),
  storyHistory: jest.fn(),
  storyInvites: jest.fn(),
  getProfile: jest.fn(),
  listStories: jest.fn(),
  searchStoriesPage: jest.fn(),
  storyFromThisMonth: jest.fn(),
  peopleInMyStories: jest.fn(),
  listMemories: jest.fn(),
};

let client: ReturnType<typeof makeQueryClient>;
beforeEach(() => {
  jest.useFakeTimers();
  Object.values(api).forEach((m) => m.mockReset());
  api.getStory.mockImplementation(async (id: string) => s(id));
  api.storyHistory.mockResolvedValue([]);
  api.storyInvites.mockResolvedValue({ open: [], joined: [] });
  api.getProfile.mockResolvedValue({ id: 'dad' });
  api.listStories.mockImplementation(({ cursor }) => page(cursor));
  api.searchStoriesPage.mockImplementation((_q, cursor) => page(cursor));
  api.storyFromThisMonth.mockResolvedValue(s('gone'));
  api.peopleInMyStories.mockResolvedValue([{ names: ['Ray'], storyId: 'gone', toldBy: 'Sam' }, { names: ['Priya'], storyId: 'a', toldBy: 'Sam' }]);
  api.listMemories.mockResolvedValue([s('gone'), s('m2')]);
  client = makeQueryClient();
});
// Never the real timers: a list let go of while it loads starts one that would keep jest running.
afterEach(() => client.clear());

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)));

const cards = (q: { data?: { pages: { items: { id: string }[] }[] } }) => q.data?.pages.flatMap((p) => p.items.map((i) => i.id));

/** Home, a person's page, Search, Home's older story, the people in my stories and a story's memories. */
async function lists() {
  const { result } = await renderHook(
    () => {
      const home = useStories({ sort: 'created', direction: 'desc' });
      const person = useStories({ profileId: 'dad', sort: 'occurred', direction: 'asc' });
      const search = useSearchStoriesPage('kite');
      const older = useStoryFromThisMonth('2026-12-26', true);
      const people = usePeopleInMyStories();
      const memories = useMemories('root');
      useStory('gone');
      const history = useStoryHistory('gone');
      const invites = useStoryInvites('gone');
      useProfile('dad');
      const shown = {
        home: cards(home),
        person: cards(person),
        search: cards(search),
        older: older.data && older.data.id,
        people: people.data?.map((p) => p.storyId),
        memories: memories.data?.map((m) => m.id),
      };
      return { shown, parts: [history, invites].map((q) => q.data), more: () => Promise.all([home, person, search].map((q) => q.fetchNextPage())) };
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ApiProvider value={{ api: api as unknown as StoriesApi, auth: {} as AuthApi }}>
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        </ApiProvider>
      ),
    },
  );
  await settle();
  await act(async () => void (await result.current.more()));
  await settle();
  return Object.assign(() => result.current.shown, { parts: () => result.current.parts });
}
const ALL = ['a', 'b', 'gone', 'c'];
const WITH = { home: ALL, person: ALL, search: ALL, older: 'gone', people: ['gone', 'a'], memories: ['gone', 'm2'] };
const LEFT = ['a', 'b', 'c'];
const WITHOUT = { home: LEFT, person: LEFT, search: LEFT, older: null, people: ['a'], memories: ['m2'] };

const refuse = (kind: ApiErrorKind) => new ApiError(kind, 'x');
/** From now on no list ever answers: what goes, goes at once and without a reload. */
const listsHang = () =>
  [api.listStories, api.searchStoriesPage, api.storyFromThisMonth, api.peopleInMyStories, api.listMemories].forEach((m) => m.mockReset().mockReturnValue(new Promise(() => {})));
const reload = async (queryKey: readonly unknown[]) => {
  await act(async () => void client.invalidateQueries({ queryKey, exact: true }));
  await settle();
};

describe('US-AUD-04: access to a story ends', () => {
  it.each(['not_found', 'forbidden'] as const)('US-AUD-04: %s takes its card out of every list at once', async (kind) => {
    const shown = await lists();
    expect(shown()).toEqual(WITH);
    client.setQueryData(keys.book('dad'), [s('gone'), s('a')]);
    listsHang();
    api.getStory.mockRejectedValue(refuse(kind));
    await reload(keys.story('gone'));
    expect(client.getQueryData(keys.book('dad'))).toEqual([s('a')]);
    expect(shown()).toEqual(WITHOUT);
    // And the lists are asked for again, for whatever else ended with it.
    expect(api.listStories).toHaveBeenCalled();
    expect(api.searchStoriesPage).toHaveBeenCalled();
  });

  it('US-AUD-04: learned from its History, the story is asked about, and its card goes', async () => {
    const shown = await lists();
    listsHang();
    api.getStory.mockRejectedValue(refuse('not_found'));
    api.storyHistory.mockRejectedValue(refuse('not_found'));
    await reload(keys.history('gone'));
    expect(shown()).toEqual(WITHOUT);
  });

  it('US-AUD-04: its old versions and links go with it at once, and are asked for again only once', async () => {
    const shown = await lists();
    expect(shown.parts()).toEqual([[], { open: [], joined: [] }]);
    // No answer yet: what was on screen goes without one.
    let refuseHistory: () => void = () => {};
    api.storyHistory.mockReset().mockReturnValue(new Promise((_, reject) => (refuseHistory = () => reject(refuse('not_found')))));
    api.storyInvites.mockReset().mockReturnValue(new Promise(() => {}));
    api.getStory.mockReset().mockRejectedValue(refuse('not_found'));
    await reload(keys.story('gone'));
    expect(shown.parts()).toEqual([undefined, undefined]);
    // Refused too, it doesn't set the story asking again, and so on without end.
    refuseHistory();
    await act(async () => void (await jest.advanceTimersByTimeAsync(10_000)));
    expect(api.getStory).toHaveBeenCalledTimes(1);
    expect(api.storyHistory).toHaveBeenCalledTimes(1);
  });

  it('US-AUD-04: refused only its links, a story that can still be read keeps its card', async () => {
    const shown = await lists();
    api.storyInvites.mockRejectedValue(refuse('forbidden'));
    const asked = api.getStory.mock.calls.length;
    await reload([...keys.story('gone'), 'invites']);
    expect(shown()).toEqual(WITH);
    expect(api.getStory.mock.calls.length).toBe(asked + 1);
  });

  it('US-OFFLINE-01: a lost signal takes nothing away', async () => {
    const shown = await lists();
    listsHang();
    api.getStory.mockRejectedValue(refuse('network'));
    await reload(keys.story('gone'));
    await act(async () => void (await jest.advanceTimersByTimeAsync(10_000)));
    expect(shown()).toEqual(WITH);
    expect(api.listStories).not.toHaveBeenCalled();
  });

  it('US-AUD-04: when a page can no longer be opened, the lists are asked for again, once', async () => {
    const shown = await lists();
    api.getProfile.mockRejectedValue(refuse('not_found'));
    api.listStories.mockReset().mockResolvedValue({ items: [s('a')], nextCursor: null });
    await reload(keys.profile('dad'));
    expect(shown()).toMatchObject({ home: ['a'], person: ['a'] });
    expect(api.listStories).toHaveBeenCalledTimes(2);
  });
});

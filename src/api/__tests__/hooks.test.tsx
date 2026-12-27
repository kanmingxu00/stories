import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import type { AuthApi, MyRequest, StoriesApi, Waiting } from '@/api/contract';
import {
  useCancelPurge,
  useCreateProfile,
  useCreateStory,
  useDeleteStory,
  useDismissStoryNotice,
  useEditStory,
  useGrantManager,
  usePeopleInMyStories,
  useProfiles,
  usePurgeStory,
  useRefreshWhenApproved,
  useRevokeManager,
  useSearchStoriesPage,
  useSetFace,
  useSetRemembered,
  useShareStory,
  useStories,
  useStory,
  useUpdateProfile,
} from '@/api/hooks';

// US-EXPORT-03: a story deleted, edited or renamed never lingers in a book that is already open.
// Tell hooks in the same turn, so their updates land inside act().
notifyManager.setScheduler(queueMicrotask);
const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

function setup(over: Partial<Record<keyof StoriesApi, jest.Mock>> = {}) {
  // gcTime Infinity: no garbage-collection timers left running after the test.
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  clients.push(client);
  const api = {
    deleteStory: jest.fn(async () => undefined),
    editStory: jest.fn(async () => undefined),
    updateProfile: jest.fn(async () => undefined),
    grantManager: jest.fn(async () => undefined),
    revokeManager: jest.fn(async () => undefined),
    shareStory: jest.fn(async () => undefined),
    ...over,
  } as unknown as StoriesApi;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api, auth: {} as AuthApi }}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  // The key the book screen uses.
  client.setQueryData(['book', 'walter'], []);
  client.setQueryData(['book', 'june'], []);
  client.setQueryData(['story', 's1'], {});
  const invalidated = (id: string) => client.getQueryState(['book', id])?.isInvalidated;
  const storyInvalidated = () => client.getQueryState(['story', 's1'])?.isInvalidated;
  return { wrapper, invalidated, storyInvalidated, client, api };
}

describe('book cache', () => {
  it('is invalidated when a story is deleted', async () => {
    const { wrapper, invalidated } = setup();
    const { result } = await renderHook(() => useDeleteStory(), { wrapper });
    await act(() => result.current.mutateAsync('s1'));
    expect(invalidated('walter')).toBe(true);
    expect(invalidated('june')).toBe(true);
  });

  it('is invalidated when a story is edited', async () => {
    const { wrapper, invalidated } = setup();
    const { result } = await renderHook(() => useEditStory(), { wrapper });
    await act(() => result.current.mutateAsync({ id: 's1', draft: {} as never }));
    expect(invalidated('walter')).toBe(true);
  });

  it('is invalidated when a person is renamed', async () => {
    const { wrapper, invalidated } = setup();
    const { result } = await renderHook(() => useUpdateProfile(), { wrapper });
    await act(() => result.current.mutateAsync({ id: 'walter', name: 'Walt Rivera', bio: '' }));
    expect(invalidated('walter')).toBe(true);
  });
});

// merge/C3: a memory's changes also refresh the original's Memories list (['story', root, 'memories']).
describe('memory changes', () => {
  it.each([
    ['deleted', (h: { del: ReturnType<typeof useDeleteStory> }) => h.del.mutateAsync('m1')],
    ['edited', (h: { edit: ReturnType<typeof useEditStory> }) => h.edit.mutateAsync({ id: 'm1', draft: {} as never })],
  ] as const)('invalidate the original story when a memory is %s', async (_what, run) => {
    const { wrapper, client } = setup();
    client.setQueryData(['story', 'm1'], { id: 'm1', isMemory: true, replyTo: 'root' });
    client.setQueryData(['story', 'root', 'memories'], []);
    const { result } = await renderHook(() => ({ del: useDeleteStory(), edit: useEditStory() }), { wrapper });
    await act(() => (run as (h: typeof result.current) => Promise<unknown>)(result.current));
    expect(client.getQueryState(['story', 'root', 'memories'])?.isInvalidated).toBe(true);
  });
});

// FN-R2-07: a story says who else looks after the people in it, so adding or
// removing a manager refreshes open stories too.
describe('story cache after a change of manager', () => {
  it('is invalidated when a manager is added', async () => {
    const { wrapper, storyInvalidated } = setup();
    const { result } = await renderHook(() => useGrantManager(), { wrapper });
    await act(() => result.current.mutateAsync({ profileId: 'walter', email: 'sam@example.com' }));
    expect(storyInvalidated()).toBe(true);
  });

  it('is invalidated when a manager is removed', async () => {
    const { wrapper, storyInvalidated } = setup();
    const { result } = await renderHook(() => useRevokeManager(), { wrapper });
    await act(() => result.current.mutateAsync({ profileId: 'walter', accountId: 'acc-sam' }));
    expect(storyInvalidated()).toBe(true);
  });
});

// FN-R4-05 (US-MEMORY-02): sharing a story again can bring a reader's memory
// back under it, so sharing refreshes the story, its Memories list and the lists.
describe('sharing a story', () => {
  it('US-MEMORY-02: invalidates the story, its memories and the story lists', async () => {
    const { wrapper, client, storyInvalidated } = setup();
    client.setQueryData(['story', 's1', 'memories'], []);
    client.setQueryData(['stories'], { pages: [], pageParams: [] });
    client.setQueryData(['audience', 's1'], []);
    const { result } = await renderHook(() => useShareStory(), { wrapper });
    await act(() => result.current.mutateAsync({ storyId: 's1', email: 'sam@example.com' }));
    expect(storyInvalidated()).toBe(true);
    expect(client.getQueryState(['story', 's1', 'memories'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['stories'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['audience', 's1'])?.isInvalidated).toBe(true);
  });
});

// REL-6 (US-OFFLINE-01): on a weak connection a save is done when the server
// says so; the lists reload behind it.
describe('what a save waits for', () => {
  const never = () => new Promise<never>(() => {});
  const newest = { sort: 'created', direction: 'desc' } as const;
  const page = { items: [], nextCursor: null };
  /** Loads the first time, then never answers again. */
  const once = (value: unknown) => jest.fn(never).mockImplementationOnce(async () => value as never) as unknown as jest.Mock;

  it.each([
    ['a new story', {}],
    ['a memory', { replyTo: 's1' }],
  ])('US-OFFLINE-01: %s is saved without waiting for the lists', async (_what, over) => {
    const listStories = once(page);
    const { wrapper, client } = setup({ createStory: jest.fn(async () => 'new'), listStories, listProfiles: once([]), getStory: once({ id: 's1' }) });
    client.removeQueries({ queryKey: ['story', 's1'] });
    const { result } = await renderHook(
      () => ({ create: useCreateStory(), stories: useStories(newest), people: useProfiles(), story: useStory('s1') }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.stories.isSuccess && result.current.people.isSuccess && result.current.story.isSuccess).toBe(true));
    let id: string | undefined;
    await act(async () => {
      id = await result.current.create.mutateAsync(over as never);
    });
    expect(id).toBe('new');
    // They are reloading all the same.
    expect(listStories).toHaveBeenCalledTimes(2);
  });

  it('US-OFFLINE-01: an edit waits for that story only, asked for once', async () => {
    let answer: (s: unknown) => void = () => {};
    const getStory = jest
      .fn(() => new Promise((resolve) => (answer = resolve)))
      .mockImplementationOnce(async () => ({ id: 's1', title: 'Old' }));
    const { wrapper, client } = setup({ listStories: once(page), getStory: getStory as unknown as jest.Mock });
    client.removeQueries({ queryKey: ['story', 's1'] });
    const { result } = await renderHook(() => ({ edit: useEditStory(), stories: useStories(newest), story: useStory('s1') }), { wrapper });
    await waitFor(() => expect(result.current.stories.isSuccess && result.current.story.isSuccess).toBe(true));
    const done = jest.fn();
    await act(async () => {
      void result.current.edit.mutateAsync({ id: 's1', draft: {} as never }).then(done);
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(done).not.toHaveBeenCalled();
    await act(async () => {
      answer({ id: 's1', title: 'New' });
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(done).toHaveBeenCalled();
    expect(client.getQueryData(['story', 's1'])).toEqual({ id: 's1', title: 'New' });
    expect(getStory).toHaveBeenCalledTimes(2);
  });

  it('US-GHOST-01: adding a person still waits, so Write can name them', async () => {
    const listProfiles = jest.fn(async () => [{ id: 'dad' }]).mockImplementationOnce(async () => []);
    const { wrapper, client } = setup({ createProfile: jest.fn(async () => 'dad'), listProfiles: listProfiles as unknown as jest.Mock });
    const { result } = await renderHook(() => ({ create: useCreateProfile(), people: useProfiles() }), { wrapper });
    await waitFor(() => expect(result.current.people.isSuccess).toBe(true));
    await act(() => result.current.create.mutateAsync({ name: 'Dad' }));
    expect(client.getQueryData(['profiles'])).toEqual([{ id: 'dad' }]);
  });
});

describe('a permanent delete that waits 30 days', () => {
  const stale = (client: QueryClient, key: string[]) => client.getQueryState(key)?.isInvalidated;

  it('US-DELETE-09: refreshes the story and what is waiting when it has a date', async () => {
    const { wrapper, client } = setup({ purgeStory: jest.fn(async () => ({ erasesAt: '2027-01-24T00:00:00Z' })) });
    client.setQueryData(['waiting'], {});
    const { result } = await renderHook(() => usePurgeStory(), { wrapper });
    let answer: unknown;
    await act(async () => {
      answer = await result.current.mutateAsync('s1');
    });
    expect(answer).toEqual({ erasesAt: '2027-01-24T00:00:00Z' });
    expect(stale(client, ['story', 's1'])).toBe(true);
    expect(stale(client, ['waiting'])).toBe(true);
  });

  it('US-DELETE-09: marking someone as remembered may stop one, so what is waiting is asked for again', async () => {
    const { wrapper, storyInvalidated, client } = setup({ setRemembered: jest.fn(async () => undefined) });
    client.setQueryData(['waiting'], { offers: [], requests: [], myRequests: [], goingStories: [] });
    const { result } = await renderHook(() => useSetRemembered(), { wrapper });
    await act(() => result.current.mutateAsync({ profileId: 'walter', remembered: true, year: 2020 }));
    expect(storyInvalidated()).toBe(true);
    expect(client.getQueryState(['waiting'])?.isInvalidated).toBe(true);
  });

  it('US-DELETE-03: a story that is gone is not asked for again', async () => {
    const { wrapper, client, invalidated } = setup({ purgeStory: jest.fn(async () => ({ erasesAt: null })) });
    const { result } = await renderHook(() => usePurgeStory(), { wrapper });
    await act(() => result.current.mutateAsync('s1'));
    expect(stale(client, ['story', 's1'])).toBe(false);
    expect(invalidated('walter')).toBe(true);
  });

  it('US-DELETE-09: stopping it, and putting the notice away, refresh what they change', async () => {
    const { wrapper, client, api } = setup({ cancelPurge: jest.fn(async () => undefined), dismissStoryNotice: jest.fn(async () => undefined) });
    client.setQueryData(['waiting'], {});
    const { result } = await renderHook(() => ({ cancel: useCancelPurge(), dismiss: useDismissStoryNotice() }), { wrapper });
    await act(() => result.current.dismiss.mutateAsync('s1'));
    expect(stale(client, ['waiting'])).toBe(true);
    expect(stale(client, ['story', 's1'])).toBe(false);
    await act(() => result.current.cancel.mutateAsync('s1'));
    expect(stale(client, ['story', 's1'])).toBe(true);
    expect(api.cancelPurge).toHaveBeenCalledWith('s1');
    expect(api.dismissStoryNotice).toHaveBeenCalledWith('s1');
  });
});

describe('US-SEARCH-01 search a page at a time', () => {
  it('US-SEARCH-01: asks for the next page with the cursor, and nothing under two letters', async () => {
    const searchStoriesPage = jest
      .fn()
      .mockResolvedValueOnce({ items: [{ id: 'a' }], nextCursor: { k: 'x', id: 'a' } })
      .mockResolvedValueOnce({ items: [{ id: 'b' }], nextCursor: null });
    const { wrapper } = setup({ searchStoriesPage });
    const { result, rerender } = await renderHook(({ q }: { q: string }) => useSearchStoriesPage(q), { wrapper, initialProps: { q: 'l' } });
    expect(searchStoriesPage).not.toHaveBeenCalled();
    await rerender({ q: ' lake ' });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(() => result.current.fetchNextPage());
    expect(searchStoriesPage.mock.calls).toEqual([
      ['lake', null],
      ['lake', { k: 'x', id: 'a' }],
    ]);
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });

  it('US-PEOPLE-02: people in my stories are asked for again when a story changes', async () => {
    const peopleInMyStories = jest.fn(async () => []);
    const { wrapper } = setup({ peopleInMyStories: peopleInMyStories as unknown as jest.Mock });
    const { result } = await renderHook(() => ({ people: usePeopleInMyStories(), del: useDeleteStory() }), { wrapper });
    await waitFor(() => expect(result.current.people.isSuccess).toBe(true));
    await act(() => result.current.del.mutateAsync('s1'));
    expect(peopleInMyStories).toHaveBeenCalledTimes(2);
  });
});

// REL-12 (US-MANAGE-08): someone said yes, so a page and its stories open up.
describe('a request of mine that was approved', () => {
  const waiting = (status: MyRequest['status'], id = 'r1'): Waiting => ({
    offers: [],
    requests: [],
    myRequests: [{ id, kind: 'manage', profileId: 'dad', profileName: 'Dad', status, createdAt: '2026-12-01T00:00:00Z' }],
  });

  it('US-MANAGE-08: refreshes everything once when it goes from pending to approved', async () => {
    const { wrapper, client, storyInvalidated } = setup();
    client.setQueryData(['profiles'], []);
    client.setQueryData(['me'], {});
    client.setQueryData(['waiting'], waiting('pending'));
    await renderHook(() => useRefreshWhenApproved(true), { wrapper });
    const spy = jest.spyOn(client, 'invalidateQueries');
    await act(async () => void client.setQueryData(['waiting'], waiting('approved')));
    await waitFor(() => expect(client.getQueryState(['profiles'])?.isInvalidated).toBe(true));
    expect(client.getQueryState(['me'])?.isInvalidated).toBe(true);
    expect(storyInvalidated()).toBe(true);
    const calls = spy.mock.calls.length;
    await act(async () => void client.setQueryData(['waiting'], { ...waiting('approved') }));
    expect(spy.mock.calls.length).toBe(calls);
  });

  it('US-MANAGE-08: does nothing for one already approved, or declined', async () => {
    const { wrapper, client } = setup();
    client.setQueryData(['profiles'], []);
    client.setQueryData(['waiting'], waiting('approved'));
    await renderHook(() => useRefreshWhenApproved(true), { wrapper });
    await act(async () => void client.setQueryData(['waiting'], waiting('pending', 'r2')));
    await act(async () => void client.setQueryData(['waiting'], waiting('declined', 'r2')));
    expect(client.getQueryState(['profiles'])?.isInvalidated).toBe(false);
  });
});

describe('US-SELF-04: a photo on a page', () => {
  it('US-SELF-04: setting or removing it refreshes the page, the lists and stories that show it', async () => {
    const setFace = jest.fn(async () => undefined);
    const { wrapper, client, storyInvalidated } = setup({ setFace });
    client.setQueryData(['profile', 'walter'], {});
    client.setQueryData(['profiles'], []);
    const { result } = await renderHook(() => useSetFace(), { wrapper });
    await act(async () => void (await result.current.mutateAsync({ profileId: 'walter', photoId: null })));
    expect(setFace).toHaveBeenCalledWith('walter', null);
    expect(client.getQueryState(['profile', 'walter'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['profiles'])?.isInvalidated).toBe(true);
    expect(storyInvalidated()).toBe(true);
  });
});

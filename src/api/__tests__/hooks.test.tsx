import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import type { AuthApi, StoriesApi } from '@/api/contract';
import {
  useDeleteStory,
  useEditStory,
  useGrantManager,
  useRevokeManager,
  useShareStory,
  useUpdateProfile,
} from '@/api/hooks';

// US-EXPORT-03: a story deleted, edited or renamed never lingers in a book that is already open.
const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

function setup() {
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
  return { wrapper, invalidated, storyInvalidated, client };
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

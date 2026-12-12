import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import type { AuthApi, StoriesApi } from '@/api/contract';
import { useDeleteStory, useEditStory, useUpdateProfile } from '@/api/hooks';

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
  } as unknown as StoriesApi;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api, auth: {} as AuthApi }}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  // The key the book screen uses.
  client.setQueryData(['book', 'walter'], []);
  client.setQueryData(['book', 'june'], []);
  const invalidated = (id: string) => client.getQueryState(['book', id])?.isInvalidated;
  return { wrapper, invalidated };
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

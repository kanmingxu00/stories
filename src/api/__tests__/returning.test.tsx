import type { SupabaseClient } from '@supabase/supabase-js';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import type { AuthApi, StoriesApi } from '@/api/contract';
import { useDontBringBack, useRespondOffer, useSetHomeQuiet, useSetMyName, useSetRemembered } from '@/api/hooks';
import { createSupabaseApi } from '@/api/supabase';

notifyManager.setScheduler(queueMicrotask);

describe('the calls as the server takes them', () => {
  it('US-RESURF-01, US-RESURF-04, US-SELF-03: names and arguments', async () => {
    const rpc = jest.fn((_fn: string, _args: unknown) => {
      const answer = Promise.resolve({ data: 'answer', error: null });
      return Object.assign(answer, { abortSignal: () => answer });
    });
    const api = createSupabaseApi({ schema: () => ({ rpc }) } as unknown as SupabaseClient);
    expect(await api.homeQuiet()).toBe('answer');
    await api.setHomeQuiet('june', true);
    await api.dontBringBack('s1');
    await api.storyFromThisMonth('2026-12-25');
    expect(await api.setMyName('Alexandra')).toBe('answer');
    expect(rpc.mock.calls).toEqual([
      ['home_quiet', {}],
      ['set_home_quiet', { p_profile: 'june', p_quiet: true }],
      ['dont_bring_back', { p_story: 's1' }],
      ['story_from_this_month', { p_today: '2026-12-25' }],
      ['set_my_name', { p_name: 'Alexandra' }],
    ]);
  });
});

const FEED = ['stories', { sort: 'created', direction: 'desc' }];
const MONTH = ['stories', 'this-month', '2026-12-25'];
function setup(api: Partial<Record<keyof StoriesApi, jest.Mock>>) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  client.setQueryData(['home-quiet'], ['june']);
  for (const key of [FEED, MONTH, ['me'], ['profiles'], ['profile', 'me'], ['story', 's1'], ['history', 's1'], ['book', 'me'], ['waiting'], ['connections']])
    client.setQueryData(key, {});
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api: api as unknown as StoriesApi, auth: {} as AuthApi }}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  return { client, wrapper, stale: (key: unknown[]) => client.getQueryState(key)?.isInvalidated };
}

describe('US-RESURF-04: what reloads', () => {
  it('US-RESURF-04: the quiet list has the change, then the card marks itself done, then things reload; never the feed', async () => {
    const { client, wrapper, stale } = setup({ setHomeQuiet: jest.fn(async () => {}) });
    const before = jest.fn(async () => {
      expect(client.getQueryData(['home-quiet'])).toEqual(['june', 'dad']);
      expect(stale(MONTH)).toBe(false);
    });
    const { result } = await renderHook(() => useSetHomeQuiet(before), { wrapper });
    await act(() => result.current.mutateAsync({ profileId: 'dad', quiet: true }));
    expect(before).toHaveBeenCalledTimes(1);
    expect(stale(MONTH)).toBe(true);
    expect(stale(['home-quiet'])).toBe(true);
    expect(stale(FEED)).toBe(false);
  });

  it('US-RESURF-04: taking someone off the list, before it was ever loaded too', async () => {
    const { client, wrapper } = setup({ setHomeQuiet: jest.fn(async () => {}) });
    const { result } = await renderHook(() => useSetHomeQuiet(), { wrapper });
    await act(() => result.current.mutateAsync({ profileId: 'june', quiet: false }));
    expect(client.getQueryData(['home-quiet'])).toEqual([]);
    client.removeQueries({ queryKey: ['home-quiet'] });
    await act(() => result.current.mutateAsync({ profileId: 'june', quiet: true }));
    // One person isn't the whole list.
    expect(client.getQueryData(['home-quiet'])).toBeUndefined();
  });

  it('US-RESURF-04: a story put away reloads only the older story', async () => {
    const { wrapper, stale } = setup({ dontBringBack: jest.fn(async () => {}) });
    const before = jest.fn(async () => expect(stale(MONTH)).toBe(false));
    const { result } = await renderHook(() => useDontBringBack(before), { wrapper });
    await act(() => result.current.mutateAsync('s1'));
    expect(before).toHaveBeenCalledTimes(1);
    expect(stale(MONTH)).toBe(true);
    expect(stale(FEED)).toBe(false);
    expect(stale(['home-quiet'])).toBe(false);
  });

  it.each([
    ['this year', new Date().getFullYear(), true],
    ['last year', new Date().getFullYear() - 1, true],
    ['no year', undefined, true],
    ['long ago', 1999, false],
  ])('US-RESURF-04: someone marked as having died (%s) %s, on the quiet list before it reloads: %s', async (_what, year, quiet) => {
    const { client, wrapper, stale } = setup({ setRemembered: jest.fn(async () => {}) });
    const { result } = await renderHook(() => useSetRemembered(), { wrapper });
    await act(() => result.current.mutateAsync({ profileId: 'dad', remembered: true, year }));
    expect(client.getQueryData(['home-quiet'])).toEqual(quiet ? ['june', 'dad'] : ['june']);
    expect(stale(['home-quiet'])).toBe(true);
    // Taking it back waits for the server: they may have been made quiet by choice.
    await act(() => result.current.mutateAsync({ profileId: 'dad', remembered: false }));
    expect(client.getQueryData(['home-quiet'])).toEqual(quiet ? ['june', 'dad'] : ['june']);
  });

  it('US-RESURF-04: marking someone as remembered, or accepting an offer, asks again who is quiet', async () => {
    const one = setup({ setRemembered: jest.fn(async () => {}) });
    const remembered = await renderHook(() => useSetRemembered(), { wrapper: one.wrapper });
    await act(() => remembered.result.current.mutateAsync({ profileId: 'june', remembered: true }));
    expect(one.stale(['home-quiet'])).toBe(true);
    const two = setup({ respondOffer: jest.fn(async () => {}) });
    const offer = await renderHook(() => useRespondOffer(), { wrapper: two.wrapper });
    await act(() => offer.result.current.mutateAsync({ offerId: 'o1', accept: true }));
    expect(two.stale(['home-quiet'])).toBe(true);
  });
});

describe('US-SELF-03: a new name', () => {
  it('US-SELF-03: shows at once, and everywhere that says it reloads', async () => {
    const me = { id: 'acc-alex', displayName: 'Alexandra' };
    const { client, wrapper, stale } = setup({ setMyName: jest.fn(async () => me) });
    const { result } = await renderHook(() => useSetMyName(), { wrapper });
    await act(() => result.current.mutateAsync('Alexandra'));
    expect(client.getQueryData(['me'])).toEqual(me);
    for (const key of [FEED, MONTH, ['me'], ['profiles'], ['profile', 'me'], ['story', 's1'], ['history', 's1'], ['book', 'me'], ['waiting'], ['connections']])
      expect([key, stale(key)]).toEqual([key, true]);
  });
});

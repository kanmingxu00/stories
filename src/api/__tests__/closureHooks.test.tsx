import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type StoriesApi } from '@/api/contract';
import {
  useCancelAccountClosure,
  useCancelOffer,
  useGrantManager,
  useOfferProfile,
  useRequestAccountClosure,
  useTransferOwnership,
} from '@/api/hooks';
import { toApiError } from '@/api/supabase';

// US-SELF-07 (feature review CL-4, CL-3, CL-2): the close screen's list of
// pages that need a home stays fresh while the person hands pages over.
const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

function setup(overrides: Partial<Record<keyof StoriesApi, jest.Mock>> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } },
  });
  clients.push(client);
  const api = {
    offerProfile: jest.fn(async () => ({})),
    transferOwnership: jest.fn(async () => undefined),
    grantManager: jest.fn(async () => undefined),
    cancelOffer: jest.fn(async () => undefined),
    cancelAccountClosure: jest.fn(async () => undefined),
    requestAccountClosure: jest.fn(async () => ({ closesAfter: '2026-12-27T00:00:00Z' })),
    accountClosure: jest.fn(async () => ({ needsHome: [] })),
    ...overrides,
  } as unknown as StoriesApi;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api, auth: {} as AuthApi }}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  client.setQueryData(['account-closure'], { needsHome: [] });
  const closureInvalidated = () => client.getQueryState(['account-closure'])?.isInvalidated;
  return { wrapper, client, api, closureInvalidated };
}

describe('US-SELF-07 the close screen list after handing a page on', () => {
  it.each([
    ['an offer to look after it', () => useOfferProfile(), { profileId: 'june', email: 'sam@example.com', kind: 'owner', keepMe: false }],
    ['a hand-over to a helper', () => useTransferOwnership(), { profileId: 'june', target: { accountId: 'acc-sam' } }],
    ['asking someone to help', () => useGrantManager(), { profileId: 'june', email: 'sam@example.com' }],
    ['cancelling an offer', () => useCancelOffer(), { offerId: 'o1', profileId: 'june' }],
  ])('is refreshed after %s', async (_what, hook, args) => {
    const { wrapper, closureInvalidated } = setup();
    const { result } = await renderHook(hook as () => { mutateAsync: (a: unknown) => Promise<unknown> }, { wrapper });
    await act(() => result.current.mutateAsync(args));
    expect(closureInvalidated()).toBe(true);
  });

  it('is fetched again when closing is refused, so the page that needs a home is named', async () => {
    const refused = new ApiError('invalid', 'Some pages still need a home before your account can close.');
    const { wrapper, closureInvalidated } = setup({ requestAccountClosure: jest.fn(async () => Promise.reject(refused)) });
    const { result } = await renderHook(() => useRequestAccountClosure(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(false).catch(() => undefined);
    });
    // The close screen watches this list, so marking it stale fetches it again.
    expect(closureInvalidated()).toBe(true);
  });

  it('passes the choice to erase your own page when the account closes', async () => {
    const { wrapper, api } = setup();
    const { result } = await renderHook(() => useRequestAccountClosure(), { wrapper });
    await act(() => result.current.mutateAsync(true));
    expect(api.requestAccountClosure).toHaveBeenCalledWith(true);
  });

  it('keeping the account refreshes what is waiting and the pages, not just me', async () => {
    const { wrapper, client } = setup();
    client.setQueryData(['waiting'], { offers: [], requests: [] });
    client.setQueryData(['profiles'], []);
    const { result } = await renderHook(() => useCancelAccountClosure(), { wrapper });
    await act(() => result.current.mutateAsync());
    expect(client.getQueryState(['waiting'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['profiles'])?.isInvalidated).toBe(true);
  });
});

describe('CL-2 the closing refusal is recognisable', () => {
  it('maps the server hint to its own kind, keeping the sentence', () => {
    const e = toApiError({ code: '42501', hint: 'account_closing', message: 'Your account is set to close. Keep it to carry on.' });
    expect(e.kind).toBe('closing');
    expect(e.message).toBe('Your account is set to close. Keep it to carry on.');
  });

  it('leaves other refusals as they were', () => {
    expect(toApiError({ code: '42501', message: 'Only the owner can add managers.' }).kind).toBe('forbidden');
  });
});

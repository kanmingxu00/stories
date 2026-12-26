import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { parseReturning, type ReturningState } from '@/domain/returning';

/**
 * What Home's card has shown, on this phone, for one account
 * (src/domain/returning.ts has the rules). Page and question ids only: no
 * names and no words. Home and saving a story share it.
 */

type Storage = typeof import('@react-native-async-storage/async-storage').default;
/** Loaded on first use, like the drafts, so tests don't need the native module. */
const storage = async (): Promise<Storage> => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const m = require('@react-native-async-storage/async-storage') as { default?: Storage };
  return m.default ?? (m as Storage);
};
const storageKey = (accountId: string) => `stories.returning.${accountId}`;

const record = (accountId: string) => ({
  queryKey: ['returning', accountId] as const,
  // What can't be read starts over: a question may come round again, which harms nobody.
  queryFn: async (): Promise<ReturningState> => parseReturning(await (await storage()).getItem(storageKey(accountId)).catch(() => null)),
  staleTime: Infinity,
  gcTime: Infinity,
  // Nothing to do with the network.
  networkMode: 'always' as const,
  retry: false,
});

/** One write at a time, so the last one kept is the newest. */
let writes: Promise<unknown> = Promise.resolve();

/** Changes the record. Reads it first: Write can be open before Home has, and writing over it unread would lose it. */
export async function changeReturning(client: QueryClient, accountId: string, change: (now: ReturningState) => ReturningState): Promise<void> {
  const { queryKey } = record(accountId);
  try {
    const before = await client.ensureQueryData(record(accountId));
    // Whatever changed it while it was being read counts.
    const now = client.getQueryData<ReturningState>(queryKey) ?? before;
    const next = change(now);
    if (next === now) return;
    client.setQueryData(queryKey, next);
    writes = writes.then(async () => (await storage()).setItem(storageKey(accountId), JSON.stringify(next))).catch(() => undefined);
    await writes;
  } catch {
    // Not worth a word: see above.
  }
}

/** The record (undefined until read) and a way to change it. */
export function useReturning(accountId: string) {
  const client = useQueryClient();
  const { data } = useQuery(record(accountId));
  const change = useCallback((fn: (now: ReturningState) => ReturningState) => changeReturning(client, accountId, fn), [client, accountId]);
  return { state: data, change };
}

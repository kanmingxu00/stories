import { QueryClientContext, type QueryKey } from '@tanstack/react-query';
import { useContext } from 'react';

/**
 * For pulling down: asks again for these, and resolves once what is on screen
 * has its answer. Add `keys.photo()` on any screen with photos or faces, so one
 * that didn't load tries again. Without a client (a screen rendered over faked
 * data in a test) there is nothing to refresh.
 */
export function useRefresh(): (...queryKeys: QueryKey[]) => Promise<unknown> {
  const client = useContext(QueryClientContext);
  return (...queryKeys) => Promise.all(queryKeys.map((queryKey) => client?.invalidateQueries({ queryKey })));
}

import { createContext, useContext, type ReactNode } from 'react';

import type { AuthApi, StoriesApi } from './contract';

type Apis = { api: StoriesApi; auth: AuthApi };

const ApiContext = createContext<Apis | null>(null);

/** Injects the backend. The app passes Supabase; tests pass fakes. */
export function ApiProvider({ value, children }: { value: Apis; children: ReactNode }) {
  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
}

export function useApis(): Apis {
  const value = useContext(ApiContext);
  if (!value) throw new Error('useApis must be used inside ApiProvider');
  return value;
}

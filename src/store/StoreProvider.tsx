import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Ctx, Result } from '@/domain/commands';
import { buildDemoState, DEMO_ACCOUNTS, SCHEMA_VERSION } from '@/domain/seed';
import type { Account, AccountId, State } from '@/domain/types';

/**
 * Local-only store for the demo slice. Everything lives on the device; there
 * is no network. Commands from src/domain do all validation and permission
 * checks, standing in for the future server functions.
 */

const STORAGE_KEY = 'stories.local.v1';

type Persisted = { state: State; accountId: AccountId };

type StoreValue = {
  ready: boolean;
  state: State;
  accountId: AccountId;
  account: Account;
  run: <T>(command: (state: State, ctx: Ctx, actor: AccountId) => Result<T>) => Result<T>;
  switchAccount: (id: AccountId) => void;
  resetDemo: () => void;
};

const StoreContext = createContext<StoreValue | null>(null);

const ctx: Ctx = {
  now: () => new Date().toISOString(),
  newId: (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
};

function fresh(): Persisted {
  return { state: buildDemoState(), accountId: DEMO_ACCOUNTS.alex };
}

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: Persisted }) {
  const [data, setData] = useState<Persisted>(initial ?? fresh);
  const [ready, setReady] = useState(Boolean(initial));
  // Commands read the latest state synchronously so back-to-back calls compose.
  const dataRef = useRef(data);
  useLayoutEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    if (initial) return;
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as Persisted;
        if (parsed.state?.schemaVersion === SCHEMA_VERSION) setData(parsed);
      })
      .catch(() => {
        // Corrupt or unreadable storage falls back to the demo data.
      })
      .finally(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, [initial]);

  useEffect(() => {
    if (!ready || initial) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [data, ready, initial]);

  const run = useCallback(<T,>(command: (state: State, ctx: Ctx, actor: AccountId) => Result<T>) => {
    const current = dataRef.current;
    const result = command(current.state, ctx, current.accountId);
    if (result.ok) {
      const next = { ...current, state: result.state };
      dataRef.current = next;
      setData(next);
    }
    return result;
  }, []);

  const switchAccount = useCallback((accountId: AccountId) => {
    setData((d) => ({ ...d, accountId }));
  }, []);

  const resetDemo = useCallback(() => setData(fresh()), []);

  const value = useMemo<StoreValue>(() => {
    const account = data.state.accounts.find((a) => a.id === data.accountId) ?? data.state.accounts[0];
    return { ready, state: data.state, accountId: account.id, account, run, switchAccount, resetDemo };
  }, [data, ready, run, switchAccount, resetDemo]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}

import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { useApis } from '@/api/ApiProvider';
import type { Me } from '@/api/contract';
import { useMe } from '@/api/hooks';

/**
 * Sign-in state. `status` drives routing:
 *   loading -> splash, signedOut -> sign-in, needsOnboarding -> name entry, ready -> app,
 *   error -> couldn't load the account (offline); retry,
 *   closing -> the account is set to close: only "Keep my account" or sign out.
 */
type Session =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'signedOut' }
  | { status: 'needsOnboarding'; userId: string }
  | { status: 'ready'; userId: string; me: Me }
  | { status: 'closing'; userId: string; me: Me };

const SessionContext = createContext<Session>({ status: 'loading' });

export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useApis();
  const client = useQueryClient();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    auth.currentUserId().then((id) => active && setUserId(id));
    const unsubscribe = auth.onChange((id) => {
      setUserId((prev) => {
        // A different (or no) user: drop everything cached for the previous one.
        if (prev !== id) client.clear();
        return id;
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, client]);

  const me = useMe(Boolean(userId));

  let session: Session;
  if (userId === undefined || (userId && me.isPending)) session = { status: 'loading' };
  else if (!userId) session = { status: 'signedOut' };
  // Only when the account never loaded: a failed background refresh (no signal on
  // coming back to the app) keeps what is on screen, drafts included (CL-1).
  else if (me.isError && me.data === undefined)
    session = { status: 'error', message: me.error.message, retry: () => void me.refetch() };
  else if (!me.data) session = { status: 'needsOnboarding', userId };
  else if (me.data.closesAfter) session = { status: 'closing', userId, me: me.data };
  else session = { status: 'ready', userId, me: me.data };

  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  return useContext(SessionContext);
}

/** For screens inside the signed-in app. */
export function useMeOrThrow(): Me {
  const session = useSession();
  if (session.status !== 'ready') throw new Error('useMeOrThrow used outside the signed-in app');
  return session.me;
}

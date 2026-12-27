import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { useApis } from '@/api/ApiProvider';
import type { Me } from '@/api/contract';
import { keys, useMe, useRefreshWhenApproved } from '@/api/hooks';
import { begin, closing, nobody, sweep } from '@/drafts/store';
import { forgetTraces } from '@/lib/diskTraces';

import { forgetPendingInvite } from './pendingInvite';

/**
 * Sign-in state. `status` drives routing:
 *   loading -> splash, signedOut -> sign-in, needsOnboarding -> name entry, ready -> app,
 *   error -> couldn't reach the server for the session or the account; retry
 *            (someone with no signal is never shown sign-in, REL-5),
 *   closing -> the account is set to close: only "Keep my account" or sign out.
 */
type Session =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void; retrying: boolean }
  | { status: 'signedOut' }
  | { status: 'needsOnboarding'; userId: string }
  | { status: 'ready'; userId: string; me: Me }
  | { status: 'closing'; userId: string; me: Me };

/** How long the app stays on its opening screen before it says it can't reach the server. */
const PATIENCE_MS = 5_000;
const OFFLINE = "Can't reach the server. Check your connection.";

const SessionContext = createContext<Session>({ status: 'loading' });

export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useApis();
  const client = useQueryClient();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  /** Set while nobody can say who is signed in: the session is here but couldn't be refreshed. */
  const [unreachable, setUnreachable] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  /** The account request: how long it has taken, and whether it is being tried again by hand. */
  const [accountWait, setAccountWait] = useState<'patient' | 'late' | 'again'>('patient');
  const [accountTries, setAccountTries] = useState(0);
  /** Whose unfinished stories are ready to open. */
  const [draftsFor, setDraftsFor] = useState<string | null>(null);
  const known = useRef<string | null | undefined>(undefined);
  /** Counts questions, so an answer overtaken by a newer one is ignored. */
  const question = useRef(0);
  const patience = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stopAsking = useCallback(() => {
    question.current += 1;
    clearTimeout(patience.current);
  }, []);

  const settle = useCallback(
    (id: string | null) => {
      stopAsking();
      if (known.current !== id) {
        // A different (or no) user: drop everything cached for the previous one,
        // and an invite that was waiting for them.
        client.clear();
        // Pictures too: they are kept in memory apart from the cache above.
        void Image.clearMemoryCache();
        // And what the phone wrote to disk while they were here.
        forgetTraces();
        if (known.current) void forgetPendingInvite();
        setAccountWait('patient');
      }
      known.current = id;
      setUnreachable(null);
      setAsking(false);
      if (!id) setDraftsFor(null);
      setUserId(id);
    },
    [client, stopAsking],
  );

  const ask = useCallback(() => {
    stopAsking();
    const mine = question.current;
    const failed = (message: string) => {
      if (mine !== question.current) return;
      clearTimeout(patience.current);
      setUnreachable(message);
      setAsking(false);
    };
    // An answer that comes after this still counts.
    patience.current = setTimeout(() => failed(OFFLINE), PATIENCE_MS);
    auth.currentUserId().then(
      (id) => {
        if (mine === question.current) settle(id);
      },
      (e: Error) => failed(e.message),
    );
  }, [auth, settle, stopAsking]);

  useEffect(() => {
    ask();
    const unsubscribe = auth.onChange(settle);
    return () => {
      stopAsking();
      unsubscribe();
    };
  }, [auth, ask, settle, stopAsking]);

  const me = useMe(Boolean(userId));
  // The account gets the same patience as the session; an answer that comes later still opens the app.
  const waitingForAccount = Boolean(userId) && me.isPending;
  useEffect(() => {
    if (!waitingForAccount) return;
    const timer = setTimeout(() => setAccountWait('late'), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [waitingForAccount, accountTries, userId]);
  const retryAccount = () => {
    setAccountWait('again');
    setAccountTries((n) => n + 1);
    // Drop a request that hangs, or trying again would only wait for that one.
    void client.cancelQueries({ queryKey: keys.me }).then(() => me.refetch());
  };
  useRefreshWhenApproved(Boolean(userId && me.data && !me.data.closesAfter));

  // Unfinished stories on this phone (US-OFFLINE-02): only this account's, and
  // none that a closed account left. The app waits for it once per account, and
  // never again: that would unmount a story being typed.
  // Whoever is signed in is left to the server's answer about their account:
  // null when it is gone for good.
  const spared = me.data === null ? null : userId;
  useEffect(() => {
    if (spared !== undefined) void sweep(spared);
  }, [spared]);
  const readyId = userId && me.data && !me.data.closesAfter ? userId : null;
  const closesAfter = (userId && me.data?.closesAfter) || null;
  useEffect(() => {
    if (!readyId) return;
    let live = true;
    void begin(readyId).then(() => live && setDraftsFor(readyId));
    return () => {
      live = false;
    };
  }, [readyId]);
  useEffect(() => {
    if (!userId) nobody();
  }, [userId]);
  useEffect(() => {
    if (userId && closesAfter) void closing(userId, closesAfter);
  }, [userId, closesAfter]);

  let session: Session;
  if (userId === undefined && unreachable)
    session = {
      status: 'error',
      message: unreachable,
      retry: () => {
        setAsking(true);
        ask();
      },
      retrying: asking,
    };
  else if (waitingForAccount && accountWait !== 'patient')
    session = { status: 'error', message: OFFLINE, retry: retryAccount, retrying: accountWait === 'again' };
  else if (userId === undefined || waitingForAccount) session = { status: 'loading' };
  else if (!userId) session = { status: 'signedOut' };
  // Only when the account never loaded: a failed background refresh (no signal on
  // coming back to the app) keeps what is on screen, drafts included (CL-1).
  else if (me.isError && me.data === undefined)
    session = { status: 'error', message: me.error.message, retry: retryAccount, retrying: me.isFetching };
  else if (!me.data) session = { status: 'needsOnboarding', userId };
  else if (me.data.closesAfter) session = { status: 'closing', userId, me: me.data };
  else if (draftsFor !== userId) session = { status: 'loading' };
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

import { useEffect, useState } from 'react';

/**
 * An invite link opened before the person has an account (ACT-02). The token
 * waits on this device while they fetch their email code and choose their
 * name; the root navigator then accepts it once. It is kept in AsyncStorage
 * so it survives iOS ending the app while they are in Mail (US-INVITE-03),
 * and forgotten after 30 days or once taken (accepted or refused by the
 * server). The token alone says nothing about the story: the server decides
 * everything when it is accepted, and nothing about the story is shown before.
 */
const KEY = 'stories.pendingInvite';

/**
 * Loaded on first use, so screens that only build the share message (and
 * their tests) don't need the native storage module.
 */
type Storage = typeof import('@react-native-async-storage/async-storage').default;
const storage = async (): Promise<Storage> => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const m = require('@react-native-async-storage/async-storage') as { default?: Storage };
  return m.default ?? (m as Storage);
};
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

type Saved = { token: string; savedAt: number };

/** Screens that say an invite is waiting, told when one is kept or taken. */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** This launch's copy: undefined until read from the device. */
let pending: Saved | null | undefined;
/** Reads and takes run one at a time, so a token is never taken twice. */
let queue: Promise<unknown> = Promise.resolve();

function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

const fresh = (s: Saved | null | undefined): s is Saved => !!s && Date.now() - s.savedAt < MAX_AGE_MS;

async function load(): Promise<Saved | null> {
  if (pending === undefined) {
    try {
      const raw = await (await storage()).getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as Saved) : null;
      pending = parsed && typeof parsed.token === 'string' && typeof parsed.savedAt === 'number' ? parsed : null;
    } catch {
      pending = null;
    }
  }
  if (pending && !fresh(pending)) await clear();
  return pending ?? null;
}

async function clear() {
  pending = null;
  notify();
  try {
    await (await storage()).removeItem(KEY);
  } catch {
    // Already gone from memory; a stale copy still expires after 30 days.
  }
}

/** The link format sent through the share sheet. */
export const inviteUrl = (token: string) => `stories://invite/${token}`;

/**
 * The message sent with the link. No story text or title (G1.8), and no claim
 * about who wrote it: anyone on the teller's side can send one (FN-R4-08).
 * A stories:// link opens nothing without the app, so it also says how to get
 * in and gives the short code to type after signing up (ACT-R4-01, owner
 * decision 2026-12-13). No web address until there is a real one.
 */
export const inviteMessage = (token: string, code: string) =>
  `Here's a story for you in Stories. If you have the app, open this link: ${inviteUrl(token)}. ` +
  `If not, get Stories, sign up, and type this code: ${code}.`;

/** A typed invite code without case, dashes or spaces (the server does the same). */
export const normaliseInviteCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Codes are 8 characters; shorter input can't be one. */
export const INVITE_CODE_LENGTH = 8;

/** A code typed before the name step waits beside links, marked so it is accepted as a code. */
const CODE_PREFIX = 'code:';

/** Keep a typed code on the device until the account is ready (like a link). */
export function rememberInviteCode(code: string): Promise<void> {
  const c = normaliseInviteCode(code);
  return c ? rememberInvite(CODE_PREFIX + c) : Promise.resolve();
}

export function rememberInvite(token: string): Promise<void> {
  const t = token.trim();
  if (!t) return Promise.resolve();
  return serial(async () => {
    pending = { token: t, savedAt: Date.now() };
    notify();
    try {
      await (await storage()).setItem(KEY, JSON.stringify(pending));
    } catch {
      // Kept in memory for this launch; opening the link again brings it back.
    }
  });
}

/** The waiting token, if any, without taking it. */
export function peekPendingInvite(): Promise<string | null> {
  return serial(async () => (await load())?.token ?? null);
}

/** The waiting token, taken once (here and on the device). */
export function takePendingInvite(): Promise<string | null> {
  return serial(async () => {
    const saved = await load();
    if (saved) await clear();
    return saved?.token ?? null;
  });
}

/**
 * Accept the waiting invite, if there is one, exactly once: the token is taken
 * before the call, so a second render or a failure never accepts it twice.
 * Resolves true when there was one to accept.
 */
export async function acceptPendingInvite(
  accept: (token: string) => Promise<string>,
  open: (storyId: string) => void,
  fail: (message: string) => void,
  acceptCode?: (code: string) => Promise<string>,
): Promise<boolean> {
  const token = await takePendingInvite();
  if (!token) return false;
  const code = token.startsWith(CODE_PREFIX) ? token.slice(CODE_PREFIX.length) : null;
  const call = code !== null && acceptCode ? acceptCode(code) : accept(token);
  call.then(open, (e: Error) => fail(e.message));
  return true;
}

/**
 * Whether an invite is waiting on this device, and how it came (for one plain
 * line before sign-up). A link was made for a story; a typed code is only
 * checked by the server once the account exists, so it may not be one (CL-3).
 */
export type WaitingInvite = 'link' | 'code' | null;

export function useInviteWaiting(): WaitingInvite {
  const [waiting, setWaiting] = useState<WaitingInvite>(null);
  useEffect(() => {
    let live = true;
    const check = () => {
      peekPendingInvite().then(
        (t) => live && setWaiting(!t ? null : t.startsWith(CODE_PREFIX) ? 'code' : 'link'),
        () => {},
      );
    };
    check();
    // A code typed on its own screen comes back to this one already waiting.
    listeners.add(check);
    return () => {
      live = false;
      listeners.delete(check);
    };
  }, []);
  return waiting;
}

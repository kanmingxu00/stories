import type { DraftMention } from '@/domain/mentions';
import type { AboutPerson } from '@/domain/people';
import type { OccurredDate } from '@/domain/types';

/**
 * Unfinished stories, kept on this phone for each account until they are
 * saved, deleted by their writer, or the account signs out (US-OFFLINE-02).
 * Never sent anywhere except by Save, never logged, never in a link. They sit
 * in AsyncStorage, as the session does: not encrypted by the app, and left out
 * of iPhone backups by that library.
 */
export type Draft = {
  v: 1;
  /** `new:<the save key it began with>`, `memory:<original story>` or `edit:<story>`. */
  id: string;
  savedAt: number;
  /** The same for every try at saving it, and a new one if it is emptied and begun again (US-OFFLINE-06). Unused for an edit. */
  saveKey: string;
  tellerProfileId: string | null;
  title: string;
  plain: string;
  /** Only ever non-empty for edits and memories. */
  mentions: DraftMention[];
  about: AboutPerson[];
  occurred: OccurredDate | null;
  /** The starter question's key, never its text. */
  prompt?: string;
  /** Memory and edit: the story's title, for the list. */
  storyTitle?: string;
  /** Edit: the version it started from. */
  baseVersionId?: string;
  /**
   * Photos had been added to it. This one yes is all the phone ever keeps
   * about them (owner decision 2026-12-26), so that opening it again can say
   * to add them again.
   */
  hadPhotos?: true;
};

const DRAFTS = 'stories.draft.v1/';
const CLOSING = 'stories.draft.closing/';

/** Loaded on first use, like pendingInvite, so tests don't need the native module. */
type Storage = typeof import('@react-native-async-storage/async-storage').default;
const storage = async (): Promise<Storage> => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const m = require('@react-native-async-storage/async-storage') as { default?: Storage };
  return m.default ?? (m as Storage);
};

/** Whose drafts this launch is about, and whether they may be written. */
let owner: string | null = null;
let writable = false;
let paused = false;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** One at a time, so a late write never lands after a remove or a wipe. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}
/** Tidying up never stops the app; what was left is tried again at the next sign-in or start. */
const quietly = (fn: () => Promise<void>) => serial(fn).catch(() => undefined);

const keyOf = (userId: string, id: string) => `${DRAFTS}${userId}/${id}`;

async function removeWhere(match: (key: string) => boolean) {
  const s = await storage();
  const keys = (await s.getAllKeys()).filter(match);
  if (keys.length > 0) await s.multiRemove(keys);
}

function parse(raw: string | null): Draft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Draft;
    const right =
      d.v === 1 &&
      [d.id, d.saveKey, d.title, d.plain].every((x) => typeof x === 'string') &&
      typeof d.savedAt === 'number' &&
      Array.isArray(d.mentions) &&
      Array.isArray(d.about);
    return right ? d : null;
  } catch {
    return null;
  }
}

/** Signed in: allow writing, delete every other account's drafts, and forget a closing date. Never rejects. */
export function begin(userId: string): Promise<void> {
  owner = userId;
  writable = true;
  paused = false;
  const mine = keyOf(userId, '');
  return quietly(() => removeWhere((k) => (k.startsWith(DRAFTS) && !k.startsWith(mine)) || k.startsWith(CLOSING)));
}

/**
 * Delete the drafts of accounts whose closing date has passed. `except`:
 * whoever is signed in. Their account may have been kept on another phone,
 * which only the server knows (US-SELF-07). Never rejects.
 */
export function sweep(except: string | null = null): Promise<void> {
  return quietly(async () => {
    const s = await storage();
    const dates = await s.multiGet((await s.getAllKeys()).filter((k) => k.startsWith(CLOSING)));
    for (const [key, date] of dates) {
      if (!date || !(Date.parse(date) <= Date.now()) || key === CLOSING + except) continue;
      const theirs = keyOf(key.slice(CLOSING.length), '');
      await removeWhere((k) => k === key || k.startsWith(theirs));
    }
  });
}

/** The account is set to close: keep its drafts out of sight until then, in case it is kept (US-SELF-07). Never rejects. */
export function closing(userId: string, closesAfter: string): Promise<void> {
  owner = userId;
  writable = false;
  paused = false;
  return quietly(async () => (await storage()).setItem(CLOSING + userId, closesAfter));
}

/** Before signing out: nothing more is written. */
export function pause(): void {
  paused = true;
}

/** Signing out didn't work: as before it was asked. */
export function resume(): void {
  paused = false;
}

/** Nobody is signed in. What is on the phone stays: a session can end by itself, and those words are still theirs. */
export function nobody(): void {
  owner = null;
  writable = false;
}

/** Whoever is signed in, as far as drafts are concerned. */
export const draftOwner = (): string | null => owner;

/** Newest first. One that can't be read is skipped, not deleted. */
export function list(userId: string): Promise<Draft[]> {
  return serial(async () => {
    const s = await storage();
    const mine = keyOf(userId, '');
    const pairs = await s.multiGet((await s.getAllKeys()).filter((k) => k.startsWith(mine)));
    return pairs
      .map(([, raw]) => parse(raw))
      .filter((d): d is Draft => d !== null)
      .sort((a, b) => b.savedAt - a.savedAt);
  });
}

export function get(userId: string, id: string): Promise<Draft | null> {
  return serial(async () => parse(await (await storage()).getItem(keyOf(userId, id))));
}

/** Resolves true once it is on the phone, false when writing isn't allowed (signing out, or not their account). */
export function put(userId: string, draft: Draft): Promise<boolean> {
  if (!writable || paused || owner !== userId) return Promise.resolve(false);
  return serial(async () => {
    await (await storage()).setItem(keyOf(userId, draft.id), JSON.stringify(draft));
    notify();
    return true;
  });
}

export function remove(userId: string, id: string): Promise<void> {
  return serial(async () => {
    await (await storage()).removeItem(keyOf(userId, id));
    notify();
  });
}

/** Signed out: stop writing, then delete everything of theirs. */
export function wipe(userId: string): Promise<void> {
  writable = false;
  const mine = keyOf(userId, '');
  return serial(async () => {
    await removeWhere((k) => k.startsWith(mine) || k === CLOSING + userId);
    notify();
  });
}

/** Being saved right now: it is gone if that works, so nobody should open it meanwhile (REL-4). */
const sending = new Set<string>();
export const isSending = (id: string): boolean => sending.has(id);
export function setSending(id: string, is: boolean): void {
  if (is) sending.add(id);
  else sending.delete(id);
  notify();
}

/** Told after any draft is written or removed, or a save begins or ends. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

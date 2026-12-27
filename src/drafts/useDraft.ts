import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { get, isSending, list, put, remove, subscribe, type Draft } from './store';
import { useUnsavedWords } from './unsaved';

/** What a screen keeps; the store adds the id and the time. */
export type DraftContent = Omit<Draft, 'v' | 'id' | 'savedAt'>;

/** After the last change; and at least this often while changes keep coming (someone dictating without a pause). */
const PAUSE_MS = 400;
const LONGEST_MS = 2_000;

/**
 * Keeps one draft on the phone while it is written. `known`: what is already
 * known to be there (null for a new story), so there is nothing to wait for;
 * leave it out to look. The id is fixed for as long as the screen is mounted.
 */
export function useDraft(userId: string, draftId: string, known?: Draft | null) {
  const [initial, setInitial] = useState<Draft | null | undefined>(known);
  /** `kept`: the last write reached the phone. `failed`: the phone refused it. */
  const [state, setState] = useState<'none' | 'kept' | 'failed'>(known ? 'kept' : 'none');
  useUnsavedWords(state === 'failed');
  /** Not written yet: what to keep, or null for "nothing worth keeping". Undefined: all written. */
  const waiting = useRef<DraftContent | null | undefined>(undefined);
  const since = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const finished = useRef(false);
  const onPhone = useRef(!!known);
  /** Whether there has been anything to keep: with nothing ever written there is nothing to remove. */
  const ever = useRef(!!known);
  /** It had photos when it was last open, and none have been added since: that stays true of it. */
  const lostPhotos = useRef(!!known?.hadPhotos);
  /** The write under way, so asking to flush twice waits for it. */
  const writing = useRef<Promise<void> | undefined>(undefined);

  useEffect(() => {
    if (initial !== undefined) return;
    let live = true;
    const found = (d: Draft | null) => {
      if (!live) return;
      onPhone.current = d !== null;
      ever.current ||= d !== null;
      lostPhotos.current = !!d?.hadPhotos;
      setState(d ? 'kept' : 'none');
      setInitial(d);
    };
    get(userId, draftId).then(found, () => found(null));
    return () => {
      live = false;
    };
  }, [userId, draftId, initial]);

  /** Write what is waiting now. Resolves true when the latest words are on the phone. Never rejects. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const content = waiting.current;
    if (finished.current || content === undefined) {
      await writing.current;
      return onPhone.current;
    }
    waiting.current = undefined;
    const write = async () => {
      try {
        if (content) onPhone.current = await put(userId, { v: 1, id: draftId, savedAt: Date.now(), ...content });
        else {
          await remove(userId, draftId);
          onPhone.current = false;
        }
        if (!finished.current) setState(onPhone.current ? 'kept' : 'none');
      } catch {
        onPhone.current = false;
        // Tried again with the next change, or before a save.
        if (waiting.current === undefined) waiting.current = content;
        if (content && !finished.current) setState('failed');
      }
    };
    writing.current = write();
    await writing.current;
    return onPhone.current;
  }, [userId, draftId]);

  const change = useCallback(
    (content: DraftContent | null) => {
      if (finished.current || (!content && !ever.current)) return;
      ever.current = true;
      if (timer.current === undefined) since.current = Date.now();
      if (!content || content.hadPhotos) lostPhotos.current = false;
      waiting.current = content && lostPhotos.current ? { ...content, hadPhotos: true } : content;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), Math.max(0, Math.min(PAUSE_MS, since.current + LONGEST_MS - Date.now())));
    },
    [flush],
  );

  /** Saved, or deleted by the writer: remove it, and write nothing more. Never rejects. */
  const finish = useCallback(async (): Promise<void> => {
    finished.current = true;
    clearTimeout(timer.current);
    await remove(userId, draftId).catch(() => undefined);
  }, [userId, draftId]);

  useEffect(() => {
    const app = AppState.addEventListener('change', (next) => {
      if (next !== 'active') void flush();
    });
    return () => {
      app.remove();
      void flush();
    };
  }, [flush]);

  return {
    loading: initial === undefined,
    initial: initial ?? null,
    change,
    flush,
    finish,
    kept: state === 'kept',
    failed: state === 'failed',
  };
}

export type KeptDraft = ReturnType<typeof useDraft>;

/** Every unfinished story of this account except one, and none that is being saved, newest first; empty until read. */
export function useDrafts(userId: string, except?: string): Draft[] {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  useEffect(() => {
    let live = true;
    const read = () =>
      void list(userId).then(
        (all) => live && setDrafts(all.filter((d) => !isSending(d.id))),
        () => {},
      );
    read();
    const stop = subscribe(read);
    return () => {
      live = false;
      stop();
    };
  }, [userId]);
  return drafts.filter((d) => d.id !== except);
}

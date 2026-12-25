import { useCallback, useRef } from 'react';

import { newKey } from './newKey';

type Words = { title: string; plain: string };

/** Everything was selected and written over in one go, so nothing of it is left: that is another story. */
function writtenOver(was: Words, now: Words): boolean {
  if (was.title.trim() || now.title.trim() || was.plain.trim().length < 20) return false;
  const most = Math.min(was.plain.length, now.plain.length);
  let same = 0;
  while (same < most && was.plain[same] === now.plain[same]) same += 1;
  let end = 0;
  while (end < most - same && was.plain.at(-1 - end) === now.plain.at(-1 - end)) end += 1;
  return same + end < 3;
}

/**
 * The key one story is saved with, the same for every try (US-OFFLINE-06).
 * Emptying the page starts another story, which needs a key of its own: an
 * earlier try may have got through with only its answer lost, and the server
 * would take the new words as a change to that story. Call it with the words
 * after every change; it returns the key they go with.
 */
export function useSaveKey(first: string): (now: Words) => string {
  const key = useRef(first);
  const was = useRef<Words>({ title: '', plain: '' });
  return useCallback((now) => {
    const has = (w: Words) => !!(w.title.trim() || w.plain.trim());
    if (has(was.current) && (!has(now) || writtenOver(was.current, now))) key.current = newKey();
    was.current = { title: now.title, plain: now.plain };
    return key.current;
  }, []);
}

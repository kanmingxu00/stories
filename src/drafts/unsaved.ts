import { useEffect } from 'react';

/**
 * What a story, edit or memory that is open holds and the phone doesn't, so
 * that signing out can say it will be lost (US-AUTH-03). In memory only, and
 * only that there is some. Each composer says so for as long as it is open:
 * Write stays open behind the other tabs.
 */
function held() {
  const holders = new Set<object>();
  return {
    some: (): boolean => holders.size > 0,
    useHeld: (some: boolean): void =>
      useEffect(() => {
        if (!some) return;
        const mine = {};
        holders.add(mine);
        return () => void holders.delete(mine);
      }, [some]),
  };
}

/** Photos, or changes to them, that aren't saved. The phone never keeps those. */
export const { some: photosUnsaved, useHeld: useUnsavedPhotos } = held();

/** People chosen in a story with no words yet: the phone keeps a story from its first word. */
export const { some: peopleUnsaved, useHeld: useUnsavedPeople } = held();

/** Words the phone refused to keep. */
export const { some: wordsUnsaved, useHeld: useUnsavedWords } = held();

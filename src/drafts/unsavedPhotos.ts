import { useEffect } from 'react';

/**
 * Whether a story, edit or memory that is open holds photos, or changes to
 * them, that aren't saved. The phone never keeps those, so signing out must
 * say they will be lost (US-AUTH-03). In memory only, and only that there are some.
 */
const holders = new Set<object>();

export const photosUnsaved = (): boolean => holders.size > 0;

/** Said by each composer for as long as it is open: Write stays open behind the other tabs. */
export function useUnsavedPhotos(some: boolean): void {
  useEffect(() => {
    if (!some) return;
    const mine = {};
    holders.add(mine);
    return () => void holders.delete(mine);
  }, [some]);
}

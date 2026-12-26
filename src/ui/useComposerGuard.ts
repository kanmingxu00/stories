import { useLeaveGuard, type LeaveGuard } from './useLeaveGuard';

/**
 * Leaving a memory or an edit (W 2.5). Words are kept on the phone, so the
 * question is what to do with them; photos and other changes aren't, so it says so.
 */
export function useComposerGuard({
  busy,
  words,
  other,
  photos,
  kept,
  onDelete,
}: {
  /** A save is running. */
  busy: boolean;
  /** The title or story is not what it started as. */
  words: boolean;
  /** Something else is: people, who tells it, or the date. */
  other: boolean;
  /** Photos, or their words, are not what they started as, or some are still being fetched. */
  photos: boolean;
  /** False when the phone refused to keep a copy: then it must not say it did. */
  kept: boolean;
  onDelete: () => void;
}): () => void {
  let ask: Omit<LeaveGuard, 'when'>;
  if (busy) ask = { title: 'Still saving', body: photos ? 'Photos can take a few minutes on a slow connection.' : 'One moment.', stay: 'OK' };
  else if (words && kept)
    ask = {
      title: 'Keep what you wrote?',
      body: photos
        ? "Your story stays on this phone, and only you can see it. Photos and their words aren't kept."
        : 'It stays on this phone, and only you can see it.',
      stay: 'Keep writing',
      later: 'Keep for later',
      leave: { label: 'Delete it', onPress: onDelete },
    };
  else ask = { title: 'Leave without saving?', body: "Your changes won't be kept.", stay: 'Stay', leave: 'Leave' };
  return useLeaveGuard({ when: busy || words || other || photos, ...ask });
}

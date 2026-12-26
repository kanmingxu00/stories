import { useState } from 'react';
import { Alert } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import { draftOwner, list, pause, resume, wipe } from '@/drafts/store';
import { peopleUnsaved, photosUnsaved, wordsUnsaved } from '@/drafts/unsaved';

const UNSAVED = "Stories you've started but not saved will be deleted from this phone.";
const PEOPLE = "Your choice of people for a story won't be kept.";
const PHOTOS = "Photos you've added or changed but not saved will be lost.";

/** Whether signing out would delete anything someone wrote. Undefined: the phone can't tell. */
const anyDrafts = (userId: string): Promise<boolean | undefined> =>
  list(userId).then(
    (drafts) => drafts.length > 0,
    () => undefined,
  );

/**
 * Signing out, in one place. It works without a signal (REL-5): someone handing
 * the phone over must be signed out. Unfinished stories go with it, but only
 * once the session is gone (US-OFFLINE-02). `askToSignOut` always asks first;
 * `signOut` is for the closing screen, which asks only if there are drafts: no
 * story is open behind it (closing the account asked about photos). Buttons
 * show "Signing out…" and are disabled while `busy`: with no signal it can
 * take five seconds.
 */
export function useSignOut(): { askToSignOut: () => Promise<void>; signOut: () => Promise<void>; busy: boolean } {
  const { auth } = useApis();
  const [busy, setBusy] = useState(false);

  const leave = async () => {
    if (busy) return;
    const userId = draftOwner();
    setBusy(true);
    pause();
    try {
      await auth.signOut();
      // If the phone refuses, the next account to sign in deletes them.
      if (userId) await wipe(userId).catch(() => undefined);
    } catch {
      // Only when the phone couldn't remove the session, so they are still signed in.
      resume();
      Alert.alert("Couldn't sign out", 'Try again. Nothing was deleted.');
    } finally {
      setBusy(false);
    }
  };

  const lost = (drafts: boolean) =>
    [(drafts || wordsUnsaved()) && UNSAVED, peopleUnsaved() && PEOPLE, photosUnsaved() && PHOTOS].filter(Boolean).join(' ') || undefined;

  const ask = (drafts: boolean) =>
    Alert.alert('Sign out?', lost(drafts), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, sign out', style: 'destructive', onPress: () => void leave() },
    ]);

  const askToSignOut = async () => {
    const userId = draftOwner();
    // When it can't tell, say so anyway, rather than delete words without a word.
    ask(userId ? ((await anyDrafts(userId)) ?? true) : false);
  };

  const signOut = async () => {
    const userId = draftOwner();
    if (userId && (await anyDrafts(userId))) ask(true);
    else await leave();
  };

  return { askToSignOut, signOut, busy };
}

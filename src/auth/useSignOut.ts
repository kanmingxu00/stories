import { useState } from 'react';
import { Alert } from 'react-native';

import { useApis } from '@/api/ApiProvider';

/**
 * Signing out, in one place. It works without a signal (REL-5): someone handing
 * the phone over must be signed out. `askToSignOut` asks first; `signOut` is
 * for the closing screen, which doesn't. Buttons show "Signing out…" and are
 * disabled while `busy`: with no signal it can take five seconds.
 */
export function useSignOut(): { askToSignOut: () => void; signOut: () => Promise<void>; busy: boolean } {
  const { auth } = useApis();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await auth.signOut();
    } catch {
      // Only when the phone couldn't remove the session, so they are still signed in.
      Alert.alert("Couldn't sign out", 'Try again. Nothing was deleted.');
    } finally {
      setBusy(false);
    }
  };

  const askToSignOut = () =>
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  return { askToSignOut, signOut, busy };
}

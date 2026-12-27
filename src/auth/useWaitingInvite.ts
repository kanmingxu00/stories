import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';

import { ApiError } from '@/api/contract';
import { useAcceptStoryInvite, useAcceptStoryInviteCode } from '@/api/hooks';

import { acceptPendingInvite } from './pendingInvite';

/**
 * Accepts an invite that was opened, or typed as a code, before the account
 * was ready (ACT-02, ACT-R4-01). Used once, in the root navigator. If the
 * server couldn't be reached the invite is kept, and tried again from the
 * question, when the app is opened and when it comes back (REL-7).
 */
export function useWaitingInvite(ready: boolean, open: (storyId: string) => void) {
  const acceptLink = useAcceptStoryInvite().mutateAsync;
  const acceptCode = useAcceptStoryInviteCode().mutateAsync;
  // While the question is on screen, coming back to the app doesn't add a second one.
  const asking = useRef(false);

  useEffect(() => {
    if (!ready) return;
    asking.current = false;

    function attempt(quiet: boolean) {
      void acceptPendingInvite(acceptLink, open, (error, kept) => failed(error, kept, quiet), acceptCode);
    }

    function failed(error: Error, kept: boolean, quiet: boolean) {
      if (!kept) return Alert.alert("Couldn't open the invite", error.message);
      // Closing: the app is moving to the closing screen, which has its own words.
      if (quiet || (error instanceof ApiError && error.kind === 'closing')) return;
      asking.current = true;
      const answered = (next?: () => void) => () => {
        asking.current = false;
        next?.();
      };
      Alert.alert("We couldn't open your story just now.", undefined, [
        { text: 'Later', style: 'cancel', onPress: answered() },
        { text: 'Try again', onPress: answered(() => attempt(false)) },
      ]);
    }

    attempt(false);
    const sub = AppState.addEventListener('change', (state) => {
      // They chose "Later", so a try that fails here says nothing.
      if (state === 'active' && !asking.current) attempt(true);
    });
    return () => sub.remove();
  }, [ready, acceptLink, acceptCode, open]);
}

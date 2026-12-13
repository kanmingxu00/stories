import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useAcceptStoryInvite } from '@/api/hooks';
import { rememberInvite } from '@/auth/pendingInvite';
import { useSession } from '@/auth/SessionProvider';
import { Button, EmptyState, Screen } from '@/ui/components';

/**
 * stories://invite/<token> (ACT-02). Signed in and set up: accept it and open
 * the story. Otherwise keep the token on the device (30 days) and go to sign-in; the root
 * navigator accepts it once the account is ready. Nothing about the story is
 * shown before then: reading needs an account.
 */
export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const session = useSession();
  const accept = useAcceptStoryInvite();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    if (session.status === 'signedOut' || session.status === 'needsOnboarding') {
      started.current = true;
      const next = session.status === 'signedOut' ? '/sign-in' : '/welcome';
      // Saved on the device first, so sign-in can say a story is waiting.
      void rememberInvite(token).finally(() => router.replace(next));
    } else if (session.status === 'ready') {
      started.current = true;
      accept.mutateAsync(token).then(
        (storyId) => router.replace(`/story/${storyId}`),
        (e: Error) => setError(e.message),
      );
    }
  }, [token, session.status, accept]);

  if (error || !token) {
    return (
      <Screen>
        <EmptyState
          title="Can't open this invite"
          body={error ?? 'This invite link has expired or was already used.'}
          action={<Button kind="secondary" label="Go to Home" onPress={() => router.replace('/')} />}
        />
      </Screen>
    );
  }
  return (
    <Screen>
      <ActivityIndicator accessibilityLabel="Opening the invite" />
    </Screen>
  );
}

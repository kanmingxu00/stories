import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';

import { ApiError } from '@/api/contract';
import { useAcceptStoryInvite } from '@/api/hooks';
import { forgetInvite, holdInviteTry, type InviteTry, peekPendingInvite, rememberInvite } from '@/auth/pendingInvite';
import { useSession } from '@/auth/SessionProvider';
import { Button, EmptyState, Screen } from '@/ui/components';
import { space } from '@/ui/theme';

/** The server's own answers. Anything else (no signal, an outage) says nothing about the invite (REL-7). */
const isRefusal = (e: unknown) => e instanceof ApiError && ['invalid', 'forbidden', 'not_found'].includes(e.kind);

/**
 * stories://invite/<token> (ACT-02). Signed in and set up: accept it and open
 * the story. Otherwise keep the token on the device (30 days) and go to sign-in; the root
 * navigator accepts it once the account is ready. Nothing about the story is
 * shown before then: reading needs an account.
 *
 * The invite is kept on the device until the server answers, so with no answer
 * it can be tried again here, or later by the root navigator (REL-7).
 */
export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const session = useSession();
  const accept = useAcceptStoryInvite().mutateAsync;
  const [refused, setRefused] = useState<string | null>(null);
  /** Why there was no answer, while the invite waits to be tried again. */
  const [noAnswer, setNoAnswer] = useState<string | null>(null);
  const started = useRef<string | null>(null);
  const wasReady = useRef(false);
  /** The latest try. Its answer is ignored once it isn't active: they left, or signed out. */
  const current = useRef<InviteTry | null>(null);
  const userId = session.status === 'ready' ? session.userId : null;

  const open = useCallback(
    (link: string) => {
      const mine = holdInviteTry();
      current.current = mine;
      const run = async (): Promise<() => void> => {
        // On the phone before the first try, in case they leave or iOS ends the app during it.
        // One already waiting stays as it is: this one with its date, or an older one.
        const waiting = await peekPendingInvite();
        if (!waiting && mine.active()) await rememberInvite(link);
        // Answered: nothing left to keep. Not if they left or chose Later: it opens when the app comes back.
        const answered = async () => {
          if (mine.active()) await forgetInvite(link);
        };
        try {
          const storyId = await accept(link);
          await answered();
          return () => router.replace(`/story/${storyId}`);
        } catch (e) {
          const { message } = e as Error;
          if (isRefusal(e)) {
            await answered();
            return () => setRefused(message);
          }
          if ((await peekPendingInvite()) !== link && mine.active()) await rememberInvite(link);
          return () => setNoAnswer(message);
        }
      };
      void run().then((show) => {
        if (!mine.active()) return;
        mine.release();
        show();
      });
    },
    [accept],
  );

  useEffect(() => {
    if (!token) return;
    const visit = `${token} ${session.status} ${userId}`;
    if (started.current === visit) return;
    if (session.status === 'signedOut' || session.status === 'needsOnboarding') {
      started.current = visit;
      current.current?.release();
      const next = session.status === 'signedOut' ? '/sign-in' : '/welcome';
      if (wasReady.current) {
        // Signed out with this open: signing out forgets an invite, so it isn't kept for the next account.
        router.replace(next);
        return;
      }
      // Saved on the device first, so sign-in can say a story is waiting.
      void rememberInvite(token).finally(() => router.replace(next));
    } else if (session.status === 'ready') {
      started.current = visit;
      wasReady.current = true;
      open(token);
    }
  }, [token, session.status, userId, open]);

  useEffect(
    () => () => {
      current.current?.release();
    },
    [],
  );

  // Back in the app, perhaps with a signal now: try again without being asked.
  const waiting = noAnswer !== null;
  useEffect(() => {
    if (!waiting || !token) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !current.current?.active()) open(token);
    });
    return () => sub.remove();
  }, [waiting, token, open]);

  if (refused || !token) {
    return (
      <Screen>
        <EmptyState
          title="Can't open this invite"
          body={refused ?? 'This invite link has expired or was already used.'}
          action={<Button kind="secondary" label="Go to Home" onPress={() => router.replace('/')} />}
        />
      </Screen>
    );
  }
  if (noAnswer) {
    return (
      <Screen>
        <EmptyState
          title="We couldn't open your story just now."
          body={noAnswer}
          action={
            <View style={{ gap: space.sm }}>
              <Button
                testID="invite-try-again"
                label="Try again"
                onPress={() => {
                  setNoAnswer(null);
                  open(token);
                }}
              />
              {/* It stays on the phone; the root navigator tries it again when the app comes back. */}
              <Button
                testID="invite-later"
                kind="ghost"
                label="Later"
                onPress={() => {
                  current.current?.release();
                  router.replace('/');
                }}
              />
            </View>
          }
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

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';

import { ApiError } from '@/api/contract';
import { useAcceptStoryInvite } from '@/api/hooks';
import { forgetPendingInvite, peekPendingInvite, rememberInvite } from '@/auth/pendingInvite';
import { useSession } from '@/auth/SessionProvider';
import { Button, EmptyState, Screen } from '@/ui/components';
import { space } from '@/ui/theme';

/** The server's own answers. Anything else (no signal, an outage) says nothing about the invite (REL-7). */
const isRefusal = (e: unknown) => e instanceof ApiError && ['invalid', 'forbidden', 'not_found'].includes(e.kind);

const isWaiting = async (token: string) => (await peekPendingInvite()) === token;

/**
 * If this invite is already waiting on the phone, the root navigator may be
 * trying it too. Forgetting drops that try, so the story opens once; it is put
 * straight back, because there is no answer yet.
 */
async function takeOver(token: string) {
  if (!(await isWaiting(token))) return;
  await forgetPendingInvite();
  await rememberInvite(token);
}

/**
 * stories://invite/<token> (ACT-02). Signed in and set up: accept it and open
 * the story. Otherwise keep the token on the device (30 days) and go to sign-in; the root
 * navigator accepts it once the account is ready. Nothing about the story is
 * shown before then: reading needs an account.
 *
 * With no answer from the server the invite is kept on the device too, and can
 * be tried again here, or later by the root navigator (REL-7).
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
  /** The try under way. An answer to any other is ignored: they left, or signed out. */
  const current = useRef<object | null>(null);
  const userId = session.status === 'ready' ? session.userId : null;

  const open = useCallback(
    (link: string) => {
      const mine = {};
      current.current = mine;
      const run = async (): Promise<() => void> => {
        await takeOver(link);
        // Answered: nothing left to keep. Not if they chose Later: it opens when the app comes back.
        const answered = async () => {
          if (current.current === mine && (await isWaiting(link))) await forgetPendingInvite();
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
          if (current.current === mine) await rememberInvite(link);
          return () => setNoAnswer(message);
        }
      };
      void run().then((show) => {
        if (current.current !== mine) return;
        current.current = null;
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
      current.current = null;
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
      current.current = null;
    },
    [],
  );

  // Back in the app, perhaps with a signal now: try again without being asked.
  const waiting = noAnswer !== null;
  useEffect(() => {
    if (!waiting || !token) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !current.current) open(token);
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
                  current.current = null;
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

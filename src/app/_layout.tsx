import { focusManager, MutationCache, QueryCache, QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError } from '@/api/contract';
import { defaultApis } from '@/api/default';
import { keys, letGoOf, useCancelAccountClosure } from '@/api/hooks';
import { SessionProvider, useSession } from '@/auth/SessionProvider';
import { useSignOut } from '@/auth/useSignOut';
import { useWaitingInvite } from '@/auth/useWaitingInvite';
import { Announced } from '@/ui/Announced';
import { arrive, takePendingArrival } from '@/ui/arrival';
import { Button, EmptyState, Screen, Text } from '@/ui/components';
import { modalOptions } from '@/ui/modal';
import { useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

// Coming back to the app refetches what is stale (react-query can't see app focus in React Native).
focusManager.setEventListener((setFocused) => {
  const sub = AppState.addEventListener('change', (state) => setFocused(state === 'active'));
  return () => sub.remove();
});

/** What someone reads because of who they are to it: a story, a page, a list of stories, a book. */
const READ_BY_ACCESS: string[] = [keys.story(''), keys.history(''), keys.audience(''), keys.profile(''), keys.stories(), keys.book()].map(([what]) => what);

/** The server says they may not, or may no longer, read it. Not a lost signal. */
const refused = (error: unknown) => error instanceof ApiError && (error.kind === 'not_found' || error.kind === 'forbidden');

export function makeQueryClient() {
  // The account was set to close, perhaps on another device (CL-2): refresh me,
  // so the session moves to the closing screen.
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.kind === 'closing') void client.invalidateQueries({ queryKey: keys.me });
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        onError(error);
        // Access ended while it was on screen: a failed reload keeps the last answer, so its words, photos and
        // faces would stay. Let go of it; the screen then says why. A lost signal still keeps what is there.
        // Never the account or the people list: a story being written stands on those (CL-1).
        if (refused(error) && READ_BY_ACCESS.includes(query.queryKey[0] as string)) {
          query.setState({ data: undefined });
          letGoOf(client, query.queryKey);
        }
      },
    }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Don't retry permission or not-found errors; they won't change.
        retry: (count, error) =>
          count < 2 &&
          !(error instanceof ApiError && ['forbidden', 'not_found', 'invalid', 'closing'].includes(error.kind)),
      },
    },
  });
  return client;
}

function Navigator() {
  const session = useSession();
  const t = useTheme();
  const scheme = useColorScheme();

  useEffect(() => {
    if (session.status !== 'loading') SplashScreen.hideAsync();
  }, [session.status]);

  // A claim made while signing up: open the claimed page once the signed-in screens exist (US-CLAIM-11).
  useEffect(() => {
    if (session.status !== 'ready') return;
    const arrival = takePendingArrival();
    if (!arrival) return;
    // Wait a frame so the navigator has swapped the welcome screen for the app.
    requestAnimationFrame(() => arrive(arrival));
  }, [session.status]);

  // An invite opened before signing up: accept it once the account is ready (ACT-02).
  const openStory = useCallback((storyId: string) => {
    requestAnimationFrame(() => router.push(`/story/${storyId}`));
  }, []);
  useWaitingInvite(session.status === 'ready', openStory);

  if (session.status === 'loading') return null;
  if (session.status === 'error') {
    return (
      <Screen>
        <EmptyState
          title="Can't load your account"
          body={session.message}
          action={<Button label={session.retrying ? 'Trying…' : 'Try again'} disabled={session.retrying} onPress={session.retry} />}
        />
      </Screen>
    );
  }

  if (session.status === 'closing') return <ClosingScreen closesAfter={session.me.closesAfter!} />;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, primary: t.accent, background: t.background, card: t.surface, text: t.text, border: t.border },
      }}>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerTintColor: t.accent,
          headerTitleStyle: { color: t.text },
          headerStyle: { backgroundColor: t.background },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.background },
          headerBackButtonDisplayMode: 'minimal',
        }}>
        {/* Open in every state: it keeps the token and sends a signed-out person to sign in. */}
        <Stack.Screen name="invite/[token]" options={{ headerShown: false }} />
        {/* Typing an invite code: before signing in, before the name step and after. It waits on the phone until then. */}
        <Stack.Screen name="invite/code" options={modalOptions('')} />
        <Stack.Protected guard={session.status === 'signedOut'}>
          <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={session.status === 'needsOnboarding'}>
          <Stack.Screen name="(auth)/welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={session.status === 'ready'}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* Give and ask draw their own large heading, so their header title stays empty. */}
          <Stack.Screen name="person/new" options={modalOptions('Add a person')} />
          <Stack.Screen name="person/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="person/[id]/settings" options={{ title: '' }} />
          <Stack.Screen name="person/[id]/give" options={modalOptions('')} />
          <Stack.Screen name="person/[id]/book" options={{ title: '' }} />
          <Stack.Screen name="ask/[id]" options={modalOptions('')} />
          <Stack.Screen name="story/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="story/[id]/edit" options={modalOptions('Edit story')} />
          {/* Draws its own "Add your memory" heading (TAP-R4-02). */}
          <Stack.Screen name="story/[id]/memory" options={modalOptions('')} />
          {/* Nothing on it needs saving, so it closes with "Done". */}
          <Stack.Screen name="story/[id]/share" options={modalOptions('', 'Done')} />
          <Stack.Screen name="story/[id]/photo" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="story/[id]/history" options={{ title: 'History' }} />
          <Stack.Screen name="save-copy" options={modalOptions('')} />
          <Stack.Screen name="close-account" options={modalOptions('')} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

/** Signed in while the account is set to close (US-SELF-07): keep it, or sign out. */
export function ClosingScreen({ closesAfter }: { closesAfter: string }) {
  const { signOut, busy: signingOut } = useSignOut();
  const client = useQueryClient();
  const keep = useCancelAccountClosure();
  // Refresh the account even when keeping fails: it may already have been kept on another device (CL-5).
  const onKeep = () => keep.mutate(undefined, { onError: () => void client.invalidateQueries({ queryKey: keys.me }) });
  const day = new Date(closesAfter).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <Screen title={`Your account is set to close on ${day}`}>
      <Text>
        {
          "Your account hasn't been erased yet. Anything that was waiting for an answer ended when you chose to close. If you've changed your mind, keep your account."
        }
      </Text>
      {keep.error ? <Announced color="danger">{keep.error.message}</Announced> : null}
      <Button testID="keep-account" label="Keep my account" disabled={keep.isPending} onPress={onKeep} />
      <Button testID="closing-sign-out" kind="secondary" label={signingOut ? 'Signing out…' : 'Sign out'} disabled={signingOut} onPress={() => void signOut()} />
    </Screen>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <ApiProvider value={defaultApis}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Navigator />
        </SessionProvider>
      </QueryClientProvider>
    </ApiProvider>
  );
}

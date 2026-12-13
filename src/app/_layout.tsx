import { focusManager, MutationCache, QueryCache, QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, AppState, useColorScheme } from 'react-native';

import { ApiProvider, useApis } from '@/api/ApiProvider';
import { ApiError } from '@/api/contract';
import { defaultApis } from '@/api/default';
import { keys, useAcceptStoryInvite, useAcceptStoryInviteCode, useCancelAccountClosure } from '@/api/hooks';
import { acceptPendingInvite } from '@/auth/pendingInvite';
import { SessionProvider, useSession } from '@/auth/SessionProvider';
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

export function makeQueryClient() {
  // The account was set to close, perhaps on another device (CL-2): refresh me,
  // so the session moves to the closing screen.
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.kind === 'closing') void client.invalidateQueries({ queryKey: keys.me });
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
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

  // An invite link opened before signing up: accept it once the account is ready (ACT-02).
  const acceptInvite = useAcceptStoryInvite().mutateAsync;
  // Or a code typed before the name step (ACT-R4-01).
  const acceptInviteCode = useAcceptStoryInviteCode().mutateAsync;
  useEffect(() => {
    if (session.status !== 'ready') return;
    // Taken from the device once, before the call, so it is never accepted twice.
    void acceptPendingInvite(
      acceptInvite,
      (storyId) => requestAnimationFrame(() => router.push(`/story/${storyId}`)),
      (message) => Alert.alert("Couldn't open the invite", message),
      acceptInviteCode,
    );
  }, [session.status, acceptInvite, acceptInviteCode]);

  if (session.status === 'loading') return null;
  if (session.status === 'error') {
    return (
      <Screen>
        <EmptyState
          title="Can't load your account"
          body={session.message}
          action={<Button label="Try again" onPress={session.retry} />}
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
        {/* Typing an invite code: before the name step (welcome) and after (Home). */}
        <Stack.Protected guard={session.status === 'needsOnboarding' || session.status === 'ready'}>
          <Stack.Screen name="invite/code" options={modalOptions('')} />
        </Stack.Protected>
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
          <Stack.Screen name="person/[id]/give" options={modalOptions('')} />
          <Stack.Screen name="person/[id]/book" options={{ title: '' }} />
          <Stack.Screen name="ask/[id]" options={modalOptions('')} />
          <Stack.Screen name="story/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="story/[id]/edit" options={modalOptions('Edit story')} />
          {/* Draws its own "Add your memory" heading (TAP-R4-02). */}
          <Stack.Screen name="story/[id]/memory" options={modalOptions('')} />
          <Stack.Screen name="story/[id]/history" options={{ title: 'History' }} />
          <Stack.Screen name="close-account" options={modalOptions('')} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

/** Signed in while the account is set to close (US-SELF-07): keep it, or sign out. */
export function ClosingScreen({ closesAfter }: { closesAfter: string }) {
  const { auth } = useApis();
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
      {keep.error ? <Text color="danger">{keep.error.message}</Text> : null}
      <Button testID="keep-account" label="Keep my account" disabled={keep.isPending} onPress={onKeep} />
      <Button testID="closing-sign-out" kind="secondary" label="Sign out" onPress={() => void auth.signOut()} />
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

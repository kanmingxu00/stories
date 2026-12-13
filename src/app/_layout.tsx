import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError } from '@/api/contract';
import { defaultApis } from '@/api/default';
import { SessionProvider, useSession } from '@/auth/SessionProvider';
import { Button, EmptyState, Screen } from '@/ui/components';
import { modalOptions } from '@/ui/modal';
import { useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Don't retry permission or not-found errors; they won't change.
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && ['forbidden', 'not_found', 'invalid'].includes(error.kind)),
      },
    },
  });
}

function Navigator() {
  const session = useSession();
  const t = useTheme();
  const scheme = useColorScheme();

  useEffect(() => {
    if (session.status !== 'loading') SplashScreen.hideAsync();
  }, [session.status]);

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
          <Stack.Screen name="story/[id]/history" options={{ title: 'History' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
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

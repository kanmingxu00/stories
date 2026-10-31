import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { StoreProvider, useStore } from '@/store/StoreProvider';
import { useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { ready } = useStore();
  const t = useTheme();
  const scheme = useColorScheme();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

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
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="person/new" options={{ presentation: 'modal', title: 'Add a person' }} />
        <Stack.Screen name="person/[id]" options={{ title: '' }} />
        <Stack.Screen name="story/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="story/[id]/edit" options={{ presentation: 'modal', title: 'Edit story' }} />
        <Stack.Screen name="story/[id]/history" options={{ title: 'History' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <Navigator />
    </StoreProvider>
  );
}

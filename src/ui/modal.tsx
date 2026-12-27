import { router, Stack, type NativeStackNavigationOptions } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

/** Closes a sheet without saving; swipe-down still works too. `word` is "Done" where there is nothing to save. */
export function CancelButton({ word = 'Cancel' }: { word?: string }) {
  const t = useTheme();
  return (
    <Pressable
      testID="modal-cancel"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel={word}
      hitSlop={6}
      style={({ pressed }) => [styles.cancel, { opacity: pressed ? 0.6 : 1 }]}>
      {/* The header has a fixed height, so the label stops growing before it clips (G2.3). */}
      <Text maxFontSizeMultiplier={1.5} style={{ color: t.accent, fontSize: 17 }}>
        {word}
      </Text>
    </Pressable>
  );
}

/** Put on a sheet once its work is done: there is nothing left to cancel. */
export function CloseWithDone() {
  return <Stack.Screen options={{ headerLeft: () => <CancelButton word="Done" /> }} />;
}

/**
 * Options shared by every modal sheet (add person, give, ask, edit story):
 * a worded one-tap Cancel (or "Done", when nothing on it needs saving), so nothing needs a swipe (G2.8, WCAG 2.5.7).
 */
export function modalOptions(title: string, closeWord = 'Cancel'): NativeStackNavigationOptions {
  return { presentation: 'modal', title, headerLeft: () => <CancelButton word={closeWord} /> };
}

const styles = StyleSheet.create({
  cancel: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: space.xs },
});

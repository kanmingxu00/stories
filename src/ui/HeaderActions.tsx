import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './components';
import { space, useTheme } from './theme';

export type HeaderAction = {
  /** The word shown in the bar. */
  text: string;
  /** What VoiceOver says; starts with or contains the shown word ("Share this story"). */
  label: string;
  testID: string;
  onPress: () => void;
};

/**
 * Worded buttons for a screen's top bar (`headerRight`). Words, not icons. The
 * bar has a fixed height, so they stop growing early; press and hold shows
 * them large (G2.3).
 */
export function HeaderActions({ actions }: { actions: HeaderAction[] }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      {actions.map((a) => (
        <Pressable
          key={a.testID}
          testID={a.testID}
          onPress={a.onPress}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          accessibilityShowsLargeContentViewer
          accessibilityLargeContentTitle={a.label}
          hitSlop={6}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
          <Text maxFontSizeMultiplier={1.5} style={{ color: t.accent, fontSize: 17 }}>
            {a.text}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  action: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
});

import { useEffect, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import { Text } from './components';

/**
 * A line that appears by itself ("Couldn't save yet…") and has to be heard as
 * well as seen. React Native's live regions work only on Android, so on iPhone
 * VoiceOver is told: once for each new sentence, after what it is saying now.
 */
export function Announced({ children, ...rest }: Omit<ComponentProps<typeof Text>, 'children'> & { children: string }) {
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(children, { queue: true });
  }, [children]);
  return (
    <Text accessibilityLiveRegion="polite" {...rest}>
      {children}
    </Text>
  );
}

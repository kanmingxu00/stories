import { useEffect, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import { Text } from './components';

/** Says it with VoiceOver or TalkBack, after what is being said now. For news with no line of its own on screen. */
export function announce(words: string) {
  AccessibilityInfo.announceForAccessibilityWithOptions(words, { queue: true });
}

/** On iPhone, says each new sentence once. For a line drawn by something else, like a field's error. */
export function useAnnounced(words: string | undefined) {
  useEffect(() => {
    if (words && Platform.OS === 'ios') announce(words);
  }, [words]);
}

/**
 * A line that appears by itself ("Couldn't save yet…") and has to be heard as
 * well as seen. React Native's live regions work only on Android, so on iPhone
 * VoiceOver is told: once for each new sentence, after what it is saying now.
 */
export function Announced({ children, ...rest }: Omit<ComponentProps<typeof Text>, 'children'> & { children: string }) {
  useAnnounced(children);
  return (
    <Text accessibilityLiveRegion="polite" {...rest}>
      {children}
    </Text>
  );
}

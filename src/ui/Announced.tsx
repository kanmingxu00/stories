import { AccessibilityInfo } from 'react-native';

// Lives with Text and Field, which needs it for its own problems; a file of its own would import in a circle.
export { Announced } from './components';

/** Says it with VoiceOver or TalkBack, after what is being said now. For news with no line of its own on screen. */
export function announce(words: string) {
  AccessibilityInfo.announceForAccessibilityWithOptions(words, { queue: true });
}

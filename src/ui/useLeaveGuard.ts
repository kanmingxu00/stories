import { usePreventRemove } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, type AlertButton } from 'react-native';

/** A button that leaves: its words, or its words and what to do just before leaving. */
type Exit = string | { label: string; onPress?: () => void };

export type LeaveGuard = {
  /** There is something to lose, or a save is running. */
  when: boolean;
  title: string;
  body: string;
  /** Stays on the screen; always the cancel button. */
  stay: string;
  /** Leaves and loses it (destructive). Leave it out when there is no way out yet ("Still saving"). */
  leave?: Exit;
  /** Leaves and keeps it, when what was written is kept on the phone. */
  later?: Exit;
};

/**
 * Asks before a screen closes with something to lose: Cancel, swipe down and
 * back alike. Returns `leaveNow()`, which takes the guard off; call it right
 * before leaving on purpose (after a save). The guard comes back by itself
 * once `when` has been false and is true again.
 */
export function useLeaveGuard({ when, title, body, stay, leave, later }: LeaveGuard): () => void {
  const [off, setOff] = useState(false);
  if (off && !when) setOff(false);

  const disable = usePreventRemove(when && !off, ({ repeat }) => {
    const exit = (to: Exit, style: AlertButton['style']): AlertButton => {
      const { label, onPress } = typeof to === 'string' ? { label: to } : to;
      return {
        text: label,
        style,
        onPress: () => {
          onPress?.();
          setOff(true);
          repeat();
        },
      };
    };
    Alert.alert(title, body, [
      { text: stay, style: 'cancel' },
      ...(later ? [exit(later, 'default')] : []),
      ...(leave ? [exit(leave, 'destructive')] : []),
    ]);
  });

  return useCallback(() => {
    setOff(true);
    disable();
  }, [disable]);
}

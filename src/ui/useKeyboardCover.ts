import { useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, TextInput, type KeyboardEvent, type KeyboardMetrics } from 'react-native';

/** How much of the bottom of the window the keyboard takes: every screen here ends at the bottom of the window. */
function coverOf(frame: KeyboardMetrics | null | undefined): number {
  if (!frame || frame.height === 0) return 0;
  return Math.max(0, Dimensions.get('window').height - frame.screenY);
}

const focused = () => TextInput.State.currentlyFocusedInput();

/**
 * How much of a screen's bottom is under the keyboard while a field on that
 * screen has it, else 0. `onFocus` goes on the view around the fields: a screen
 * kept behind a sheet hears about the keyboard too, and mustn't move for it.
 */
export function useKeyboardCover(on: boolean): { covered: number; onFocus: () => void } {
  const [covered, setCovered] = useState(() => (on ? coverOf(Keyboard.metrics()) : 0));
  const [ours, setOurs] = useState(false);
  /** The field on this screen that last had the keyboard. */
  const field = useRef<ReturnType<typeof focused>>(null);
  useEffect(() => {
    if (!on) return;
    const changed = (e: KeyboardEvent) => {
      Keyboard.scheduleLayoutAnimation(e);
      setCovered(coverOf(e.endCoordinates));
      // Asked each time: iOS can put the keyboard away and bring it back for a
      // field that never lost focus (a second tap), and then no onFocus comes.
      const now = focused();
      setOurs(now !== null && now === field.current);
    };
    const subs = [Keyboard.addListener('keyboardWillChangeFrame', changed), Keyboard.addListener('keyboardWillHide', () => setCovered(0))];
    return () => subs.forEach((s) => s.remove());
  }, [on]);
  const onFocus = () => {
    field.current = focused();
    setOurs(true);
  };
  return { covered: on && ours ? covered : 0, onFocus };
}

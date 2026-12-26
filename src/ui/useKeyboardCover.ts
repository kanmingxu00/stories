import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, type KeyboardEvent, type KeyboardMetrics } from 'react-native';

/** How much of the bottom of the window the keyboard takes: every screen here ends at the bottom of the window. */
function coverOf(frame: KeyboardMetrics | null | undefined): number {
  if (!frame || frame.height === 0) return 0;
  return Math.max(0, Dimensions.get('window').height - frame.screenY);
}

/**
 * How much of a screen's bottom is under the keyboard while a field on that
 * screen has it, else 0. `onFocus` goes on the view around the fields: a screen
 * kept behind a sheet hears about the keyboard too, and mustn't move for it.
 */
export function useKeyboardCover(on: boolean): { covered: number; onFocus: () => void } {
  const [covered, setCovered] = useState(() => (on ? coverOf(Keyboard.metrics()) : 0));
  const [ours, setOurs] = useState(false);
  useEffect(() => {
    if (!on) return;
    const changed = (e: KeyboardEvent) => {
      Keyboard.scheduleLayoutAnimation(e);
      setCovered(coverOf(e.endCoordinates));
    };
    const gone = () => {
      setCovered(0);
      setOurs(false);
    };
    const subs = [Keyboard.addListener('keyboardWillChangeFrame', changed), Keyboard.addListener('keyboardWillHide', gone)];
    return () => subs.forEach((s) => s.remove());
  }, [on]);
  return { covered: on && ours ? covered : 0, onFocus: () => setOurs(true) };
}

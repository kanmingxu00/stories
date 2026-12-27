import { ActionSheetIOS } from 'react-native';

export type MenuItem = { label: string; destructive?: boolean; onPress: () => void };

/** A double tap would stack a second sheet on the first. */
const REPEAT_MS = 600;
let lastShown = -Infinity;

/**
 * The standard iOS menu, with Cancel added last. `tintColor` is the theme's
 * text colour: iOS draws the menu on see-through glass, and the accent sinks
 * into a photo behind it. Destructive ones stay red. No
 * `anchor`: that would make it a popover without a Cancel row.
 */
export function showMenu(items: MenuItem[], tintColor: string): void {
  const now = Date.now();
  const since = now - lastShown;
  // Below zero the phone's clock was set back: that isn't a double tap.
  if (since >= 0 && since < REPEAT_MS) return;
  lastShown = now;
  const destructive = items.flatMap((item, i) => (item.destructive ? [i] : []));
  ActionSheetIOS.showActionSheetWithOptions(
    {
      options: [...items.map((item) => item.label), 'Cancel'],
      cancelButtonIndex: items.length,
      destructiveButtonIndex: destructive.length > 1 ? destructive : destructive[0],
      tintColor,
    },
    // Cancel is past the end of the items, so it does nothing.
    (index) => items[index]?.onPress(),
  );
}

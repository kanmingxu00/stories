import { space } from './theme';

/**
 * Lower bound for the floating native tab bar (bar plus home indicator), used
 * only if the safe area has not reported the bar yet.
 */
export const TAB_BAR_FALLBACK = 96;

/**
 * Bottom padding for a Screen's scroll content. Each native tab is wrapped in
 * its own SafeAreaProvider, so inside a tab `safeBottom` already includes the
 * real tab bar height for this device. Taking the larger of that and the
 * fallback lets the last control scroll fully clear of the bar, where it can be
 * tapped (G2.3).
 */
export function screenBottomPadding({ tab, safeBottom }: { tab?: boolean; safeBottom: number }): number {
  return (tab ? Math.max(safeBottom, TAB_BAR_FALLBACK) : safeBottom) + space.xl;
}

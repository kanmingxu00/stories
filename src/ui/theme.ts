import { Platform, useColorScheme } from 'react-native';

/**
 * Warm, paper-and-ink palette. Contrast for text pairs meets WCAG AA in
 * both schemes. Spacing is a 4pt scale.
 */

const light = {
  background: '#F7F1E8',
  surface: '#FFFCF7',
  surfaceSunken: '#EFE6D8',
  border: '#E3D7C6',
  /** Edge of a text field, its only outline: >= 3:1 on background and surface (G2.2). */
  inputBorder: '#968676',
  text: '#2B231D',
  textMuted: '#6E6157',
  accent: '#A4492A',
  accentText: '#FFFFFF',
  accentSoft: '#F3DFD3',
  mention: '#8A3B1F',
  danger: '#A12B2B',
  dangerSoft: '#F6DCDC',
  success: '#3F6B45',
  /** A switch that is on: >= 3:1 against its white thumb and what it sits on. */
  switchTrack: '#3F6B45',
};

const dark: typeof light = {
  background: '#1B1714',
  surface: '#26201C',
  surfaceSunken: '#14110F',
  border: '#3A322C',
  inputBorder: '#85776B',
  text: '#F3EAE0',
  textMuted: '#B3A598',
  accent: '#E08A64',
  accentText: '#1B1714',
  accentSoft: '#3D2A20',
  mention: '#F0A584',
  danger: '#EE8B8B',
  dangerSoft: '#3E2222',
  success: '#9CC7A2',
  switchTrack: '#5C8A63',
};

export type Palette = typeof light;

export const palettes = { light, dark } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

const serif = Platform.select({ ios: 'ui-serif', default: 'serif' });

export const type = {
  display: { fontFamily: serif, fontSize: 32, lineHeight: 38, fontWeight: '600' as const },
  title: { fontFamily: serif, fontSize: 22, lineHeight: 28, fontWeight: '600' as const },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontFamily: serif, fontSize: 17, lineHeight: 26 },
  /** A story on its own page; cards keep `body`. */
  reading: { fontFamily: serif, fontSize: 19, lineHeight: 30 },
  ui: { fontSize: 16, lineHeight: 22 },
  // Meaningful text is at least 15 pt (D9); labels are sentence case, never capitals.
  caption: { fontSize: 15, lineHeight: 20 },
  overline: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
};

/**
 * The type size for an avatar's initials at each avatar size in use, so the
 * initials add no font size outside the scale above (D9).
 */
export const avatarType = { 32: 'caption', 40: 'ui', 80: 'display' } as const satisfies Record<
  number,
  keyof typeof type
>;
export type AvatarSize = keyof typeof avatarType;

/**
 * How far a text variant may grow with Dynamic Type. Big serif titles stop
 * growing at about the size body text reaches at the largest setting (17 pt
 * x ~3.1 = ~53 pt), so a title is never smaller than the text under it and
 * long words in titles break less; body and ui text scale fully (G2.3, D9).
 * Reading text stops at the same ~53 pt.
 */
export const maxFontScale: Partial<Record<keyof typeof type, number>> = { display: 1.7, title: 2.4, reading: 2.8 };

/** Above this Dynamic Type scale, side-by-side controls stack in a column (G2.3). */
export const STACK_FONT_SCALE = 1.35;

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

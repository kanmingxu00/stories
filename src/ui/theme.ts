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
  text: '#2B231D',
  textMuted: '#6E6157',
  accent: '#A4492A',
  accentText: '#FFFFFF',
  accentSoft: '#F3DFD3',
  mention: '#8A3B1F',
  danger: '#A12B2B',
  dangerSoft: '#F6DCDC',
  success: '#3F6B45',
};

const dark: typeof light = {
  background: '#1B1714',
  surface: '#26201C',
  surfaceSunken: '#14110F',
  border: '#3A322C',
  text: '#F3EAE0',
  textMuted: '#B3A598',
  accent: '#E08A64',
  accentText: '#1B1714',
  accentSoft: '#3D2A20',
  mention: '#F0A584',
  danger: '#EE8B8B',
  dangerSoft: '#3E2222',
  success: '#9CC7A2',
};

export type Palette = typeof light;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

const serif = Platform.select({ ios: 'ui-serif', default: 'serif' });

export const type = {
  display: { fontFamily: serif, fontSize: 32, lineHeight: 38, fontWeight: '600' as const },
  title: { fontFamily: serif, fontSize: 22, lineHeight: 28, fontWeight: '600' as const },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontFamily: serif, fontSize: 17, lineHeight: 26 },
  ui: { fontSize: 16, lineHeight: 22 },
  caption: { fontSize: 13, lineHeight: 18 },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const, letterSpacing: 0.8 },
};

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

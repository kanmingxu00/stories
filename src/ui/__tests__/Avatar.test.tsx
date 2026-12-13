import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Avatar, initials } from '../Avatar';
import * as theme from '../theme';

describe('initials', () => {
  it('uses the first and last words', () => {
    expect(initials('Walter Rivera')).toBe('WR');
    expect(initials('June Maria Rivera')).toBe('JR');
  });
  it('handles one word and blanks', () => {
    expect(initials('Dad')).toBe('D');
    expect(initials('  ')).toBe('?');
  });
});

describe('US-A11Y-01: avatar font sizes come from theme.ts', () => {
  const themeSizes = new Set(Object.values(theme.type).map((v) => v.fontSize));
  // Initials are decorative and hidden from VoiceOver, so look past that.
  const fontSize = (text: string) =>
    StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style).fontSize;

  it('has a theme type variant for each avatar size in use', () => {
    const table = (theme as Record<string, unknown>).avatarType as Record<number, keyof typeof theme.type>;
    expect(table).toEqual({ 32: 'caption', 40: 'ui', 80: 'display' });
  });

  it.each([
    [32, 'caption'],
    [40, 'ui'],
    [80, 'display'],
  ] as const)('size %i uses the %s size', async (size, variant) => {
    await render(<Avatar name="Walter Rivera" size={size} />);
    expect(fontSize('WR')).toBe(theme.type[variant].fontSize);
    expect(themeSizes.has(fontSize('WR'))).toBe(true);
  });

  it('uses the default size when none is given', async () => {
    await render(<Avatar name="June Rivera" />);
    expect(fontSize('JR')).toBe(theme.type.ui.fontSize);
  });
});

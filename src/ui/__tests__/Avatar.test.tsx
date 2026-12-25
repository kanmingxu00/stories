import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewProps } from 'react-native';

import { Avatar, initials } from '../Avatar';
import * as theme from '../theme';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: ViewProps) => <View {...p} /> };
});
const mockPhoto = { source: null as { uri: string } | null, onLoad: jest.fn(), onError: jest.fn() };
const mockUsePhotoUrl = jest.fn((..._: unknown[]) => mockPhoto);
jest.mock('@/photos/usePhotoUrl', () => ({ usePhotoUrl: (...a: unknown[]) => mockUsePhotoUrl(...a) }));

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

describe('US-SELF-04: the photo of a page', () => {
  const hidden = { includeHiddenElements: true };

  it('US-SELF-04: shows it over the initials, hidden from VoiceOver with them', async () => {
    mockPhoto.source = { uri: 'https://photos.test/face' };
    await render(<Avatar name="Walter Rivera" size={80} photo="face-1" />);
    expect(mockUsePhotoUrl).toHaveBeenLastCalledWith('face-1', 'card');
    const picture = screen.getByTestId('avatar-photo', hidden);
    expect(picture.props).toMatchObject({ source: mockPhoto.source, cachePolicy: 'memory' });
    expect(screen.queryByTestId('avatar-photo')).toBeNull();
    // The initials stay underneath until it is drawn.
    expect(screen.getByText('WR', hidden)).toBeTruthy();
    await fireEvent(picture, 'error');
    expect(mockPhoto.onError).toHaveBeenCalled();
  });

  it('US-SELF-04: while it loads, or when it can’t, the initials are all there is', async () => {
    mockPhoto.source = null;
    await render(<Avatar name="Walter Rivera" photo="face-1" />);
    expect(screen.queryByTestId('avatar-photo', hidden)).toBeNull();
    expect(screen.getByText('WR', hidden)).toBeTruthy();
  });

  it('US-SELF-04: with no photo it asks for nothing', async () => {
    mockUsePhotoUrl.mockClear();
    await render(<Avatar name="Walter Rivera" photo={null} />);
    expect(mockUsePhotoUrl).not.toHaveBeenCalled();
  });
});

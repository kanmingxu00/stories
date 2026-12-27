import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { HeaderActions } from '../HeaderActions';
import { palettes, space } from '../theme';

const actions = (onShare = jest.fn(), onMore = jest.fn()) => [
  { text: 'Share', label: 'Share this story', testID: 'story-share', onPress: onShare },
  { text: 'More', label: 'More for this story', testID: 'story-more', onPress: onMore },
];

describe('HeaderActions', () => {
  it('US-A11Y-02: shows words, and says what each one acts on, in order', async () => {
    const onShare = jest.fn();
    const onMore = jest.fn();
    await render(<HeaderActions actions={actions(onShare, onMore)} />);
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['Share this story', 'More for this story']);
    expect(screen.getByText('Share')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('story-more'));
    expect(onMore).toHaveBeenCalledTimes(1);
    expect(onShare).not.toHaveBeenCalled();
  });

  it('US-A11Y-03: each is at least 44 x 44, apart, 17 pt in the accent colour', async () => {
    await render(<HeaderActions actions={actions()} />);
    const share = screen.getByTestId('story-share');
    expect(StyleSheet.flatten(share.props.style)).toMatchObject({ minHeight: 44, minWidth: 44 });
    expect(StyleSheet.flatten(share.parent!.props.style)).toMatchObject({ flexDirection: 'row', gap: space.lg });
    expect(StyleSheet.flatten(screen.getByText('Share').props.style)).toMatchObject({ fontSize: 17, color: palettes.light.accent });
  });

  it('US-A11Y-01: words stop growing before the bar clips them; press and hold shows them large', async () => {
    await render(<HeaderActions actions={actions()} />);
    expect(screen.getByText('Share').props.maxFontSizeMultiplier).toBe(1.5);
    expect(screen.getByTestId('story-share').props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Share this story',
    });
  });
});

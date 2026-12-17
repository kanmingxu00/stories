import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button, Chip, EmptyState, Segmented } from '@/ui/components';

const mockUseWindowDimensions = jest.fn();
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) ?? {};

/** The Pressable's style may be a function of { pressed }. */
const pressableStyle = (node: { props: { style?: unknown } }) => {
  const s = node.props.style;
  return StyleSheet.flatten((typeof s === 'function' ? s({ pressed: false }) : s) as never) ?? {};
};

const OPTIONS = [
  { value: 'recent', label: 'Recently added' },
  { value: 'when', label: 'When it happened' },
] as const;

function mockFontScale(fontScale: number) {
  mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
}

beforeEach(() => mockFontScale(1));

describe('US-A11Y-03: controls are at least 44 pt and selection is not colour alone', () => {
  it('a small button is at least 44 pt tall without relying on hitSlop', async () => {
    await render(<Button small label="Make owner" onPress={() => {}} />);
    const button = screen.getByRole('button', { name: 'Make owner' });
    expect(pressableStyle(button).minHeight).toBeGreaterThanOrEqual(44);
    expect(flat(screen.getByText('Make owner')).fontSize).toBeGreaterThanOrEqual(16);
  });

  it('a chip is at least 44 pt tall with a 16 pt label', async () => {
    await render(<Chip label="Dad" onPress={() => {}} />);
    const chip = screen.getByRole('button', { name: 'Dad' });
    expect(pressableStyle(chip).minHeight).toBeGreaterThanOrEqual(44);
    expect(flat(screen.getByText('Dad')).fontSize).toBeGreaterThanOrEqual(16);
  });

  it('a selected chip shows a check mark; an unselected one does not', async () => {
    const { rerender } = await render(<Chip label="Around then" onPress={() => {}} />);
    expect(screen.queryByText('✓', { includeHiddenElements: true })).toBeNull();
    await rerender(<Chip label="Around then" selected onPress={() => {}} />);
    expect(screen.getByText('✓', { includeHiddenElements: true })).toBeOnTheScreen();
    // The name read aloud stays the plain label; the state is announced as selected.
    const chip = screen.getByRole('button', { name: 'Around then' });
    expect(chip.props.accessibilityState).toMatchObject({ selected: true });
  });

  it('each segmented option is at least 44 pt tall with a 16 pt label', async () => {
    await render(<Segmented label="Sort" options={[...OPTIONS]} value="recent" onChange={() => {}} />);
    for (const o of OPTIONS) {
      const tab = screen.getByRole('tab', { name: o.label });
      expect(pressableStyle(tab).minHeight).toBeGreaterThanOrEqual(44);
      expect(flat(screen.getByText(o.label)).fontSize).toBeGreaterThanOrEqual(16);
    }
  });
});

describe('US-A11Y-01: Segmented stacks at large text sizes', () => {
  it('keeps options side by side at the default text size', async () => {
    mockFontScale(1);
    await render(<Segmented label="Sort" options={[...OPTIONS]} value="recent" onChange={() => {}} />);
    expect(flat(screen.getByLabelText('Sort')).flexDirection).toBe('row');
  });

  it('stacks options in a column when fontScale is above 1.35', async () => {
    mockFontScale(1.6);
    await render(<Segmented label="Sort" options={[...OPTIONS]} value="recent" onChange={() => {}} />);
    expect(flat(screen.getByLabelText('Sort')).flexDirection).toBe('column');
  });
});

describe('US-A11Y-02: the EmptyState title is a heading', () => {
  it('marks the title as a header for the VoiceOver headings rotor', async () => {
    await render(<EmptyState title="Can't open this invite" body="Ask Walter for a new one." />);
    expect(screen.getByRole('header', { name: "Can't open this invite" })).toBeOnTheScreen();
  });
});

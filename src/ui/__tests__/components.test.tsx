import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text as RNText } from 'react-native';

import { ActionFooter, Button, Chip, EmptyState, Field, Screen, Segmented, Text } from '@/ui/components';
import { TAB_BAR_FALLBACK } from '@/ui/insets';
import { palettes, radius, space, type } from '@/ui/theme';

const mockInsets = { top: 0, bottom: 34, left: 0, right: 0 };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }));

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

describe('US-A11Y-03: every enabled secondary button has an edge you can see (VIS-4)', () => {
  it.each(['primary', 'secondary', 'danger', 'ghost'] as const)('a %s button keeps a 1 pt edge, so nothing shifts when it is disabled', async (kind) => {
    const { rerender } = await render(<Button kind={kind} label="Go" onPress={() => {}} />);
    const edge = () => pressableStyle(screen.getByRole('button', { name: 'Go' }));
    expect(edge().borderWidth).toBe(1);
    expect(edge().borderColor).toBe(kind === 'secondary' ? palettes.light.inputBorder : 'transparent');
    await rerender(<Button kind={kind} disabled label="Go" onPress={() => {}} />);
    expect(edge().borderWidth).toBe(1);
    expect(edge().borderColor).toBe(palettes.light.border);
  });
});

describe('US-A11Y-01: labels that wrap stay centred and inside their shape (VIS-5)', () => {
  it('a button label is centred with room above and below; one line keeps its height', async () => {
    await render(<Button label="Write down a story Dad told" onPress={() => {}} />);
    const s = pressableStyle(screen.getByRole('button', { name: 'Write down a story Dad told' }));
    expect(flat(screen.getByText('Write down a story Dad told')).textAlign).toBe('center');
    expect(s.paddingVertical).toBe(space.sm);
    expect(type.ui.lineHeight + 2 * space.sm + 2).toBeLessThanOrEqual(44);
  });

  it('a button label can stop growing where it would crowd out the words', async () => {
    await render(<Button label="Save story" maxFontSizeMultiplier={1.5} onPress={() => {}} />);
    expect(screen.getByText('Save story').props.maxFontSizeMultiplier).toBe(1.5);
  });

  it('a chip is a pill at the default size, and a roomier rounded box at large text', async () => {
    const { rerender } = await render(<Chip testID="ask" label="Ask about June Rivera" onPress={() => {}} />);
    expect(pressableStyle(screen.getByTestId('ask')).borderRadius).toBe(radius.pill);
    mockFontScale(3);
    await rerender(<Chip testID="ask" label="Ask about June Rivera" onPress={() => {}} />);
    const s = pressableStyle(screen.getByTestId('ask'));
    expect(s.borderRadius).toBe(radius.lg);
    expect(s.paddingHorizontal).toBe(space.lg);
    expect(flat(screen.getByText('Ask about June Rivera')).flexShrink).toBe(1);
  });

  it('a chip that is only a name takes a testID too', async () => {
    await render(<Chip testID="who" label="Dad" />);
    expect(screen.getByTestId('who')).toHaveTextContent('Dad');
  });
});

describe('US-A11Y-01: words sit in the middle of a one-line field (VIS-6)', () => {
  it('a one-line field sets no line height and keeps a 44 pt target; a story field keeps its line height', async () => {
    await render(
      <>
        <Field label="Title" value="" onChangeText={() => {}} />
        <Field label="Note" multiline value="" onChangeText={() => {}} />
      </>,
    );
    const title = flat(screen.getByLabelText('Title'));
    expect(title.lineHeight).toBeUndefined();
    expect(title.fontSize).toBe(type.ui.fontSize);
    expect(title.minHeight).toBeGreaterThanOrEqual(44);
    expect(flat(screen.getByLabelText('Note')).lineHeight).toBe(type.body.lineHeight);
  });
});

describe('US-A11Y-03: text buttons line up with what is around them (VIS-10)', () => {
  const box = () => pressableStyle(screen.getByRole('button', { name: 'Change' }));

  it.each([
    [true, space.lg],
    [false, space.xl],
  ])('cancels its own padding on the asked side (small: %s)', async (small, pad) => {
    const { rerender } = await render(<Button kind="ghost" small={small} align="start" label="Change" onPress={() => {}} />);
    expect(box()).toMatchObject({ marginLeft: -pad, alignItems: 'flex-start' });
    expect(box().marginRight).toBeUndefined();
    await rerender(<Button kind="ghost" small={small} align="end" label="Change" onPress={() => {}} />);
    expect(box()).toMatchObject({ marginRight: -pad, alignItems: 'flex-end' });
    expect(box().marginLeft).toBeUndefined();
    expect(box().minHeight).toBeGreaterThanOrEqual(44);
  });

  it('end becomes start once things stack at large text', async () => {
    mockFontScale(3);
    await render(<Button kind="ghost" small align="end" label="Change" onPress={() => {}} />);
    expect(box()).toMatchObject({ marginLeft: -space.lg, alignItems: 'flex-start' });
    expect(flat(screen.getByText('Change')).textAlign).toBe('left');
  });

  it('does nothing to a button with a visible shape, or a ghost that did not ask', async () => {
    const { rerender } = await render(<Button kind="secondary" align="start" label="Change" onPress={() => {}} />);
    expect(box().marginLeft).toBeUndefined();
    expect(box().alignItems).toBe('center');
    await rerender(<Button kind="ghost" label="Change" onPress={() => {}} />);
    expect(box().marginLeft).toBeUndefined();
    expect(box().alignItems).toBe('center');
  });

  it('a disabled one draws no box, which would hang outside the page edge', async () => {
    await render(<Button kind="ghost" align="start" disabled label="Change" onPress={() => {}} />);
    expect(box()).toMatchObject({ backgroundColor: 'transparent', borderColor: 'transparent' });
    expect(flat(screen.getByText('Change')).color).toBe(palettes.light.textMuted);
  });

  it('a danger ghost has danger words and no fill', async () => {
    await render(<Button kind="ghost" danger label="Change" onPress={() => {}} />);
    expect(box().backgroundColor).toBe('transparent');
    expect(flat(screen.getByText('Change')).color).toBe(palettes.light.danger);
  });
});

describe('US-A11Y-01: empty screens (VIS-11)', () => {
  it('the title is centred like the words under it, with less padding at large text', async () => {
    const node = () => <EmptyState title="What is one thing you remember about a parent or grandparent?" body="Start there." />;
    const { rerender } = await render(node());
    const title = () => screen.getByRole('header');
    expect(flat(title()).textAlign).toBe('center');
    expect(flat(title().parent!).padding).toBe(space.xl);
    mockFontScale(3);
    await rerender(node());
    expect(flat(title().parent!).padding).toBe(space.md);
  });
});

describe('US-A11Y-03: the selected option stands out (VIS-12)', () => {
  it('has an edge and full-strength words; the others are muted, and nothing shifts', async () => {
    await render(<Segmented label="Sort" options={[...OPTIONS]} value="recent" onChange={() => {}} />);
    const [on, off] = OPTIONS.map((o) => ({
      box: pressableStyle(screen.getByRole('tab', { name: o.label })),
      text: flat(screen.getByText(o.label)),
    }));
    expect(on.box).toMatchObject({ borderWidth: 1, borderColor: palettes.light.inputBorder });
    expect(off.box).toMatchObject({ borderWidth: 1, borderColor: 'transparent' });
    expect(on.text.color).toBe(palettes.light.text);
    expect(off.text.color).toBe(palettes.light.textMuted);
    expect(screen.queryByText('✓', { includeHiddenElements: true })).toBeNull();
  });
});

describe('US-A11Y-01: the last line of wrapped words is never lost', () => {
  // iOS draws "Write it dow" and an empty line when a text box comes out a pixel short of its lines.
  const line = (name: string, most = Infinity, at = 3.571) => (flat(screen.getByText(name)).lineHeight as number) * Math.min(at, most) * 3;

  it.each([1, 1.353, 1.786, 2.643, 3.143, 3.571])('US-A11Y-01: at text size %s every line is a whole number of pixels', async (scale) => {
    mockFontScale(scale);
    await render(
      <>
        <Button label="Write it down" onPress={() => {}} />
        <Text variant="body">Words</Text>
        <Text variant="title">Title</Text>
        <Text maxFontSizeMultiplier={1.5}>Capped</Text>
      </>,
    );
    const lines = [line('Write it down', undefined, scale), line('Words', undefined, scale), line('Title', 2.4, scale), line('Capped', 1.5, scale)];
    for (const px of lines) expect(px).toBeCloseTo(Math.round(px), 4);
    expect(lines[0]).toBeCloseTo(22 * scale * 3, -1);
  });
});

describe('Screen: an action beside the title, and a footer that stays put', () => {
  const content = () => StyleSheet.flatten(screen.getByTestId('screen-scroll').props.contentContainerStyle) as { paddingBottom: number };

  it('US-A11Y-01: the title gives way to the action, side by side even at large text', async () => {
    mockFontScale(3);
    const onPress = jest.fn();
    await render(
      <Screen title="Stories" titleAction={<Button label="Search people and stories" onPress={onPress} />}>
        <RNText>Feed</RNText>
      </Screen>,
    );
    const title = screen.getByRole('header', { name: 'Stories' });
    expect(flat(title).flexShrink).toBe(1);
    expect(flat(title.parent!).flexDirection).toBe('row');
    await fireEvent.press(screen.getByRole('button', { name: 'Search people and stories' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('US-COMPOSE-05: with a footer the scroll content leaves the safe area to the footer', async () => {
    const { rerender } = await render(
      <Screen tab footer={<RNText>Save</RNText>}>
        <RNText>Words</RNText>
      </Screen>,
    );
    expect(content().paddingBottom).toBe(space.xl);
    await rerender(
      <Screen tab>
        <RNText>Words</RNText>
      </Screen>,
    );
    expect(content().paddingBottom).toBe(TAB_BAR_FALLBACK + space.xl);
  });

  it('US-COMPOSE-05: moves its content for the keyboard itself only when no bar rides on it', async () => {
    const { rerender } = await render(<Screen>{null}</Screen>);
    expect(screen.getByTestId('screen-scroll').props.automaticallyAdjustKeyboardInsets).toBe(true);
    await rerender(<Screen keyboardBar={<RNText>Done</RNText>}>{null}</Screen>);
    expect(screen.getByTestId('screen-scroll').props.automaticallyAdjustKeyboardInsets).toBe(false);
  });

  it.each([
    [true, TAB_BAR_FALLBACK + space.sm],
    [false, 34 + space.sm],
  ])('US-COMPOSE-05: the footer is opaque and clears the bar below it (tab: %s)', async (tab, bottom) => {
    await render(
      <ActionFooter tab={tab} testID="footer">
        <RNText>Save</RNText>
      </ActionFooter>,
    );
    expect(flat(screen.getByTestId('footer'))).toMatchObject({
      backgroundColor: palettes.light.background,
      borderTopColor: palettes.light.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: space.lg,
      paddingTop: space.md,
      gap: space.sm,
      paddingBottom: bottom,
    });
  });
});

describe('US-A11Y-01: example text in a field on one line', () => {
  const example = () => screen.queryByText('Dad', { includeHiddenElements: true });
  it('US-A11Y-01: is drawn by the app at the size of what is typed, and goes once something is', async () => {
    const { rerender } = await render(<Field label="Name" placeholder="Dad" value="" />);
    const field = screen.getByLabelText('Name');
    expect(flat(example()!)).toMatchObject({ fontSize: type.ui.fontSize, color: palettes.light.textMuted });
    expect(flat(field).fontSize).toBe(type.ui.fontSize);
    // iOS's own stays for VoiceOver, unseen; ours isn't read as well.
    expect(field.props).toMatchObject({ placeholder: 'Dad', placeholderTextColor: 'transparent' });
    expect(screen.queryByText('Dad')).toBeNull();
    await rerender(<Field label="Name" placeholder="Dad" value="Pop" />);
    expect(example()).toBeNull();
  });
});

it('US-VERSION-02: a page with only a line under its header still shows the line', async () => {
  await render(
    <Screen subtitle="Every change is kept.">
      <RNText>Words</RNText>
    </Screen>,
  );
  expect(screen.getByText('Every change is kept.')).toBeOnTheScreen();
  expect(screen.queryByRole('header')).toBeNull();
});

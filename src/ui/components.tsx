import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { screenBottomPadding, TAB_BAR_FALLBACK } from './insets';
import { useKeyboardCover } from './useKeyboardCover';
import { maxFontScale, radius, space, STACK_FONT_SCALE, type, useTheme, type Palette } from './theme';

type Variant = keyof typeof type;

/**
 * A line height that is a whole number of the screen's pixels once iOS has
 * grown it with the text size. With part of a pixel in every line, a text box
 * can come out one pixel too short for its last line, by where it sits on the
 * page, and iOS then draws "Write it dow" and nothing under it (G2.3).
 */
export function wholeLine(lineHeight: number, scale: number, pixels: number): number {
  return Math.round(lineHeight * scale * pixels) / pixels / scale;
}

export function Text({
  variant = 'ui',
  muted,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; muted?: boolean; color?: keyof Palette }) {
  const t = useTheme();
  const c = color ? t[color] : muted ? t.textMuted : t.text;
  const { fontScale, scale: pixels } = useWindowDimensions();
  const most = rest.maxFontSizeMultiplier ?? maxFontScale[variant];
  const lineHeight = wholeLine(type[variant].lineHeight, most ? Math.min(most, fontScale) : fontScale, pixels);
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={most}
      style={[type[variant], { lineHeight, color: c }, style]}
    />
  );
}

/**
 * A line that appears by itself ("Couldn't save yet…") and has to be heard as
 * well as seen. React Native's live regions work only on Android, so on iPhone
 * VoiceOver is told: once for each new sentence, after what it is saying now.
 */
export function Announced({ children, ...rest }: Omit<ComponentProps<typeof Text>, 'children'> & { children: string }) {
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(children, { queue: true });
  }, [children]);
  return (
    <Text accessibilityLiveRegion="polite" {...rest}>
      {children}
    </Text>
  );
}

const PageScroll = createContext<RefObject<ComponentRef<typeof ScrollView> | null> | null>(null);

/**
 * A field with its buttons under it, all of it above the keyboard: iOS itself
 * only makes sure of the field.
 */
export function AboveKeyboard({ children }: { children: ReactNode }) {
  const page = useContext(PageScroll);
  const all = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (e) => {
      all.current?.measureInWindow((_x, top, _w, height) => {
        const under = top + height + space.md - e.endCoordinates.screenY;
        const inner = page?.current?.getInnerViewRef();
        // The page starts at the top of the window, so its content's place says how far it is scrolled.
        if (under > 0) inner?.measureInWindow((_ix, at) => page?.current?.scrollTo({ y: under - at, animated: true }));
      });
    });
    return () => shown.remove();
  }, [page]);
  return (
    <View ref={all} collapsable={false}>
      {children}
    </View>
  );
}

/**
 * Scrollable page. `tab` screens draw their own large title under the status
 * bar; stack screens rely on the native header.
 */
export function Screen({
  title,
  titleAction,
  subtitle,
  tab,
  children,
  footer,
  keyboardBar,
  onRefresh,
}: {
  title?: string;
  /** One small control on the title's row; it stays beside the title at every text size. */
  titleAction?: ReactNode;
  subtitle?: string;
  tab?: boolean;
  children: ReactNode;
  /** Stays below the scrolling content; see ActionFooter, which clears the safe area. */
  footer?: ReactNode;
  /** Takes the footer's place on top of the keyboard, whichever field is typed in (iOS). */
  keyboardBar?: ReactNode;
  /** Enables pull-to-refresh. */
  onRefresh?: () => Promise<unknown>;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const barred = !!keyboardBar && Platform.OS === 'ios';
  const { covered, onFocus } = useKeyboardCover(barred);
  return (
    <View style={{ flex: 1, backgroundColor: t.background }} onFocus={barred ? onFocus : undefined}>
      <ScrollView
        ref={scroll}
        testID="screen-scroll"
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} /> : undefined}
        contentInsetAdjustmentBehavior={tab ? 'never' : 'automatic'}
        automaticallyAdjustKeyboardInsets={!barred}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: tab ? insets.top + space.lg : space.lg,
          paddingHorizontal: space.lg,
          paddingBottom: footer ? space.xl : screenBottomPadding({ tab, safeBottom: insets.bottom }),
          gap: space.lg,
        }}>
        {title || subtitle ? (
          <View style={{ gap: space.xs }}>
            {title ? (
              <View style={styles.titleRow}>
                <Text variant="display" accessibilityRole="header" style={{ flexShrink: 1 }}>
                  {title}
                </Text>
                {titleAction}
              </View>
            ) : null}
            {subtitle ? <Text muted>{subtitle}</Text> : null}
          </View>
        ) : null}
        <PageScroll.Provider value={scroll}>{children}</PageScroll.Provider>
      </ScrollView>
      <View style={covered > 0 ? styles.hidden : undefined}>{footer}</View>
      {barred ? <View style={covered > 0 ? { paddingBottom: covered } : styles.hidden}>{keyboardBar}</View> : null}
    </View>
  );
}

/**
 * The main action, pinned under a Screen's scrolling content (`footer`).
 * Opaque, so the words scrolling behind never show through it. `tab`: the
 * screen sits behind the floating tab bar, so clear that too.
 */
export function ActionFooter({ tab, children, testID }: { tab?: boolean; children: ReactNode; testID?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID={testID}
      style={[
        styles.actionFooter,
        {
          backgroundColor: t.background,
          borderTopColor: t.border,
          paddingBottom: (tab ? Math.max(insets.bottom, TAB_BAR_FALLBACK) : insets.bottom) + space.sm,
        },
      ]}>
      {children}
    </View>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const base = [styles.card, { backgroundColor: t.surface, borderColor: t.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  small,
  align,
  danger,
  maxFontSizeMultiplier,
  testID,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  small?: boolean;
  /**
   * Ghost only: put the words on that edge of the space around them, by
   * cancelling the invisible padding there. The target keeps its size. When
   * things stack at large text, `end` becomes `start`. In a row of several,
   * give it to the outer button only.
   */
  align?: 'start' | 'end';
  /** Ghost only: words in the danger colour, for a quiet way to delete something. */
  danger?: boolean;
  /** Caps the label's growth, for buttons pinned over the content. */
  maxFontSizeMultiplier?: number;
  testID?: string;
  /** When the label alone doesn't say what it acts on (a list of rows). */
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  // At large text a label can wrap to several lines; a pill would turn into a circle (G2.3).
  const roomy = useStacked();
  // Disabled buttons of every kind are neutral, so the field to fill in stays the focal point (D9).
  const edge = kind === 'ghost' && align ? (roomy ? 'start' : align) : undefined;
  const pull = small ? -space.lg : -space.xl;
  const bg = disabled ? (edge ? 'transparent' : t.surfaceSunken) : { primary: t.accent, secondary: t.surface, danger: t.dangerSoft, ghost: 'transparent' }[kind];
  const fg = disabled ? t.textMuted : { primary: t.accentText, secondary: t.text, danger: t.danger, ghost: danger ? t.danger : t.accent }[kind];
  // The edge of a secondary button is its only shape on a card, so it must be visible (VIS-4).
  const border = disabled ? (edge ? 'transparent' : t.border) : kind === 'secondary' ? t.inputBorder : 'transparent';
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        roomy && { borderRadius: radius.lg },
        edge === 'start' && { marginLeft: pull, alignItems: 'flex-start' },
        edge === 'end' && { marginRight: pull, alignItems: 'flex-end' },
        { backgroundColor: bg, borderColor: border, opacity: !disabled && pressed ? 0.8 : 1 },
      ]}>
      <Text
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={{ color: fg, fontWeight: '600', fontSize: 16, textAlign: edge === 'start' ? 'left' : edge === 'end' ? 'right' : 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  maxFontSizeMultiplier,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Caps the label's growth, for chips pinned over the content. */
  maxFontSizeMultiplier?: number;
  testID?: string;
}) {
  const t = useTheme();
  // Like buttons: a wrapped name would spill out of a pill's curved ends (G2.3).
  const roomy = useStacked();
  // A chip that does nothing is just a name, so it must not look tappable (D9).
  if (!onPress && !selected) {
    return (
      <Text testID={testID} maxFontSizeMultiplier={maxFontSizeMultiplier} style={{ fontWeight: '600', paddingVertical: space.sm }}>
        {label}
      </Text>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        roomy && { borderRadius: radius.lg, paddingHorizontal: space.lg },
        { backgroundColor: selected ? t.accent : t.accentSoft },
      ]}>
      {/* Selection is shown by a check mark as well as colour (G2.5). */}
      {selected ? (
        <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: t.accentText, fontWeight: '600' }}>
          ✓
        </Text>
      ) : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={{ color: selected ? t.accentText : t.mention, fontWeight: '600', flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** True at the largest text sizes, where side-by-side controls should stack (G2.3). */
export function useStacked(): boolean {
  return useWindowDimensions().fontScale > STACK_FONT_SCALE;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** Read-only, e.g. once the choice has been sent. */
  disabled?: boolean;
}) {
  const t = useTheme();
  // At the largest text sizes half-width options break words mid-way; stack them instead (G2.3).
  const stacked = useStacked();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[styles.segmented, stacked && styles.segmentedStacked, { backgroundColor: t.surfaceSunken }, disabled && { opacity: 0.6 }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled }}
            style={[styles.segment, stacked && styles.segmentStacked, selected && { backgroundColor: t.surface, borderColor: t.inputBorder }]}>
            <Text muted={!selected} style={{ fontWeight: selected ? '600' : '400', textAlign: 'center' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A text field on one line, drawing its own example text. iOS keeps the size of
 * the field's earlier use for its own, so at large text it came out tiny and cut
 * off at the bottom edge; that one stays for VoiceOver, unseen.
 */
export function LineInput({ style, placeholder, ...rest }: TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const t = useTheme();
  const { paddingHorizontal } = StyleSheet.flatten(style) ?? {};
  return (
    <View>
      <TextInput rejectResponderTermination={false} selectionColor={t.accent} {...rest} placeholder={placeholder} placeholderTextColor="transparent" style={[{ fontSize: type.ui.fontSize }, style]} />
      {placeholder && !rest.value ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, { justifyContent: 'center', paddingHorizontal }]}>
          <Text muted numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.3} style={{ lineHeight: undefined }}>
            {placeholder}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function Field({
  label,
  hint,
  error,
  style,
  multiline,
  ...rest
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const t = useTheme();
  const box: StyleProp<TextStyle> = [
    styles.input,
    multiline && { minHeight: 180, textAlignVertical: 'top' },
    { color: t.text, backgroundColor: t.surface, borderColor: error ? t.danger : t.inputBorder },
    style,
  ];
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="overline" muted>
        {label}
      </Text>
      {multiline ? (
        // The page scrolls, not the words inside the field, and a swipe on them is not a tap.
        <TextInput scrollEnabled={false} rejectResponderTermination={false} selectionColor={t.accent} {...rest} multiline accessibilityLabel={label} placeholderTextColor={t.textMuted} style={[type.body, box]} />
      ) : (
        // One line: a line height would push the words to the bottom of the box on iOS (VIS-6).
        <LineInput {...rest} accessibilityLabel={label} style={[{ minHeight: 48 }, box]} />
      )}
      {error ? (
        <Announced variant="caption" color="danger">
          {error}
        </Announced>
      ) : hint ? (
        <Text variant="caption" muted>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionHeader({ title, action, testID }: { title: string; action?: ReactNode; testID?: string }) {
  // At the largest text sizes the action drops below the title instead of being clipped (G2.3).
  const stacked = useStacked();
  return (
    <View testID={testID} style={[styles.sectionHeader, stacked && styles.sectionHeaderStacked]}>
      <Text variant="overline" muted accessibilityRole="header">
        {title}
      </Text>
      {action}
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  const t = useTheme();
  // At large text the padding costs whole words per line (VIS-11).
  const roomy = useStacked();
  return (
    <View style={[styles.empty, { borderColor: t.border }, roomy && { padding: space.md }]}>
      <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text muted style={{ textAlign: 'center' }}>
        {body}
      </Text>
      {action}
    </View>
  );
}

/**
 * Children side by side. With `stack`, they move into a full-width column at
 * the largest text sizes so no button is pushed off screen (G2.3).
 */
export function Row({
  children,
  style,
  stack,
  testID,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  stack?: boolean;
  testID?: string;
}) {
  const stacked = useStacked() && stack;
  return (
    <View
      testID={testID}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style, stacked && styles.rowStacked]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  actionFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    gap: space.sm,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: space.xl,
    // Only matters once a label wraps: one line is under both minimum heights.
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    // On every kind, transparent where unused, so nothing shifts when it is disabled.
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 44 pt visible target (G2.1); hitSlop is only extra.
  buttonSmall: { minHeight: 44, paddingHorizontal: space.lg },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    minHeight: 44,
    justifyContent: 'center',
  },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  segmentedStacked: { flexDirection: 'column', gap: 2 },
  segment: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentStacked: { flex: 0, alignSelf: 'stretch' },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionHeaderStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: space.xs },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', flexWrap: 'nowrap' },
  empty: {
    alignItems: 'center',
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});

import { useState, type ReactNode } from 'react';
import {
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

import { screenBottomPadding } from './insets';
import { maxFontScale, radius, space, STACK_FONT_SCALE, type, useTheme, type Palette } from './theme';

type Variant = keyof typeof type;

export function Text({
  variant = 'ui',
  muted,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; muted?: boolean; color?: keyof Palette }) {
  const t = useTheme();
  const c = color ? t[color] : muted ? t.textMuted : t.text;
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={rest.maxFontSizeMultiplier ?? maxFontScale[variant]}
      style={[type[variant], { color: c }, style]}
    />
  );
}

/**
 * Scrollable page. `tab` screens draw their own large title under the status
 * bar; stack screens rely on the native header.
 */
export function Screen({
  title,
  subtitle,
  tab,
  children,
  footer,
  onRefresh,
}: {
  title?: string;
  subtitle?: string;
  tab?: boolean;
  children: ReactNode;
  footer?: ReactNode;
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
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <ScrollView
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} /> : undefined}
        contentInsetAdjustmentBehavior={tab ? 'never' : 'automatic'}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: tab ? insets.top + space.lg : space.lg,
          paddingHorizontal: space.lg,
          paddingBottom: screenBottomPadding({ tab, safeBottom: insets.bottom }),
          gap: space.lg,
        }}>
        {title ? (
          <View style={{ gap: space.xs }}>
            <Text variant="display" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text muted>{subtitle}</Text> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
      {footer}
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
  testID,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  small?: boolean;
  testID?: string;
  /** When the label alone doesn't say what it acts on (a list of rows). */
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  // At large text a label can wrap to several lines; a pill would turn into a circle (G2.3).
  const roomy = useStacked();
  // Disabled buttons of every kind are neutral, so the field to fill in stays the focal point (D9).
  const bg = disabled ? t.surfaceSunken : { primary: t.accent, secondary: t.surface, danger: t.dangerSoft, ghost: 'transparent' }[kind];
  const fg = disabled ? t.textMuted : { primary: t.accentText, secondary: t.text, danger: t.danger, ghost: t.accent }[kind];
  const border = disabled || kind === 'secondary' ? t.border : 'transparent';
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
        { backgroundColor: bg, borderColor: border, opacity: !disabled && pressed ? 0.8 : 1 },
      ]}>
      <Text style={{ color: fg, fontWeight: '600', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const t = useTheme();
  // A chip that does nothing is just a name, so it must not look tappable (D9).
  if (!onPress && !selected) return <Text style={{ fontWeight: '600', paddingVertical: space.sm }}>{label}</Text>;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { backgroundColor: selected ? t.accent : t.accentSoft },
      ]}>
      {/* Selection is shown by a check mark as well as colour (G2.5). */}
      {selected ? (
        <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: t.accentText, fontWeight: '600' }}>
          ✓
        </Text>
      ) : null}
      <Text style={{ color: selected ? t.accentText : t.mention, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Above this Dynamic Type scale a Segmented control lays its options out in a column. */
export const SEGMENTED_STACK_FONT_SCALE = STACK_FONT_SCALE;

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
            style={[styles.segment, stacked && styles.segmentStacked, selected && { backgroundColor: t.surface }]}>
            <Text style={{ fontWeight: selected ? '600' : '400', textAlign: 'center' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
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
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="overline" muted>
        {label}
      </Text>
      <TextInput
        {...rest}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={t.textMuted}
        style={[
          multiline ? type.body : type.ui,
          styles.input,
          multiline && { minHeight: 180, textAlignVertical: 'top' },
          { color: t.text, backgroundColor: t.surface, borderColor: error ? t.danger : t.inputBorder },
          style as StyleProp<TextStyle>,
        ]}
      />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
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
  return (
    <View style={[styles.empty, { borderColor: t.border }]}>
      <Text variant="title" accessibilityRole="header">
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
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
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

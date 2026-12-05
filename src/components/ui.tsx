import Slider from '@react-native-community/slider';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, radius, shadow, space, type } from '../theme';

export function Screen({ children, footer, scroll = true }: { children: ReactNode; footer?: ReactNode; scroll?: boolean }) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {body}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children, subtitle }: { children: ReactNode; subtitle?: string }) {
  return (
    <View style={{ marginBottom: space.xl }}>
      <Text style={type.title}>{children}</Text>
      {subtitle ? <Text style={[type.body, { color: colors.muted, marginTop: space.sm }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** A question and its answers. */
export function Section({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: space.xl + 4 }}>
      <Text style={type.eyebrow}>{label}</Text>
      {hint ? <Text style={[type.small, { marginTop: 4 }]}>{hint}</Text> : null}
      <View style={{ marginTop: space.md }}>{children}</View>
    </View>
  );
}

type ButtonVariant = 'primary' | 'soft' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  disabled,
  variant = 'primary',
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: ButtonVariant;
  style?: ViewStyle;
}) {
  const v = buttonVariants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border },
        variant === 'primary' && !disabled && styles.buttonLift,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: v.fg }, variant === 'ghost' && styles.ghostText]}>{title}</Text>
    </Pressable>
  );
}

const buttonVariants: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: colors.primaryText, border: colors.primary },
  // Outlined in gold: the quieter, tailored counterpart to the solid gold button.
  soft: { bg: 'transparent', fg: colors.primary, border: colors.goldLine },
  secondary: { bg: 'transparent', fg: colors.ink, border: colors.border },
  danger: { bg: 'transparent', fg: colors.danger, border: colors.danger },
  ghost: { bg: 'transparent', fg: colors.muted, border: 'transparent' },
};

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ChipGroup<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Chip key={String(o.value)} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function MultiChipGroup<T extends string>({
  options,
  value,
  onChange,
  max,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  max?: number;
}) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <Chip
            key={o.value}
            label={o.label}
            selected={on}
            onPress={() => {
              if (on) onChange(value.filter((x) => x !== o.value));
              else if (!max || value.length < max) onChange([...value, o.value]);
            }}
          />
        );
      })}
    </View>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: space.xl }}>
      {label ? <Text style={[type.eyebrow, { marginBottom: 2 }]}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.faint} style={[styles.input, style]} {...rest} />
    </View>
  );
}

/** A labelled slider with its value shown on the right, e.g. "From   27". */
export function SliderRow({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format = String,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
}) {
  return (
    <View style={{ paddingVertical: space.sm }}>
      <View style={styles.sliderHead}>
        <Text style={type.body}>{label}</Text>
        <Text style={[type.heading, { color: colors.primary }]}>{format(value)}</Text>
      </View>
      <Slider
        accessibilityLabel={label}
        value={value}
        minimumValue={min}
        maximumValue={max}
        step={step}
        onValueChange={(v) => onChange(Math.round(v))}
        minimumTrackTintColor={colors.primary}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.primary}
        style={{ height: 40 }}
      />
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.toggleRow}
    >
      <View style={[styles.box, value && styles.boxOn]}>{value ? <Text style={styles.tick}>✓</Text> : null}</View>
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

/** Thin step bars instead of a progress bar. */
export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.dots} accessibilityLabel={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dot, i < step && styles.dotDone, i === step - 1 && styles.dotNow]} />
      ))}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: space.xl, paddingBottom: space.xxl },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.lg, gap: 2, backgroundColor: colors.bg },
  button: { minHeight: 54, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  buttonLift: {},
  buttonText: { fontFamily: fonts.sansBold, fontSize: 13, letterSpacing: 2.2, textTransform: 'uppercase' },
  ghostText: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.lg, paddingVertical: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.gold },
  chipText: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  chipTextOn: { fontFamily: fonts.sansMedium, color: colors.primary },
  input: { minHeight: 54, borderWidth: 0, borderBottomWidth: 1, borderColor: colors.goldLine, borderRadius: radius.md, paddingHorizontal: 2, fontFamily: fonts.sans, fontSize: 17, color: colors.ink, backgroundColor: 'transparent' },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10 },
  box: { width: 24, height: 24, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.faint, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  tick: { color: colors.primaryText, fontSize: 14, fontFamily: fonts.sansBold },
  dots: { flexDirection: 'row', gap: 6, marginBottom: space.xl },
  dot: { flex: 1, height: 2, borderRadius: 0, backgroundColor: colors.border },
  dotDone: { backgroundColor: colors.goldDeep },
  dotNow: { backgroundColor: colors.primary },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, ...shadow },
});

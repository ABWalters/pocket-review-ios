// Small building blocks shared by the screens.
import type { ReactNode } from "react";
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { Check, Search } from "lucide-react-native";
import { shadow } from "./shadow.ts";
import { c, font, monoFeatures } from "./theme.ts";

export const type = StyleSheet.create({
  display: { fontFamily: font.uiBold, fontSize: 40, lineHeight: 41, letterSpacing: -1.4, color: c.fg },
  title: { fontFamily: font.uiBold, fontSize: 31, lineHeight: 34, letterSpacing: -0.9, color: c.fg },
  heading: { fontFamily: font.uiBold, fontSize: 24, lineHeight: 29, letterSpacing: -0.6, color: c.fg },
  subhead: { fontFamily: font.uiSemi, fontSize: 19, lineHeight: 25, color: c.fg },
  body: { fontFamily: font.ui, fontSize: 15, lineHeight: 21, color: c.fg },
  ui: { fontFamily: font.ui, fontSize: 13, lineHeight: 17, color: c.fg2 },
  uiMedium: { fontFamily: font.uiMedium, fontSize: 13, lineHeight: 17, color: c.fg },
  small: { fontFamily: font.ui, fontSize: 12, lineHeight: 16, color: c.muted },
  meta: { fontFamily: font.mono, fontVariant: monoFeatures, fontSize: 11, lineHeight: 15, color: c.muted },
  eyebrow: {
    fontFamily: font.mono,
    fontVariant: monoFeatures,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: c.muted,
  },
});

export function openUrl(url: string) {
  if (/^https:\/\//.test(url)) void Linking.openURL(url);
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={type.eyebrow}>{"// "}{children}</Text>;
}

export function Button({
  label,
  onPress,
  kind = "outline",
  icon,
  disabled,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "outline" | "quiet" | "plain";
  icon?: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[s.button, s[kind], disabled && { opacity: 0.45 }, style]}
    >
      {icon}
      <Text style={[type.uiMedium, kind === "primary" && { color: c.btnText }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  label,
  onPress,
  children,
  pressed,
  disabled,
  style,
  hint,
  onLongPress,
}: {
  label: string;
  hint?: string;
  onLongPress?: () => void;
  onPress: () => void;
  children: ReactNode;
  pressed?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onLongPress={onLongPress}
      aria-pressed={pressed}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[s.icon, disabled && { opacity: 0.35 }, style]}
    >
      {children}
    </Pressable>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: (color: string) => ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityLabel={label} role="group" style={s.track}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            aria-pressed={on}
            onPress={() => onChange(option.value)}
            style={[s.segment, on && [s.segmentOn, shadow(1, 2, 0.08)]]}
          >
            {option.icon?.(on ? c.fg : c.muted)}
            <Text style={[type.uiMedium, !on && { color: c.muted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CheckMark({ on }: { on: boolean }) {
  return (
    <View style={[s.check, on && s.checkOn]}>
      {on && <Check size={12} color={c.btnText} strokeWidth={3} />}
    </View>
  );
}

export function Meta({ children }: { children: ReactNode }) {
  return (
    <View style={s.chip}>
      <Text style={[type.meta, { color: c.chipFg }]}>{children}</Text>
    </View>
  );
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={c.faint}
      accessibilityLabel={props.placeholder}
      {...props}
      style={[s.field, props.style]}
    />
  );
}

// "boxed" has an outline. "filled" is a grey field with no outline, for the inbox's search.
export function SearchField({
  variant = "boxed",
  ...props
}: TextInputProps & { readonly variant?: "boxed" | "filled" }) {
  return (
    <View style={[s.search, variant === "filled" && s.searchFilled]}>
      <Search size={15} color={variant === "filled" ? c.muted : c.faint} />
      <Field
        placeholderTextColor={variant === "filled" ? c.muted : c.faint}
        {...props}
        style={{ flex: 1, borderWidth: 0 }}
      />
    </View>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Loading" style={{ gap: 10, padding: 16 }}>
      {Array.from({ length: rows }, (_, index) => (
        <View
          key={index}
          style={{ height: 12, borderRadius: 6, backgroundColor: c.track, width: `${92 - (index % 3) * 18}%` }}
        />
      ))}
    </View>
  );
}

export function Notice({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View role="alert" style={{ gap: 8, paddingVertical: 12, alignItems: "flex-start" }}>
      <Text style={type.subhead}>{title}</Text>
      {body ? <Text style={[type.body, { color: c.muted }]}>{body}</Text> : null}
      {action && onAction ? <Button label={action} onPress={onAction} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  button: {
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 6,
  },
  primary: { backgroundColor: c.btn },
  outline: { borderWidth: 1, borderColor: c.line },
  quiet: { backgroundColor: c.track },
  plain: { paddingHorizontal: 8 },
  icon: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  track: { flexDirection: "row", backgroundColor: c.track, borderRadius: 8, padding: 3, gap: 2 },
  segment: {
    minHeight: 38,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  segmentOn: { backgroundColor: c.bg },
  check: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: c.faint,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: c.fg, borderColor: c.fg },
  chip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: c.chipLine,
    backgroundColor: c.chipBg,
  },
  field: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontFamily: font.ui,
    fontSize: 16,
    color: c.fg,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 10,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 6,
  },
  searchFilled: { height: 46, paddingLeft: 12, borderWidth: 0, backgroundColor: c.track },
});

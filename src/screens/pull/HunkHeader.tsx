// A hunk's separator. A folded hunk says what it holds and opens on a tap.
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { type } from "../../ui/common.tsx";
import type { ViewRef } from "../../ui/refs.ts";
import { c } from "../../ui/theme.ts";

export function HunkHeader({
  header,
  fold,
  open,
  onToggle,
  viewRef,
}: {
  header: string;
  fold?: string;
  open: boolean;
  // Absent when there is nothing to fold, or the hunk must stay open.
  onToggle?: () => void;
  viewRef: (view: ViewRef | null) => void;
}) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <View testID="hunk" ref={viewRef} style={{ backgroundColor: c.surface }}>
      {fold ? (
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          disabled={!onToggle}
          onPress={onToggle}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12 }}
        >
          <Chevron size={14} color={c.muted} />
          <Text style={[type.small, { color: c.fg2 }]}>{fold}</Text>
          <Text numberOfLines={1} style={[type.meta, { flex: 1, color: c.faint }]}>{header}</Text>
        </Pressable>
      ) : (
        <Text numberOfLines={1} style={[type.meta, { color: c.faint, paddingHorizontal: 12, paddingVertical: 4 }]}>{header}</Text>
      )}
    </View>
  );
}

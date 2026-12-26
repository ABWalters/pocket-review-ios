// One pull request in the inbox. Two lines: the title (two lines reserved, the conventional-commit
// prefix greyed), then one meta line: the repository, the author badge and the age on the right.
// Every row is the same height (see row-metrics.ts), so the list reads as an even column.
import { PixelRatio, Pressable, StyleSheet, Text, View } from "react-native";
import type { PullRequestSummary } from "../domain/pull-request.ts";
import { splitTitle } from "../domain/pull-row.ts";
import { timeAgo } from "../domain/time.ts";
import { type } from "../ui/common.tsx";
import { c, font } from "../ui/theme.ts";
import { DESK_PADDING, MAX_FONT_SCALE, rowMetrics } from "./row-metrics.ts";

export interface InboxRowProps {
  readonly pull: PullRequestSummary;
  // "tools", or "acme/tools" when another repository has the same name.
  readonly repoLabel: string;
  // False for your own pull requests: their author is you, so no badge.
  readonly showAuthor: boolean;
  readonly desk: boolean;
  // The row previewed beside the list on the desk layout.
  readonly picked: boolean;
  readonly onPress: () => void;
}

export function InboxRow({ pull, repoLabel, showAuthor, desk, picked, onPress }: InboxRowProps) {
  const m = rowMetrics(desk, PixelRatio.getFontScale());
  const { prefix, rest } = splitTitle(pull.title);
  return (
    <Pressable
      testID="pull-row"
      accessibilityRole="link"
      aria-current={desk && picked ? "true" : undefined}
      onPress={onPress}
      style={[styles.row, desk && styles.deskRow, desk && picked && styles.picked]}
    >
      <View style={{ height: m.titleHeight }}>
        <Text
          numberOfLines={2}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={{
            fontFamily: font.uiSemi,
            fontSize: m.titleSize,
            lineHeight: m.titleLine,
            color: c.fg,
          }}
        >
          {prefix !== "" && <Text style={{ fontFamily: font.ui, color: c.muted }}>{prefix}</Text>}
          {rest}
        </Text>
      </View>
      <View style={[styles.meta, { height: m.metaHeight }]}>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[type.ui, styles.ref]}
        >
          {repoLabel} #{pull.number}
        </Text>
        {showAuthor && (
          <View style={[styles.badge, { height: m.metaHeight }]}>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[type.meta, styles.badgeText]}
            >
              {pull.author}
            </Text>
          </View>
        )}
        <View style={styles.spacer} />
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[type.ui, styles.age]}
        >
          {timeAgo(pull.updatedAt)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 14,
    gap: 6,
    // A divider on every row, so each row is the same height.
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  // The desk list bleeds to its column's edges. The left bar keeps its width on every row, so the
  // text does not move when a row is picked.
  deskRow: {
    marginHorizontal: -DESK_PADDING,
    paddingLeft: DESK_PADDING - 3,
    paddingRight: DESK_PADDING,
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  picked: { backgroundColor: c.track, borderLeftColor: c.fg },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  ref: { flexShrink: 1, minWidth: 0, color: c.muted },
  badge: {
    maxWidth: "50%",
    flexShrink: 1,
    justifyContent: "center",
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 4,
    borderColor: c.badgeLine,
  },
  badgeText: { color: c.fg2 },
  spacer: { flex: 1 },
  age: { color: c.muted, flexShrink: 0, fontVariant: ["tabular-nums"] },
});

// One row of the diff: edge bar, line number, +/- marker and code. Added rows have a solid bar and
// removed rows a striped one, so the two differ without colour.
import { Platform, Pressable, Text, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import type { LineRow } from "../../domain/diff-rows.ts";
import type { LineSide } from "../../domain/draft.ts";
import type { SelectedLineRange } from "../../domain/range.ts";
import { TEXT_SIZE, type ViewSettings } from "../../domain/view-settings.ts";
import { Code } from "../../ui/Code.tsx";
import { c, font, monoFeatures } from "../../ui/theme.ts";

const BAR = 4;
const MARK = { context: "", add: "+", del: "−", mod: "±" };
const NAME = { context: "Line", add: "Added line", del: "Removed line", mod: "Changed line" };

// On web, a press that ends a text selection must not also select the line.
const textSelected = () =>
  Platform.OS === "web" && (window.getSelection()?.toString() ?? "") !== "";

function Bar({ kind, quiet }: { kind: LineRow["kind"]; quiet: boolean }) {
  const [added, removed] = quiet ? [c.quietBar, c.quietBar] : [c.addBar, c.delBar];
  const solid = (color: string) => <View style={{ flex: 1, backgroundColor: color }} />;
  return (
    <View testID={`bar-${kind}`} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: BAR, flexDirection: "row", overflow: "hidden" }}>
      {kind === "add" && solid(added)}
      {kind === "del" && (
        <Svg width={BAR} height="100%">
          <Line x1={BAR / 2} y1="0" x2={BAR / 2} y2="100%" stroke={removed} strokeWidth={BAR} strokeDasharray="2 2" />
        </Svg>
      )}
      {kind === "mod" && (
        <>
          {solid(removed)}
          {solid(added)}
        </>
      )}
    </View>
  );
}

const selects = (selected: SelectedLineRange | null, side: LineSide, from: number, to: number) =>
  selected !== null &&
  (selected.side ?? "additions") === side &&
  to >= Math.min(selected.start, selected.end) &&
  from <= Math.max(selected.start, selected.end);

export function DiffLine({
  path,
  row,
  selected,
  settings,
  onTap,
}: {
  path: string;
  row: LineRow;
  selected: SelectedLineRange | null;
  settings: ViewSettings;
  onTap: (side: LineSide, line: number, endLine: number) => void;
}) {
  const size = TEXT_SIZE[settings.textSize];
  const quiet = !!row.quiet;
  // A re-wrapped paragraph shows its new text only, with nothing marked as changed.
  const rewrap = quiet && row.kind === "mod";
  const kind = rewrap ? "context" : row.kind;
  const bg = quiet ? c.quietBg : kind === "add" ? c.addBg : kind === "del" ? c.delBg : c.bg;
  const fg = quiet ? c.muted : kind === "add" ? c.addFg : kind === "del" ? c.delFg : c.diffQuiet;
  const on = selects(selected, row.side, row.line, row.endLine);
  const oldOn = !!row.old && selects(selected, "deletions", row.old.line, row.old.endLine);
  const press = (side: LineSide, from: number, to: number) => () => {
    if (!textSelected()) onTap(side, from, to);
  };
  // The selection fills the number cell, so it never competes with the tint.
  const number = (value: number, active: boolean, color: string) => (
    <Text
      selectable={false}
      style={{ textAlign: "right", paddingRight: 4, fontFamily: font.mono, fontVariant: monoFeatures, fontSize: 11, lineHeight: size * 1.55, color: active ? c.btnText : color, backgroundColor: active ? c.accent : "transparent" }}
    >
      {value}
    </Text>
  );
  const range = row.endLine > row.line ? `s ${row.line} to ${row.endLine}` : ` ${row.line}`;
  return (
    <View style={{ flexDirection: "row", backgroundColor: bg }}>
      <Bar kind={kind} quiet={quiet} />
      {settings.lineNumbers && (
        <View style={{ width: 34, marginLeft: BAR }}>
          <Pressable accessible={false} onPress={press(row.side, row.line, row.endLine)}>
            {number(row.line, on, fg)}
          </Pressable>
          {row.old && !rewrap && (
            // The removed lines behind a merged row keep their own numbers and can be commented.
            <Pressable
              testID={`line-${path}-deletions-${row.old.line}`}
              accessibilityRole="button"
              accessibilityLabel={`Removed lines from ${row.old.line} to ${row.old.endLine}`}
              aria-selected={oldOn}
              onPress={press("deletions", row.old.line, row.old.endLine)}
              hitSlop={8}
              style={{ flexGrow: 1, minHeight: 28 }}
            >
              {number(row.old.line, oldOn, c.delFg)}
            </Pressable>
          )}
        </View>
      )}
      <Pressable
        testID={`line-${path}-${row.side}-${row.line}`}
        accessibilityLabel={`${NAME[row.kind]}${range}: ${row.text}`}
        aria-selected={on}
        onPress={press(row.side, row.line, row.endLine)}
        style={[{ flexDirection: "row", flexGrow: 1 }, settings.wrap && { flexShrink: 1, flexBasis: 0 }, !settings.lineNumbers && { marginLeft: BAR }]}
      >
        <Text selectable={false} style={{ width: 14, textAlign: "center", fontFamily: font.monoMedium, fontSize: size, lineHeight: size * 1.55, color: fg }}>
          {MARK[kind]}
        </Text>
        <Code
          text={row.text}
          path={path}
          size={size}
          marks={quiet ? undefined : row.marks}
          quiet={quiet}
          tracked={row.kind === "mod"}
          style={[{ paddingRight: 8 }, settings.wrap ? { flex: 1, flexShrink: 1 } : null, Platform.OS === "web" && ({ whiteSpace: settings.wrap ? "pre-wrap" : "pre", wordBreak: "break-word" } as object)]}
        />
      </Pressable>
    </View>
  );
}

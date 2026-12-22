// One file's diff: hunk separators, code lines, saved comments under their last line, and the
// composer under the selection. A tap on a line selects it and opens the composer; a tap on
// another line extends the range.
import type { ViewRef } from "../../ui/refs.ts";
import { memo, useMemo } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { diffRows } from "../../domain/diff-rows.ts";
import { locationOf, type Draft, type DraftKind, type LineSide } from "../../domain/draft.ts";
import type { SelectedLineRange } from "../../domain/range.ts";
import { bottomOf } from "../../domain/selection.ts";
import type { ViewSettings } from "../../domain/view-settings.ts";
import { TEXT_SIZE } from "../../domain/view-settings.ts";
import { Code } from "../../ui/Code.tsx";
import { monoFeatures } from "../../ui/theme.ts";
import { type } from "../../ui/common.tsx";
import { SideScroller } from "../../ui/SideScroller.tsx";
import { Composer } from "../../ui/Composer.tsx";
import { NoteItem } from "../../ui/NoteItem.tsx";
import { c, font } from "../../ui/theme.ts";

export interface DiffBodyProps {
  readonly path: string;
  readonly patch: string;
  readonly notes: readonly Draft[];
  readonly selected: SelectedLineRange | null;
  readonly composing: boolean;
  readonly composeKind: DraftKind;
  // The unsent text of the open composer, and the callbacks that keep it.
  readonly composeText: string;
  readonly onDraftChange: (body: string) => void;
  readonly onKindChange: (kind: DraftKind) => void;
  readonly settings: ViewSettings;
  readonly voicePrompt: string;
  readonly onTap: (side: LineSide, line: number) => void;
  readonly onAdd: (kind: DraftKind, body: string) => void;
  readonly onCancel: () => void;
  readonly onHunk: (index: number, view: ViewRef | null) => void;
}

// On web, a press that ends a text selection must not also select the line.
const textSelected = () =>
  Platform.OS === "web" && (window.getSelection()?.toString() ?? "") !== "";

export const DiffBody = memo(function DiffBody(props: DiffBodyProps) {
  const { path, patch, notes, selected, settings } = props;
  const rows = useMemo(() => diffRows(patch), [patch]);
  const size = TEXT_SIZE[settings.textSize];
  const bottom = selected ? bottomOf(selected) : null;
  const low = selected ? Math.min(selected.start, selected.end) : 0;
  const high = selected ? Math.max(selected.start, selected.end) : -1;
  const shown = new Set(rows.flatMap((row) => (row.type === "line" ? [`${row.side}:${row.line}`] : [])));
  // A note whose line is no longer in the diff still shows, above the code.
  const loose = notes.filter((note) => !shown.has(`${note.side}:${note.endLine}`));
  const noteRow = (note: Draft) => <NoteItem key={note.id} note={note} where={locationOf(note).slice(path.length + 1)} />;

  const content = (
    <View style={{ minWidth: "100%" }}>
      {loose.map(noteRow)}
      {rows.map((row, at) => {
        if (row.type === "hunk") {
          return (
            <View key={at} testID="hunk" ref={(view) => props.onHunk(row.index, view)} style={{ paddingHorizontal: 12, paddingVertical: 4, backgroundColor: c.surface }}>
              <Text numberOfLines={1} style={[type.meta, { color: c.faint }]}>{row.header}</Text>
            </View>
          );
        }
        const on = selected !== null && (selected.side ?? "additions") === row.side && row.line >= low && row.line <= high;
        const here = bottom?.side === row.side && bottom.lineNumber === row.line;
        return (
          <View key={at}>
            <Pressable
              testID={`line-${path}-${row.side}-${row.line}`}
              accessibilityLabel={`${row.kind === "del" ? "Removed line" : "Line"} ${row.line}: ${row.text}`}
              aria-selected={on}
              onPress={() => {
                if (!textSelected()) props.onTap(row.side, row.line);
              }}
              style={{
                flexDirection: "row",
                borderLeftWidth: 3,
                borderLeftColor: on ? c.accent : "transparent",
                backgroundColor: on ? c.selBg : row.kind === "add" ? c.addBg : row.kind === "del" ? c.delBg : c.bg,
              }}
            >
              {settings.lineNumbers && (
                <Text
                  selectable={false}
                  style={{ width: 34, textAlign: "right", paddingRight: 8, fontFamily: font.mono, fontVariant: monoFeatures, fontSize: 11, lineHeight: size * 1.55, color: on ? c.accent : row.kind === "add" ? c.addFg : row.kind === "del" ? c.delFg : c.faint }}
                >
                  {row.line}
                </Text>
              )}
              <Code
                text={row.text}
                path={path}
                size={size}
                color={row.kind === "del" ? c.muted : undefined}
                style={[{ paddingRight: 8 }, settings.wrap ? { flex: 1, flexShrink: 1 } : null, !settings.lineNumbers && { paddingLeft: 9 }, Platform.OS === "web" && ({ whiteSpace: settings.wrap ? "pre-wrap" : "pre", wordBreak: "break-word" } as object)]}
              />
            </Pressable>
            {notes.filter((note) => note.side === row.side && note.endLine === row.line).map(noteRow)}
            {props.composing && here && selected && (
              <Composer
                label={low === high ? `Comment on line ${low}` : `Comment on lines ${low}–${high}`}
                initialKind={props.composeKind}
                initialBody={props.composeText}
                onKindChange={props.onKindChange}
                onDraftChange={props.onDraftChange}
                voicePrompt={props.voicePrompt}
                onSubmit={props.onAdd}
                onCancel={props.onCancel}
              />
            )}
          </View>
        );
      })}
    </View>
  );
  return settings.wrap ? content : <SideScroller contentContainerStyle={{ flexGrow: 1 }}>{content}</SideScroller>;
});

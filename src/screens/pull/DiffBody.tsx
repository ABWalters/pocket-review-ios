// One file's diff: hunk separators, code lines, saved comments under their last line, and the
// composer under the selection. A tap on a line selects it and opens the composer; a tap on
// another line extends the range.
import type { ViewRef } from "../../ui/refs.ts";
import { memo, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { diffRows, type LineRow } from "../../domain/diff-rows.ts";
import { isProsePath } from "../../domain/markdown-path.ts";
import { quieten } from "../../domain/quiet.ts";
import { locationOf, type Draft, type DraftKind, type LineSide } from "../../domain/draft.ts";
import type { SelectedLineRange } from "../../domain/range.ts";
import { bottomOf } from "../../domain/selection.ts";
import type { ViewSettings } from "../../domain/view-settings.ts";
import { type } from "../../ui/common.tsx";
import { SideScroller } from "../../ui/SideScroller.tsx";
import { Composer } from "../../ui/Composer.tsx";
import { NoteItem } from "../../ui/NoteItem.tsx";
import { c } from "../../ui/theme.ts";
import { DiffLine } from "./DiffLine.tsx";
import { HunkHeader } from "./HunkHeader.tsx";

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
  readonly onTap: (side: LineSide, line: number, endLine: number) => void;
  readonly onAdd: (kind: DraftKind, body: string) => void;
  readonly onCancel: () => void;
  readonly onHunk: (index: number, view: ViewRef | null) => void;
}

export const DiffBody = memo(function DiffBody(props: DiffBodyProps) {
  const { path, patch, notes, selected, settings } = props;
  const prose = isProsePath(path);
  const merge = settings.mergeProse;
  const rows = useMemo(() => {
    const plain = diffRows(patch, { prose, merge });
    return settings.quiet ? quieten(plain, path) : plain;
  }, [path, patch, prose, merge, settings.quiet]);
  // Folded hunks the reader has opened, by hunk number.
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const bottom = selected ? bottomOf(selected) : null;
  const low = selected ? Math.min(selected.start, selected.end) : 0;
  const high = selected ? Math.max(selected.start, selected.end) : -1;
  // Whether a row stands for a line on one side. A merged row stands for lines on both sides.
  const holds = (row: LineRow, side: string, line: number) => {
    const span = row.side === side ? row : side === "deletions" ? row.old : undefined;
    return !!span && line >= span.line && line <= span.endLine;
  };
  const lineRows = rows.filter((row): row is LineRow => row.type === "line");
  // A note whose line is no longer in the diff still shows, above the code.
  const loose = notes.filter((note) => !lineRows.some((row) => holds(row, note.side, note.endLine)));
  const noteRow = (note: Draft) => <NoteItem key={note.id} note={note} where={locationOf(note).slice(path.length + 1)} />;
  // A folded hunk that holds a comment or the selection stays open, so neither is ever hidden.
  const held = new Set<number>();
  let inHunk = 0;
  for (const row of rows) {
    if (row.type === "hunk") inHunk = row.index;
    else if (row.type === "line") {
      const commented = notes.some((note) => holds(row, note.side, note.endLine));
      const chosen = bottom !== null && holds(row, bottom.side, bottom.lineNumber);
      if (commented || chosen) held.add(inHunk);
    }
  }
  let closed = false;

  const content = (
    <View style={{ minWidth: "100%" }}>
      {loose.map(noteRow)}
      {rows.map((row, at) => {
        if (row.type === "hunk") {
          const open = !row.fold || opened.has(row.index) || held.has(row.index);
          closed = !open;
          return (
            <HunkHeader
              key={at}
              header={row.header}
              fold={row.fold}
              open={open}
              onToggle={
                row.fold && !held.has(row.index)
                  ? () => setOpened((now) => new Set(open ? [...now].filter((n) => n !== row.index) : [...now, row.index]))
                  : undefined
              }
              viewRef={(view) => props.onHunk(row.index, view)}
            />
          );
        }
        if (closed) return null;
        if (row.type === "label") {
          return (
            <Text key={at} style={[type.small, { paddingHorizontal: 12, paddingVertical: 2, backgroundColor: c.quietBg }]}>{row.text}</Text>
          );
        }
        const here = bottom !== null && holds(row, bottom.side, bottom.lineNumber);
        return (
          <View key={at}>
            <DiffLine path={path} row={row} selected={selected} settings={settings} onTap={props.onTap} />
            {notes.filter((note) => holds(row, note.side, note.endLine)).map(noteRow)}
            {props.composing && here && selected && (
              <Composer
                label={`Comment on ${selected.side === "deletions" ? "removed " : ""}${low === high ? `line ${low}` : `lines ${low}–${high}`}`}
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

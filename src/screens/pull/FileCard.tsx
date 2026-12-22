// One file in the article: header, file-level comments, then the diff or the Markdown preview.
import type { ViewRef } from "../../ui/refs.ts";
import { useMemo, useRef } from "react";
import { Text, View } from "react-native";
import { isLineDraft, type Draft, type DraftKind, type LineSide } from "../../domain/draft.ts";
import { isMarkdownPath } from "../../domain/markdown-path.ts";
import { patchLines, quotedLines } from "../../domain/patch.ts";
import { TEXT_SIZE } from "../../domain/view-settings.ts";
import { useApp } from "../../state/app.tsx";
import { type } from "../../ui/common.tsx";
import { Composer } from "../../ui/Composer.tsx";
import { NoteItem } from "../../ui/NoteItem.tsx";
import { c } from "../../ui/theme.ts";
import { DiffBody } from "./DiffBody.tsx";
import { FileHeader, type FileHeaderProps } from "./FileHeader.tsx";
import { MarkdownPreview } from "./MarkdownPreview.tsx";
import type { Review } from "./useReview.ts";

export function headerProps(review: Review, path: string): FileHeaderProps | null {
  const file = review.files.find((item) => item.path === path);
  if (!file) return null;
  const preview = isMarkdownPath(path) && file.status !== "removed" && file.patch !== null;
  return {
    file,
    collapsed: review.collapsed(path),
    viewed: file.viewed,
    notes: file.notes,
    preview: preview ? !!review.previews[path] : null,
    onToggle: () => review.fold(path, !review.collapsed(path)),
    onViewed: () => review.setViewed(path, !file.viewed),
    onNote: () => {
      review.fold(path, false);
      review.setFileNote(path);
    },
    onPreview: () => review.togglePreview(path),
  };
}

export function FileCard({
  review,
  path,
  mounted,
  onHunk,
  onCard,
}: {
  review: Review;
  path: string;
  // False until the card is near the screen, so a large pull request stays quick.
  mounted: boolean;
  onHunk: (path: string, index: number, view: ViewRef | null) => void;
  onCard: (path: string, view: ViewRef | null) => void;
}) {
  const app = useApp();
  const header = headerProps(review, path);
  const notes: Draft[] = useMemo(
    () => review.drafts.filter((draft) => draft.path === path),
    [review.drafts, path],
  );
  const lineNotes = useMemo(() => notes.filter(isLineDraft), [notes]);
  // The diff is redrawn only when what it shows changes, so its callbacks stay the same objects
  // and read the latest state from here.
  const latest = useRef({ review, onHunk });
  latest.current = { review, onHunk };
  const handlers = useMemo(
    () => ({
      onTap: (side: LineSide, line: number, endLine: number) =>
        latest.current.review.tap(path, side, line, endLine),
      onHunk: (index: number, view: ViewRef | null) => latest.current.onHunk(path, index, view),
      onCancel: () => latest.current.review.closeComposer(),
      onAdd: (kind: DraftKind, body: string) => {
        const { review: now } = latest.current;
        const range = now.selection?.range;
        if (!range) return;
        const patch = now.files.find((item) => item.path === path)?.patch ?? "";
        const side = range.side ?? "additions";
        const startLine = Math.min(range.start, range.end);
        const endLine = Math.max(range.start, range.end);
        const quoted = quotedLines(patchLines(patch), side, startLine, endLine);
        app.notes.add(now.pull.id, { headSha: now.pull.headSha, path, side, startLine, endLine, quotedLines: quoted, body, kind });
        app.notesChanged();
        now.clearSelection();
      },
    }),
    [path, app.notes],
  );
  if (!header) return null;
  const { file, collapsed } = header;
  const lines = file.patch?.split("\n").length ?? 0;
  const save = (input: Parameters<typeof app.notes.add>[1]) => {
    app.notes.add(review.pull.id, input);
    app.notesChanged();
  };
  const base = { headSha: review.pull.headSha, path };
  return (
    <View ref={(view) => onCard(path, view)} style={{ borderWidth: 1, borderColor: c.line, borderRadius: 6, overflow: "hidden" }}>
      <FileHeader {...header} />
      {!collapsed && (
        <>
          {notes.filter((note) => note.side === "file").map((note) => <NoteItem key={note.id} note={note} where="Whole file" />)}
          {review.fileNote === path && (
            <Composer
              label="Comment on this file"
              voicePrompt={review.voicePrompt}
              onCancel={() => review.setFileNote("")}
              onSubmit={(kind, body) => {
                save({ ...base, side: "file", startLine: 0, endLine: 0, quotedLines: "", body, kind });
                review.setFileNote("");
              }}
            />
          )}
          <View style={{ borderTopWidth: 1, borderTopColor: c.line2 }}>
            {file.patch === null ? (
              <Text style={[type.body, { color: c.muted, padding: 14 }]}>No text diff for this file.</Text>
            ) : !mounted ? (
              <View style={{ height: Math.max(48, lines * TEXT_SIZE[app.view.textSize] * 1.55) }} />
            ) : review.previews[path] ? (
              <MarkdownPreview
                pullRef={review.ref}
                headSha={review.pull.headSha}
                path={path}
                patch={file.patch}
                onComment={(range) => review.showDiff(path, range)}
              />
            ) : (
              <DiffBody
                path={path}
                patch={file.patch}
                notes={lineNotes}
                selected={review.selection?.path === path ? review.selection.range : null}
                composing={review.composing && review.selection?.path === path}
                composeKind={review.kind}
                composeText={review.composeText}
                onDraftChange={review.setDraftBody}
                onKindChange={review.setKind}
                settings={app.view}
                voicePrompt={review.voicePrompt}
                {...handlers}
              />
            )}
          </View>
        </>
      )}
    </View>
  );
}

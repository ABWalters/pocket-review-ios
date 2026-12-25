// The reading state of one pull request: viewed marks, collapsed cards, previews, the selection,
// filters. It lives as long as the pull request is open.
import { useEffect, useMemo, useRef, useState } from "react";
import { collapsedAfter, type CollapseMode } from "../../domain/collapse.ts";
import { NO_FILTERS, visibleFiles, type FilterState, type Order, type Shape } from "../../domain/files-panel.ts";
import type { Draft, DraftKind } from "../../domain/draft.ts";
import { promptFor } from "../../domain/feedback.ts";
import type { PullRequest } from "../../domain/pull-request.ts";
import { parsePullRequestId } from "../../domain/pull-request.ts";
import { inReadingOrder, isGenerated } from "../../domain/reading-order.ts";
import type { SelectedLineRange } from "../../domain/range.ts";
import { tapSpan } from "../../domain/selection.ts";
import { buildPrompt } from "../../domain/transcribe-prompt.ts";
import { isViewed, withMark, type Marks } from "../../domain/viewed.ts";
import { voiceHeld } from "../../ui/voiceLock.ts";
import { useApp } from "../../state/app.tsx";
import { kv } from "../../storage/kv";
import { confirmDiscard } from "../../platform/dialog";
import type { LineSide } from "../../domain/draft.ts";

export interface Selection {
  readonly path: string;
  readonly range: SelectedLineRange;
}

// A line comment's text. It outlives the composer: closing the composer or extending the range
// keeps it, so it is never lost silently. It is cleared when the comment is added or discarded.
export interface LineDraft {
  readonly path: string;
  readonly range: SelectedLineRange;
  readonly body: string;
}

const side = (range: SelectedLineRange) => range.side ?? "additions";

function sameRange(a: SelectedLineRange, b: SelectedLineRange): boolean {
  return (
    a.start === b.start &&
    a.end === b.end &&
    side(a) === side(b) &&
    (a.endSide ?? side(a)) === (b.endSide ?? side(b))
  );
}

function overlaps(range: SelectedLineRange, lineSide: LineSide, from: number, to: number): boolean {
  return side(range) === lineSide && to >= Math.min(range.start, range.end) && from <= Math.max(range.start, range.end);
}

export function useReview(pull: PullRequest) {
  const app = useApp();
  const key = `${app.demo ? "demo:" : ""}viewed:${pull.id}`;
  const [marks, setMarks] = useState<Marks>(() => {
    try {
      return JSON.parse(kv.get(key) ?? "{}") as Marks;
    } catch {
      return {};
    }
  });
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const [previews, setPreviews] = useState<Record<string, boolean>>({});
  const [selection, setSelection] = useState<Selection | null>(null);
  // Kept in a ref: typing in the composer must not redraw the whole review.
  const draftRef = useRef<LineDraft | null>(null);
  const [fileNote, setFileNote] = useState("");
  const [kind, setKind] = useState<DraftKind>("change");
  const [filters, setFilters] = useState<FilterState>(NO_FILTERS);
  const [order, setOrder] = useState<Order>("reading");
  const [shape, setShape] = useState<Shape>("list");

  // A refresh can bring new commits, or a new base, under an open composer. Close it and keep the text, so the
  // reader looks at the lines again before adding the comment.
  const commits = `${pull.headSha}:${pull.baseSha ?? ""}`;
  const seen = useRef(commits);
  useEffect(() => {
    if (seen.current === commits) return;
    seen.current = commits;
    setSelection(null);
  }, [commits]);

  const drafts: Draft[] = useMemo(
    () => app.notes.list(pull.id, pull.headSha),
    [app.notes, app.notesVersion, pull.id, pull.headSha],
  );
  const files = inReadingOrder(pull.files).map((file) => ({
    ...file,
    viewed: isViewed(marks, file.path, file.patch),
    notes: drafts.filter((draft) => draft.path === file.path).length,
  }));
  const shown = visibleFiles(files, filters);

  const collapsed = (path: string) => {
    const override = folded[path];
    if (override !== undefined) return override;
    const file = files.find((item) => item.path === path);
    return (
      (app.view.collapseWhenViewed && !!file?.viewed) ||
      (app.view.collapseGenerated && isGenerated(path))
    );
  };
  const fold = (path: string, value: boolean) => setFolded((all) => ({ ...all, [path]: value }));

  const setViewed = (path: string, on: boolean) => {
    // A recording's comment stays where it is until it is stopped or discarded.
    if (voiceHeld()) return;
    const file = files.find((item) => item.path === path);
    if (!file) return;
    const next = withMark(marks, path, file.patch, on);
    setMarks(next);
    try {
      kv.set(key, JSON.stringify(next));
    } catch {
      // Kept for this visit.
    }
    fold(path, on && app.view.collapseWhenViewed);
  };

  // Opens the composer on a range. Unsent text for another range asks first, so none is lost.
  const open = (path: string, range: SelectedLineRange) => {
    const held = draftRef.current;
    const unsent = held !== null && held.body.trim() !== "";
    const same = held !== null && held.path === path && sameRange(held.range, range);
    if (unsent && !same) {
      confirmDiscard("Discard the unsent comment?", () => {
        draftRef.current = null;
        setSelection({ path, range });
      });
      return;
    }
    if (!same) draftRef.current = null;
    setSelection({ path, range });
  };

  // A tap on a line opens the comment under it. While it is open, a tap on another line extends
  // the range; a tap inside the range closes the composer and keeps its text.
  // `line` to `endLine` is what the tapped row stands for: one line, except in merged prose.
  const tap = (path: string, lineSide: LineSide, line: number, endLine = line) => {
    const current = selection?.path === path ? selection.range : null;
    if (current !== null) {
      const range = tapSpan(current, lineSide, line, endLine);
      if (range === null) {
        setSelection(null);
        return;
      }
      // A tap on the other side starts a new comment rather than extending this one.
      if (side(range) !== side(current)) {
        open(path, range);
        return;
      }
      setSelection({ path, range });
      const now = draftRef.current;
      if (now && now.path === path) draftRef.current = { ...now, range };
      return;
    }
    const held = draftRef.current;
    const resume = held !== null && held.path === path && overlaps(held.range, lineSide, line, endLine);
    open(path, resume ? held.range : tapSpan(null, lineSide, line, endLine)!);
  };

  // Closes the composer and keeps its text as the draft.
  const closeComposer = () => setSelection(null);

  // Opens the held draft again, with its text.
  const reopenDraft = () => {
    const held = draftRef.current;
    if (held) open(held.path, held.range);
  };

  // Ends the comment: the text is cleared once it is added or discarded.
  const clearSelection = () => {
    setSelection(null);
    draftRef.current = null;
  };

  const setDraftBody = (body: string) => {
    if (selection) draftRef.current = { path: selection.path, range: selection.range, body };
  };

  // The text for the open composer, and the unsent text held for a closed one. Read on render: a
  // change of selection always re-renders, so these stay current.
  const draft = draftRef.current;
  const composeText =
    selection && draft && draft.path === selection.path && sameRange(draft.range, selection.range)
      ? draft.body
      : "";
  const heldDraft = selection === null && draft !== null && draft.body.trim() !== "" ? draft : null;

  return {
    pull,
    ref: parsePullRequestId(pull.id) ?? { repo: pull.repo, number: pull.number },
    drafts,
    files,
    shown,
    viewedCount: files.filter((file) => file.viewed).length,
    copy: promptFor(pull, drafts, "full"),
    voicePrompt: buildPrompt(pull.files),
    collapsed,
    fold,
    foldAll: (mode: CollapseMode) =>
      setFolded(
        Object.fromEntries(
          files.map((file) => [file.path, collapsedAfter(collapsed(file.path), mode, file.viewed)]),
        ),
      ),
    setViewed,
    previews,
    togglePreview: (path: string) => {
      fold(path, false);
      setPreviews((all) => ({ ...all, [path]: !all[path] }));
    },
    showDiff: (path: string, range: { start: number; end: number }) => {
      if (voiceHeld()) return;
      setPreviews((all) => ({ ...all, [path]: false }));
      open(path, { ...range, side: "additions", endSide: "additions" });
    },
    selection,
    composing: selection !== null,
    // True when the line composer is on screen: its file is open and not in Preview.
    composerShown:
      selection !== null && !collapsed(selection.path) && !previews[selection.path],
    composeText,
    heldDraft,
    setDraftBody,
    reopenDraft,
    tap,
    closeComposer,
    clearSelection,
    fileNote,
    setFileNote,
    kind,
    setKind,
    filters,
    setFilters,
    order,
    setOrder,
    shape,
    setShape,
  };
}

export type Review = ReturnType<typeof useReview>;

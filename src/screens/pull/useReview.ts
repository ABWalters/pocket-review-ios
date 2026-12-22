// The reading state of one pull request: viewed marks, collapsed cards, previews, the selection,
// filters. It lives as long as the pull request is open.
import { useMemo, useState } from "react";
import { collapsedAfter, type CollapseMode } from "../../domain/collapse.ts";
import { NO_FILTERS, visibleFiles, type FilterState, type Order, type Shape } from "../../domain/files-panel.ts";
import type { Draft, DraftKind } from "../../domain/draft.ts";
import { promptFor } from "../../domain/feedback.ts";
import type { PullRequest } from "../../domain/pull-request.ts";
import { parsePullRequestId } from "../../domain/pull-request.ts";
import { inReadingOrder, isGenerated } from "../../domain/reading-order.ts";
import type { SelectedLineRange } from "../../domain/range.ts";
import { applyCommittedRange, tapRange } from "../../domain/selection.ts";
import { buildPrompt } from "../../domain/transcribe-prompt.ts";
import { isViewed, withMark, type Marks } from "../../domain/viewed.ts";
import { useApp } from "../../state/app.tsx";
import { kv } from "../../storage/kv";
import type { LineSide } from "../../domain/draft.ts";

export interface Selection {
  readonly path: string;
  readonly range: SelectedLineRange;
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
  const [composing, setComposing] = useState(false);
  const [fileNote, setFileNote] = useState("");
  const [kind, setKind] = useState<DraftKind>("change");
  const [filters, setFilters] = useState<FilterState>(NO_FILTERS);
  const [order, setOrder] = useState<Order>("reading");
  const [shape, setShape] = useState<Shape>("list");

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

  const clearSelection = () => {
    setSelection(null);
    setComposing(false);
  };

  const tap = (path: string, side: LineSide, line: number) => {
    const current = selection?.path === path ? selection.range : null;
    const range = applyCommittedRange(current, tapRange(line, side));
    setSelection(range ? { path, range } : null);
    setComposing(false);
  };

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
      setPreviews((all) => ({ ...all, [path]: false }));
      setSelection({ path, range: { ...range, side: "additions", endSide: "additions" } });
    },
    selection,
    tap,
    clearSelection,
    composing,
    setComposing,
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

// The rows of one file's diff. Line numbers follow patch.ts: additions and context use new-file
// numbers, removed lines use old-file numbers.
//
// Each changed line carries the ranges of its changed words. In prose, an old and a new paragraph
// that are alike can share one "mod" row of tracked changes, which keeps both line spans.
import type { LineSide } from "./draft.ts";
import { joined, pairLines, type LineGroup, type NumberedLine } from "./pair-lines.ts";

export interface Mark {
  readonly start: number;
  readonly end: number;
  readonly type: "ins" | "del";
}

export interface LineSpan {
  readonly line: number;
  readonly endLine: number;
}

export interface LineRow extends LineSpan {
  readonly type: "line";
  readonly kind: "context" | "add" | "del" | "mod";
  // For "mod" rows this is the new side, and `old` holds the removed lines.
  readonly side: LineSide;
  readonly old?: LineSpan;
  readonly text: string;
  readonly marks: readonly Mark[];
  // Set on changes that carry no new meaning; they show dimmed.
  readonly quiet?: "spacing" | "moved";
}

export type DiffRow =
  // `fold` names a hunk that starts closed.
  | { readonly type: "hunk"; readonly index: number; readonly header: string; readonly fold?: string }
  | { readonly type: "label"; readonly text: string }
  | LineRow;

export interface DiffOptions {
  // Markdown and other prose: match by paragraph.
  readonly prose?: boolean;
  // Show alike old and new prose as one row of tracked changes.
  readonly merge?: boolean;
}

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const FENCE = /^\s*(```|~~~)/;

export function diffRows(patch: string, options: DiffOptions = {}): DiffRow[] {
  const rows: DiffRow[] = [];
  let oldLine = 0;
  let newLine = 0;
  let hunk = 0;
  let before: NumberedLine[] = [];
  let after: NumberedLine[] = [];
  // Whether each side is inside a fenced code block, as far as this hunk shows.
  const fence = { before: false, after: false };
  const flush = () => {
    if (before.length === 0 && after.length === 0) return;
    const groups = pairLines(before, after, {
      prose: !!options.prose,
      beforeFence: fence.before,
      afterFence: fence.after,
    });
    rows.push(...blockRows(groups, !!options.prose && !!options.merge));
    for (const line of before) if (FENCE.test(line.text)) fence.before = !fence.before;
    for (const line of after) if (FENCE.test(line.text)) fence.after = !fence.after;
    before = [];
    after = [];
  };
  for (const raw of patch.split("\n")) {
    const match = HUNK.exec(raw);
    const text = raw.slice(1);
    if (match) {
      flush();
      fence.before = fence.after = false;
      oldLine = Number(match[1]);
      newLine = Number(match[2]);
      rows.push({ type: "hunk", index: hunk++, header: raw });
    } else if (raw.startsWith("+")) {
      after.push({ number: newLine++, text });
    } else if (raw.startsWith("-")) {
      before.push({ number: oldLine++, text });
    } else if (raw.startsWith(" ")) {
      flush();
      if (FENCE.test(text)) {
        fence.before = !fence.before;
        fence.after = !fence.after;
      }
      rows.push({ type: "line", kind: "context", side: "additions", line: newLine, endLine: newLine, text, marks: [] });
      newLine++;
      oldLine++;
    }
  }
  flush();
  return rows;
}

// One change block: tracked-change rows where they can be used, otherwise all removed lines of a
// run before all added lines, as in a plain diff.
function blockRows(groups: readonly LineGroup[], merge: boolean): LineRow[] {
  const rows: LineRow[] = [];
  let removed: LineRow[] = [];
  let added: LineRow[] = [];
  const flush = () => {
    rows.push(...removed, ...added);
    removed = [];
    added = [];
  };
  for (const group of groups) {
    const merged = merge ? mergedRow(group) : null;
    if (merged) {
      flush();
      rows.push(merged);
    } else {
      removed.push(...sideRows(group, "before"));
      added.push(...sideRows(group, "after"));
    }
  }
  flush();
  return rows;
}

// The rows of one side of a group, each with the changed words that fall on it.
function sideRows(group: LineGroup, which: "before" | "after"): LineRow[] {
  const ranges: Array<[number, number]> = [];
  let at = 0;
  for (const op of group.diff?.ops ?? []) {
    const text = op[which];
    if (op.kind === "change" && text.trim() !== "") {
      ranges.push([at + text.length - text.trimStart().length, at + text.trimEnd().length]);
    }
    at += text.length;
  }
  const type = which === "before" ? "del" : "ins";
  let start = 0;
  return group[which].map((line) => {
    const end = start + line.text.length;
    const marks = ranges
      .filter(([from, to]) => to > start && from < end)
      .map(([from, to]): Mark => ({ start: Math.max(from, start) - start, end: Math.min(to, end) - start, type }));
    start = end + 1;
    return {
      type: "line",
      kind: which === "before" ? "del" : "add",
      side: which === "before" ? "deletions" : "additions",
      line: line.number,
      endLine: line.number,
      text: line.text,
      marks,
    };
  });
}

const span = (lines: readonly NumberedLine[]): LineSpan => ({
  line: lines[0]!.number,
  endLine: lines[lines.length - 1]!.number,
});
const indent = (lines: readonly NumberedLine[]) => /^\s*/.exec(lines[0]!.text)![0];
const flat = (text: string) => text.replace(/\n/g, " ");
const words = (lines: readonly NumberedLine[]) => joined(lines).trim().replace(/\s+/g, " ");
const hardBreaks = (lines: readonly NumberedLine[]) => lines.filter((l) => /( {2}|\\)$/.test(l.text)).length;

// Old and new words in one text. A pair that differs only in indentation stays apart, because
// indentation nests lists and marks code.
function mergedRow(group: LineGroup): LineRow | null {
  const { before, after, diff } = group;
  if (!diff || indent(before) !== indent(after)) return null;
  // Within one line, a merged row would hide a change of spacing (code in a fence, a table).
  const single = before.length === 1 && after.length === 1;
  if (single && diff.ops.some((op) => op.kind === "same" && op.before !== op.after)) return null;
  // Lines that differ only in wrapping count as such unless a hard break came or went.
  const same = words(before) === words(after);
  if (same && hardBreaks(before) !== hardBreaks(after)) return null;
  let text = "";
  const marks: Mark[] = [];
  const put = (value: string, type?: Mark["type"]) => {
    const clean = flat(value);
    if (type && clean.trim() !== "") {
      const start = text.length + clean.length - clean.trimStart().length;
      marks.push({ start, end: text.length + clean.trimEnd().length, type });
    }
    text += clean;
  };
  for (const op of diff.ops) {
    if (op.kind === "same") put(op.after);
    else {
      // Removed spacing on its own says nothing, so only removed words are kept.
      if (op.before.trim() !== "") {
        put(op.before, "del");
        if (op.after.trim() !== "" && !/\s$/.test(text) && !/^\s/.test(op.after)) put(" ");
      }
      put(op.after, "ins");
    }
  }
  if (same && single && joined(before).trimEnd() !== joined(after).trimEnd()) return null;
  const quiet = same && { quiet: "spacing" as const };
  return { type: "line", kind: "mod", side: "additions", ...span(after), old: span(before), text, marks, ...quiet };
}

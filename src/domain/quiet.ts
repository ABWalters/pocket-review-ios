// Turns down the noise in a diff without hiding any change: spacing-only lines are dimmed, moved
// blocks are marked, and hunks that only touch imports or a lock file fold under their header.
import type { DiffRow, LineRow } from "./diff-rows.ts";
import { isProsePath } from "./markdown-path.ts";
import { isGenerated } from "./reading-order.ts";
import { spacingRuns } from "./spacing.ts";

// A moved block needs this many lines with text, so that stray braces never count.
const MOVED_LINES = 3;

export function quieten(rows: readonly DiffRow[], path: string, on = true): DiffRow[] {
  // Switched off, re-wrapped prose reads as any other change.
  if (!on) return rows.map((row) => (row.type === "line" && row.quiet ? { ...row, quiet: undefined } : row));
  const blocks = changeBlocks(rows);
  const moved = movedBlocks(blocks);
  const out: DiffRow[] = [];
  let next = 0;
  for (let at = 0; at < rows.length; ) {
    const row = rows[at]!;
    const block = blocks[next];
    if (row.type === "hunk") {
      const fold = foldLabel(path, hunkLines(rows, at));
      out.push(fold ? { ...row, fold } : row);
      at++;
    } else if (block && row === block[0]) {
      const note = moved.get(block);
      if (note) {
        out.push({ type: "label", text: note }, ...block.map((line): LineRow => ({ ...line, quiet: "moved" })));
      } else out.push(...dimSpacing(path, block));
      at += block.length;
      next++;
    } else {
      out.push(row);
      at++;
    }
  }
  return out;
}

// Runs of removed and added rows with nothing between them.
function changeBlocks(rows: readonly DiffRow[]): LineRow[][] {
  const blocks: LineRow[][] = [];
  let open = false;
  for (const row of rows) {
    const changed = row.type === "line" && (row.kind === "add" || row.kind === "del");
    if (changed && open) blocks[blocks.length - 1]!.push(row);
    else if (changed) blocks.push([row]);
    open = changed;
  }
  return blocks;
}

// A block that only removes lines and a block that only adds the very same lines elsewhere.
function movedBlocks(blocks: readonly LineRow[][]): Map<LineRow[], string> {
  const found = new Map<LineRow[], string>();
  const only = (block: LineRow[], kind: LineRow["kind"]) => block.every((row) => row.kind === kind);
  const text = (block: LineRow[]) => block.map((row) => row.text).join("\n");
  for (const from of blocks) {
    if (!only(from, "del") || from.filter((row) => row.text.trim() !== "").length < MOVED_LINES) continue;
    const to = blocks.find((block) => !found.has(block) && only(block, "add") && text(block) === text(from));
    if (!to) continue;
    found.set(from, `Moved to line ${to[0]!.line}`);
    found.set(to, `Moved from line ${from[0]!.line}, unchanged`);
  }
  return found;
}

// Prose decides spacing as it pairs paragraphs, so only other files are looked at here.
function dimSpacing(path: string, block: readonly LineRow[]): DiffRow[] {
  const removed = block.filter((row) => row.kind === "del");
  const added = block.filter((row) => row.kind === "add");
  const runs = isProsePath(path)
    ? []
    : spacingRuns(path, removed.map((row) => row.text), added.map((row) => row.text));
  if (runs.length === 0) return [...block];
  const out: DiffRow[] = [];
  let i = 0;
  let j = 0;
  const dim = (row: LineRow): LineRow => ({ ...row, quiet: "spacing", marks: [] });
  for (const [first, count, start, length] of runs) {
    out.push(...removed.slice(i, first), ...added.slice(j, start));
    out.push({ type: "label", text: "Only spacing or line breaks changed" });
    out.push(...removed.slice(first, first + count).map(dim), ...added.slice(start, start + length).map(dim));
    i = first + count;
    j = start + length;
  }
  out.push(...removed.slice(i), ...added.slice(j));
  return out;
}

function hunkLines(rows: readonly DiffRow[], header: number): LineRow[] {
  const lines: LineRow[] = [];
  for (let at = header + 1; at < rows.length; at++) {
    const row = rows[at]!;
    if (row.type === "hunk") break;
    if (row.type === "line") lines.push(row);
  }
  return lines;
}

// One whole import statement. Statements spread over several lines do not fold, and an indented
// Python import is left alone because it may be conditional.
const IMPORTS: ReadonlyArray<readonly [RegExp, RegExp]> = [
  [/\.[cm]?[jt]sx?$/, /^\s*(import\s+(type\s+)?([\w*{][\w*{}\s,$]*\sfrom\s+)?|export\s+(type\s+)?(\*|\{[^}]*\})\s+from\s+)(["'])[^"']+\6;?\s*$/],
  [/\.py$/, /^(from\s+[\w.]+\s+import\s+[\w*]+(\s+as\s+\w+)?(\s*,\s*\w+(\s+as\s+\w+)?)*|import\s+[\w.]+(\s+as\s+\w+)?(\s*,\s*[\w.]+)*)\s*$/],
  [/\.(java|kt|swift)$/, /^\s*import\s+(static\s+)?[\w.*]+;?\s*$/],
  [/\.rs$/, /^\s*(pub\s+)?use\s+[\w:{}\s,*]+;\s*$/],
];

function foldLabel(path: string, lines: readonly LineRow[]): string | null {
  const changed = lines.filter((row) => row.kind !== "context");
  if (changed.length === 0) return null;
  const count = (kind: LineRow["kind"]) => changed.filter((row) => row.kind === kind).length;
  const size = `+${count("add")} −${count("del")}`;
  if (isGenerated(path)) return `Generated or lock file, ${size}`;
  const imports = IMPORTS.find(([name]) => name.test(path))?.[1];
  const onlyImports =
    !!imports &&
    changed.some((row) => row.text.trim() !== "") &&
    changed.every((row) => row.kind !== "mod" && (row.text.trim() === "" || imports.test(row.text)));
  return onlyImports ? `Imports only, ${size}` : null;
}

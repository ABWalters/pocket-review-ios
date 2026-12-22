// Matches the removed lines of one change block to the added lines that replace them. Prose is
// matched a paragraph at a time, so that a re-wrapped paragraph still finds its old self.
import { wordDiff, type WordDiff } from "./word-diff.ts";

export interface NumberedLine {
  readonly number: number;
  readonly text: string;
}

// One run of old lines, one run of new lines, or a matched pair of both, in reading order.
export interface LineGroup {
  readonly before: readonly NumberedLine[];
  readonly after: readonly NumberedLine[];
  // Set for a matched pair.
  readonly diff?: WordDiff;
}

// Two units less alike than this are shown apart.
const ALIKE = 0.5;
// Above this many pairs, matching is too slow for a phone; the block stays unmatched.
const MAX_PAIRS = 2_500;

// Lines that keep their own row: list items, headings, quotes, tables, fences, indented code and
// "key: value" lines, where a line break carries meaning.
const OWN_LINE = /^(\s*([-*+#>|]|\d+[.)]\s|```|~~~|[\w-]+:(\s|$))| {4}|\t)/;
// Lines that the next line never continues.
const CLOSED = /^\s*(#|\||```|~~~|[\w-]+:(\s|$))/;
const FENCE = /^\s*(```|~~~)/;

export function paragraphs(lines: readonly NumberedLine[], inFence = false): NumberedLine[][] {
  const out: NumberedLine[][] = [];
  let fenced = inFence;
  let open = false;
  for (const line of lines) {
    const alone = fenced || line.text.trim() === "" || OWN_LINE.test(line.text);
    const previous = out[out.length - 1];
    const before = previous?.[previous.length - 1]?.text ?? "";
    // Two trailing spaces or a backslash are a hard line break in Markdown.
    if (open && !alone && !/( {2}|\\)$/.test(before)) previous!.push(line);
    else out.push([line]);
    if (FENCE.test(line.text)) fenced = !fenced;
    open = !fenced && line.text.trim() !== "" && !CLOSED.test(line.text);
  }
  return out;
}

export const joined = (lines: readonly NumberedLine[]) => lines.map((l) => l.text).join("\n");

export function pairLines(
  before: readonly NumberedLine[],
  after: readonly NumberedLine[],
  options: { prose: boolean; beforeFence?: boolean; afterFence?: boolean },
): LineGroup[] {
  const split = (lines: readonly NumberedLine[], fenced?: boolean) =>
    options.prose ? paragraphs(lines, fenced) : lines.map((line) => [line]);
  const old = split(before, options.beforeFence);
  const next = split(after, options.afterFence);
  if (old.length === 0 || next.length === 0 || old.length * next.length > MAX_PAIRS) {
    return [
      ...old.map((unit) => ({ before: unit, after: [] })),
      ...next.map((unit) => ({ before: [], after: unit })),
    ];
  }

  const diffs = old.map((o) => next.map((n) => wordDiff(joined(o), joined(n))));
  // The in-order matching with the highest total likeness.
  const score = old.map(() => new Array<number>(next.length).fill(0));
  const best = (i: number, j: number) => score[i]?.[j] ?? 0;
  const gain = (i: number, j: number) => {
    const { similarity } = diffs[i]![j]!;
    return similarity > ALIKE ? similarity + best(i + 1, j + 1) : -1;
  };
  for (let i = old.length - 1; i >= 0; i--) {
    for (let j = next.length - 1; j >= 0; j--) {
      score[i]![j] = Math.max(gain(i, j), best(i + 1, j), best(i, j + 1));
    }
  }
  const out: LineGroup[] = [];
  let i = 0;
  let j = 0;
  while (i < old.length || j < next.length) {
    if (i < old.length && j < next.length && gain(i, j) === best(i, j)) {
      out.push({ before: old[i]!, after: next[j]!, diff: diffs[i]![j]! });
      i++;
      j++;
    } else if (j >= next.length || (i < old.length && best(i + 1, j) >= best(i, j + 1))) {
      out.push({ before: old[i++]!, after: [] });
    } else out.push({ before: [], after: next[j++]! });
  }
  return out;
}

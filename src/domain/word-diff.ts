// Which words differ between an old and a new text, from the text alone.

// "same" is kept text (whitespace may differ); "change" is a replaced, removed or added run.
export interface WordOp {
  readonly kind: "same" | "change";
  readonly before: string;
  readonly after: string;
}

export interface WordDiff {
  readonly ops: readonly WordOp[];
  // Share of the non-space characters that both sides keep, from 0 to 1.
  readonly similarity: number;
}

const TOKEN = /\s+|[\p{L}\p{M}\p{N}_$]+|[^\s]/gu;
// Above this many table cells a diff is too slow for a phone; the texts count as unrelated.
const MAX_CELLS = 400_000;

const equal = (a: string, b: string) => a === b || (/^\s/.test(a) && /^\s/.test(b));
const size = (text: string) => text.replace(/\s/g, "").length;

export function wordDiff(before: string, after: string): WordDiff {
  const a = before.match(TOKEN) ?? [];
  const b = after.match(TOKEN) ?? [];
  const width = b.length + 1;
  if ((a.length + 1) * width > MAX_CELLS) {
    return { ops: [{ kind: "change", before, after }], similarity: 0 };
  }
  // Longest common subsequence of the tokens, filled from the end.
  const table = new Uint16Array((a.length + 1) * width);
  const at = (i: number, j: number) => table[i * width + j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * width + j] = equal(a[i]!, b[j]!)
        ? at(i + 1, j + 1) + 1
        : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const ops: WordOp[] = [];
  const put = (kind: WordOp["kind"], old: string, next: string) => {
    const last = ops[ops.length - 1];
    if (last?.kind === kind) {
      ops[ops.length - 1] = { kind, before: last.before + old, after: last.after + next };
    } else ops.push({ kind, before: old, after: next });
  };
  let kept = 0;
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (i < a.length && j < b.length && equal(a[i]!, b[j]!)) {
      kept += size(a[i]!);
      put("same", a[i++]!, b[j++]!);
    } else if (j >= b.length || (i < a.length && at(i + 1, j) >= at(i, j + 1))) {
      put("change", a[i++]!, "");
    } else put("change", "", b[j++]!);
  }
  const total = size(before) + size(after);
  return { ops: joinRuns(ops), similarity: total === 0 ? 1 : (2 * kept) / total };
}

// Joins changes split only by a space or a tiny leftover, so the eye sees phrases, not confetti.
function joinRuns(ops: readonly WordOp[]): WordOp[] {
  const out: WordOp[] = [];
  ops.forEach((op, index) => {
    const last = out[out.length - 1];
    const tiny =
      op.kind === "same" &&
      last?.kind === "change" &&
      ops[index + 1]?.kind === "change" &&
      op.before.trim().length < 3;
    if (last && (last.kind === op.kind || tiny)) {
      out[out.length - 1] = {
        kind: last.kind,
        before: last.before + op.before,
        after: last.after + op.after,
      };
    } else out.push(op);
  });
  return out;
}

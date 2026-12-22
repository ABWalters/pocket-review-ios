// Cuts a line where its syntax colour or its word marks change.
import type { Mark } from "./diff-rows.ts";
import type { Token, TokenKind } from "./highlight.ts";

export interface Segment {
  readonly text: string;
  readonly kind: TokenKind;
  readonly mark: Mark["type"] | null;
}

export function segments(tokens: readonly Token[], marks: readonly Mark[]): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  for (const token of tokens) {
    const end = at + token.text.length;
    const cuts = marks.flatMap((m) => [m.start, m.end]).filter((cut) => cut > at && cut < end);
    const edges = [at, ...[...new Set(cuts)].sort((a, b) => a - b), end];
    for (let i = 0; i + 1 < edges.length; i++) {
      const from = edges[i]!;
      const to = edges[i + 1]!;
      const mark = marks.find((m) => from >= m.start && to <= m.end)?.type ?? null;
      out.push({ text: token.text.slice(from - at, to - at), kind: token.kind, mark });
    }
    at = end;
  }
  return out;
}

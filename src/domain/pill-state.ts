// The rules for the bottom pill: which segments show, what the main button says, and the words
// on the segments. Pure, so the tests cover them without the browser. The pill component only
// draws what these return.

// The main button, always the rightmost slot.
//   general-comment: no comments yet, so the button adds a general comment (quiet).
//   copy:            comments exist, so the button copies them for the agent (ink).
//   copied:          the copy just succeeded; the same button says so for 2 s.
export type PillCta = "general-comment" | "copy" | "copied";

// The clipboard outcome of the last tap on Copy. `failed` keeps the button as Copy and shows the
// fallback card above the pill.
export type CopyState = "idle" | "copied" | "failed";

// Reading shows the file and hunk segments. Selecting replaces them with the selection controls.
export type PillMode = "reading" | "selecting";

export function pillMode(selection: { low: number; high: number } | null): PillMode {
  return selection === null ? "reading" : "selecting";
}

export function ctaFor(comments: number, copy: CopyState): PillCta {
  if (copy === "copied") {
    return "copied";
  }
  return comments === 0 ? "general-comment" : "copy";
}

// The main button's words. The tablet form is longer; the phone form stays short.
export function ctaLabel(cta: PillCta, wide: boolean): string {
  switch (cta) {
    case "general-comment":
      return "Comment";
    case "copied":
      return "Copied";
    case "copy":
      return wide ? "Copy for agent" : "Copy";
  }
}

// The selection's words, with a dash for a range and one number for a single line. The word is
// split from the numbers so the narrowest phones can drop the word and keep the numbers.
export function selectionParts(low: number, high: number): { word: string; range: string } {
  return low === high
    ? { word: "Line", range: String(low) }
    : { word: "Lines", range: `${low}–${high}` };
}

export function selectionLabel(low: number, high: number): string {
  const { word, range } = selectionParts(low, high);
  return `${word} ${range}`;
}

// The hunk position between the arrows. `current` is -1 before the reader reaches a hunk.
export function hunkText(current: number, count: number, wide: boolean): string {
  if (count === 0) {
    return wide ? "no hunks" : "0/0";
  }
  const position = current < 0 ? "–" : String(current + 1);
  return wide ? `hunk ${position} of ${count}` : `${position}/${count}`;
}

// The tip above the pill for 2 s after a copy.
export function copiedTip(comments: number): string {
  const word = comments === 1 ? "comment" : "comments";
  return `${comments} ${word} copied · paste into your agent`;
}

// The word for the comments count, read by screen readers.
export function commentsLabel(comments: number): string {
  return `${comments} ${comments === 1 ? "comment" : "comments"}, open the Comments tab`;
}

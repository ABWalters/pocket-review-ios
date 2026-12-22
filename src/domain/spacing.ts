// Finds removed and added lines that differ only in spacing or line breaks. Where whitespace can
// carry meaning, only trailing spaces count.

// Languages where line breaks and indentation between tokens do not change the program.
const FREE_FORM = /\.([cm]?[jt]sx?|jsonc?|css|scss|less|rs|java|c|h|cc|cpp|hpp|cs|php|dart)$/i;
// Strings, comments, words, operator runs (so "= >" is not "=>"), then single characters.
const TOKEN =
  /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/.*$|\/\*.*?(?:\*\/|$)|[\p{L}\p{M}\p{N}_$]+|[=<>!+\-*/%&|^~?:.]+|\S/gu;
// A line break after these can change what runs.
const BREAK_MATTERS = /\b(return|break|continue|throw|yield|async)\s*$|^\s*(\+\+|--)/;
// An odd number of these opens or closes a string that spans lines.
const MULTILINE = /`|"""/g;

const signature = (lines: readonly string[]) =>
  lines
    .flatMap((line) => line.match(TOKEN) ?? [])
    .join("\0")
    // A formatter adds or drops the comma before a closing bracket.
    .replace(/,\0(?=[)\]}])/g, "");
const open = (text: string) => text.replace(/\0?,$/, "");

// Matched runs as [first removed, removed count, first added, added count].
export type SpacingRun = readonly [number, number, number, number];

const MAX_RUN = 12;

export function spacingRuns(path: string, removed: readonly string[], added: readonly string[]): SpacingRun[] {
  const spansLines = [...removed, ...added].some((line) => (line.match(MULTILINE)?.length ?? 0) % 2 === 1);
  const free = FREE_FORM.test(path) && !spansLines;
  const runs: SpacingRun[] = [];
  let from = 0;
  for (let j = 0; j < added.length; ) {
    let found: SpacingRun | null = null;
    for (let i = from; i < removed.length && !found; i++) {
      found = free ? grow(removed, added, i, j) : trailing(removed, added, i, j);
    }
    if (found) {
      runs.push(found);
      from = found[0] + found[1];
      j += found[3];
    } else j++;
  }
  return runs;
}

function trailing(removed: readonly string[], added: readonly string[], i: number, j: number): SpacingRun | null {
  return removed[i]!.trimEnd() === added[j]!.trimEnd() ? [i, 1, j, 1] : null;
}

// Takes one line at a time on whichever side is behind, while one side still starts the other.
function grow(removed: readonly string[], added: readonly string[], i: number, j: number): SpacingRun | null {
  let a = 1;
  let b = 1;
  while (i + a <= removed.length && j + b <= added.length && a <= MAX_RUN && b <= MAX_RUN) {
    const before = removed.slice(i, i + a);
    const after = added.slice(j, j + b);
    const x = signature(before);
    const y = signature(after);
    if (x === y) {
      if (x === "") return a === 1 && b === 1 ? [i, 1, j, 1] : null;
      const rewrapped = a > 1 || b > 1;
      return rewrapped && [...before, ...after].some((line) => BREAK_MATTERS.test(line)) ? null : [i, a, j, b];
    }
    if (y.startsWith(open(x))) a++;
    else if (x.startsWith(open(y))) b++;
    else return null;
  }
  return null;
}

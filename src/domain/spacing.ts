// Finds removed and added lines that differ only in spacing or line breaks. Where whitespace can
// carry meaning, only trailing spaces count.
// CSS is not free-form: ".a .b" and ".a.b" select different things.

// Languages where line breaks and indentation between tokens do not change the program.
const FREE_FORM = /\.([cm]?[jt]sx?|jsonc?|rs|java|c|h|cc|cpp|hpp|cs|php|dart)$/i;
// Strings, comments, words, operator runs (so "= >" is not "=>"), then single characters.
const TOKEN =
  /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/.*$|\/\*.*?(?:\*\/|$)|[\p{L}\p{M}\p{N}_$]+|[=<>!+\-*/%&|^~?:.]+|\S/gu;
// A line break after these can change what runs.
const BREAK_MATTERS = /\b(return|break|continue|throw|yield|async)\s*$|^\s*(\+\+|--)/;
// A slash outside a string or comment may start a regular expression, and markup holds text;
// spacing counts in both, so such lines are only compared but for trailing spaces.
const SLASH = /^\/(?![/*])|[^/]\/(?![/*])/;
const TAG = /<\/?[A-Za-z>]|\/>/;
const spaceSensitive = (path: string, line: string) =>
  (/\.[cm]?[jt]sx?$/i.test(path) && TAG.test(line)) ||
  (line.match(TOKEN) ?? []).some((token) => !/^["'`]|^\/[/*]/.test(token) && SLASH.test(token));
// An odd number of these opens or closes a string that spans lines.
const MULTILINE = /`|"""/g;

// A formatter adds or drops the comma before a closing bracket. After "[" or another comma it is
// an array hole, and in Rust "(a,)" is a tuple, so those stay.
const COMMA = /(?<![[,]\0),\0(?=[)\]}])/g;
const RUST_COMMA = /(?<![[,]\0),\0(?=[\]}])/g;

const signature = (lines: readonly string[], comma: RegExp) =>
  lines
    .flatMap((line) => line.match(TOKEN) ?? [])
    .join("\0")
    .replace(comma, "");
const open = (text: string) => text.replace(/\0?,$/, "");

// Matched runs as [first removed, removed count, first added, added count].
export type SpacingRun = readonly [number, number, number, number];

const MAX_RUN = 12;

export function spacingRuns(path: string, removed: readonly string[], added: readonly string[]): SpacingRun[] {
  const spansLines = [...removed, ...added].some((line) => (line.match(MULTILINE)?.length ?? 0) % 2 === 1);
  const free =
    FREE_FORM.test(path) && !spansLines && ![...removed, ...added].some((line) => spaceSensitive(path, line));
  const comma = /\.rs$/i.test(path) ? RUST_COMMA : COMMA;
  const runs: SpacingRun[] = [];
  let from = 0;
  for (let j = 0; j < added.length; ) {
    let found: SpacingRun | null = null;
    for (let i = from; i < removed.length && !found; i++) {
      found = free ? grow(removed, added, i, j, comma) : trailing(removed, added, i, j);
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
function grow(removed: readonly string[], added: readonly string[], i: number, j: number, comma: RegExp): SpacingRun | null {
  let a = 1;
  let b = 1;
  while (i + a <= removed.length && j + b <= added.length && a <= MAX_RUN && b <= MAX_RUN) {
    const before = removed.slice(i, i + a);
    const after = added.slice(j, j + b);
    const x = signature(before, comma);
    const y = signature(after, comma);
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

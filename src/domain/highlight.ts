// A small one-line tokenizer for syntax colour. It knows comments, strings, numbers and keywords
// for the common languages; it does not track comments or strings that span lines.
export type TokenKind = "keyword" | "string" | "number" | "comment" | "plain";
export interface Token {
  readonly text: string;
  readonly kind: TokenKind;
}

const words = (list: string) => new Set(list.split(" "));

const SCRIPT = words(
  "import export from as function const let var return for if else throw new await async while " +
    "of default class type interface try catch finally break continue switch case extends " +
    "implements public private protected readonly static null undefined true false this typeof " +
    "enum yield do instanceof in void",
);
const PYTHON = words(
  "import from as def class return for if elif else raise try except finally while with lambda " +
    "yield async await pass break continue None True False self and or not in is global",
);
const SYSTEMS = words(
  "fn let mut pub use mod struct enum impl trait match return for if else while loop break " +
    "continue const static func package import type var go defer select switch case true false " +
    "nil self Self async await move where int string bool void class public private new",
);
const SHELL = words("if then else fi for do done case esac while function return export local in");

function languageOf(path: string): { words: Set<string>; comment: string | null } {
  if (/\.(py|rb)$/.test(path)) return { words: PYTHON, comment: "#" };
  if (/\.(sh|bash|zsh|ya?ml|toml|ini|cfg)$|(^|\/)(Dockerfile|Makefile)$/.test(path)) {
    return { words: SHELL, comment: "#" };
  }
  if (/\.(rs|go|java|kt|swift|c|h|cpp|cs)$/.test(path)) return { words: SYSTEMS, comment: "//" };
  if (/\.(md|mdx|txt|rst)$/.test(path)) return { words: new Set(), comment: null };
  return { words: SCRIPT, comment: "//" };
}

export function tokenize(code: string, path: string): Token[] {
  const language = languageOf(path);
  if (language.comment === null) {
    return [{ text: code, kind: "plain" }];
  }
  const comment = language.comment === "#" ? "#.*$" : "\\/\\/.*$|\\/\\*.*?(?:\\*\\/|$)";
  const pattern = new RegExp(
    `${comment}|"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`` +
      "|\\b\\d[\\d_.]*\\b|[A-Za-z_$][\\w$]*|\\s+|.",
    "g",
  );
  const out: Token[] = [];
  for (const match of code.matchAll(pattern)) {
    const text = match[0];
    let kind: TokenKind = "plain";
    if (text.startsWith(language.comment) || text.startsWith("/*")) kind = "comment";
    else if (/^["'`].+/.test(text)) kind = "string";
    else if (/^\d/.test(text)) kind = "number";
    else if (language.words.has(text)) kind = "keyword";
    const last = out[out.length - 1];
    if (last && last.kind === kind) out[out.length - 1] = { text: last.text + text, kind };
    else out.push({ text, kind });
  }
  return out;
}

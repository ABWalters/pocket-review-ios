// Markdown files in the Files panel: which paths are Markdown, how the new file splits into
// top-level blocks with their source lines, and which blocks contain added lines. Keep this file
// The preview is drawn from these.
import type { Nodes, Root } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

export { isMarkdownPath } from "./markdown-path.ts";

// One top-level block of the new file. `source` is the block's own text, plus the file's link
// definitions, so references resolve when the block is rendered on its own. Lines are 1-based and
// inclusive, as in the diff.
export interface MarkdownBlock {
  readonly startLine: number;
  readonly endLine: number;
  readonly source: string;
}

export interface MarkdownDocument {
  // Blocks in reading order. Link and footnote definitions are not blocks: they are added to each
  // block, and a footnote shows under the block that refers to it.
  readonly blocks: MarkdownBlock[];
  // The YAML front matter at the top of the file, or null. It is not a block.
  readonly frontMatter: FrontMatter | null;
}

// Front matter: a `---` line at the top, `key: value` lines, and a closing `---` line. Lines that
// are not simple `key: value` pairs are left out of the properties, not shown as text.
export interface FrontMatter {
  readonly entries: ReadonlyArray<{ readonly key: string; readonly value: string }>;
  // The 1-based line of the closing `---`.
  readonly endLine: number;
}

export function frontMatterOf(text: string): FrontMatter | null {
  const lines = text.split("\n");
  if (lines[0]?.trimEnd() !== "---") {
    return null;
  }
  const close = lines.findIndex((line, index) => index > 0 && line.trimEnd() === "---");
  if (close === -1) {
    return null;
  }
  const entries = lines.slice(1, close).flatMap((line) => {
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    return pair ? [{ key: pair[1] ?? "", value: (pair[2] ?? "").trim() }] : [];
  });
  return { entries, endLine: close + 1 };
}

export function markdownDocument(text: string): MarkdownDocument {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(text);
  const frontMatter = frontMatterOf(text);
  const frontEnd = frontMatter?.endLine ?? 0;
  const lines = text.split("\n");
  const sourceOf = (start: number, end: number) => lines.slice(start - 1, end).join("\n");
  const definitions: string[] = [];
  const blocks: MarkdownBlock[] = [];
  for (const node of tree.children) {
    const start = node.position?.start.line;
    const end = node.position?.end.line;
    // Nodes inside the front matter are not content: the parser reads its lines as a heading.
    if (start === undefined || end === undefined || start <= frontEnd) {
      continue;
    }
    if (node.type === "definition" || node.type === "footnoteDefinition") {
      definitions.push(sourceOf(start, end));
      continue;
    }
    blocks.push({ startLine: start, endLine: end, source: sourceOf(start, end) });
  }
  // A blank line keeps the definitions from joining the block above them as paragraph text.
  const withDefinitions = (block: MarkdownBlock): MarkdownBlock =>
    definitions.length === 0
      ? block
      : { ...block, source: `${block.source}\n\n${definitions.join("\n\n")}` };
  return { blocks: blocks.map(withDefinitions), frontMatter };
}

export function markdownBlocks(text: string): MarkdownBlock[] {
  return markdownDocument(text).blocks;
}

// A block changed when one of its lines is an added line of the new file.
export function isChangedBlock(block: MarkdownBlock, added: ReadonlySet<number>): boolean {
  for (let line = block.startLine; line <= block.endLine; line++) {
    if (added.has(line)) {
      return true;
    }
  }
  return false;
}

// The indexes of the changed blocks, in reading order.
export function changedBlockIndexes(
  blocks: readonly MarkdownBlock[],
  added: ReadonlySet<number>,
): number[] {
  return blocks.flatMap((block, index) => (isChangedBlock(block, added) ? [index] : []));
}

// The block a change step goes to. `current` is the block the reader is at, or null before the
// first step. With no change in that direction the step stays where it is, so the buttons can
// disable when the result equals `current`.
export function nextChangeIndex(
  changed: readonly number[],
  current: number | null,
  direction: 1 | -1,
): number | null {
  if (changed.length === 0) {
    return null;
  }
  if (current === null) {
    return direction === 1 ? (changed[0] ?? null) : (changed[changed.length - 1] ?? null);
  }
  if (direction === 1) {
    return changed.find((index) => index > current) ?? current;
  }
  const earlier = changed.filter((index) => index < current);
  return earlier.length > 0 ? (earlier[earlier.length - 1] ?? current) : current;
}

// The line range the Diff can select for a block: from its first to its last line that the Diff
// shows. Null when the Diff shows none of the block's lines.
export interface LineRange {
  readonly start: number;
  readonly end: number;
}

export function commentRange(block: MarkdownBlock, shown: ReadonlySet<number>): LineRange | null {
  let start: number | null = null;
  let end: number | null = null;
  for (let line = block.startLine; line <= block.endLine; line++) {
    if (shown.has(line)) {
      start ??= line;
      end = line;
    }
  }
  return start === null || end === null ? null : { start, end };
}

// The button label that moves a reader from a Preview block to its lines in the Diff.
export function commentLabel(range: LineRange): string {
  return range.start === range.end
    ? `Comment on line ${range.start} in Diff`
    : `Comment on lines ${range.start}–${range.end} in Diff`;
}

// The count line text for the changed blocks of a file.
export function changeCountLabel(count: number): string {
  if (count === 0) {
    return "No changed blocks";
  }
  return count === 1 ? "1 changed block" : `${count} changed blocks`;
}

// The anchor name of a heading: its text, lower case, with runs of other characters as hyphens.
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

// Turns reference-style links and images ([text][id], with [id]: url elsewhere) into direct ones.
export function resolveReferences(root: Root): Root {
  const urls = new Map<string, string>();
  const collect = (node: Nodes) => {
    if (node.type === "definition" && !urls.has(node.identifier)) {
      urls.set(node.identifier, node.url);
    }
    if ("children" in node) node.children.forEach(collect);
  };
  const resolve = (node: Nodes): Nodes => {
    if (node.type === "linkReference") {
      const url = urls.get(node.identifier);
      const children = node.children.map(resolve) as typeof node.children;
      return url === undefined ? { ...node, children } : { type: "link", url, children };
    }
    if (node.type === "imageReference") {
      const url = urls.get(node.identifier);
      return url === undefined ? node : { type: "image", url, alt: node.alt ?? null };
    }
    return "children" in node ? ({ ...node, children: node.children.map(resolve) } as Nodes) : node;
  };
  collect(root);
  return resolve(root) as Root;
}

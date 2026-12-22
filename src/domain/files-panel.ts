// The Files panel's rules: quick filters, path search, ordering, grouping and labels. Pure, so the
// panel, the article and the tests use one definition.
import { readingKind, type ReadingKind } from "./reading-order.ts";

// A file as the panel sees it: the facts it filters and sorts on.
export interface PanelFile {
  readonly path: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  readonly viewed: boolean;
  readonly notes: number;
}

export type Chip = "unviewed" | "notes" | "markdown" | "no-tests" | "no-generated";
export type Order = "reading" | "changed";
export type Shape = "list" | "tree";

export const CHIPS: readonly { readonly id: Chip; readonly label: string }[] = [
  { id: "unviewed", label: "Unviewed" },
  { id: "notes", label: "Has comments" },
  { id: "markdown", label: "Markdown" },
  { id: "no-tests", label: "No tests" },
  { id: "no-generated", label: "No generated" },
];

export interface FilterState {
  readonly chips: readonly Chip[];
  readonly query: string;
}

export const NO_FILTERS: FilterState = { chips: [], query: "" };

// Every chip is a rule a file must pass. Chips combine with AND.
const RULES: Record<Chip, (file: PanelFile) => boolean> = {
  unviewed: (file) => !file.viewed,
  notes: (file) => file.notes > 0,
  markdown: (file) => /\.mdx?$/i.test(file.path),
  "no-tests": (file) => readingKind(file.path) !== "test",
  "no-generated": (file) => readingKind(file.path) !== "generated",
};

export function isFiltered(filters: FilterState): boolean {
  return filters.chips.length > 0 || filters.query.trim() !== "";
}

export function matchesFilters(file: PanelFile, filters: FilterState): boolean {
  const needle = filters.query.trim().toLowerCase();
  return (
    filters.chips.every((chip) => RULES[chip](file)) && file.path.toLowerCase().includes(needle)
  );
}

// The files that pass the filters, in the order they came in.
export function visibleFiles<T extends PanelFile>(files: readonly T[], filters: FilterState): T[] {
  return files.filter((file) => matchesFilters(file, filters));
}

// How many filters are on: each chip counts once, and a path search counts once.
export function activeFilterCount(filters: FilterState): number {
  return filters.chips.length + (filters.query.trim() === "" ? 0 : 1);
}

// The Files button's name for screen readers. It also tells that filters are on.
export function filesLabel(viewed: number, total: number, filters: number): string {
  const on = filters === 0 ? "" : `, ${filters} ${filters === 1 ? "filter" : "filters"} on`;
  return `Files, ${viewed} of ${total} viewed${on}`;
}

// What the filter bar says is on, e.g. "Unviewed, No tests" or `Path "retry"`.
export function filterSummary(filters: FilterState): string {
  const parts = CHIPS.filter((chip) => filters.chips.includes(chip.id)).map((chip) => chip.label);
  const query = filters.query.trim();
  if (query !== "") {
    parts.push(`Path “${query}”`);
  }
  return parts.join(", ");
}

// The line that stands in for files the filters hide: "3 viewed files hidden", or "2 files
// hidden" when some of them are not viewed.
export function hiddenLabel(hidden: readonly PanelFile[]): string {
  const count = hidden.length;
  const noun = count === 1 ? "file" : "files";
  const allViewed = hidden.every((file) => file.viewed);
  return `${count} ${allViewed ? "viewed " : ""}${noun} hidden`;
}

export function changeTotal(file: PanelFile): number {
  return file.additions + file.deletions;
}

// Most changed first, then by path. Otherwise the list keeps its reading order.
export function orderFiles<T extends PanelFile>(files: readonly T[], order: Order): T[] {
  if (order === "reading") {
    return [...files];
  }
  return [...files].sort((a, b) => changeTotal(b) - changeTotal(a) || a.path.localeCompare(b.path));
}

export interface FileGroup<T> {
  readonly kind: ReadingKind;
  readonly label: string;
  readonly files: T[];
}

const GROUP_LABELS: readonly { readonly kind: ReadingKind; readonly label: string }[] = [
  { kind: "source", label: "Source" },
  { kind: "test", label: "Tests" },
  { kind: "docs", label: "Docs" },
  { kind: "generated", label: "Generated" },
];

// Reading order's groups, in order. Empty groups are left out.
export function groupFiles<T extends PanelFile>(files: readonly T[]): FileGroup<T>[] {
  return GROUP_LABELS.map(({ kind, label }) => ({
    kind,
    label,
    files: files.filter((file) => readingKind(file.path) === kind),
  })).filter((group) => group.files.length > 0);
}

export function progressOf(files: readonly PanelFile[]): { viewed: number; total: number } {
  return { viewed: files.filter((file) => file.viewed).length, total: files.length };
}

// One letter for the status box: A added, M modified, D deleted (GitHub calls it "removed"),
// R renamed. Anything else reads as modified.
export function statusLetter(status: string): "A" | "M" | "D" | "R" {
  switch (status) {
    case "added":
      return "A";
    case "removed":
    case "deleted":
      return "D";
    case "renamed":
      return "R";
    default:
      return "M";
  }
}

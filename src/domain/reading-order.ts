// Sorts a pull request's files for reading: source first, then config, tests, docs, and generated
// or lock files last. Files in the same group keep GitHub's order.

const GENERATED_NAMES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lockb",
  "Cargo.lock",
  "go.sum",
  "poetry.lock",
  "Gemfile.lock",
  "composer.lock",
]);

function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

// Generated and lock files. They are collapsed by default and listed last.
export function isGenerated(path: string): boolean {
  const name = basename(path);
  return (
    GENERATED_NAMES.has(name) ||
    name.endsWith(".lock") ||
    /\.min\.(js|css)$/.test(name) ||
    /(^|\/)(dist|build|generated)\//.test(path)
  );
}

function isTest(path: string): boolean {
  return (
    /(^|\/)(test|tests|__tests__)\//.test(path) ||
    /\.(test|spec)\.[cm]?[jt]sx?$/.test(path) ||
    /(^|\/)test_[^/]*\.py$/.test(path) ||
    /_test\.(go|py)$/.test(path)
  );
}

function isDocs(path: string): boolean {
  return /(^|\/)docs\//.test(path) || /\.(md|mdx|rst|txt|adoc)$/.test(path);
}

function isConfig(path: string): boolean {
  const name = basename(path);
  return (
    name.startsWith(".") ||
    /(^|\/)\.[^/]+\//.test(path) ||
    /\.config\.[cm]?[jt]s$/.test(name) ||
    /\.(json|jsonc|ya?ml|toml|ini|cfg)$/.test(name) ||
    name === "Dockerfile" ||
    name === "Makefile"
  );
}

// Lower ranks come first.
export function readingRank(path: string): number {
  if (isGenerated(path)) {
    return 4;
  }
  if (isDocs(path)) {
    return 3;
  }
  if (isTest(path)) {
    return 2;
  }
  if (isConfig(path)) {
    return 1;
  }
  return 0;
}

export function inReadingOrder<T extends { readonly path: string }>(files: readonly T[]): T[] {
  // Array.prototype.sort is stable, so files with the same rank keep their order.
  return [...files].sort((a, b) => readingRank(a.path) - readingRank(b.path));
}

export type ReadingKind = "source" | "test" | "docs" | "generated";

// The group a file sits in, as the Files panel shows it. Config files count as source.
export function readingKind(path: string): ReadingKind {
  const rank = readingRank(path);
  if (rank === 4) {
    return "generated";
  }
  if (rank === 3) {
    return "docs";
  }
  return rank === 2 ? "test" : "source";
}

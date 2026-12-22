import { describe, expect, it } from "vitest";
import { collapsedAfter, nextCommand, foldCounts, foldToggle } from "./collapse.ts";
import { foldersAtDepth, folderPaths, INITIAL_TREE_CHOICE, nextTreeChoice } from "./tree-depth.ts";

describe("nextTreeChoice", () => {
  it("keeps the new depth and bumps the sequence, even when the depth is unchanged", () => {
    const one = nextTreeChoice(INITIAL_TREE_CHOICE, 1);
    expect(one).toEqual({ depth: 1, seq: 1 });
    expect(nextTreeChoice(one, 1)).toEqual({ depth: 1, seq: 2 });
  });
});

describe("nextCommand", () => {
  it("starts at sequence 1 and rises on every tap, even for the same mode", () => {
    const first = nextCommand(null, "collapse-all");
    const second = nextCommand(first, "collapse-all");
    expect(first).toEqual({ mode: "collapse-all", seq: 1 });
    expect(second).toEqual({ mode: "collapse-all", seq: 2 });
  });
});

describe("collapsedAfter", () => {
  it("collapses every card, or expands every card", () => {
    expect(collapsedAfter(false, "collapse-all", false)).toBe(true);
    expect(collapsedAfter(true, "expand-all", true)).toBe(false);
  });

  it("collapses a viewed card and leaves an unviewed card as it was", () => {
    expect(collapsedAfter(false, "collapse-viewed", true)).toBe(true);
    expect(collapsedAfter(true, "collapse-viewed", false)).toBe(true);
    expect(collapsedAfter(false, "collapse-viewed", false)).toBe(false);
  });
});

const paths = ["src/client/app.ts", "src/server/main.ts", "src/index.ts", "README.md"];

describe("folderPaths", () => {
  it("lists every ancestor folder once, and no file", () => {
    expect(folderPaths(paths).sort()).toEqual(["src", "src/client", "src/server"]);
  });
});

describe("foldersAtDepth", () => {
  it("opens nothing at depth 0", () => {
    expect(foldersAtDepth(paths, 0)).toEqual([]);
  });

  it("opens only top-level folders at depth 1", () => {
    expect(foldersAtDepth(paths, 1)).toEqual(["src"]);
  });

  it("opens second-level folders at depth 2 and deeper folders at depth 3", () => {
    expect(foldersAtDepth(paths, 2).sort()).toEqual(["src", "src/client", "src/server"]);
    const deep = ["a/b/c/d.ts"];
    expect(foldersAtDepth(deep, 2)).toEqual(["a", "a/b"]);
    expect(foldersAtDepth(deep, 3)).toEqual(["a", "a/b", "a/b/c"]);
  });

  it("opens every folder for all", () => {
    expect(foldersAtDepth(["a/b/c/d.ts"], "all")).toEqual(["a", "a/b", "a/b/c"]);
  });

  it("opens no folder when the tree holds only root files", () => {
    expect(foldersAtDepth(["README.md"], "all")).toEqual([]);
  });
});

describe("the fold button", () => {
  const file = (collapsed: boolean, viewed = false) => ({ collapsed, viewed });

  it("counts what each command would change", () => {
    const files = [file(false, true), file(false), file(true, true)];
    expect(foldCounts(files)).toEqual({ open: 2, closed: 1, viewedOpen: 1 });
  });

  it("collapses while any file is open, and expands once all are closed", () => {
    expect(foldToggle(foldCounts([file(true), file(false)])).mode).toBe("collapse-all");
    expect(foldToggle(foldCounts([file(true), file(true)])).label).toBe("Expand all files");
  });
});

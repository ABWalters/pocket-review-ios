import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  filesLabel,
  filterSummary,
  groupFiles,
  hiddenLabel,
  NO_FILTERS,
  orderFiles,
  progressOf,
  statusLetter,
  visibleFiles,
  type PanelFile,
} from "./files-panel.ts";

const file = (path: string, extra: Partial<PanelFile> = {}): PanelFile => ({
  path,
  status: "modified",
  additions: 1,
  deletions: 1,
  viewed: false,
  notes: 0,
  ...extra,
});

const files = [
  file("src/retry.ts", { viewed: true, notes: 2, additions: 30, deletions: 0 }),
  file("test/retry.test.ts", { additions: 40 }),
  file("docs/webhooks.md", { additions: 9, deletions: 2 }),
  file("pnpm-lock.yaml", { additions: 3, deletions: 1 }),
  file("src/config.ts", { additions: 2 }),
];

const paths = (list: readonly PanelFile[]) => list.map((item) => item.path);

describe("visibleFiles", () => {
  it("keeps every file with no filter", () => {
    expect(visibleFiles(files, NO_FILTERS)).toHaveLength(5);
  });

  it("applies one chip at a time", () => {
    expect(paths(visibleFiles(files, { chips: ["unviewed"], query: "" }))).not.toContain(
      "src/retry.ts",
    );
    expect(paths(visibleFiles(files, { chips: ["notes"], query: "" }))).toEqual(["src/retry.ts"]);
    expect(paths(visibleFiles(files, { chips: ["markdown"], query: "" }))).toEqual([
      "docs/webhooks.md",
    ]);
  });

  it("combines chips with AND", () => {
    const both = visibleFiles(files, { chips: ["unviewed", "no-tests"], query: "" });
    expect(paths(both)).toEqual(["docs/webhooks.md", "pnpm-lock.yaml", "src/config.ts"]);
  });

  it("hides tests and generated files with their chips", () => {
    expect(paths(visibleFiles(files, { chips: ["no-tests"], query: "" }))).not.toContain(
      "test/retry.test.ts",
    );
    expect(paths(visibleFiles(files, { chips: ["no-generated"], query: "" }))).not.toContain(
      "pnpm-lock.yaml",
    );
  });

  it("searches the path without case, and combines it with chips", () => {
    expect(paths(visibleFiles(files, { chips: [], query: "RETRY" }))).toEqual([
      "src/retry.ts",
      "test/retry.test.ts",
    ]);
    expect(paths(visibleFiles(files, { chips: ["unviewed"], query: "retry" }))).toEqual([
      "test/retry.test.ts",
    ]);
  });
});

describe("filterSummary and hiddenLabel", () => {
  it("names the filters that are on", () => {
    expect(filterSummary({ chips: ["unviewed", "no-tests"], query: "" })).toBe(
      "Unviewed, No tests",
    );
    expect(filterSummary({ chips: [], query: "docs" })).toBe("Path “docs”");
  });

  it("says viewed files are hidden when all hidden files are viewed", () => {
    expect(hiddenLabel([file("a.ts", { viewed: true }), file("b.ts", { viewed: true })])).toBe(
      "2 viewed files hidden",
    );
    expect(hiddenLabel([file("a.ts", { viewed: true }), file("b.ts")])).toBe("2 files hidden");
    expect(hiddenLabel([file("a.ts", { viewed: true })])).toBe("1 viewed file hidden");
  });
});

describe("orderFiles and groupFiles", () => {
  it("orders by most changed, then path", () => {
    expect(paths(orderFiles(files, "changed"))).toEqual([
      "test/retry.test.ts",
      "src/retry.ts",
      "docs/webhooks.md",
      "pnpm-lock.yaml",
      "src/config.ts",
    ]);
  });

  it("groups in reading order and leaves out empty groups", () => {
    const groups = groupFiles(files);
    expect(groups.map((group) => group.label)).toEqual(["Source", "Tests", "Docs", "Generated"]);
    expect(paths(groups[0]!.files)).toEqual(["src/retry.ts", "src/config.ts"]);
    expect(groupFiles([file("src/a.ts")]).map((group) => group.label)).toEqual(["Source"]);
  });
});

describe("progressOf and statusLetter", () => {
  it("counts viewed files", () => {
    expect(progressOf(files)).toEqual({ viewed: 1, total: 5 });
  });

  it("maps GitHub statuses to A, M, D and R", () => {
    expect(statusLetter("added")).toBe("A");
    expect(statusLetter("removed")).toBe("D");
    expect(statusLetter("renamed")).toBe("R");
    expect(statusLetter("modified")).toBe("M");
    expect(statusLetter("changed")).toBe("M");
  });
});

describe("active filters", () => {
  it("counts each chip and the path search once", () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(activeFilterCount({ chips: ["unviewed", "markdown"], query: "" })).toBe(2);
    expect(activeFilterCount({ chips: [], query: "  retry " })).toBe(1);
    expect(activeFilterCount({ chips: ["notes"], query: "retry" })).toBe(2);
    expect(activeFilterCount({ chips: [], query: "   " })).toBe(0);
  });

  it("names the filter button for screen readers", () => {
    expect(filesLabel(1, 4, 0)).toBe("Files, 1 of 4 viewed");
    expect(filesLabel(1, 4, 3)).toBe("Files, 1 of 4 viewed, 3 filters on");
  });
});

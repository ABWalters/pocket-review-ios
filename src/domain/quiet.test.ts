import { describe, expect, it } from "vitest";
import { diffRows, type LineRow } from "./diff-rows.ts";
import { patchLines } from "./patch.ts";
import { quieten } from "./quiet.ts";
import { spacingRuns } from "./spacing.ts";

const patch = (...rows: string[]) => ["@@ -1,9 +1,9 @@", ...rows].join("\n");
const quiet = (path: string, text: string) => quieten(diffRows(text), path);
const lines = (path: string, text: string) =>
  quiet(path, text).filter((row): row is LineRow => row.type === "line");
const reasons = (path: string, text: string) => lines(path, text).map((row) => row.quiet ?? "");

describe("spacing", () => {
  it("dims a re-wrapped call and leaves the real change beside it", () => {
    const text = patch("-send(a, b);", "-retry(1);", "+send(", "+  a,", "+  b,", "+);", "+retry(2);");
    expect(reasons("a.ts", text)).toEqual(["spacing", "spacing", "spacing", "spacing", "spacing", "", ""]);
    // Every line keeps its side and number.
    const numbered = lines("a.ts", text).map((row) => `${row.side}:${row.line}`);
    expect(numbered.sort()).toEqual(patchLines(text).map((l) => `${l.side}:${l.lineNumber}`).sort());
  });

  it("counts only trailing spaces where whitespace can matter", () => {
    for (const path of ["a.py", "a.yml", "Makefile", "run.sh"]) {
      expect(spacingRuns(path, ["    x = 1"], ["x = 1"])).toEqual([]);
      expect(spacingRuns(path, ["x = 1  "], ["x = 1"])).toEqual([[0, 1, 0, 1]]);
    }
  });

  it("keeps changes that spacing can hide in free-form code", () => {
    expect(spacingRuns("a.ts", ["return value;"], ["return", "value;"])).toEqual([]);
    expect(spacingRuns("a.ts", ['const s = "a b";'], ['const s = "a  b";'])).toEqual([]);
    expect(spacingRuns("a.ts", ["// off", "run();"], ["// off run();"])).toEqual([]);
    expect(spacingRuns("a.ts", ["const a = b => c;"], ["const a = b = > c;"])).toEqual([]);
    // Inside a string that spans lines, indentation is content: only the first line matches.
    expect(spacingRuns("a.ts", ["const s = `", "  a"], ["const s = `", "a"])).toEqual([[0, 1, 0, 1]]);
  });

  it("keeps spacing in selectors, regular expressions, markup and array holes", () => {
    expect(spacingRuns("a.css", [".a .b {}"], [".a.b {}"])).toEqual([]);
    expect(spacingRuns("a.ts", ["x(/a +/);"], ["x(/a+/);"])).toEqual([]);
    expect(spacingRuns("a.tsx", ["<b> x </b>"], ["<b>x</b>"])).toEqual([]);
    expect(spacingRuns("a.ts", ["const a = [,];"], ["const a = [];"])).toEqual([]);
    expect(spacingRuns("a.rs", ["let t = (a,);"], ["let t = (a);"])).toEqual([]);
  });

  it("leaves re-wrapped prose unquiet when switched off", () => {
    const rows = diffRows(patch("-one two", "-three", "+one two three"), { prose: true, merge: true });
    expect(quieten(rows, "a.md", false).some((row) => row.type === "line" && row.quiet)).toBe(false);
  });

  it("does not quiet a removed Markdown line break, or spacing on one code line", () => {
    const merged = (text: string) => diffRows(text, { prose: true, merge: true });
    for (const text of [patch("-end  ", "+end"), patch(" ```", "-a  = 1", "+a = 1")]) {
      expect(merged(text).some((row) => row.type === "line" && row.quiet)).toBe(false);
    }
  });
});

describe("moves and folds", () => {
  it("marks a block that moved unchanged, and not one that was edited", () => {
    const block = ["function f() {", "  return 1;", "}"];
    const move = (added: string[]) =>
      patch(...block.map((l) => `-${l}`), " keep", ...added.map((l) => `+${l}`));
    const labels = quiet("a.ts", move(block)).flatMap((row) => (row.type === "label" ? [row.text] : []));
    expect(labels).toEqual(["Moved to line 2", "Moved from line 1, unchanged"]);
    expect(reasons("a.ts", move(["function f() {", "  return 2;", "}"])).join("")).toBe("");
  });

  const fold = (path: string, ...rows: string[]) => {
    const [header] = quiet(path, patch(...rows));
    return header?.type === "hunk" ? header.fold : undefined;
  };

  it("folds hunks that only change imports, and lock files", () => {
    expect(fold("a.ts", '-import { a } from "./a";', '+import { a, b } from "./a";')).toBe("Imports only, +1 −1");
    expect(fold("a.py", "+from os import path")).toBe("Imports only, +1 −0");
    expect(fold("pnpm-lock.yaml", "-v: 1", "+v: 2")).toBe("Generated or lock file, +1 −1");
  });

  it("leaves other hunks open", () => {
    expect(fold("a.ts", '+import { a } from "./a";', "+a();")).toBeUndefined();
    expect(fold("a.ts", '+const a = await import("./a");')).toBeUndefined();
    expect(fold("a.py", "+    import os")).toBeUndefined();
    expect(fold("a.py", "+import os; os.remove(x)")).toBeUndefined();
  });
});

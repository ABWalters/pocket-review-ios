import { expect, it } from "vitest";
import { patchLines, quotedLines, toGitPatch } from "./patch.ts";

const patch = `@@ -1,4 +1,5 @@
 export const a = 1;
-const b = 2;
+const b = 3;
+const c = 4;
 export const d = 5;
`;

it("numbers additions by the new file and deletions by the old file", () => {
  expect(patchLines(patch)).toEqual([
    { side: "additions", lineNumber: 1, text: "export const a = 1;" },
    { side: "deletions", lineNumber: 2, text: "const b = 2;" },
    { side: "additions", lineNumber: 2, text: "const b = 3;" },
    { side: "additions", lineNumber: 3, text: "const c = 4;" },
    { side: "additions", lineNumber: 4, text: "export const d = 5;" },
  ]);
});

it("quotes the code on one side between two line numbers", () => {
  const lines = patchLines(patch);
  expect(quotedLines(lines, "additions", 2, 3)).toBe("const b = 3;\nconst c = 4;");
  expect(quotedLines(lines, "deletions", 2, 2)).toBe("const b = 2;");
});

it("adds the file header the diff library needs, using /dev/null for added files", () => {
  expect(toGitPatch("src/a.ts", "modified", "@@ -1 +1 @@\n-x\n+y")).toBe(
    "diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-x\n+y\n",
  );
  expect(toGitPatch("src/new.ts", "added", "@@ -0,0 +1 @@\n+z\n")).toContain(
    "--- /dev/null\n+++ b/src/new.ts\n",
  );
});

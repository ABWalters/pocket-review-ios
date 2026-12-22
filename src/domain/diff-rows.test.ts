import { expect, it } from "vitest";
import { diffRows } from "./diff-rows.ts";
import { patchLines } from "./patch.ts";

it("numbers the rows the same way notes quote them", () => {
  const patch = "@@ -3,3 +3,3 @@\n a\n-b\n+B\n c\n\\ No newline at end of file\n";
  const lines = diffRows(patch).flatMap((row) =>
    row.type === "line" ? [{ side: row.side, lineNumber: row.line, text: row.text }] : [],
  );
  expect(lines).toEqual(patchLines(patch));
});

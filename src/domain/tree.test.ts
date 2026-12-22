import { expect, it } from "vitest";
import { allFiles, fileTree } from "./tree.ts";

it("joins single-child folders and keeps every file", () => {
  const files = [{ path: "src/a/b/x.ts" }, { path: "src/a/b/y.ts" }, { path: "README.md" }];
  const root = fileTree(files);
  expect(root.folders.map((folder) => folder.name)).toEqual(["src/a/b"]);
  expect(root.files.map((file) => file.path)).toEqual(["README.md"]);
  expect(allFiles(root)).toHaveLength(3);
});

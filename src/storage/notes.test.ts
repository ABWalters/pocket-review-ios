import { describe, expect, it } from "vitest";
import { createNotes } from "./notes.ts";

const memory = () => {
  const map = new Map<string, string>();
  return {
    get: (key: string) => map.get(key) ?? null,
    set: (key: string, value: string) => void map.set(key, value),
    remove: (key: string) => void map.delete(key),
  };
};

const input = {
  headSha: "a".repeat(40),
  path: "src/a.ts",
  side: "additions" as const,
  startLine: 2,
  endLine: 3,
  quotedLines: "x\u200b = 1",
  body: "Rename.",
  kind: "change" as const,
};

describe("notes on device", () => {
  it("survive a restart, lose hidden characters and turn outdated when the head moves", () => {
    const store = memory();
    createNotes(store).add("o~r~1", input);
    const [note] = createNotes(store).list("o~r~1", "b".repeat(40));
    expect(note).toMatchObject({ quotedLines: "x = 1", outdated: true, body: "Rename." });
  });

  it("edits and deletes, and keeps demo notes apart", () => {
    const store = memory();
    const notes = createNotes(store);
    notes.add("o~r~1", input);
    const [{ id }] = notes.list("o~r~1", input.headSha);
    notes.update("o~r~1", id, { body: "Why?", kind: "ask" });
    expect(notes.list("o~r~1", input.headSha)[0]).toMatchObject({ body: "Why?", kind: "ask" });
    expect(createNotes(store, "demo:").list("o~r~1", input.headSha)).toEqual([]);
    notes.remove("o~r~1", id);
    expect(notes.list("o~r~1", input.headSha)).toEqual([]);
  });

  it("refuses an empty note", () => {
    expect(() => createNotes(memory()).add("o~r~1", { ...input, body: " " })).toThrow("empty");
  });
});

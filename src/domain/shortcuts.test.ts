import { describe, expect, it } from "vitest";
import { actionFor } from "./shortcuts.ts";

describe("keyboard shortcuts", () => {
  it("moves between hunks and opens the panels", () => {
    expect(actionFor({ key: "j" }, false)).toBe("next-hunk");
    expect(actionFor({ key: "k" }, false)).toBe("previous-hunk");
    expect(actionFor({ key: "f" }, false)).toBe("files");
    expect(actionFor({ key: "c" }, false)).toBe("comments");
    expect(actionFor({ key: "Escape" }, false)).toBe("close");
  });

  it("leaves every key alone while a field has focus", () => {
    expect(actionFor({ key: "j" }, true)).toBeNull();
    expect(actionFor({ key: "Escape" }, true)).toBeNull();
  });

  it("leaves Command, Control and Option combinations to the browser", () => {
    expect(actionFor({ key: "c", metaKey: true }, false)).toBeNull();
    expect(actionFor({ key: "f", ctrlKey: true }, false)).toBeNull();
    expect(actionFor({ key: "k", altKey: true }, false)).toBeNull();
  });

  it("ignores keys with no binding, including prototype names", () => {
    expect(actionFor({ key: "x" }, false)).toBeNull();
    expect(actionFor({ key: "constructor" }, false)).toBeNull();
  });
});

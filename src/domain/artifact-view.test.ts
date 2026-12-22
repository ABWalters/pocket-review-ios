import { describe, expect, it } from "vitest";
import { authorKind, commitLineOf, typeLabel } from "./artifact-view.ts";

const HEAD = "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b";

describe("the commit line", () => {
  it("is quiet at the head, and says so", () => {
    expect(commitLineOf({ sha: HEAD, state: "head", behind: 0 })).toEqual({
      tone: "muted",
      text: "1a2b3c4 · head",
      sha: "1a2b3c4",
    });
  });

  it("warns about an older commit with how far behind it is", () => {
    expect(commitLineOf({ sha: "7d02b11".padEnd(40, "0"), state: "older", behind: 1 })).toEqual({
      tone: "warn",
      text: "Describes an older commit, 7d02b11 (1 behind head)",
      sha: "7d02b11",
    });
  });

  it("warns about an older commit without a count when the comparison failed", () => {
    expect(
      commitLineOf({ sha: "7d02b11".padEnd(40, "0"), state: "older", behind: null }).text,
    ).toBe("Describes an older commit, 7d02b11");
  });

  it("says when an artifact is not tied to a commit", () => {
    expect(commitLineOf(null)).toEqual({ tone: "muted", text: "Not tied to a commit", sha: null });
  });
});

describe("type and author labels", () => {
  it("names the two types and the author's kind", () => {
    expect(typeLabel("markdown")).toBe("Markdown");
    expect(typeLabel("html")).toBe("HTML");
    expect(authorKind({ bot: true })).toBe("bot");
    expect(authorKind({ bot: false })).toBe("person");
  });
});

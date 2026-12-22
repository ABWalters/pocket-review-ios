import { describe, expect, it } from "vitest";
import {
  assetKindOf,
  commitOf,
  isAssetUrl,
  isTrustedAuthor,
  newestFirst,
  parseLogins,
  referencedUrls,
} from "./artifact.ts";

const HEAD = "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b";
const OLD = "7d02b11".padEnd(40, "0");

describe("artifact commits", () => {
  it("marks the head, an older commit and no commit", () => {
    expect(commitOf(HEAD, HEAD, 0)).toEqual({ sha: HEAD, state: "head", behind: 0 });
    expect(commitOf(OLD, HEAD, 1)).toEqual({ sha: OLD, state: "older", behind: 1 });
    expect(commitOf(OLD, HEAD, null)).toEqual({ sha: OLD, state: "older", behind: null });
    expect(commitOf(null, HEAD, 0)).toBeNull();
  });
});

describe("trusted authors", () => {
  it("trusts the token's user and the listed logins, ignoring case", () => {
    expect(isTrustedAuthor("Reviewer-Kit", "reviewer-kit", [])).toBe(true);
    expect(isTrustedAuthor("maya-k", "reviewer-kit", ["Maya-K"])).toBe(true);
    expect(isTrustedAuthor("maya-k", "reviewer-kit", [])).toBe(false);
  });

  it("reads the trusted-authors setting and drops anything that is not a login", () => {
    expect(parseLogins(" maya-k, snapshot-bot[bot] ,, bad value!,ab ")).toEqual([
      "maya-k",
      "snapshot-bot[bot]",
      "ab",
    ]);
    expect(parseLogins("")).toEqual([]);
  });
});

describe("attachment URLs", () => {
  it("allows GitHub attachment hosts over https and nothing else", () => {
    expect(isAssetUrl("https://github.com/user-attachments/assets/abc-123")).toBe(true);
    expect(isAssetUrl("https://user-images.githubusercontent.com/1/a.png")).toBe(true);
    expect(isAssetUrl("https://private-user-images.githubusercontent.com/1/a.png")).toBe(true);
    expect(isAssetUrl("http://github.com/user-attachments/assets/abc")).toBe(false);
    expect(isAssetUrl("https://github.com/acme/widgets/blob/main/README.md")).toBe(false);
    expect(isAssetUrl("https://evil.example/user-attachments/assets/abc")).toBe(false);
    expect(isAssetUrl("https://user:pass@github.com/user-attachments/assets/abc")).toBe(false);
    expect(isAssetUrl("https://github.com:443/user-attachments/assets/abc")).toBe(false);
    expect(isAssetUrl("https://user-images.githubusercontent.com:8443/1/a.png")).toBe(false);
    expect(isAssetUrl("not a url")).toBe(false);
  });

  it("finds the URLs a Markdown body mentions, once each", () => {
    const body =
      "![shot](https://github.com/user-attachments/assets/a) and " +
      "[again](https://github.com/user-attachments/assets/a) <https://example.com/x>";
    expect(referencedUrls(body)).toEqual([
      "https://github.com/user-attachments/assets/a",
      "https://example.com/x",
    ]);
  });

  it("serves only images and videos the app can show, and never SVG", () => {
    expect(assetKindOf("image/png")).toBe("image");
    expect(assetKindOf("image/jpeg; charset=binary")).toBe("image");
    expect(assetKindOf("video/mp4")).toBe("video");
    expect(assetKindOf("image/svg+xml")).toBeNull();
    expect(assetKindOf("text/html")).toBeNull();
  });
});

describe("newest first", () => {
  it("sorts by last update and puts a missing time last", () => {
    const items = [
      { id: "old", updatedAt: "2026-12-20T10:00:00Z" },
      { id: "none", updatedAt: null },
      { id: "new", updatedAt: "2026-12-22T10:00:00Z" },
    ];
    expect(newestFirst(items).map((item) => item.id)).toEqual(["new", "old", "none"]);
  });
});

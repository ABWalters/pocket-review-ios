import { describe, expect, it } from "vitest";
import type { Draft } from "./draft.ts";
import { formatFeedback } from "./feedback.ts";
import type { PullRequest } from "./pull-request.ts";
import { promptFor } from "./feedback.ts";
import {
  copiedTip,
  ctaFor,
  ctaLabel,
  hunkText,
  commentsLabel,
  pillMode,
  selectionLabel,
  selectionParts,
} from "./pill-state.ts";

// Made-up pull request and notes for the copy-text tests.
const pull = {
  id: "acme~widgets~12",
  repo: "acme/widgets",
  number: 12,
  title: "Retry webhook deliveries",
  author: "octo-dev",
  updatedAt: "2026-12-20T18:04:00Z",
  url: "https://github.example/acme/widgets/pull/12",
  headSha: "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b",
  headRef: "feat/webhook-retries",
  baseRef: "main",
  files: [{ path: "src/retry.ts", status: "modified", additions: 5, deletions: 1, patch: null }],
} as unknown as PullRequest;

const notes = [
  {
    id: "d1",
    path: "src/retry.ts",
    side: "additions",
    startLine: 3,
    endLine: 3,
    quotedLines: "",
    body: "Cap the delay.",
    kind: "change",
    headSha: "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b",
  },
] as unknown as Draft[];

describe("pillMode", () => {
  it("is selecting only while lines are selected", () => {
    expect(pillMode(null)).toBe("reading");
    expect(pillMode({ low: 39, high: 42 })).toBe("selecting");
  });
});

describe("ctaFor", () => {
  it("offers a general comment with no comments, Copy with comments, and Copied just after a copy", () => {
    expect(ctaFor(0, "idle")).toBe("general-comment");
    expect(ctaFor(2, "idle")).toBe("copy");
    expect(ctaFor(2, "copied")).toBe("copied");
  });

  it("keeps Copy after a failed copy, so the reader can try again", () => {
    expect(ctaFor(2, "failed")).toBe("copy");
  });
});

describe("labels", () => {
  it("uses the short Copy on phones and Copy for agent from 640 px", () => {
    expect(ctaLabel("copy", false)).toBe("Copy");
    expect(ctaLabel("copy", true)).toBe("Copy for agent");
    expect(ctaLabel("copied", false)).toBe("Copied");
    expect(ctaLabel("general-comment", true)).toBe("Comment");
  });

  it("splits the word from the numbers, for the narrowest phones", () => {
    expect(selectionParts(39, 42)).toEqual({ word: "Lines", range: "39–42" });
    expect(selectionParts(7, 7)).toEqual({ word: "Line", range: "7" });
  });

  it("names a single line or a range", () => {
    expect(selectionLabel(39, 39)).toBe("Line 39");
    expect(selectionLabel(39, 42)).toBe("Lines 39–42");
  });

  it("shows the hunk position in short and long form, and before the first hunk", () => {
    expect(hunkText(1, 7, false)).toBe("2/7");
    expect(hunkText(1, 7, true)).toBe("hunk 2 of 7");
    expect(hunkText(-1, 7, false)).toBe("–/7");
    expect(hunkText(0, 0, false)).toBe("0/0");
  });

  it("writes the copied tip and the comments label in the right number", () => {
    expect(copiedTip(1)).toBe("1 comment copied · paste into your agent");
    expect(copiedTip(3)).toBe("3 comments copied · paste into your agent");
    expect(commentsLabel(1)).toBe("1 comment, open the Comments tab");
  });
});

describe("copy text", () => {
  it("is the Full prompt, the same text the Notes tab copies", () => {
    const text = promptFor(pull, notes, "full");
    expect(text).toBe(
      formatFeedback(
        {
          title: pull.title,
          repo: pull.repo,
          number: pull.number,
          headSha: pull.headSha,
          headRef: pull.headRef,
          baseRef: pull.baseRef,
          files: pull.files,
          drafts: notes,
        },
        "full",
      ),
    );
    expect(text).toContain("Cap the delay.");
  });
});

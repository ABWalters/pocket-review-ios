import { describe, expect, it } from "vitest";
import { addedLineNumbers } from "./patch-lines.ts";
import {
  changeCountLabel,
  frontMatterOf,
  headingSlug,
  changedBlockIndexes,
  commentLabel,
  commentRange,
  isChangedBlock,
  isMarkdownPath,
  markdownBlocks,
  markdownDocument,
  nextChangeIndex,
} from "./markdown.ts";

// Made-up Markdown. Line numbers are in the comments.
const doc = [
  "# Webhook deliveries", // 1
  "Deliveries that fail are retried.", // 2
  "Retries use exponential backoff with jitter.", // 3
  "The delay is capped at one minute.", // 4
  "", // 5
  "## Limits", // 6
  "", // 7
  "- Up to 6 attempts per delivery.", // 8
  "- Read the [retry ADR](https://example.com/adr/7).", // 9
  "", // 10
  "| Attempt | Delay |", // 11
  "| --- | --- |", // 12
  "| 1 | 1 s |", // 13
  "", // 14
  "<script>alert(1)</script>", // 15
  "", // 16
  "```ts", // 17
  "const x = 1;", // 18
  "```", // 19
].join("\n");

describe("markdownBlocks", () => {
  it("maps each top-level block to its first and last source line", () => {
    const spans = markdownBlocks(doc).map((block) => [block.startLine, block.endLine]);
    expect(spans).toEqual([
      [1, 1],
      [2, 4],
      [6, 6],
      [8, 9],
      [11, 13],
      [15, 15],
      [17, 19],
    ]);
  });

  it("gives each block its own source text", () => {
    const paragraph = markdownBlocks(doc)[1];
    expect(paragraph?.source).toBe(
      "Deliveries that fail are retried.\nRetries use exponential backoff with jitter.\nThe delay is capped at one minute.",
    );
  });

  it("returns no blocks for an empty file", () => {
    expect(markdownBlocks("")).toEqual([]);
  });
});

describe("addedLineNumbers", () => {
  it("counts the new-file lines a patch adds, not the removed ones", () => {
    const patch =
      "@@ -3,2 +3,3 @@ Deliveries that fail are retried.\n-Retries stop.\n+Retries use.\n+The delay.\n";
    expect([...addedLineNumbers(patch)]).toEqual([3, 4]);
  });

  it("skips context lines when it counts", () => {
    const patch = "@@ -1,2 +1,3 @@\n # Title\n+New line\n kept\n";
    expect([...addedLineNumbers(patch)]).toEqual([2]);
  });

  it("is empty when there is no text patch", () => {
    expect(addedLineNumbers(null).size).toBe(0);
  });
});

describe("isChangedBlock", () => {
  const blocks = markdownBlocks(doc);
  const added = addedLineNumbers("@@ -3,2 +3,3 @@\n-Retries stop.\n+Retries use.\n+The delay.\n");

  it("marks a block that contains an added line, even when the line is not its first", () => {
    expect(blocks.map((block) => isChangedBlock(block, added))).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("does not mark a block that only has removed lines", () => {
    const removed = addedLineNumbers("@@ -2,1 +2,0 @@\n-Gone.\n");
    expect(blocks.some((block) => isChangedBlock(block, removed))).toBe(false);
  });
});

describe("isMarkdownPath", () => {
  it("accepts .md and .mdx in any case, and rejects other names", () => {
    expect(isMarkdownPath("docs/a.md")).toBe(true);
    expect(isMarkdownPath("README.MDX")).toBe(true);
    expect(isMarkdownPath("notes.md.ts")).toBe(false);
    expect(isMarkdownPath("README")).toBe(false);
  });
});

describe("commentRange", () => {
  it("keeps the block's lines that the diff shows, from the first to the last", () => {
    const [, paragraph] = markdownBlocks(doc);
    expect(commentRange(paragraph!, new Set([2, 3]))).toEqual({ start: 2, end: 3 });
  });

  it("returns null when the diff shows none of the block's lines", () => {
    const [heading] = markdownBlocks(doc);
    expect(commentRange(heading!, new Set([9]))).toBeNull();
  });

  it("labels one line or a span, and reads the clamped range", () => {
    const [heading, paragraph] = markdownBlocks(doc);
    expect(commentLabel(commentRange(heading!, new Set([1]))!)).toBe("Comment on line 1 in Diff");
    expect(commentLabel(commentRange(paragraph!, new Set([2, 4]))!)).toBe(
      "Comment on lines 2–4 in Diff",
    );
  });
});

describe("definitions and footnotes", () => {
  const withLinks = [
    "Read the [guide][ref] first.", // 1
    "", // 2
    "Footnote here[^1].", // 3
    "", // 4
    "[^1]: Made-up note.", // 5
    "", // 6
    "[ref]: https://example.com/guide", // 7
  ].join("\n");

  it("adds the link definitions to each block, so references resolve on their own", () => {
    const { blocks } = markdownDocument(withLinks);
    expect(blocks.map((block) => block.source)).toEqual([
      "Read the [guide][ref] first.\n\n[^1]: Made-up note.\n\n[ref]: https://example.com/guide",
      "Footnote here[^1].\n\n[^1]: Made-up note.\n\n[ref]: https://example.com/guide",
    ]);
  });

  it("keeps footnote definitions out of the blocks, and gives them to each block", () => {
    const { blocks } = markdownDocument(withLinks);
    expect(blocks.some((block) => block.source.startsWith("[^1]:"))).toBe(false);
    expect(blocks[1]?.source).toContain("[^1]: Made-up note.");
  });
});

describe("change navigation", () => {
  it("lists the changed blocks in reading order", () => {
    const blocks = markdownBlocks(doc);
    const added = addedLineNumbers("@@ -3,2 +3,3 @@\n-Retries stop.\n+Retries use.\n+The delay.\n");
    expect(changedBlockIndexes(blocks, added)).toEqual([1]);
  });

  it("steps to the next and previous changed block, and holds at the ends", () => {
    const changed = [2, 5, 9];
    expect(nextChangeIndex(changed, null, 1)).toBe(2);
    expect(nextChangeIndex(changed, null, -1)).toBe(9);
    expect(nextChangeIndex(changed, 2, 1)).toBe(5);
    expect(nextChangeIndex(changed, 5, -1)).toBe(2);
    expect(nextChangeIndex(changed, 9, 1)).toBe(9);
    expect(nextChangeIndex(changed, 2, -1)).toBe(2);
    expect(nextChangeIndex([], null, 1)).toBeNull();
  });

  it("names the count in words", () => {
    expect(changeCountLabel(0)).toBe("No changed blocks");
    expect(changeCountLabel(1)).toBe("1 changed block");
    expect(changeCountLabel(3)).toBe("3 changed blocks");
  });
});

describe("front matter", () => {
  const file = [
    "---", // 1
    "title: Webhook deliveries", // 2
    "status: accepted", // 3
    "---", // 4
    "", // 5
    "# Webhook deliveries", // 6
  ].join("\n");

  it("reads the key and value pairs and the line of the closing fence", () => {
    expect(frontMatterOf(file)).toEqual({
      entries: [
        { key: "title", value: "Webhook deliveries" },
        { key: "status", value: "accepted" },
      ],
      endLine: 4,
    });
  });

  it("is absent when the file has no closing fence or does not start with one", () => {
    expect(frontMatterOf("---\ntitle: Open\n# Heading")).toBeNull();
    expect(frontMatterOf("# Heading\n---\n")).toBeNull();
  });

  it("keeps the front matter out of the blocks", () => {
    const { blocks, frontMatter } = markdownDocument(file);
    expect(frontMatter?.endLine).toBe(4);
    expect(blocks.map((block) => block.source)).toEqual(["# Webhook deliveries"]);
  });
});

describe("headingSlug", () => {
  it("makes a lower-case anchor from the heading text", () => {
    expect(headingSlug("Webhook deliveries")).toBe("webhook-deliveries");
    expect(headingSlug("  Retries: limits & caps  ")).toBe("retries-limits-caps");
    expect(headingSlug("!!!")).toBe("");
  });
});

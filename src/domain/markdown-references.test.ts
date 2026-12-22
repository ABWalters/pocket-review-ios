import remarkParse from "remark-parse";
import { unified } from "unified";
import { expect, it } from "vitest";
import { resolveReferences } from "./markdown.ts";

it("resolves reference links and images against their definitions", () => {
  const text = "See [spec][docs] and ![shot][docs].\n\n[docs]: https://example.com/a";
  const tree = resolveReferences(unified().use(remarkParse).parse(text));
  expect(tree.children[0]).toMatchObject({
    children: [
      {},
      { type: "link", url: "https://example.com/a" },
      {},
      { type: "image", url: "https://example.com/a", alt: "shot" },
      {},
    ],
  });
});

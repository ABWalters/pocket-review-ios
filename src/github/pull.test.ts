import { expect, test } from "vitest";
import { createLiveGitHub } from "./live.ts";

// GitHub with one pull request at `head.sha`, noting each path asked for.
function github(head: { sha: string }) {
  const asked: string[] = [];
  const source = createLiveGitHub("made-up", async (url) => {
    const path = new URL(url).pathname.replace("/repos/o/r/", "");
    asked.push(path);
    const body = path.endsWith("pulls/1")
      ? { number: 1, title: "T", head, base: { sha: "base", ref: "main" }, labels: [] }
      : path.endsWith("check-runs")
        ? { check_runs: [] }
        : path.endsWith("status")
          ? { statuses: [] }
          : path.endsWith("files")
            ? [{ filename: "a.ts", status: "modified", additions: 1, deletions: 0, patch: "@@" }]
            : [];
    return new Response(JSON.stringify(body));
  });
  return { source, asked };
}

test("reads files again only when the commits moved, and reviews and checks every time", async () => {
  const head = { sha: "one" };
  const { source, asked } = github(head);
  const ref = { repo: "o/r", number: 1 };
  const first = await source.getPull(ref);
  asked.length = 0;
  const again = await source.getPull(ref, first);
  expect(again.files).toEqual(first.files);
  expect(asked.sort()).toEqual([
    "commits/one/check-runs",
    "commits/one/status",
    "pulls/1",
    "pulls/1/reviews",
  ]);
  head.sha = "two";
  asked.length = 0;
  await source.getPull(ref, again);
  expect(asked).toContain("pulls/1/files");
  expect(asked).toContain("pulls/1/commits");
});

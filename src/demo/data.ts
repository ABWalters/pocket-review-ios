// Made-up pull requests, shown when no token is set and used by the tests. Nothing here comes
// from a real repository.
import type { ArtifactDocument } from "../domain/artifact.ts";
import { commitOf } from "../domain/artifact.ts";
import { toPullRequestId, type PullRequest } from "../domain/pull-request.ts";

const HEAD = "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b";
const OLDER = "7d02b11e4c9a8f6d3b2e1a0c9f8e7d6c5b4a3920";

const lines = (...rows: string[]) => `${rows.join("\n")}\n`;

export const RETRIES_TEXT = lines(
  "# Webhook retries",
  "",
  "Deliveries are retried when the receiver answers with a 5xx status.",
  "",
  "## Backoff",
  "",
  "| Attempt | Delay |",
  "| ------- | ----- |",
  "| 1       | 1 s   |",
  "| 2       | 2 s   |",
  "",
  "- A `410` response stops the retries.",
  "- Jitter is added to each delay.",
  "",
  "```ts",
  "const delay = nextDelay(attempt);",
  "```",
);

const RETRIES_PATCH = lines(
  "@@ -1,4 +1,4 @@",
  " # Webhook retries",
  " ",
  "-Deliveries are retried when the receiver answers with any error status.",
  "+Deliveries are retried when the receiver answers with a 5xx status.",
  " ",
  "@@ -11,1 +11,6 @@",
  " ",
  "+- A `410` response stops the retries.",
  "+- Jitter is added to each delay.",
  "+",
  "+```ts",
  "+const delay = nextDelay(attempt);",
);

const RETRY_PATCH = lines(
  "@@ -1,4 +1,8 @@",
  " export function nextDelay(attempt: number): number {",
  "-  return 1000 * 2 ** attempt;",
  "+  const base = 1000 * 2 ** attempt;",
  "+  const jitter = Math.random() * 250;",
  "+  return Math.min(base + jitter, 60_000);",
  " }",
  "+",
  "+export const maxAttempts = 6;",
  "@@ -20,3 +24,4 @@ export async function deliver(url: string, body: string) {",
  '   const res = await fetch(url, { method: "POST", body, headers: signatureHeaders(body) });',
  '-  if (!res.ok) throw new Error("delivery failed");',
  '+  // Only server errors are worth another attempt.',
  '+  if (res.status >= 500) throw new RetryableError("delivery failed");',
  " }",
  '@@ -30,3 +35,3 @@',
  ' import { headers } from "./headers.ts";',
  '-import { sign } from "./sign.ts";',
  '+import { sign, verify } from "./sign.ts";',
  ' ',
  '@@ -40,7 +45,11 @@',
  '-export function describe(url: string) {',
  '-  const { host } = new URL(url);',
  '-  return "delivery to " + host;',
  '-}',
  ' export const signatureVersion = 2;',
  '-log.info("delivered", url, attempt);',
  '+log.info(',
  '+  "delivered",',
  '+  url,',
  '+  attempt,',
  '+);',
  ' ',
  '+export function describe(url: string) {',
  '+  const { host } = new URL(url);',
  '+  return "delivery to " + host;',
  '+}',
);

const LOCK_PATCH = lines("@@ -4 +4 @@", "-  version: 1.2.0", "+  version: 1.3.0");

const TEST_PATCH = lines(
  "@@ -0,0 +1,6 @@",
  '+import { expect, it } from "vitest";',
  '+import { nextDelay } from "./retry.ts";',
  "+",
  '+it("grows the delay with each attempt", () => {',
  "+  expect(nextDelay(2)).toBeGreaterThan(nextDelay(1));",
  "+});",
);

const BODY = lines(
  "Webhook deliveries fail for good on the first error. Receivers are often down for a few",
  "seconds during deploys, so customers replay events by hand.",
  "",
  "## What changes",
  "",
  "- `nextDelay` backs off exponentially with jitter.",
  "- Only 5xx responses and network errors are retried.",
  "",
  "## Checklist",
  "",
  "- [x] Tests for the retry helper",
  "- [ ] Docs for the new header",
);

export const MAIN_PULL: PullRequest = {
  id: toPullRequestId({ repo: "acme/widgets", number: 12 }),
  repo: "acme/widgets",
  number: 12,
  title: "Retry webhook deliveries with exponential backoff",
  author: "octo-dev",
  updatedAt: "2026-12-20T18:04:00Z",
  url: "https://github.com/acme/widgets/pull/12",
  createdAt: "2026-12-18T10:00:00Z",
  headSha: HEAD,
  headRef: "feat/webhook-retries",
  baseRef: "main",
  draft: false,
  body: BODY,
  labels: ["webhooks", "reliability"],
  reviewState: "changes-requested",
  checks: [
    { name: "test / integration", state: "fail", url: "https://github.com/", seconds: 192 },
    { name: "preview deploy", state: "running", url: null, seconds: null },
    { name: "lint", state: "pass", url: "https://github.com/", seconds: 41 },
    { name: "typecheck", state: "pass", url: null, seconds: 58 },
  ],
  commits: [
    { sha: HEAD, subject: "Cap jitter at one minute", author: "octo-dev" },
    { sha: OLDER, subject: "Send the attempt number in a header", author: "octo-dev" },
  ],
  files: [
    { path: "pnpm-lock.yaml", status: "modified", additions: 1, deletions: 1, patch: LOCK_PATCH },
    { path: "docs/retries.md", status: "modified", additions: 6, deletions: 1, patch: RETRIES_PATCH },
    { path: "src/retry.ts", status: "modified", additions: 17, deletions: 8, patch: RETRY_PATCH },
    { path: "src/retry.test.ts", status: "added", additions: 6, deletions: 0, patch: TEST_PATCH },
    { path: "assets/diagram.png", status: "added", additions: 0, deletions: 0, patch: null },
  ],
};

// Enough smaller pull requests, across enough repositories, to page and to filter.
const REPOS = ["tools", "ledger-api", "docs-site", "mobile", "billing", "search", "queue", "infra"];
const TITLES = [
  "Bump the CLI parser to a new major version",
  "Add a health check to the worker",
  "Round currency amounts half to even",
  "Explain the release steps",
  "Cache the repository list for a minute",
  "Fix a race in the export job",
];

export const OTHER_PULLS: readonly PullRequest[] = Array.from({ length: 23 }, (_, index) => {
  const repo = `acme/${REPOS[index % REPOS.length]}`;
  const number = 100 + index;
  const path = "src/config.ts";
  return {
    ...MAIN_PULL,
    id: toPullRequestId({ repo, number }),
    repo,
    number,
    title: TITLES[index % TITLES.length] ?? "Update",
    author: index % 3 === 0 ? "maya-k" : "sam-maintainer",
    updatedAt: new Date(Date.UTC(2026, 11, 19, 12) - index * 3_600_000).toISOString(),
    url: `https://github.com/${repo}/pull/${number}`,
    draft: index % 4 === 0,
    body: null,
    labels: [],
    reviewState: "none",
    checks: [],
    commits: [{ sha: HEAD, subject: "Update the config", author: "maya-k" }],
    files: [
      {
        path,
        status: "modified",
        additions: 1,
        deletions: 1,
        patch: lines("@@ -1 +1 @@", "-export const retries = 1;", "+export const retries = 3;"),
      },
    ],
  };
});

const REPORT = lines(
  "# Review summary",
  "",
  "The retry helper is correct. Two things to check before merge.",
  "",
  "1. A `410` response should stop the retries.",
  "2. The delay has no cap when jitter is added first.",
  "",
  "| File | Risk |",
  "| ---- | ---- |",
  "| src/retry.ts | medium |",
  "| docs/retries.md | low |",
);

// A page with a script. Its probe line reports what a script can reach from the sandbox.
const VISUAL_DIFF = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Delivery settings</title>
<style>body{font:15px system-ui,sans-serif;margin:16px;color:#111}button{min-height:44px;
padding:0 14px;font:inherit}.probe{margin-top:16px;font-size:13px;color:#555}</style></head>
<body><h1>Delivery settings</h1><p id="state">Before the change</p>
<button id="toggle" type="button">Show after</button>
<p class="probe" id="probe">Sandbox check: running</p>
<script>
  const state = document.getElementById("state");
  const toggle = document.getElementById("toggle");
  toggle.addEventListener("click", () => {
    const after = toggle.textContent === "Show after";
    state.textContent = after ? "After the change: retries up to 6 times" : "Before the change";
    toggle.textContent = after ? "Show before" : "Show after";
  });
  const probe = (name, check) =>
    Promise.resolve().then(check).then(() => name + ": reached", () => name + ": blocked");
  Promise.all([
    probe("parent page", () => window.parent.document.title),
    probe("storage", () => window.localStorage.getItem("x")),
    probe("network", () => fetch("https://api.github.com/")),
    probe("app bridge", () => window.ReactNativeWebView.postMessage("x")),
  ]).then((results) => {
    document.getElementById("probe").textContent = "Sandbox check. " + results.join(". ") + ".";
  });
</script></body></html>`;

function artifact(
  number: number,
  name: string,
  type: "markdown" | "html",
  author: string,
  sha: string | null,
  updatedAt: string,
  body: string,
): ArtifactDocument {
  return {
    number,
    name,
    type,
    author,
    body,
    updatedAt,
    bot: author.endsWith("[bot]"),
    trusted: false,
    commit: commitOf(sha, HEAD, sha === HEAD ? 0 : 1),
    url: `${MAIN_PULL.url}/artifacts/${number}`,
  };
}

export const ARTIFACTS: readonly ArtifactDocument[] = [
  artifact(1, "Review summary", "markdown", "review-bot[bot]", HEAD, "2026-12-20T08:10:00Z", REPORT),
  artifact(
    2,
    "Visual diff: delivery settings",
    "html",
    "snapshot-bot[bot]",
    HEAD,
    "2026-12-20T06:40:00Z",
    VISUAL_DIFF,
  ),
  artifact(
    3,
    "Load test: retry storm",
    "markdown",
    "perf-bench[bot]",
    OLDER,
    "2026-12-19T15:30:00Z",
    lines("# Load test", "", "p95 latency stays under 4.2 seconds with the cap in place."),
  ),
];

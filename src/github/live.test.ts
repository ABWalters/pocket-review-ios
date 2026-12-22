import { describe, expect, it } from "vitest";
import { createLiveGitHub } from "./live.ts";

const TOKEN = "made-up-token";
const REF = { repo: "acme/widgets", number: 12 };

// A GitHub that answers by path, and records every request.
function fake(routes: Record<string, unknown>) {
  const seen: { url: URL; auth: string | null }[] = [];
  const fetcher = async (raw: string, init: RequestInit) => {
    const url = new URL(raw);
    seen.push({ url, auth: new Headers(init.headers).get("authorization") });
    const body = routes[url.pathname];
    return body === undefined
      ? new Response("{}", { status: 403 })
      : new Response(JSON.stringify(body));
  };
  return { seen, github: createLiveGitHub(TOKEN, fetcher) };
}

const pull = {
  number: 12,
  title: "T",
  html_url: "https://github.com/acme/widgets/pull/12",
  created_at: "2026-12-20T00:00:00Z",
  updated_at: "2026-12-20T00:00:00Z",
  user: { login: "octo-dev" },
  draft: false,
  body: null,
  labels: [],
  head: { sha: "abc", ref: "f" },
  base: { ref: "main" },
};

describe("live GitHub", () => {
  const base = "/repos/acme/widgets";

  it("falls back to commit statuses when check runs are refused, on GitHub's API only", async () => {
    const { seen, github } = fake({
      [`${base}/pulls/12`]: pull,
      [`${base}/pulls/12/files`]: [{ filename: "a", status: "added", additions: 1, deletions: 0 }],
      [`${base}/pulls/12/commits`]: [],
      [`${base}/pulls/12/reviews`]: [],
      [`${base}/commits/abc/status`]: {
        statuses: [{ context: "ci", state: "failure", target_url: null }],
      },
    });
    const result = await github.getPull(REF);
    expect(result.checks).toEqual([{ name: "ci", state: "fail", url: null, seconds: null }]);
    expect(result.files[0]?.patch).toBeNull();
    expect(seen.every((r) => r.url.origin === "https://api.github.com")).toBe(true);
    expect(seen.every((r) => r.auth === `Bearer ${TOKEN}`)).toBe(true);
  });

  it("says artifacts are unavailable rather than failing when refused", async () => {
    const { github } = fake({});
    expect(await github.listArtifacts(REF, "abc", [])).toEqual({
      available: false,
      artifacts: [],
    });
  });

  it("never puts the token in an error", async () => {
    const { github } = fake({});
    const error = await github.getPull(REF).catch((e: Error) => e);
    expect(String((error as Error).message)).not.toContain(TOKEN);
  });
});

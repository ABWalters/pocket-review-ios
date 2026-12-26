// The demo's GitHub: the made-up data behind the same interface as the live client.
import { isTrustedAuthor } from "../domain/artifact.ts";
import { GitHubError, type GitHubSource } from "../github/source.ts";
import { newerFirst, type PullList } from "../domain/pull-list.ts";
import { PAGE_SIZE } from "../domain/pull-page.ts";
import type { PullRequestRef } from "../domain/pull-request.ts";
import { ARTIFACTS, MAIN_PULL, OTHER_PULLS, RETRIES_TEXT } from "./data.ts";

const ALL = [MAIN_PULL, ...OTHER_PULLS];
const isMain = (ref: PullRequestRef) => ref.repo === MAIN_PULL.repo && ref.number === 12;
const missing = () => new GitHubError(404, "Not found");

// One made-up search per filter: the query is the chosen repositories.
function listOf(repos: string, count: number): PullList {
  const wanted = repos ? repos.split(",") : [];
  const found = ALL.filter((pull) => !wanted.length || wanted.includes(pull.repo)).sort(newerFirst);
  return {
    items: found.slice(0, count),
    streams: [{ query: repos, buffer: [], cursor: null, done: count >= found.length }],
  };
}

export const demoGitHub: GitHubSource = {
  // The made-up author of the demo's own pull request, so the list shows one without a badge.
  viewer: async () => "octo-dev",
  listPulls: async (_extra, repos, count) => listOf(repos.join(), Math.max(count, PAGE_SIZE)),
  morePulls: async (list) => listOf(list.streams[0]?.query ?? "", list.items.length + PAGE_SIZE),
  listAllPulls: async () => [...ALL],
  getPull: async (ref) => {
    const found = ALL.find((pull) => pull.repo === ref.repo && pull.number === ref.number);
    if (!found) throw missing();
    return found;
  },
  getFileText: async (ref, _sha, path) => {
    if (!isMain(ref) || path !== "docs/retries.md") throw missing();
    return RETRIES_TEXT;
  },
  listArtifacts: async (ref, _head, trusted) => ({
    available: true,
    artifacts: isMain(ref)
      ? ARTIFACTS.map((item) => ({ ...item, trusted: isTrustedAuthor(item.author, "", trusted) }))
      : [],
  }),
  getArtifact: async (ref, number, _head, trusted) => {
    const found = isMain(ref) ? ARTIFACTS.find((item) => item.number === number) : undefined;
    if (!found) throw missing();
    return { ...found, trusted: isTrustedAuthor(found.author, "", trusted) };
  },
};

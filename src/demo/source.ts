// The demo's GitHub: the made-up data behind the same interface as the live client.
import { isTrustedAuthor } from "../domain/artifact.ts";
import { GitHubError, type GitHubSource } from "../github/source.ts";
import type { PullRequestRef } from "../domain/pull-request.ts";
import { ARTIFACTS, MAIN_PULL, OTHER_PULLS, RETRIES_TEXT } from "./data.ts";

const ALL = [MAIN_PULL, ...OTHER_PULLS];
const isMain = (ref: PullRequestRef) => ref.repo === MAIN_PULL.repo && ref.number === 12;
const missing = () => new GitHubError(404, "Not found");

export const demoGitHub: GitHubSource = {
  listOpenPulls: async () => [...ALL],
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

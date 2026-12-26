// GitHub over its REST API, called straight from the device with a read-only token. The token is
// sent to api.github.com only: every request URL is built from that origin.
import { newestFirst } from "../domain/artifact.ts";
import type { CheckRun, PullRequest, PullRequestRef } from "../domain/pull-request.ts";
import { toPullRequestId } from "../domain/pull-request.ts";
import { fillList, hasMore, queriesFor, startList, type PullList } from "../domain/pull-list.ts";
import { PAGE_SIZE } from "../domain/pull-page.ts";
import { createSearch, type SearchApi } from "./search.ts";
import { reviewStateOf, sortChecks } from "../domain/review-status.ts";
import { GitHubError, type GitHubSource } from "./source.ts";
import type {
  GhArtifact,
  GhCheckRun,
  GhCommit,
  GhPull,
  GhPullFile,
  GhReview,
  GhSearchItem,
  GhStatus,
} from "./schema.ts";
import {
  artifactSummaryOf,
  artifactType,
  checkOfRun,
  checkOfStatus,
  commitInfoOf,
  fileOf,
  type ArtifactPolicy,
} from "./summaries.ts";

const API = "https://api.github.com";
const PER_PAGE = 100;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const segments = (path: string) => path.split("/").map(encodeURIComponent).join("/");
const repoPath = (ref: PullRequestRef) => `/repos/${segments(ref.repo)}`;

function decodeBase64Text(content: string): string {
  const binary = atob(content.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

// Where the search remembers which of GitHub's two APIs to use. Without one, it asks again.
const forgetful: SearchApi["memory"] = { read: () => undefined, write: () => {} };

export function createLiveGitHub(
  token: string,
  fetcher: Fetch = fetch,
  memory: SearchApi["memory"] = forgetful,
): GitHubSource {
  async function request<T>(url: string, body?: string): Promise<T> {
    let response: Response;
    try {
      response = await fetcher(url, {
        ...(body === undefined ? {} : { method: "POST", body }),
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        cache: "no-store",
      });
    } catch {
      throw new GitHubError(0, "No answer from GitHub");
    }
    if (!response.ok) {
      throw new GitHubError(response.status, `GitHub answered HTTP ${response.status}`);
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new GitHubError(0, "GitHub sent an unexpected body");
    }
  }

  function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const query = new URLSearchParams(params).toString();
    return request<T>(`${API}${path}${query ? `?${query}` : ""}`);
  }

  const search = createSearch({
    graphql: (query, variables) => request(`${API}/graphql`, JSON.stringify({ query, variables })),
    rest: (q, page, size) =>
      get("/search/issues", {
        q,
        advanced_search: "true",
        sort: "updated",
        order: "desc",
        per_page: String(size),
        page: String(page),
      }),
    memory,
  });
  const more = (list: PullList, count: number) => fillList(list, count, PAGE_SIZE, search);

  // Reads pages until one comes back short, or the page limit is reached.
  async function paged<T>(
    path: string,
    maxPages: number,
    params: Record<string, string> = {},
    itemsOf: (body: unknown) => T[] = (body) => body as T[],
  ): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const query = { ...params, per_page: String(PER_PAGE), page: String(page) };
      const items = itemsOf(await get(path, query));
      all.push(...items);
      if (items.length < PER_PAGE) {
        break;
      }
    }
    return all;
  }

  // Fine-grained tokens have no "Checks" permission, so private repositories refuse check runs.
  // Commit statuses (their own permission) are the fallback. Null means neither could be read.
  async function checksOf(ref: PullRequestRef, sha: string): Promise<CheckRun[] | null> {
    const base = `${repoPath(ref)}/commits/${encodeURIComponent(sha)}`;
    const refused = (error: unknown) =>
      error instanceof GitHubError && (error.status === 403 || error.status === 404);
    const runs = await paged<GhCheckRun>(`${base}/check-runs`, 5, {}, (body) =>
      (body as { check_runs: GhCheckRun[] }).check_runs,
    ).then(
      (items) => items.map(checkOfRun),
      (error: unknown) => {
        if (!refused(error)) throw error;
        return null;
      },
    );
    const statuses = await get<{ statuses: GhStatus[] }>(`${base}/status`, {
      per_page: String(PER_PAGE),
    }).then(
      (body) => body.statuses.map(checkOfStatus),
      (error: unknown) => {
        if (!refused(error)) throw error;
        return null;
      },
    );
    if (runs === null && (statuses === null || statuses.length === 0)) {
      return null;
    }
    return sortChecks([...(runs ?? []), ...(statuses ?? [])]);
  }

  // Read once; a failed read is not kept, so the next call asks again. Then nothing counts as your
  // own, so HTML artifacts keep their trust screen.
  let login: Promise<string> | undefined;
  const viewer = (): Promise<string> => {
    login ??= get<{ login: string }>("/user").then(
      (user) => user.login,
      () => {
        login = undefined;
        return "";
      },
    );
    return login;
  };

  // How many commits the head is past `from`. Null when GitHub cannot compare them.
  const behind = (ref: PullRequestRef, from: string, head: string): Promise<number | null> =>
    get<{ ahead_by: number }>(
      `${repoPath(ref)}/compare/${encodeURIComponent(from)}...${encodeURIComponent(head)}`,
      { per_page: "1" },
    ).then(
      (body) => body.ahead_by,
      () => null,
    );

  const summarize = async (item: GhArtifact, type: "markdown" | "html", policy: ArtifactPolicy) => {
    const older = item.commit_oid !== null && item.commit_oid !== policy.head;
    const count = older ? await behind(policy.ref, item.commit_oid ?? "", policy.head) : 0;
    return artifactSummaryOf(item, type, count, policy);
  };

  return {
    viewer,
    listPulls: (extraRepos, repos, count) =>
      fillList(
        startList(queriesFor(extraRepos, repos)),
        count,
        Math.min(100, Math.max(PAGE_SIZE, count)),
        search,
      ),

    morePulls: (list) => more(list, list.items.length + PAGE_SIZE),

    async listAllPulls(extraRepos) {
      let list = startList(queriesFor(extraRepos, []));
      // GitHub returns at most 1,000 results for one search.
      do {
        list = await fillList(list, list.items.length + 100, 100, search);
      } while (hasMore(list) && list.items.length < 3000);
      return [...list.items];
    },

    async getPull(ref, held) {
      const base = `${repoPath(ref)}/pulls/${ref.number}`;
      const pull = await get<GhPull>(base);
      const same = held?.headSha === pull.head.sha && held.baseSha === pull.base.sha;
      const [files, commits, reviews, checks] = await Promise.all([
        same ? held.files : paged<GhPullFile>(`${base}/files`, 30).then((all) => all.map(fileOf)),
        // GitHub lists commits oldest first; the app shows newest first.
        same
          ? held.commits
          : paged<GhCommit>(`${base}/commits`, 3).then((all) => all.reverse().map(commitInfoOf)),
        paged<GhReview>(`${base}/reviews`, 5),
        checksOf(ref, pull.head.sha),
      ]);
      const result: PullRequest = {
        id: toPullRequestId(ref),
        repo: ref.repo,
        number: pull.number,
        title: pull.title,
        author: pull.user?.login ?? "unknown",
        updatedAt: pull.updated_at,
        url: pull.html_url,
        createdAt: pull.created_at,
        draft: pull.draft,
        body: pull.body,
        labels: pull.labels.map((label) => label.name),
        headSha: pull.head.sha,
        headRef: pull.head.ref,
        baseRef: pull.base.ref,
        baseSha: pull.base.sha,
        reviewState: reviewStateOf(
          reviews.map((review) => ({ user: review.user?.login ?? "", state: review.state })),
        ),
        checks: checks ?? [],
        checksUnavailable: checks === null,
        commits,
        files,
      };
      return result;
    },

    async getFileText(ref, sha, path) {
      const content = await get<{ encoding: string; content: string }>(
        `${repoPath(ref)}/contents/${segments(path)}`,
        { ref: sha },
      );
      if (content.encoding !== "base64") {
        throw new GitHubError(0, "GitHub sent no file text");
      }
      return decodeBase64Text(content.content);
    },

    async listArtifacts(ref, headSha, trusted) {
      let items: GhArtifact[];
      try {
        items = await paged<GhArtifact>(`${repoPath(ref)}/pulls/${ref.number}/artifacts`, 5, {
          commit_oid: "all",
        });
      } catch (error) {
        if (error instanceof GitHubError && (error.status === 403 || error.status === 404)) {
          return { available: false, artifacts: [] };
        }
        throw error;
      }
      const policy = { ref, head: headSha, viewer: await viewer(), trusted };
      const artifacts = await Promise.all(
        newestFirst(items.map((item) => ({ item, updatedAt: item.updated_at }))).flatMap(
          ({ item }) => {
            const type = artifactType(item.type);
            return type ? [summarize(item, type, policy)] : [];
          },
        ),
      );
      return { available: true, artifacts };
    },

    async getArtifact(ref, number, headSha, trusted) {
      const { artifact } = await get<{ artifact: GhArtifact }>(
        `${repoPath(ref)}/pulls/${ref.number}/artifacts/${number}`,
      );
      const type = artifactType(artifact.type);
      if (type === null) {
        throw new GitHubError(404, "Not an app artifact type");
      }
      const policy = { ref, head: headSha, viewer: await viewer(), trusted };
      return { ...(await summarize(artifact, type, policy)), body: artifact.body };
    },
  };
}

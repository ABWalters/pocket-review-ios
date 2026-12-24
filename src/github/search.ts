// Pull request search. GraphQL answers several searches in one small request. GitHub does not say
// whether a fine-grained token may use it for private repositories, so its counts are checked
// against REST, and REST takes over when GraphQL refuses or leaves pull requests out.
import type { Page, PageRequest } from "../domain/pull-list.ts";
import { toPullRequestId, type PullRequestSummary } from "../domain/pull-request.ts";
import type { GhSearchItem } from "./schema.ts";
import { GitHubError } from "./source.ts";
import { summaryOf } from "./summaries.ts";

// How long one comparison with REST is trusted.
const VERIFIED_FOR_MS = 24 * 60 * 60_000;
const REST_AT_ONCE = 100;

export interface Verdict {
  readonly rest: boolean;
  readonly at: number;
}

export interface SearchApi {
  graphql(query: string, variables: Record<string, unknown>): Promise<unknown>;
  rest(query: string, page: number, size: number): Promise<{ total_count: number; items: GhSearchItem[] }>;
  // Where the last comparison is remembered.
  readonly memory: { read(): Verdict | undefined; write(verdict: Verdict): void };
}

interface Node {
  readonly number?: number;
  readonly title?: string;
  readonly url?: string;
  readonly updatedAt?: string;
  readonly author?: { readonly login: string; readonly __typename: string } | null;
  readonly repository?: { readonly nameWithOwner: string };
}

interface Connection {
  readonly issueCount: number;
  readonly pageInfo: { readonly hasNextPage: boolean; readonly endCursor: string | null };
  readonly nodes: readonly (Node | null)[];
}

const FIELDS = `fragment found on SearchResultItemConnection {
  issueCount
  pageInfo { hasNextPage endCursor }
  nodes { ... on PullRequest {
    number title url updatedAt author { login __typename } repository { nameWithOwner }
  } }
}`;

function graphqlSummary(node: Node | null): PullRequestSummary | null {
  if (!node?.number || !node.repository) return null;
  const repo = node.repository.nameWithOwner;
  // REST names apps "name[bot]"; GraphQL leaves the suffix off.
  const bot = node.author?.__typename === "Bot" ? "[bot]" : "";
  return {
    id: toPullRequestId({ repo, number: node.number }),
    repo,
    number: node.number,
    title: node.title ?? "",
    author: node.author ? `${node.author.login}${bot}` : "unknown",
    updatedAt: node.updatedAt ?? "",
    url: node.url ?? "",
  };
}

// A cursor names the way it was made: "g:<GraphQL cursor>" or "r:<page>:<page size>". One made
// the other way starts that search again; the list drops what it already has.
const restCursor = (cursor: string | null) => {
  const [kind, page, size] = (cursor ?? "").split(":");
  return kind === "r" ? { page: Number(page), size: Number(size) } : null;
};

export function createSearch(api: SearchApi, now: () => number = Date.now) {
  async function restPage({ query, cursor, size }: PageRequest): Promise<Page> {
    const at = restCursor(cursor) ?? { page: 1, size: Math.min(size, REST_AT_ONCE) };
    const body = await api.rest(query, at.page, at.size);
    const more = at.page * at.size < Math.min(body.total_count, 1000) && body.items.length > 0;
    return {
      items: body.items.map(summaryOf),
      cursor: more ? `r:${at.page + 1}:${at.size}` : null,
    };
  }

  // "refused" when GraphQL will not serve this token or leaves something out, which is remembered.
  // "failed" when it did not answer this once, which may be a short rate limit.
  async function graphqlPages(requests: readonly PageRequest[]) {
    const variables: Record<string, unknown> = {};
    const declared: string[] = [];
    const fields = requests.map(({ query, cursor, size }, i) => {
      variables[`q${i}`] = `${query} sort:updated-desc`;
      variables[`c${i}`] = cursor?.startsWith("g:") ? cursor.slice(2) : null;
      declared.push(`$q${i}: String!`, `$c${i}: String`);
      return `s${i}: search(type: ISSUE_ADVANCED, query: $q${i}, after: $c${i}, first: ${size}) { ...found }`;
    });
    let body: { data?: Record<string, Connection | null> | null; errors?: { type?: string }[] };
    try {
      body = (await api.graphql(
        `query(${declared.join(", ")}) {\n${fields.join("\n")}\n}\n${FIELDS}`,
        variables,
      )) as typeof body;
    } catch (error) {
      if (error instanceof GitHubError && (error.status === 403 || error.status === 404)) return "failed";
      throw error;
    }
    if (body.errors?.some((error) => error.type === "RATE_LIMITED")) {
      throw new GitHubError(429, "GitHub's rate limit is used up");
    }
    if (body.errors?.some((error) => error.type === "FORBIDDEN")) return "refused";
    if (body.errors?.length || !body.data) return "failed";
    const found = requests.map((_, i) => body.data?.[`s${i}`]);
    const pages: (Page & { total: number })[] = [];
    for (const [i, connection] of found.entries()) {
      if (!connection) return "failed";
      const items = connection.nodes.map(graphqlSummary).filter((item) => item !== null);
      const first = requests[i]!.cursor === null;
      if (items.length < connection.nodes.length) return "refused";
      if (first && items.length < Math.min(requests[i]!.size, connection.issueCount, 1000)) return "refused";
      const { hasNextPage, endCursor } = connection.pageInfo;
      pages.push({
        items,
        cursor: hasNextPage && endCursor ? `g:${endCursor}` : null,
        total: connection.issueCount,
      });
    }
    return pages;
  }

  return async function fetchPages(requests: readonly PageRequest[]): Promise<Page[]> {
    const viaRest = () => Promise.all(requests.map(restPage));
    const verdict = api.memory.read();
    const known = verdict !== undefined && now() - verdict.at < VERIFIED_FOR_MS;
    if ((known && verdict.rest) || requests.some((r) => restCursor(r.cursor))) return viaRest();
    // Only first pages compare: their counts cover the whole search.
    const compare = !known && requests.every((r) => r.cursor === null);
    const [pages, counts] = await Promise.all([
      graphqlPages(requests),
      compare
        ? Promise.all(requests.map((r) => api.rest(r.query, 1, 1))).then(
            (bodies) => bodies.map((body) => body.total_count),
            () => null,
          )
        : null,
    ]);
    if (typeof pages === "string") {
      const answer = await viaRest();
      if (pages === "refused") api.memory.write({ rest: true, at: now() });
      return answer;
    }
    if (counts) {
      const short = counts.some((count, i) => pages[i]!.total < count);
      // Two empty answers prove nothing.
      if (short || counts.some((count) => count > 0)) api.memory.write({ rest: short, at: now() });
      if (short) return viaRest();
    }
    return pages.map(({ items, cursor }) => ({ items, cursor }));
  };
}

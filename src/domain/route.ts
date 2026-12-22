// Where the reader is, as a hash-style address, so web and iOS share one set of routes:
//   #/  (?repo=a/b,c/d)   the list      #/settings
//   #/pr/<id>[/changes|artifacts|notes]  one pull request
//   #/pr/<id>/artifacts/<n>              one artifact      ?compose=1: general note form open
import { parseRepoFilter } from "./pull-page.ts";

export type PullView = "overview" | "changes" | "artifacts" | "notes";

const VIEWS: readonly PullView[] = ["overview", "changes", "artifacts", "notes"];

export type Route =
  | { readonly page: "list"; readonly repos: readonly string[] }
  | { readonly page: "settings" }
  | {
      readonly page: "pull";
      readonly id: string;
      readonly view: PullView;
      readonly compose: boolean;
      readonly artifact: number | null;
    };

export function parseRoute(hash: string): Route {
  const [path = "", query = ""] = hash.split("?", 2);
  if (path === "#/settings") {
    return { page: "settings" };
  }
  const match = /^#\/pr\/([^/]+)(?:\/([a-z]+)(?:\/(\d+))?)?$/.exec(path);
  const params = new URLSearchParams(query);
  const view = VIEWS.find((name) => name === match?.[2]);
  const number = match?.[3] === undefined ? null : Number(match[3]);
  if (
    !match?.[1] ||
    (match[2] !== undefined && view === undefined) ||
    (number !== null && view !== "artifacts")
  ) {
    return { page: "list", repos: parseRepoFilter(params.get("repo") ?? undefined) };
  }
  return {
    page: "pull",
    id: decodeURIComponent(match[1]),
    view: view ?? "overview",
    compose: params.get("compose") === "1",
    artifact: number !== null && Number.isSafeInteger(number) ? number : null,
  };
}

export function listHref(repos: readonly string[]): string {
  return repos.length === 0 ? "#/" : `#/?${new URLSearchParams({ repo: repos.join(",") })}`;
}

export function pullHref(id: string, view: PullView = "overview", compose = false): string {
  const suffix = view === "overview" ? "" : `/${view}`;
  return `#/pr/${encodeURIComponent(id)}${suffix}${compose ? "?compose=1" : ""}`;
}

export function artifactHref(id: string, number: number): string {
  return `#/pr/${encodeURIComponent(id)}/artifacts/${number}`;
}

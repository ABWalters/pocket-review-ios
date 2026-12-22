// Pull request artifacts as the app shows them: Markdown or HTML documents that a person, agent or
// workflow attached to a pull request. They come from GitHub.

export type ArtifactType = "markdown" | "html";

// The commit an artifact describes. "head" means the pull request head. "older" means an earlier
// commit, `behind` commits before the head (null when the comparison could not be made).
export interface ArtifactCommit {
  readonly sha: string;
  readonly state: "head" | "older";
  readonly behind: number | null;
}

export interface ArtifactSummary {
  readonly number: number;
  readonly name: string;
  readonly type: ArtifactType;
  readonly author: string;
  // True for a bot account, whose login ends in "[bot]".
  readonly bot: boolean;
  // True when the app may show the artifact without the trust gate: its author is the token's
  // user or is listed in the trusted-authors setting.
  readonly trusted: boolean;
  readonly updatedAt: string | null;
  // Null for an artifact that is not tied to a commit.
  readonly commit: ArtifactCommit | null;
  // The artifact's page on GitHub.
  readonly url: string;
}

// One artifact with its body. Markdown bodies are Markdown; HTML bodies are the page's source.
export interface ArtifactDocument extends ArtifactSummary {
  
  readonly body: string;
}

// The list. `available` is false when the GitHub preview is not on for the token's user, so the
// app can explain it instead of showing an error.
export interface ArtifactList {
  readonly available: boolean;
  readonly artifacts: readonly (ArtifactSummary)[];
}

// The commit line's state, from the artifact's commit and the head. Null when not tied to a commit.
export function commitOf(
  sha: string | null,
  headSha: string,
  behind: number | null,
): ArtifactCommit | null {
  if (sha === null) {
    return null;
  }
  if (sha === headSha) {
    return { sha, state: "head", behind: 0 };
  }
  return { sha, state: "older", behind };
}

// Whether the artifact can be shown without the trust gate. GitHub logins are not case sensitive.
export function isTrustedAuthor(
  author: string,
  viewer: string,
  trusted: readonly string[],
): boolean {
  const name = author.toLowerCase();
  return name === viewer.toLowerCase() || trusted.some((login) => login.toLowerCase() === name);
}

// Reads the trusted-authors setting: a comma-separated list of GitHub logins. Anything that does not
// look like a login is dropped.
export function parseLogins(list: string): ReadonlyArray<string> {
  return list
    .split(",")
    .map((login) => login.trim())
    .filter((login) => /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\[bot\])?$/.test(login));
}

// Every https URL the Markdown body mentions. Only these can be attachments, so
// a superset (an autolink, an image, a link) is safe.
export function referencedUrls(body: string): ReadonlyArray<string> {
  const found = body.match(/https:\/\/[^\s<>"'()[\]]+/g) ?? [];
  return [...new Set(found)];
}

// Hosts GitHub serves attachments from. A redirect may only go to one of these.
const ASSET_HOSTS = new Set([
  "user-images.githubusercontent.com",
  "private-user-images.githubusercontent.com",
  "objects.githubusercontent.com",
]);

// True for an https URL that points at an attachment on GitHub: a user-attachments asset on
// github.com, or a file on one of GitHub's asset hosts. Anything else is refused.
export function isAssetUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  // An explicit port is refused, even the default one. A user name or password is refused too.
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") {
    return false;
  }
  if (/^https:\/\/[^/?#]*:/.test(raw)) {
    return false;
  }
  if (url.hostname === "github.com") {
    return url.pathname.startsWith("/user-attachments/assets/");
  }
  return ASSET_HOSTS.has(url.hostname);
}

// Only the token is sent to github.com. Asset hosts get a bare request, so the token never leaves
// GitHub.
export function sendsToken(raw: string): boolean {
  return new URL(raw).hostname === "github.com";
}

// The attachment kinds the app shows, with the largest size it accepts. SVG is left out:
// it can carry script.
export const ASSET_KINDS = {
  image: { types: ["image/png", "image/jpeg", "image/gif", "image/webp"], maxBytes: 10_000_000 },
  video: { types: ["video/mp4", "video/quicktime", "video/webm"], maxBytes: 100_000_000 },
} as const;

// The kind of a response's content type, or null when the app does not show it.
export function assetKindOf(contentType: string): "image" | "video" | null {
  const type = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (ASSET_KINDS.image.types.some((known) => known === type)) {
    return "image";
  }
  if (ASSET_KINDS.video.types.some((known) => known === type)) {
    return "video";
  }
  return null;
}

// Newest first by last update. An artifact with no time goes last.
export function newestFirst<T extends { readonly updatedAt: string | null }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.updatedAt === b.updatedAt) {
      return 0;
    }
    if (a.updatedAt === null) {
      return 1;
    }
    if (b.updatedAt === null) {
      return -1;
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

// What one inbox row says: the title's conventional-commit prefix, the repository's name, and
// whether the author is you (your own pull requests carry no author badge).

const TYPES = [
  "build", "chore", "ci", "docs", "feat", "fix", "perf", "refactor", "revert", "style", "test",
];
const CONVENTIONAL = new RegExp(`^(${TYPES.join("|")})(\\([^)\\s]+\\))?!?: (?=\\S)`);

// "feat(cli): add x" splits into "feat(cli): " and "add x". Anything else has no prefix.
export function splitTitle(title: string): { readonly prefix: string; readonly rest: string } {
  const hit = CONVENTIONAL.exec(title);
  return hit ? { prefix: hit[0], rest: title.slice(hit[0].length) } : { prefix: "", rest: title };
}

function repoName(repo: string): string {
  return repo.split("/")[1] ?? repo;
}

// "acme/tools" reads as "tools". The owner is added only when another repository in `repos` has the
// same name, so "acme/tools" and "orchard/tools" stay apart. Names do not depend on case.
export function repoLabeler(repos: readonly string[]): (repo: string) => string {
  const owners = new Map<string, Set<string>>();
  for (const repo of repos) {
    const name = repoName(repo).toLowerCase();
    owners.set(name, (owners.get(name) ?? new Set<string>()).add(repo.toLowerCase()));
  }
  return (repo) => {
    const name = repoName(repo);
    return (owners.get(name.toLowerCase())?.size ?? 0) > 1 ? repo : name;
  };
}

// GitHub logins do not depend on case. Until the viewer's login is known, nothing is yours.
export function isOwnLogin(author: string, viewer: string): boolean {
  return viewer !== "" && author.toLowerCase() === viewer.toLowerCase();
}

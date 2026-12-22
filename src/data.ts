// Made-up PR data.
// The app does not read the spec folder at run time, so the data lives here.

export type FileInfo = {
  path: string;
  folder: string;
  name: string;
  additions: number;
  deletions: number;
  patch: string | null;
};

export type Note = {
  id: string;
  path: string;
  side: 'additions' | 'deletions';
  start: number;
  end: number;
  kind: 'change' | 'ask';
  quoted: string;
  body: string;
};

export type PullRequest = {
  repo: string;
  number: number;
  title: string;
  author: string;
  age: string;
  headSha: string;
  headRef: string;
  baseRef: string;
  artifacts: number;
  files: FileInfo[];
  notes: Note[];
};

function file(
  path: string,
  additions: number,
  deletions: number,
  patch: string | null = null,
): FileInfo {
  const slash = path.lastIndexOf('/');
  return {
    path,
    additions,
    deletions,
    patch,
    folder: slash === -1 ? '' : path.slice(0, slash),
    name: path.slice(slash + 1),
  };
}

const RETRY_PATCH = [
  '@@ -1,12 +1,22 @@',
  ' import { setTimeout as sleep } from "node:timers/promises";',
  ' ',
  '+// Exponential backoff with full jitter, capped at one minute.',
  ' export function nextDelay(attempt: number): number {',
  '-  return 1000 * 2 ** attempt;',
  '+  const base = 1000 * 2 ** attempt;',
  '+  const jitter = Math.random() * 250;',
  '+  return Math.min(base + jitter, 60_000);',
  ' }',
  ' ',
  '+export const maxAttempts = 6;',
  '+',
  ' export async function deliver(url: string, body: string) {',
  '-  const res = await fetch(url, { method: "POST", body });',
  '-  if (!res.ok) throw new Error("delivery failed");',
  '+  for (let attempt = 0; attempt < maxAttempts; attempt++) {',
  '+    const res = await fetch(url, { method: "POST", body }).catch(() => null);',
  '+    if (res?.ok) return;',
  '+    if (res && res.status < 500) throw new Error("rejected");',
  '+    await sleep(nextDelay(attempt));',
  '+  }',
  '+  throw new Error("gave up after retries");',
  ' }',
  ' ',
  ' export function describe(attempt: number): string {',
].join('\n');

const PARSER_PATCH = [
  '@@ -4,3 +4,3 @@',
  '   "dependencies": {',
  '-    "parser": "^2.4.0"',
  '+    "parser": "^3.0.0"',
  '   }',
].join('\n');

export const pulls: PullRequest[] = [
  {
    repo: 'acme/widgets',
    number: 12,
    title: 'Retry webhook deliveries with exponential backoff',
    author: 'octo-dev',
    age: '1d ago',
    headSha: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b',
    headRef: 'feat/webhook-retries',
    baseRef: 'main',
    artifacts: 5,
    files: [
      file('src/retry.ts', 12, 3, RETRY_PATCH),
      file('src/retry.test.ts', 6, 0),
      file('docs/retries.md', 4, 0),
    ],
    notes: [
      {
        id: 'n1',
        path: 'src/retry.ts',
        side: 'additions',
        start: 6,
        end: 6,
        kind: 'change',
        quoted: '  const jitter = Math.random() * 250;',
        body: 'Cap the jitter at maxDelayMs so a late attempt cannot exceed it.',
      },
    ],
  },
  {
    repo: 'acme/tools',
    number: 7,
    title: 'Bump the CLI parser to a new major version',
    author: 'sam-maintainer',
    age: '3d ago',
    headSha: '9f8e7d6c5b4a39281706f5e4d3c2b1a098765432',
    headRef: 'chore/parser-major',
    baseRef: 'main',
    artifacts: 0,
    files: [file('package.json', 1, 1, PARSER_PATCH)],
    notes: [],
  },
  {
    repo: 'acme/dashboard',
    number: 31,
    title: 'Add keyboard shortcuts for the review queue and list them in the help panel',
    author: 'maya-k',
    age: '4d ago',
    headSha: '4b1d9e07a34b1d9e07a34b1d9e07a34b1d9e07a3',
    headRef: 'feat/queue-shortcuts',
    baseRef: 'main',
    artifacts: 0,
    files: [file('src/shortcuts.ts', 48, 2), file('docs/help.md', 12, 0)],
    notes: [],
  },
  {
    repo: 'acme/api',
    number: 108,
    title: 'Reject oversized request bodies before the server tries to parse them',
    author: 'li-chen',
    age: '5d ago',
    headSha: 'c27f5a81b9c27f5a81b9c27f5a81b9c27f5a81b9',
    headRef: 'fix/body-limit',
    baseRef: 'main',
    artifacts: 0,
    files: [file('src/server/limits.ts', 19, 4), file('src/server/limits.test.ts', 31, 0)],
    notes: [],
  },
  {
    repo: 'acme/widgets',
    number: 9,
    title: 'Move the retry policy into configuration and validate it at startup',
    author: 'octo-dev',
    age: '6d ago',
    headSha: 'e84a2d7b9fe84a2d7b9fe84a2d7b9fe84a2d7b9f',
    headRef: 'refactor/retry-config',
    baseRef: 'main',
    artifacts: 0,
    files: [file('src/config.ts', 27, 9)],
    notes: [],
  },
  {
    repo: 'acme/infra',
    number: 54,
    title: 'Cache dependency installs in CI so the build finishes in half the time',
    author: 'devon-ops',
    age: '8d ago',
    headSha: '07ad3c6e5207ad3c6e5207ad3c6e5207ad3c6e52',
    headRef: 'ci/cache-installs',
    baseRef: 'main',
    artifacts: 0,
    files: [file('.github/workflows/ci.yml', 14, 3)],
    notes: [],
  },
];

export function findPull(number: number): PullRequest | undefined {
  return pulls.find((p) => p.number === number);
}

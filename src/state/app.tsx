// What every screen shares: where data comes from (GitHub or the demo), the secrets, the saved
// preferences and the notes. Secrets are held in memory and in the platform's secret store only.
import { QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { demoGitHub } from "../demo/source.ts";
import { parseViewSettings, type ViewSettings } from "../domain/view-settings.ts";
import { createLiveGitHub } from "../github/live.ts";
import type { Verdict } from "../github/search.ts";
import type { GitHubSource } from "../github/source.ts";
import { createQueryClient } from "./query.ts";
import { CACHE_SIZE } from "../storage/budget";
import { clearCache, openCache, ownerOf, type Cache } from "../storage/cache.ts";
import { kv } from "../storage/kv";
import { createNotes, type Notes } from "../storage/notes.ts";
import { readSecret, writeSecret, type SecretName } from "../storage/secrets";

export interface Lists {
  // Repositories whose open pull requests always appear, as "owner/name".
  readonly extraRepos: readonly string[];
  // Logins whose HTML artifacts open without the trust screen.
  readonly trusted: readonly string[];
  // The inbox's repository filter.
  readonly repoFilter: readonly string[];
}

interface App extends Lists {
  readonly source: GitHubSource;
  readonly demo: boolean;
  // What was last read from GitHub with this token. Null in the demo.
  readonly cache: Cache | null;
  // Changes with the token.
  readonly session: number;
  readonly openaiKey: string;
  readonly notes: Notes;
  readonly view: ViewSettings;
  readonly setSecret: (name: SecretName, value: string) => Promise<void>;
  readonly setList: (name: keyof Lists, value: readonly string[]) => void;
  readonly setView: (change: Partial<ViewSettings>) => void;
  // Bumped after a note changes, so screens read the notes again.
  readonly notesVersion: number;
  readonly notesChanged: () => void;
}

// Each saved list filter is one entry.
const CACHE_LIMITS = {
  size: CACHE_SIZE,
  counts: { "page:": 8, "all:": 2, "pull:": 50, "artifacts:": 50 },
  // Pull request pages are large; they make room before the lists do.
  first: ["pull:", "artifacts:"],
};

const Context = createContext<App | null>(null);
let sessions = 0;

export function useApp(): App {
  const app = useContext(Context);
  if (!app) throw new Error("No app context");
  return app;
}

function readList(name: keyof Lists): string[] {
  try {
    return JSON.parse(kv.get(`list:${name}`) ?? "[]") as string[];
  } catch {
    return [];
  }
}

// A store that is full or blocked keeps the change for this visit only.
function save(key: string, value: string) {
  try {
    kv.set(key, value);
  } catch {
    /* kept in memory */
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [secrets, setSecrets] = useState<{ token: string; openai: string } | null>(null);
  const [lists, setLists] = useState<Lists>(() => ({
    extraRepos: readList("extraRepos"),
    trusted: readList("trusted"),
    repoFilter: readList("repoFilter"),
  }));
  const [view, setViewState] = useState(() => parseViewSettings(kv.get("view")));
  const [notesVersion, setNotesVersion] = useState(0);

  useEffect(() => {
    Promise.all([readSecret("github-token"), readSecret("openai-key")]).then(
      ([token, openai]) => setSecrets({ token: token ?? "", openai: openai ?? "" }),
      () => setSecrets({ token: "", openai: "" }),
    );
  }, []);

  const token = secrets?.token ?? "";
  const cache = useMemo(
    () => (token ? openCache(kv, ownerOf(token), CACHE_LIMITS) : null),
    [token],
  );
  const source = useMemo(
    () =>
      token
        ? createLiveGitHub(token, fetch, {
            read: () => cache?.read<Verdict>("search-api")?.value,
            write: (verdict) => cache?.write("search-api", verdict, verdict.at),
          })
        : demoGitHub,
    [token, cache],
  );
  // What is held in memory goes with the token it was read with.
  const queries = useMemo(() => ({ client: createQueryClient(), session: ++sessions }), [source]);
  useEffect(() => () => queries.client.clear(), [queries]);
  const notes = useMemo(() => createNotes(kv, token ? "" : "demo:"), [token]);

  if (secrets === null) return null;

  const app: App = {
    ...lists,
    source,
    demo: token === "",
    cache,
    session: queries.session,
    openaiKey: secrets.openai,
    notes,
    view,
    notesVersion,
    notesChanged: () => setNotesVersion((n) => n + 1),
    setSecret: async (name, value) => {
      // Another token, or none, must not see what this one read.
      if (name === "github-token" && value !== token) clearCache(kv);
      await writeSecret(name, value);
      setSecrets((current) => ({
        token: name === "github-token" ? value : (current?.token ?? ""),
        openai: name === "openai-key" ? value : (current?.openai ?? ""),
      }));
    },
    setList: (name, value) => {
      save(`list:${name}`, JSON.stringify(value));
      setLists((current) => ({ ...current, [name]: value }));
    },
    setView: (change) => {
      const next = { ...view, ...change };
      save("view", JSON.stringify(next));
      setViewState(next);
    },
  };
  return (
    <QueryClientProvider client={queries.client}>
      <Context.Provider value={app}>{children}</Context.Provider>
    </QueryClientProvider>
  );
}

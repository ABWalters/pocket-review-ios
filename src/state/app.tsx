// What every screen shares: where data comes from (GitHub or the demo), the secrets, the saved
// preferences and the notes. Secrets are held in memory and in the platform's secret store only.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { demoGitHub } from "../demo/source.ts";
import { parseViewSettings, type ViewSettings } from "../domain/view-settings.ts";
import { createLiveGitHub } from "../github/live.ts";
import type { GitHubSource } from "../github/source.ts";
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

const Context = createContext<App | null>(null);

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
  const source = useMemo(() => (token ? createLiveGitHub(token) : demoGitHub), [token]);
  const notes = useMemo(() => createNotes(kv, token ? "" : "demo:"), [token]);

  if (secrets === null) return null;

  const app: App = {
    ...lists,
    source,
    demo: token === "",
    openaiKey: secrets.openai,
    notes,
    view,
    notesVersion,
    notesChanged: () => setNotesVersion((n) => n + 1),
    setSecret: async (name, value) => {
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
  return <Context.Provider value={app}>{children}</Context.Provider>;
}

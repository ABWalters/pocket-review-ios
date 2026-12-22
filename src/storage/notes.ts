// Notes on pull requests, kept on this device and never posted to GitHub.
import {
  cleanCreateDraft,
  draftProblem,
  outdatedOf,
  type CreateDraft,
  type Draft,
  type UpdateDraft,
} from "../domain/draft.ts";
import type { KeyValue } from "./types.ts";

type Stored = Omit<Draft, "outdated">;

export function createNotes(store: KeyValue, scope = "") {
  const keyOf = (prId: string) => `${scope}notes:${prId}`;
  const read = (prId: string): Stored[] => {
    try {
      return JSON.parse(store.get(keyOf(prId)) ?? "[]") as Stored[];
    } catch {
      return [];
    }
  };
  const write = (prId: string, notes: Stored[]) => store.set(keyOf(prId), JSON.stringify(notes));

  return {
    list(prId: string, headSha: string): Draft[] {
      return read(prId).map((note) => ({ ...note, outdated: outdatedOf(note, headSha) }));
    },
    add(prId: string, input: CreateDraft): void {
      const problem = draftProblem(input);
      if (problem !== null) {
        throw new Error(problem);
      }
      const clean = cleanCreateDraft(input);
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const createdAt = new Date().toISOString();
      write(prId, [...read(prId), { ...clean, artifact: clean.artifact ?? null, id, prId, createdAt }]);
    },
    update(prId: string, id: string, change: UpdateDraft): void {
      write(prId, read(prId).map((note) => (note.id === id ? { ...note, ...change } : note)));
    },
    remove(prId: string, id: string): void {
      write(prId, read(prId).filter((note) => note.id !== id));
    },
  };
}

export type Notes = ReturnType<typeof createNotes>;

import type { KeyValue } from "../src/storage/types.ts";
import { readPrivate, writePrivate } from "./quickjs/files.ts";

const FILE = "store.json";

function load(): [string, string][] {
  try {
    return Object.entries(JSON.parse(readPrivate(FILE) ?? "{}") as Record<string, string>);
  } catch {
    return [];
  }
}

const values = new Map<string, string>(load());
// The view sheet's wrap setting can also be chosen at launch.
if (process.env.READTHROUGH_WRAP === "0") values.set("view", JSON.stringify({ wrap: false }));

const save = () => writePrivate(FILE, JSON.stringify(Object.fromEntries(values)));

export const kv: KeyValue = {
  get: (key) => values.get(key) ?? null,
  set: (key, value) => {
    values.set(key, value);
    save();
  },
  remove: (key) => {
    values.delete(key);
    save();
  },
};

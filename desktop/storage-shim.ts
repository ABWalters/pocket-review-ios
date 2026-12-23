import type { KeyValue } from "../src/storage/types.ts";

const values = new Map<string, string>();
// The settings sheet is not wired up here; this starts the diff with long lines unwrapped.
if (process.env.READTHROUGH_WRAP === "0") values.set("view", JSON.stringify({ wrap: false }));

export const kv: KeyValue = {
  get: (key) => values.get(key) ?? null,
  set: (key, value) => values.set(key, value),
  remove: (key) => values.delete(key),
};

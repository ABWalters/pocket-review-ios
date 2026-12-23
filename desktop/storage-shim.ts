import type { KeyValue } from "../src/storage/types.ts";

const values = new Map<string, string>();

export const kv: KeyValue = {
  get: (key) => values.get(key) ?? null,
  set: (key, value) => values.set(key, value),
  remove: (key) => values.delete(key),
};

// Small on-device key/value storage. On iOS it is a SQLite database (expo-sqlite).
import Storage from "expo-sqlite/kv-store";
import type { KeyValue } from "./types.ts";

export const kv: KeyValue = {
  get: (key) => Storage.getItemSync(key),
  set: (key, value) => Storage.setItemSync(key, value),
  remove: (key) => void Storage.removeItemSync(key),
};

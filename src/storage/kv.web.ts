// On web the same storage is the browser's localStorage. A blocked or full store loses nothing
// that is on screen: reads return null and writes throw to the caller.
import type { KeyValue } from "./types.ts";

export const kv: KeyValue = {
  get: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => window.localStorage.setItem(key, value),
  remove: (key) => window.localStorage.removeItem(key),
};

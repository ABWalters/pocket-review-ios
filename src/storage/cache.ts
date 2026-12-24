// What was last read from GitHub, saved on the device so a screen can show it at once. It belongs
// to one token, is bounded in size, and is thrown away whole when its format changes.
import type { KeyValue } from "./types.ts";

// Raise this when a saved shape changes. Old data is discarded, never converted.
export const CACHE_VERSION = 1;
const INDEX = "cache:index";

export interface Saved<T> {
  readonly value: T;
  // When it was read from GitHub, in milliseconds since the epoch.
  readonly at: number;
}

interface Index {
  readonly version: number;
  readonly owner: string;
  // Least recently used first.
  entries: { key: string; size: number }[];
}

export interface Cache {
  read<T>(key: string): Saved<T> | undefined;
  write(key: string, value: unknown, at: number): void;
}

export interface CacheLimits {
  // Characters of saved JSON, over all entries.
  readonly size: number;
  // How many entries whose key starts with a prefix are kept.
  readonly counts: Readonly<Record<string, number>>;
  // Key prefixes that are removed first when room runs out.
  readonly first?: readonly string[];
}

// Tells tokens apart without saving them. A token is long and random, so this short hash cannot be
// turned back into it.
export function ownerOf(token: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < token.length; i++) {
    a = Math.imul(a ^ token.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ token.charCodeAt(i), 0x85ebca6b);
  }
  return `${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}`;
}

const slot = (key: string) => `cache:${key}`;

function readIndex(store: KeyValue): Index | null {
  try {
    const index = JSON.parse(store.get(INDEX) ?? "null") as Index | null;
    return index && Array.isArray(index.entries) ? index : null;
  } catch {
    return null;
  }
}

export function clearCache(store: KeyValue): void {
  for (const { key } of readIndex(store)?.entries ?? []) store.remove(slot(key));
  store.remove(INDEX);
}

export function openCache(store: KeyValue, owner: string, limits: CacheLimits): Cache {
  const held = readIndex(store);
  const save = (index: Index) => store.set(INDEX, JSON.stringify(index));
  try {
    if (held?.version !== CACHE_VERSION || held.owner !== owner) {
      clearCache(store);
      save({ version: CACHE_VERSION, owner, entries: [] });
    }
  } catch {
    // A blocked store: every read misses and every write is dropped.
  }

  // Null once the cache was cleared or given to another token, so a late answer is not saved.
  const mine = () => {
    const index = readIndex(store);
    return index?.owner === owner && index.version === CACHE_VERSION ? index : null;
  };

  const drop = (index: Index, key: string) => {
    store.remove(slot(key));
    index.entries = index.entries.filter((entry) => entry.key !== key);
  };

  // The entry to give up for `key`: the least recently used, large kinds first.
  const victim = (index: Index, key: string) => {
    // The new entry is a candidate too: a large one is not saved at the cost of a list.
    const large = index.entries.find((entry) => limits.first?.some((prefix) => entry.key.startsWith(prefix)));
    const others = index.entries.filter((entry) => entry.key !== key);
    return (large ?? others[0] ?? index.entries[0]!).key;
  };

  const trim = (index: Index, written: string) => {
    for (const [prefix, most] of Object.entries(limits.counts)) {
      const group = index.entries.filter((entry) => entry.key.startsWith(prefix));
      for (const { key } of group.slice(0, Math.max(0, group.length - most))) drop(index, key);
    }
    let size = index.entries.reduce((sum, entry) => sum + entry.size, 0);
    while (size > limits.size && index.entries.length > 0) {
      const key = victim(index, written);
      size -= index.entries.find((entry) => entry.key === key)!.size;
      drop(index, key);
    }
  };

  return {
    read<T>(key: string) {
      try {
        const index = mine();
        const entry = index?.entries.find((item) => item.key === key);
        if (!index || !entry) return undefined;
        const saved = JSON.parse(store.get(slot(key)) ?? "null") as Saved<T> | null;
        if (!saved) return undefined;
        index.entries = [...index.entries.filter((item) => item !== entry), entry];
        try {
          save(index);
        } catch {
          // Only the order of use is lost.
        }
        return saved;
      } catch {
        return undefined;
      }
    },
    write(key, value, at) {
      try {
        const index = mine();
        if (!index) return;
        const text = JSON.stringify({ value, at });
        drop(index, key);
        if (text.length <= limits.size) {
          index.entries.push({ key, size: text.length });
          trim(index, key);
          // The device may hold less than the limit: make room, oldest first.
          while (index.entries.some((entry) => entry.key === key)) {
            try {
              store.set(slot(key), text);
              break;
            } catch {
              drop(index, victim(index, key));
            }
          }
        }
        save(index);
      } catch {
        // Not saved; what is on screen is unaffected.
      }
    },
  };
}

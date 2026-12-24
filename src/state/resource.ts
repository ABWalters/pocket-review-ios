// Loads a value once per key and keeps it for the session, with a reload. A new data source gets
// its own cache, so one token never sees another's data.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

interface Entry {
  readonly value: unknown;
  // When the value was loaded, in milliseconds since the epoch.
  readonly at: number;
}

const caches = new WeakMap<object, Map<string, Entry>>();

// Counts every value stored by any resource, so a screen that reads `loadedValue` can render again
// when a value it reads arrives.
let stored = 0;
const storeListeners = new Set<() => void>();
function announceStore(): void {
  stored++;
  for (const listener of storeListeners) listener();
}

// Background reloads of a key may be paused until a time, such as after a rate-limit refusal. The
// pause lives with the cache, so it survives the screen that asked for it.
const pauses = new WeakMap<object, Map<string, number>>();

export function pauseReloads(owner: object, key: string, until: number): void {
  let map = pauses.get(owner);
  if (!map) pauses.set(owner, (map = new Map()));
  map.set(key, until);
}

export function reloadsPausedUntil(owner: object, key: string): number | undefined {
  return pauses.get(owner)?.get(key);
}

export function useStoredCount(): number {
  return useSyncExternalStore(
    (listener) => {
      storeListeners.add(listener);
      return () => storeListeners.delete(listener);
    },
    () => stored,
  );
}

export interface Resource<T> {
  readonly data: T | undefined;
  readonly error: unknown;
  readonly loading: boolean;
  // When `data` was loaded. Undefined while nothing has loaded.
  readonly loadedAt: number | undefined;
  readonly reload: () => void;
}

// The value already loaded for a key, if any. Unlike useResource, this never starts a load.
export function loadedValue<T>(owner: object, key: string): T | undefined {
  return caches.get(owner)?.get(key)?.value as T | undefined;
}

export function useResource<T>(owner: object, key: string, load: () => Promise<T>): Resource<T> {
  let cache = caches.get(owner);
  if (!cache) caches.set(owner, (cache = new Map()));
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ key: string; error: unknown; loading: boolean }>({
    key,
    error: null,
    loading: false,
  });

  useEffect(() => {
    if (cache.has(key) && tick === 0) return;
    let live = true;
    setState({ key, error: null, loading: true });
    load().then(
      (value) => {
        cache.set(key, { value, at: Date.now() });
        announceStore();
        if (live) setState({ key, error: null, loading: false });
      },
      (error: unknown) => live && setState({ key, error, loading: false }),
    );
    return () => {
      live = false;
    };
    // `load` is remade on each render; the key names what it loads.
  }, [cache, key, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const current = state.key === key;
  const entry = cache.get(key);
  return {
    data: entry?.value as T | undefined,
    error: current ? state.error : null,
    loading: current && state.loading,
    loadedAt: entry?.at,
    reload,
  };
}

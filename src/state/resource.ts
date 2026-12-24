// Loads a value once per key and keeps it for the session, with a reload. A new data source gets
// its own cache, so one token never sees another's data.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

interface Entry {
  readonly value: unknown;
  // When the value was loaded, in milliseconds since the epoch.
  readonly at: number;
  // Read from the device and not yet loaded again.
  readonly saved?: boolean;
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
  // Loads again, with `other` in place of the usual loader when given.
  readonly reload: (other?: (held: T | undefined) => Promise<T>) => void;
}

// The value already loaded for a key, if any. Unlike useResource, this never starts a load.
export function loadedValue<T>(owner: object, key: string): T | undefined {
  return caches.get(owner)?.get(key)?.value as T | undefined;
}

// Where a value is saved between visits.
export interface Keep<T> {
  read(): { readonly value: T; readonly at: number } | undefined;
  write(value: T, at: number): void;
}

// With `keep`, a saved value shows at once and is loaded again in the background. A failed load
// leaves it in place. `load` gets the value shown, to read only what changed.
export function useResource<T>(
  owner: object,
  key: string,
  load: (held: T | undefined) => Promise<T>,
  keep?: Keep<T>,
  // False holds the load back; a saved value still shows.
  ready = true,
): Resource<T> {
  let found = caches.get(owner);
  if (!found) caches.set(owner, (found = new Map()));
  const cache = found;
  // Saved values not yet loaded again this visit.
  if (!cache.has(key)) {
    const saved = keep?.read();
    if (saved) cache.set(key, { ...saved, saved: true });
  }
  // What the next load runs, when a reload asked for something other than `load`.
  const next = useRef<((held: T | undefined) => Promise<T>) | null>(null);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ key: string; error: unknown; loading: boolean }>({
    key,
    error: null,
    loading: false,
  });

  useEffect(() => {
    const entry = cache.get(key);
    if (!ready || (entry && !entry.saved && tick === 0)) return;
    let live = true;
    setState({ key, error: null, loading: true });
    const run = next.current ?? load;
    next.current = null;
    run(entry?.value as T | undefined).then(
      (value) => {
        const at = Date.now();
        cache.set(key, { value, at });
        keep?.write(value, at);
        announceStore();
        if (live) setState({ key, error: null, loading: false });
      },
      (error: unknown) => live && setState({ key, error, loading: false }),
    );
    return () => {
      live = false;
    };
    // `load` is remade on each render; the key names what it loads.
  }, [cache, key, tick, ready]);

  const reload = useCallback((other?: (held: T | undefined) => Promise<T>) => {
    next.current = typeof other === "function" ? other : null;
    setTick((n) => n + 1);
  }, []);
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

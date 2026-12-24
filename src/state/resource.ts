// Loads a value once per key and keeps it for the session, with a reload. A new data source gets
// its own cache, so one token never sees another's data.
import { useCallback, useEffect, useState } from "react";

const caches = new WeakMap<object, Map<string, unknown>>();

export interface Resource<T> {
  readonly data: T | undefined;
  readonly error: unknown;
  readonly loading: boolean;
  readonly reload: () => void;
}

// The value already loaded for a key, if any. Unlike useResource, this never starts a load.
export function loadedValue<T>(owner: object, key: string): T | undefined {
  return caches.get(owner)?.get(key) as T | undefined;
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
        cache.set(key, value);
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
  return {
    data: cache.get(key) as T | undefined,
    error: current ? state.error : null,
    loading: current && state.loading,
    reload,
  };
}

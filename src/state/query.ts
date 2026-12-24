// Loading from GitHub with TanStack Query: the saved copy first, then a fresh one.
import { QueryClient, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import { REFRESH_AFTER_MS } from "../domain/refresh.ts";
import { useApp } from "./app.tsx";
import { useAppActive } from "./app-active";
import { useScreenFocus } from "./screen-focus";

// One per token, so one token never sees what another read. Nothing is dropped from memory, and
// nothing is retried or refetched unless the app asks: GitHub's rate limits are small. It tries
// offline too, so a lost connection shows as a failed refresh.
export function createQueryClient(): QueryClient {
  const always = { networkMode: "always", retry: false, gcTime: Infinity } as const;
  return new QueryClient({
    defaultOptions: {
      queries: { ...always, refetchOnWindowFocus: false, refetchOnReconnect: false },
      mutations: always,
    },
  });
}

export interface Loaded<T> {
  readonly data: T | undefined;
  readonly error: unknown;
  readonly loading: boolean;
  // When `data` was read from GitHub. Undefined while there is none.
  readonly loadedAt: number | undefined;
  // Loads again. A load already under way is not started twice.
  readonly reload: () => void;
}

interface Options<T> {
  // False holds the load back; a saved value still shows.
  readonly enabled?: boolean;
  // A value that never changes, or that the caller reloads itself.
  readonly fixed?: boolean;
  // False holds back the load on opening a screen, such as during a rate-limit pause.
  readonly onOpen?: (query: Query<T, Error, T, readonly string[]>) => boolean;
  // Saves the value on the device under `kind:id`.
  readonly save?: boolean;
}

// `load` gets the value shown, to read only what changed.
export function useLoad<T>(
  kind: string,
  id: string,
  load: (held: T | undefined) => Promise<T>,
  { enabled = true, fixed = false, onOpen, save = false }: Options<T> = {},
): Loaded<T> {
  const client = useQueryClient();
  const { cache } = useApp();
  const queryKey = [kind, id] as const;
  const disk = save ? cache : null;
  let read: { value: T; at: number } | null | undefined;
  const saved = () => (read === undefined ? (read = disk?.read<T>(`${kind}:${id}`) ?? null) : read);
  const query = useQuery<T, Error, T, readonly string[]>({
    queryKey,
    queryFn: async () => {
      const value = await load(client.getQueryData<T>(queryKey));
      disk?.write(`${kind}:${id}`, value, Date.now());
      return value;
    },
    enabled,
    initialData: () => saved()?.value,
    initialDataUpdatedAt: () => saved()?.at,
    // A saved copy is read again however new it is; after that, at most once a minute.
    staleTime: (held) =>
      fixed ? Infinity : held.state.dataUpdateCount === 0 ? 0 : REFRESH_AFTER_MS,
    refetchOnMount: (held) => onOpen?.(held) ?? true,
  });
  return {
    data: query.data,
    // An old failure is not shown while the next try runs.
    error: query.isFetching ? null : query.error,
    loading: query.isFetching,
    loadedAt: query.data === undefined ? undefined : query.dataUpdatedAt,
    reload: () => void query.refetch({ cancelRefetch: false }),
  };
}

// Calls `onReturn` when the screen or the app comes back into view.
export function useOnReturn(onReturn: () => void): void {
  useScreenFocus(onReturn);
  useAppActive(onReturn);
}

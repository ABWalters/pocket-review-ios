// The inbox's data. Two lists load: the rows on screen, 20 at a time and filtered on GitHub, and
// then a light list of everything, for repository counts and search.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { hasMore, type PullList } from "../domain/pull-list.ts";
import { PAGE_SIZE, pageOfPulls } from "../domain/pull-page.ts";
import type { PullRequest, PullRequestSummary } from "../domain/pull-request.ts";
import { parseSearch } from "../domain/pull-search.ts";
import { pausedUntil, shouldRefresh } from "../domain/refresh.ts";
import { useApp } from "../state/app.tsx";
import { useLoad, useOnReturn } from "../state/query.ts";

export function useInbox(selected: readonly string[], query: string) {
  const app = useApp();
  const client = useQueryClient();
  const extra = app.extraRepos.join();
  const listId = `${extra}|${[...selected].sort().join()}`;
  // GitHub refusing for its rate limit holds back every load the inbox starts on its own.
  const paused = () => {
    const failed = [["page", listId], ["all", extra]].map((queryKey) => {
      const state = client.getQueryState(queryKey);
      return state && { error: state.error, at: state.errorUpdatedAt };
    });
    const more = client
      .getMutationCache()
      .findAll({ mutationKey: ["more"] })
      .map(({ state }) => ({ error: state.error, at: state.submittedAt }));
    return pausedUntil(...failed, ...more);
  };
  const onOpen = () => Date.now() >= (paused() ?? 0);
  // A refresh reads as many rows as are shown, so the list updates in place.
  const list = useLoad<PullList>(
    "page",
    listId,
    (held) =>
      app.source.listPulls(app.extraRepos, selected, Math.max(PAGE_SIZE, held?.items.length ?? 0)),
    { save: true, onOpen },
  );
  const all = useLoad<PullRequestSummary[]>(
    "all",
    extra,
    () => app.source.listAllPulls(app.extraRepos),
    // The rows come first.
    { save: true, onOpen, enabled: list.data !== undefined || list.error !== null },
  );
  // "Load more" reads only the next rows and adds them to the list.
  const append = useMutation({
    mutationKey: ["more"],
    mutationFn: (id: string) => app.source.morePulls(client.getQueryData<PullList>(["page", id])!),
    onSuccess: async (value, id) => {
      await client.cancelQueries({ queryKey: ["page", id] });
      client.setQueryData(["page", id], value);
      app.cache?.write(`page:${id}`, value, Date.now());
    },
  });
  const appending = append.isPending && append.variables === listId;
  const loading = list.loading || all.loading || appending;
  const error = loading ? null : ((append.variables === listId ? append.error : null) ?? list.error ?? all.error);

  const refresh = () => {
    if (client.isMutating({ mutationKey: ["more"] })) return;
    append.reset();
    list.reload();
    all.reload();
  };
  // A return to the screen or the app refreshes only a list that is a minute old.
  useOnReturn(() => {
    // The first load is the query's own; a focus before any data does not start a second one.
    if (list.data === undefined) return;
    const due = shouldRefresh({
      now: Date.now(),
      loadedAt: list.loadedAt,
      loading,
      pausedUntil: paused(),
    });
    if (due) refresh();
  });

  // Searches every pull request. Descriptions count only once one was opened, so render again when
  // any description arrives.
  useSyncExternalStore(
    (changed) => client.getQueryCache().subscribe(changed),
    () =>
      client
        .getQueryCache()
        .findAll({ queryKey: ["pull"] })
        .reduce((sum, held) => sum + held.state.dataUpdatedAt, 0),
  );
  const search = {
    search: query,
    descriptionOf: (id: string) => client.getQueryData<PullRequest>(["pull", id])?.body,
  };
  const searching = parseSearch(query).length > 0;
  // Search results are shown 20 at a time too; a new search or filter starts again.
  const scope = `${listId}|${query}`;
  const [shown, setShown] = useState({ scope, pages: 1 });
  const pages = shown.scope === scope ? shown.pages : 1;

  const everything = all.data ?? list.data?.items;
  const page = everything && pageOfPulls(everything, { repos: selected, page: 1, ...search });
  const inScope = everything ? pageOfPulls(everything, { repos: selected, page: 1 }).matching : 0;
  const local = searching || !list.data;
  // Until the filtered rows arrive, the rows of a filter come from the light list.
  const matches =
    local && everything
      ? Array.from(
          { length: pages },
          (_, i) => pageOfPulls(everything, { repos: selected, page: i + 1, ...search }).items,
        ).flat()
      : [];
  const items = local ? matches : list.data!.items;
  const more = local
    ? page !== undefined && matches.length < page.matching
    : hasMore(list.data!);

  return {
    items,
    page,
    searching,
    inScope,
    // Matches outside the chosen repositories.
    elsewhere:
      page && everything && searching && selected.length > 0
        ? pageOfPulls(everything, { repos: [], page: 1, ...search }).matching - page.matching
        : 0,
    // Whether there is anything to show yet, and whether counts cover every pull request.
    loaded: list.data !== undefined || (all.data !== undefined && items.length > 0),
    complete: all.data !== undefined,
    loading,
    error,
    loadedAt: list.loadedAt,
    hasMore: more,
    loadMore: () => {
      if (local) return setShown({ scope, pages: pages + 1 });
      // Not while the list is loading: it would be added to rows about to be replaced.
      const busy = client.isFetching({ queryKey: ["page", listId] }) + client.isMutating({ mutationKey: ["more"] });
      if (!busy) append.mutate(listId);
    },
    refresh,
  };
}

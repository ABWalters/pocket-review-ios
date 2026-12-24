// The inbox's data. Two lists load: the rows on screen, 20 at a time and filtered on GitHub, and
// then a light list of everything, for repository counts and search.
import { useEffect, useRef, useState } from "react";
import { hasMore, type PullList } from "../domain/pull-list.ts";
import { PAGE_SIZE, pageOfPulls } from "../domain/pull-page.ts";
import type { PullRequest, PullRequestSummary } from "../domain/pull-request.ts";
import { parseSearch } from "../domain/pull-search.ts";
import { isRateLimited, RATE_LIMIT_PAUSE_MS, shouldRefresh } from "../domain/refresh.ts";
import { useAppActive } from "../state/app-active";
import { useApp, useKeep } from "../state/app.tsx";
import {
  loadedValue,
  pauseReloads,
  reloadsPausedUntil,
  useResource,
  useStoredCount,
} from "../state/resource.ts";
import { useScreenFocus } from "../state/screen-focus";

export function useInbox(selected: readonly string[], query: string) {
  const app = useApp();
  const extra = app.extraRepos.join();
  const listKey = `page:${extra}|${[...selected].sort().join()}`;
  const keptList = useKeep<PullList>(listKey);
  const keptAll = useKeep<PullRequestSummary[]>(`all:${extra}`);
  // A refresh reads as many rows as are shown, so the list updates in place.
  const list = useResource<PullList>(
    app.source,
    listKey,
<<<<<<< HEAD
    (held) => app.source.listPulls(app.extraRepos, selected, held?.items.length ?? PAGE_SIZE),
    keptList,
=======
    (held) =>
      app.source.listPulls(app.extraRepos, selected, Math.max(PAGE_SIZE, held?.items.length ?? 0)),
    keep(listKey),
>>>>>>> feat/inbox-data
  );
  // The rows come first. Once they have, a new filter does not hold the light list back again,
  // which would drop a load in progress.
  const rows = useRef(false);
  rows.current ||= list.data !== undefined || list.error !== null;
  const all = useResource<PullRequestSummary[]>(
    app.source,
    `all:${extra}`,
    () => app.source.listAllPulls(app.extraRepos),
<<<<<<< HEAD
    keptAll,
    // The rows come first.
    list.data !== undefined || list.error !== null,
=======
    keep(`all:${extra}`),
    rows.current,
>>>>>>> feat/inbox-data
  );
  const loading = list.loading || all.loading;
  const error = list.error ?? all.error;

  // One refresh at a time. A return to the screen or the app refreshes only when the list is a
  // minute old and GitHub is not refusing requests for its rate limit.
  const pending = useRef(false);
  useEffect(() => {
    if (!loading) pending.current = false;
  }, [loading]);
  useEffect(() => {
    if (isRateLimited(error)) pauseReloads(app.source, listKey, Date.now() + RATE_LIMIT_PAUSE_MS);
  }, [error]);
  const refresh = () => {
    if (pending.current) return;
    pending.current = true;
    list.reload();
    all.reload();
  };
  const refreshIfStale = () => {
    // The first load belongs to useResource; a focus before any data does not start a second one.
    if (list.data === undefined) return;
    const due = shouldRefresh({
      now: Date.now(),
      loadedAt: list.loadedAt,
      loading,
      pausedUntil: reloadsPausedUntil(app.source, listKey),
    });
    if (due) refresh();
  };
  useScreenFocus(refreshIfStale);
  useAppActive(refreshIfStale);

  // Searches every pull request. Descriptions count only once one was opened, so render again when
  // any description arrives.
  useStoredCount();
  const search = {
    search: query,
    descriptionOf: (id: string) => loadedValue<PullRequest>(app.source, `pull:${id}`)?.body,
  };
  const searching = parseSearch(query).length > 0;
  // Search results are shown 20 at a time too; a new search or filter starts again.
  const scope = `${listKey}|${query}`;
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
      if (pending.current) return;
      pending.current = true;
      list.reload((held) => app.source.morePulls(held!));
    },
    refresh,
  };
}

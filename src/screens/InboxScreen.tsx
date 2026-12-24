// The open pull requests, newest first, 20 at a time. The header filters by repository and searches.
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Settings } from "lucide-react-native";
import { countLine, scopeTitle } from "../domain/inbox-header.ts";
import { pageOfPulls, type PullPage } from "../domain/pull-page.ts";
import type { PullRequest } from "../domain/pull-request.ts";
import { parseSearch } from "../domain/pull-search.ts";
import { isRateLimited, RATE_LIMIT_PAUSE_MS, shouldRefresh } from "../domain/refresh.ts";
import { listHref, pullHref } from "../domain/route.ts";
import { timeAgo } from "../domain/time.ts";
import { describeError } from "../github/source.ts";
import { useAppActive } from "../state/app-active";
import { useApp } from "../state/app.tsx";
import { loadedValue, pauseReloads, reloadsPausedUntil, useResource, useStoredCount } from "../state/resource.ts";
import { navigate } from "../state/router";
import { useScreenFocus } from "../state/screen-focus";
import { Button, IconButton, Meta, Notice, Skeleton, type } from "../ui/common.tsx";
import { useLayout } from "../ui/layout.ts";
import { c, gutter } from "../ui/theme.ts";
import { InboxHeader } from "./InboxHeader.tsx";
import { InboxPreview } from "./InboxPreview.tsx";
import { RepoFilterSheet } from "./RepoFilterSheet.tsx";

// The row last previewed on a wide screen, kept while a pull request is open.
let picked = "";

export function InboxScreen({ repos }: { repos: readonly string[] }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [pages, setPages] = useState(1);
  const [filtering, setFiltering] = useState(false);
  const [query, setQuery] = useState("");
  const { desk, wide } = useLayout();
  const [chosen, setChosen] = useState(picked);
  const listKey = `list:${app.extraRepos.join()}`;
  const pulls = useResource(app.source, listKey, () => app.source.listOpenPulls(app.extraRepos));
  // One load at a time. A pull or the Refresh link always loads; a return to the screen or the app
  // loads only when the list is a minute old and GitHub is not refusing requests for its rate limit.
  // The list stays on screen while it loads, so the scroll position and the search text remain.
  const pending = useRef(false);
  const [pulling, setPulling] = useState(false);
  useEffect(() => {
    if (pulls.loading) return;
    pending.current = false;
    setPulling(false);
  }, [pulls.loading]);
  useEffect(() => {
    if (isRateLimited(pulls.error)) pauseReloads(app.source, listKey, Date.now() + RATE_LIMIT_PAUSE_MS);
  }, [pulls.error]);
  const refresh = (spinner: boolean) => {
    if (pending.current) return;
    pending.current = true;
    setPulling(spinner);
    pulls.reload();
  };
  const refreshIfStale = () => {
    // The first load belongs to useResource; a focus before any data does not start a second one.
    if (pulls.data === undefined) return;
    const due = shouldRefresh({
      now: Date.now(),
      loadedAt: pulls.loadedAt,
      loading: pulls.loading,
      pausedUntil: reloadsPausedUntil(app.source, listKey),
    });
    if (due) refresh(false);
  };
  useScreenFocus(refreshIfStale);
  useAppActive(refreshIfStale);
  // The address wins; without one, the saved filter applies.
  const selected = repos.length > 0 ? repos : app.repoFilter;
  // Searches every loaded pull request. Descriptions count only once a pull request was opened, so
  // render again when any description arrives.
  useStoredCount();
  const search = {
    search: query,
    descriptionOf: (id: string) => loadedValue<PullRequest>(app.source, `pull:${id}`)?.body,
  };
  const searching = parseSearch(query).length > 0;
  const page: PullPage | undefined = pulls.data && pageOfPulls(pulls.data, { repos: selected, page: 1, ...search });
  const items = pulls.data
    ? Array.from({ length: pages }, (_, i) => pageOfPulls(pulls.data ?? [], { repos: selected, page: i + 1, ...search }).items).flat()
    : [];
  const hasMore = page !== undefined && items.length < page.matching;
  // The counts for the header line and the empty state. Each one ignores the search or the repos it names.
  const inScope = pulls.data ? pageOfPulls(pulls.data, { repos: selected, page: 1 }).matching : 0;
  const elsewhere =
    page && searching && selected.length > 0
      ? pageOfPulls(pulls.data ?? [], { repos: [], page: 1, ...search }).matching - page.matching
      : 0;

  const choose = (next: string[]) => {
    app.setList("repoFilter", next);
    setPages(1);
    navigate(listHref(next));
  };
  const changeQuery = (text: string) => {
    setQuery(text);
    setPages(1);
  };
  const previewed = items.find((pull) => pull.id === chosen)?.id ?? items[0]?.id;
  const open = (id: string) => {
    if (!desk) return navigate(pullHref(id));
    picked = id;
    setChosen(id);
  };

  const status = pulls.loading
    ? "updating…"
    : pulls.loadedAt !== undefined
      ? `updated ${timeAgo(new Date(pulls.loadedAt).toISOString())}`
      : "";
  // A phone pulls down to refresh. Web and the desk layout show the status as a refresh button.
  const refreshable = Platform.OS === "web" || desk;
  const header = (
    <InboxHeader
      title={scopeTitle(selected)}
      count={page ? countLine({ open: page.open, inScope, matching: page.matching, query, repos: selected }) : ""}
      status={status}
      busy={pulls.loading}
      refreshable={refreshable}
      desk={desk}
      scoped={selected.length > 0}
      query={query}
      onQuery={changeQuery}
      onChooseRepos={() => page && setFiltering(true)}
      onShowAllRepos={() => choose([])}
      onRefresh={() => refresh(false)}
      settings={
        <IconButton label="Settings" onPress={() => navigate("#/settings")}>
          <Settings size={20} color={c.fg2} />
        </IconButton>
      }
    />
  );
  const list = (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", padding: desk ? 16 : gutter, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 16 }}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => refresh(true)} />}
    >
      {app.demo && (
        <Pressable accessibilityRole="button" onPress={() => navigate("#/settings")} style={{ padding: 12, borderRadius: 6, backgroundColor: c.track }}>
          <Text style={type.ui}>Demo data, all made up. Add a GitHub token in Settings ›</Text>
        </Pressable>
      )}
      {header}
      {!pulls.data && pulls.error ? (
        <Notice title="Could not load pull requests" body={describeError(pulls.error)} action="Try again" onAction={pulls.reload} />
      ) : !pulls.data ? (
        <Skeleton rows={9} />
      ) : null}
      {page && page.matching === 0 && !searching && selected.length === 0 && (
        <Notice title="No open pull requests" body="Pull requests you wrote or were asked to review show here." action="Refresh" onAction={() => refresh(false)} />
      )}
      {page && page.matching === 0 && !searching && selected.length > 0 && (
        <Notice title={`Nothing open in ${scopeTitle(selected)}`} action="Show all repos" onAction={() => choose([])} />
      )}
      {page && page.matching === 0 && searching && (
        <Notice
          title={`No match for “${query.trim()}”${selected.length > 0 ? ` in ${scopeTitle(selected)}` : ""}`}
          body={elsewhere > 0 ? `${elsewhere} in other repos.` : "Try a word from the title, a repo or a number."}
          action={elsewhere > 0 ? "Search all repos" : "Clear search"}
          onAction={elsewhere > 0 ? () => choose([]) : () => changeQuery("")}
        />
      )}
      {items.length > 0 && (
        <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 6 }}>
          {items.map((pull, index) => (
            <Pressable
              key={pull.id}
              testID="pull-row"
              accessibilityRole="link"
              aria-current={desk && pull.id === previewed ? "true" : undefined}
              onPress={() => open(pull.id)}
              style={[
                { padding: 14, gap: 6, borderTopWidth: index ? 1 : 0, borderTopColor: c.line2 },
                desk && { paddingLeft: 11, borderLeftWidth: 3, borderLeftColor: pull.id === previewed ? c.fg : "transparent", backgroundColor: pull.id === previewed ? c.track : c.bg },
              ]}
            >
              <Text style={type.meta}>
                {String(index + 1).padStart(2, "0")} · {pull.repo} · #{pull.number}
              </Text>
              <Text style={[type.subhead, desk && { fontSize: 16, lineHeight: 21 }]}>{pull.title}</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Meta>{pull.author}</Meta>
                <Meta>{timeAgo(pull.updatedAt)}</Meta>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      {hasMore && <Button label="Load more" onPress={() => setPages((n) => n + 1)} />}
      {filtering && page && (
        <RepoFilterSheet
          repos={page.repos}
          selected={selected}
          matching={page.matching}
          total={page.open}
          onChange={choose}
          onClose={() => setFiltering(false)}
        />
      )}
    </ScrollView>
  );
  if (!desk) return list;
  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: c.bg, paddingLeft: insets.left, paddingRight: insets.right }}>
      <View style={{ width: wide ? 400 : 340, borderRightWidth: 1, borderRightColor: c.line }}>{list}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{previewed && <InboxPreview key={previewed} id={previewed} />}</View>
    </View>
  );
}

// The open pull requests, newest first, 20 at a time, with the repository filter.
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ListFilter, RefreshCw, Settings, X } from "lucide-react-native";
import { pageOfPulls, type PullPage } from "../domain/pull-page.ts";
import type { PullRequest } from "../domain/pull-request.ts";
import { splitTokens } from "../domain/repo-filter.ts";
import { listHref, pullHref } from "../domain/route.ts";
import { parseSearch } from "../domain/pull-search.ts";
import { isRateLimited, RATE_LIMIT_PAUSE_MS, shouldRefresh } from "../domain/refresh.ts";
import { timeAgo } from "../domain/time.ts";
import { describeError } from "../github/source.ts";
import { useAppActive } from "../state/app-active";
import { useApp } from "../state/app.tsx";
import { loadedValue, pauseReloads, reloadsPausedUntil, useResource, useStoredCount } from "../state/resource.ts";
import { useScreenFocus } from "../state/screen-focus";
import { navigate } from "../state/router";
import { Button, Eyebrow, IconButton, Meta, Notice, SearchField, Skeleton, type } from "../ui/common.tsx";
import { useLayout } from "../ui/layout.ts";
import { c, gutter } from "../ui/theme.ts";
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
  // One load at a time. A pull or the header button always loads; a return to the screen or the app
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

  const choose = (next: string[]) => {
    app.setList("repoFilter", next);
    setPages(1);
    navigate(listHref(next));
  };
  const changeQuery = (text: string) => {
    setQuery(text);
    setPages(1);
  };
  const tokens = splitTokens(selected, 2);
  const previewed = items.find((pull) => pull.id === chosen)?.id ?? items[0]?.id;
  const open = (id: string) => {
    if (!desk) return navigate(pullHref(id));
    picked = id;
    setChosen(id);
  };

  // A phone pulls down to refresh, so it has no header button. Web and the desk layout keep one.
  const pullable = Platform.OS !== "web" && !desk;
  const actions = (
    <>
        {!pullable && (
          <IconButton label="Refresh" onPress={() => refresh(false)} disabled={pulls.loading}>
            <RefreshCw size={18} color={c.fg2} />
          </IconButton>
        )}
        <IconButton label="Settings" onPress={() => navigate("#/settings")}>
          <Settings size={20} color={c.fg2} />
        </IconButton>
    </>
  );
  const list = (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", padding: desk ? 16 : gutter, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 16 }}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => refresh(true)} />}
    >
      {!desk && (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Eyebrow>Open pull requests</Eyebrow>
          </View>
          {actions}
        </View>
      )}
      {app.demo && (
        <Pressable accessibilityRole="button" onPress={() => navigate("#/settings")} style={{ padding: 12, borderRadius: 6, backgroundColor: c.track }}>
          <Text style={type.ui}>Demo data, all made up. Add a GitHub token in Settings ›</Text>
        </Pressable>
      )}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <Text role="heading" style={[desk ? type.heading : type.display, { flex: 1 }]}>
          {!page
            ? "Open pull requests"
            : searching
              ? `${page.matching} of ${page.open} match.`
              : selected.length > 0
                ? `${page.matching} of ${page.open} to read.`
                : `${page.open} to read.`}
        </Text>
        {page && (
          <IconButton
            label={selected.length ? `Filter repositories, ${selected.length} selected` : "Filter repositories"}
            onPress={() => setFiltering(true)}
            style={{ borderWidth: 1, borderRadius: 6, borderColor: selected.length ? c.fg : c.line, backgroundColor: selected.length ? c.track : c.bg }}
          >
            <ListFilter size={18} color={c.fg} />
            {selected.length > 0 && (
              <View style={{ position: "absolute", top: -6, right: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: c.btn, alignItems: "center", justifyContent: "center" }}>
                <Text style={[type.meta, { color: c.btnText }]}>{selected.length}</Text>
              </View>
            )}
          </IconButton>
        )}
        {desk && <View style={{ flexDirection: "row" }}>{actions}</View>}
      </View>
      {page && page.open > 0 && (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <SearchField
                placeholder="Search titles, repos, authors, numbers"
                value={query}
                onChangeText={changeQuery}
                accessibilityLabel="Search pull requests"
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
              />
            </View>
            {query !== "" && <Button label="Clear" kind="plain" onPress={() => changeQuery("")} />}
          </View>
          <Text style={[type.meta, { color: c.muted }]}>
            Searches the loaded pull requests. Descriptions count once a pull request has been opened.
          </Text>
        </View>
      )}
      {page && selected.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={[type.body, { color: c.muted }]}>
            From {selected.length} of {page.repos.length} repos
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            {tokens.shown.map((repo) => (
              <View key={repo} style={{ flexDirection: "row", alignItems: "center", paddingLeft: 10, borderRadius: 22, borderWidth: 1, borderColor: c.line, maxWidth: 220 }}>
                <Text numberOfLines={1} style={[type.meta, { flexShrink: 1 }]}>{repo}</Text>
                <IconButton label={`Remove ${repo}`} onPress={() => choose(selected.filter((item) => item !== repo))}>
                  <X size={14} color={c.fg2} />
                </IconButton>
              </View>
            ))}
            {tokens.more > 0 && <Text style={type.meta}>+{tokens.more} more</Text>}
            <Button label="Clear" kind="plain" onPress={() => choose([])} />
          </View>
        </View>
      )}
      {!pulls.data && pulls.error ? (
        <Notice title="Could not load pull requests" body={describeError(pulls.error)} action="Try again" onAction={pulls.reload} />
      ) : !pulls.data ? (
        <Skeleton rows={9} />
      ) : null}
      {page && page.matching === 0 && !searching && (
        <Notice title="No open pull requests" body="Pull requests you wrote or were asked to review show here." action="Refresh" onAction={pulls.reload} />
      )}
      {page && page.matching === 0 && searching && (
        <Notice title="No matches" body={`No loaded pull request matches “${query.trim()}”.`} action="Clear search" onAction={() => changeQuery("")} />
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

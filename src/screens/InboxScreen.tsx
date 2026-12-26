// The open pull requests, newest first, 20 at a time. The saved list shows at once. The header filters by repository and searches.
import { useEffect, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Settings } from "lucide-react-native";
import { countLine, scopeTitle } from "../domain/inbox-header.ts";
import { listHref, pullHref } from "../domain/route.ts";
import { timeAgo } from "../domain/time.ts";
import { describeError } from "../github/source.ts";
import { useApp } from "../state/app.tsx";
import { scoped } from "../state/scoped.tsx";
import { navigate } from "../state/router";
import { Button, IconButton, Meta, Notice, Skeleton, type } from "../ui/common.tsx";
import { useLayout } from "../ui/useLayout.ts";
import { c, gutter } from "../ui/theme.ts";
import { InboxHeader } from "./InboxHeader.tsx";
import { InboxPreview } from "./InboxPreview.tsx";
import { useInbox } from "./useInbox.ts";
import { RepoFilterSheet } from "./RepoFilterSheet.tsx";

// The row last previewed on a wide screen, kept while a pull request is open.
let picked = "";

export const InboxScreen = scoped(Inbox);

function Inbox({ repos }: { repos: readonly string[] }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [filtering, setFiltering] = useState(false);
  const [query, setQuery] = useState("");
  const { desk, wide } = useLayout();
  const [chosen, setChosen] = useState(picked);
  // The address wins; without one, the saved filter applies.
  const selected = repos.length > 0 ? repos : app.repoFilter;
  const inbox = useInbox(selected, query);
  const { page, items, searching, inScope, elsewhere } = inbox;
  // A pull or the Refresh link always loads; the spinner shows only for a pull.
  const [pulling, setPulling] = useState(false);
  useEffect(() => {
    if (!inbox.loading) setPulling(false);
  }, [inbox.loading]);
  const refresh = (spinner: boolean) => {
    setPulling(spinner);
    inbox.refresh();
  };
  const choose = (next: string[]) => {
    app.setList("repoFilter", next);
    navigate(listHref(next));
  };
  const changeQuery = (text: string) => {
    setQuery(text);
  };
  const previewed = items.find((pull) => pull.id === chosen)?.id ?? items[0]?.id;
  const open = (id: string) => {
    if (!desk) return navigate(pullHref(id));
    picked = id;
    setChosen(id);
  };

  const updated =
    inbox.loadedAt !== undefined ? `updated ${timeAgo(new Date(inbox.loadedAt).toISOString())}` : "";
  const status = inbox.loading
    ? "refreshing…"
    : inbox.error && inbox.loaded
      ? `refresh failed, ${updated}`
      : updated;
  // A phone pulls down to refresh. Web and the desk layout show the status as a refresh button.
  const refreshable = Platform.OS === "web" || desk;
  const header = (
    <InboxHeader
      title={scopeTitle(selected)}
      count={page && inbox.complete ? countLine({ open: page.open, inScope, matching: page.matching, query, repos: selected }) : ""}
      status={status}
      busy={inbox.loading}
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
      {!inbox.loaded && inbox.error ? (
        <Notice title="Could not load pull requests" body={describeError(inbox.error)} action="Try again" onAction={() => refresh(false)} />
      ) : !inbox.loaded ? (
        <Skeleton rows={9} />
      ) : inbox.error ? (
        <Notice title="Could not refresh. This list is the saved one." body={describeError(inbox.error)} action="Try again" onAction={() => refresh(false)} />
      ) : null}
      {inbox.loaded && page && page.matching === 0 && !searching && selected.length === 0 && (
        <Notice title="No open pull requests" body="Pull requests you wrote or were asked to review show here." action="Refresh" onAction={() => refresh(false)} />
      )}
      {inbox.loaded && page && page.matching === 0 && !searching && selected.length > 0 && (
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
      {inbox.hasMore && <Button label="Load more" onPress={inbox.loadMore} />}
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

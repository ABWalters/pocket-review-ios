// One pull request: the top row, the four tabs, the floating tools and the sheets.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { continueLabel, topFolderOf } from "../../domain/overview.ts";
import { NO_FILTERS } from "../../domain/files-panel.ts";
import type { PullRequest } from "../../domain/pull-request.ts";
import { pullHref, type PullView } from "../../domain/route.ts";
import { describeError } from "../../github/source.ts";
import { useApp } from "../../state/app.tsx";
import { takeFolder } from "../../state/intent.ts";
import { useLoad, type Loaded as Load } from "../../state/query.ts";
import { scoped } from "../../state/scoped.tsx";
import { navigate } from "../../state/router";
import { Button, IconButton, Notice, Skeleton } from "../../ui/common.tsx";
import { useLayout } from "../../ui/layout.ts";
import { c, gutter } from "../../ui/theme.ts";
import { ArtifactReader } from "./ArtifactReader.tsx";
import { Artifacts } from "./Artifacts.tsx";
import { BottomPill } from "./BottomPill.tsx";
import { ArticleHead, Changes } from "./Changes.tsx";
import { headerProps } from "./FileCard.tsx";
import { Desk, DESK_HEAD, READ_BAR, ReadingBar, type DeskView } from "./Desk.tsx";
import { FileHeader } from "./FileHeader.tsx";
import { Files, FilesSheet } from "./FilesSheet.tsx";
import { Freshness } from "./Freshness.tsx";
import { Notes } from "./Notes.tsx";
import { Overview } from "./Overview.tsx";
import { ViewSheet } from "./SettingsSheets.tsx";
import { TabPager, usePager } from "./TabPager.tsx";
import { TABS, TOP_ROW, TopRow } from "./TopRow.tsx";
import { useArticle } from "./useArticle.ts";
import { useFold } from "./useFold.ts";
import { usePull } from "./usePull.ts";
import { useKeyboardOpen } from "../../platform/keyboard";
import { useReview } from "./useReview.ts";
import { ArrowLeft } from "lucide-react-native";

const hidden = Platform.OS === "web" ? ({ visibility: "hidden" } as object) : { opacity: 0 };

interface Props {
  readonly id: string;
  readonly view: PullView;
  readonly compose: boolean;
  readonly artifact: number | null;
}

export const PullScreen = scoped(Pull);

function Pull(props: Props) {
  const insets = useSafeAreaInsets();
  const pull = usePull(props.id);
  if (pull.data) return <Loaded key={pull.data.id} {...props} pull={pull.data} state={pull} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingHorizontal: gutter }}>
      <IconButton label="Back to pull requests" onPress={() => navigate("#/")} style={{ alignSelf: "flex-start" }}>
        <ArrowLeft size={20} color={c.fg2} />
      </IconButton>
      {pull.error ? (
        <Notice title="Could not load this pull request" body={describeError(pull.error)} action="Try again" onAction={pull.reload} />
      ) : (
        <Skeleton rows={12} />
      )}
    </View>
  );
}

function Loaded({ view, compose, artifact, pull, state }: Props & { pull: PullRequest; state: Load<PullRequest> }) {
  const { reload } = state;
  const app = useApp();
  const insets = useSafeAreaInsets();
  const review = useReview(pull);
  // Artifacts change without a new commit, so they are read again whenever the pull request is
  // newer than they are. Not while the pull request is loading: artifacts read meanwhile would
  // look older than it and be read twice. A saved list still shows.
  const artifacts = useLoad(
    "artifacts",
    `${pull.id}:${pull.headSha}:${app.trusted.join()}`,
    () => app.source.listArtifacts(review.ref, pull.headSha, app.trusted),
    { save: true, fixed: true, enabled: !state.loading },
  );
  useEffect(() => {
    if (!state.loading && (artifacts.loadedAt ?? 0) < (state.loadedAt ?? 0)) artifacts.reload();
  }, [state.loading, state.loadedAt]);
  const [sheet, setSheet] = useState<"files" | "view" | null>(null);
  const [topHidden, setTopHidden] = useState(false);
  // Where each tab was last scrolled to, to tell which way it is going.
  const lastY = useRef<Partial<Record<PullView, number>>>({});
  const keyboard = useKeyboardOpen();
  const { desk } = useLayout();
  // On a wide screen the comments are a panel, so their address leaves the middle as it was.
  const main = useRef<DeskView>("changes");
  if (view !== "notes") main.current = view;
  const shownView: PullView = desk ? main.current : view;
  const inset = insets.top + (desk ? DESK_HEAD + READ_BAR : topHidden ? 0 : TOP_ROW);
  const article = useArticle(review.shown, review.collapsed, inset);
  const fold = useFold(review, article);
  const target = useRef<string | null>(null);

  const index = TABS.findIndex((tab) => tab.view === shownView);
  const pager = usePager(index);
  const changesDrawn = pager.drawn.has(TABS.findIndex((tab) => tab.view === "changes"));
  const jumped = useRef(false);

  useEffect(() => setTopHidden(false), [view]);
  useEffect(() => {
    const folder = takeFolder(pull.id);
    if (folder === null) return;
    review.setFilters({ ...NO_FILTERS, query: folder });
    target.current = review.files.find((file) => topFolderOf(file.path) === folder)?.path ?? null;
  }, []);
  // Changes is first placed at the first unviewed file, while it may still be off screen, and
  // then stays where the reader left it unless a file was asked for.
  useEffect(() => {
    if (!changesDrawn) return;
    if (shownView === "changes") article.schedule();
    const asked = shownView === "changes" ? target.current : null;
    if (!asked && jumped.current) return;
    const path = asked ?? (review.viewedCount > 0 ? review.shown.find((file) => !file.viewed)?.path : undefined);
    const timer = setTimeout(() => {
      jumped.current = true;
      target.current = null;
      if (path) void article.toFile(path, asked !== null);
    }, 150);
    return () => clearTimeout(timer);
  }, [shownView, changesDrawn]);
  useEffect(() => article.schedule(), [review.filters, review.files.map((file) => review.collapsed(file.path)).join()]);

  // Crossing the breakpoint draws the tabs anew, at the top: go back to the file being read.
  const wasDesk = useRef(desk);
  useEffect(() => {
    if (wasDesk.current === desk) return;
    wasDesk.current = desk;
    const { path } = article.position;
    const read = article.offset.current > 0;
    article.offset.current = 0;
    if (!read || !path) return;
    const timer = setTimeout(() => void article.toFile(path, false), 300);
    return () => clearTimeout(timer);
  }, [desk]);

  const reading = shownView === "artifacts" && view === "artifacts" && artifact !== null;

  const openFile = (path: string) => {
    // A filter that hides the file would leave nothing to scroll to.
    if (!review.shown.some((file) => file.path === path)) review.setFilters(NO_FILTERS);
    review.fold(path, false);
    setSheet(null);
    if (shownView === "changes") void article.toFile(path);
    else {
      target.current = path;
      navigate(pullHref(pull.id, "changes"));
    }
  };
  const pinned = shownView === "changes" && article.position.pinned ? headerProps(review, article.position.pinned) : null;

  const tabPage = (at: number) => {
    const tab = TABS[at]!.view;
    const current = tab === shownView;
    return (
      <ScrollView
        ref={tab === "changes" ? article.scroll : undefined}
        testID={current ? "pull-scroll" : undefined}
        scrollEventThrottle={50}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        onScroll={(event) => {
          if (tab === "changes") article.onScroll(event);
          if (!current) return;
          const y = event.nativeEvent.contentOffset.y;
          const last = lastY.current[tab] ?? 0;
          if (y <= TOP_ROW) setTopHidden(false);
          else if (y > last + 6) setTopHidden(true);
          else if (y < last - 6) setTopHidden(false);
          lastY.current[tab] = y;
        }}
        onContentSizeChange={tab === "changes" ? article.schedule : undefined}
        // On web the browser keeps vertical panning and leaves sideways swipes to the tabs.
        style={Platform.OS === "web" ? ({ touchAction: "pan-y" } as object) : undefined}
        contentContainerStyle={[{ width: "100%", maxWidth: 680, alignSelf: "center", paddingTop: insets.top + TOP_ROW + 8, paddingHorizontal: tab === "changes" ? 12 : gutter, paddingBottom: insets.bottom + 110, gap: 16 }, desk && { paddingTop: tab === "changes" ? 12 : gutter, paddingBottom: 40 }, desk && tab === "changes" && { maxWidth: "100%" }]}
      >
        <Freshness loading={state.loading} error={state.error} />
        {tab !== "overview" && !desk && <ArticleHead review={review} />}
        {tab === "overview" && (
          <Overview
            review={review}
            columns={desk ? 1 : undefined}
            onRead={desk ? () => navigate(pullHref(pull.id, "changes")) : undefined}
            onFolder={(folder) => {
              review.setFilters({ ...NO_FILTERS, query: folder });
              target.current = review.files.find((file) => topFolderOf(file.path) === folder)?.path ?? null;
              navigate(pullHref(pull.id, "changes"));
            }}
          />
        )}
        {tab === "overview" && <Button label="Reload pull request" kind="plain" onPress={reload} />}
        {tab === "changes" && <Changes review={review} article={article} />}
        {tab === "artifacts" && <Artifacts pullId={pull.id} pullUrl={pull.url} list={artifacts} />}
        {tab === "notes" && (
          <Notes review={review} composing={current && compose} onOpen={(note) => openFile(note.path)} />
        )}
      </ScrollView>
    );
  };

  const sheets = sheet === "view" && <ViewSheet onClose={() => setSheet(null)} />;
  const artifactCount = artifacts.data?.artifacts.length ?? 0;
  if (desk) {
    return (
      <>
        <Desk
          review={review}
          view={view}
          shown={main.current}
          artifacts={artifactCount}
          onSettings={() => setSheet("view")}
          files={
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 12 }}>
              <Files panel review={review} fold={fold} current={article.position.path} onOpen={openFile} />
            </ScrollView>
          }
          comments={<Notes panel review={review} composing={compose && view === "notes"} onOpen={(note) => openFile(note.path)} />}
        >
          {shownView === "changes" && <ReadingBar review={review} article={article} fold={fold} />}
          <View aria-hidden={reading} pointerEvents={reading ? "none" : "auto"} style={[{ flex: 1 }, reading && hidden]}>
            <TabPager pager={pager} count={TABS.length - 1} enabled={false} covered={reading} onDrag={() => {}} onSwipe={() => {}}>
              {tabPage}
            </TabPager>
          </View>
          {reading && (
            <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.bg }}>
              <ArtifactReader embedded review={review} number={artifact} />
            </View>
          )}
        </Desk>
        {sheets}
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* The tabs stay mounted under the artifact reader, so coming back finds them as left. */}
      <View
        aria-hidden={reading}
        pointerEvents={reading ? "none" : "auto"}
        style={[{ flex: 1 }, reading && hidden]}
      >
        <TabPager
          pager={pager}
          count={TABS.length}
          enabled={!reading && !keyboard && sheet === null}
          covered={reading}
          onDrag={() => setTopHidden(false)}
          onSwipe={(at) => navigate(pullHref(pull.id, TABS[at]!.view))}
        >
          {tabPage}
        </TabPager>

        <View style={{ position: "absolute", top: 0, left: 0, right: 0 }} pointerEvents="box-none">
          <View style={{ height: insets.top, backgroundColor: c.bg }} />
          {!topHidden && (
            <View style={{ backgroundColor: c.bg }}>
              <TopRow
                id={pull.id}
                view={view}
                at={pager.pill}
                counts={{ changes: pull.files.length, artifacts: artifactCount, notes: review.drafts.length }}
                onSettings={() => setSheet("view")}
              />
            </View>
          )}
          {pinned && (
            <View testID="pinned-header" style={{ width: "100%", maxWidth: 656, alignSelf: "center", paddingHorizontal: 12 }}>
              <View style={{ borderWidth: 1, borderColor: c.line }}>
                <FileHeader {...pinned} onToggle={() => { pinned.onToggle(); void article.toFile(pinned.file.path); }} />
              </View>
            </View>
          )}
        </View>

        {view === "overview" && (
          <View style={{ position: "absolute", left: gutter, right: gutter, bottom: insets.bottom + 12, alignItems: "center" }}>
            <Button
              label={`${continueLabel(review.viewedCount)}${review.viewedCount ? ` ${review.viewedCount}/${review.files.length}` : ""}`}
              kind="primary"
              onPress={() => navigate(pullHref(pull.id, "changes"))}
              style={{ width: "100%", maxWidth: 640, borderRadius: 24, minHeight: 48 }}
            />
          </View>
        )}
        {(view === "changes" || view === "artifacts") && !keyboard && (
          <BottomPill
            review={review}
            reading={view === "changes"}
            hunk={{ current: article.position.hunk, count: article.position.hunks }}
            onStep={(direction) => void article.step(direction)}
            onFiles={() => setSheet("files")}
            fold={fold}
          />
        )}
        {sheet === "files" && (
          <FilesSheet review={review} fold={fold} current={article.position.path} onOpen={openFile} onClose={() => { Keyboard.dismiss(); setSheet(null); }} />
        )}
        {sheets}
      </View>
      {reading && (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.bg }}>
          <ArtifactReader review={review} number={artifact} />
        </View>
      )}
    </View>
  );
}

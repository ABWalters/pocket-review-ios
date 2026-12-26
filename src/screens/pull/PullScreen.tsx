// One pull request: the tabs or the desk header, the page, the side panel and the floating tools.
// Every shape renders the same frame (PullFrame), so turning the device or resizing the window
// restyles it and keeps the page, its scroll, unsent comments and any recording.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Keyboard, Platform, Pressable, ScrollView, View } from "react-native";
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
import { Button, Eyebrow, IconButton, Notice, Skeleton } from "../../ui/common.tsx";
import { panelPlan, type Side } from "../../ui/layout.ts";
import { useLayout } from "../../ui/useLayout.ts";
import { c, gutter } from "../../ui/theme.ts";
import { useShortcuts } from "../../platform/shortcuts";
import { voiceHeld } from "../../ui/voiceLock.ts";
import { ArtifactReader } from "./ArtifactReader.tsx";
import { Artifacts } from "./Artifacts.tsx";
import { BottomPill } from "./BottomPill.tsx";
import { ArticleHead, Changes } from "./Changes.tsx";
import { headerProps } from "./FileCard.tsx";
import { DeskHeader, DESK_HEAD, PanelSwitch, READ_BAR, ReadingBar, type DeskView } from "./Desk.tsx";
import { FileHeader } from "./FileHeader.tsx";
import { Files, FilesSheet } from "./FilesSheet.tsx";
import { Freshness } from "./Freshness.tsx";
import { Notes } from "./Notes.tsx";
import { Overview } from "./Overview.tsx";
import { PullFrame } from "./PullFrame.tsx";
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
  const layout = useLayout();
  const { phone, overlay, desk, wide, short } = layout;

  // The comments are a page on a phone and a panel everywhere else. Under a panel the diff keeps
  // the address it had, so opening the comments never moves the reader off the code.
  const main = useRef<DeskView>("changes");
  if (view !== "notes") main.current = view;
  const shownView: PullView = phone ? view : main.current;

  // The panel's state. A phone's comments are the notes address itself, so `open` is only for the rest.
  const [side, setSide] = useState<Side>(view === "notes" ? "comments" : "files");
  const [open, setOpen] = useState(desk);
  const leaveNotes = () => {
    if (view === "notes") navigate(pullHref(pull.id, main.current));
  };
  // A desk starts with its panel open, and a slide-over with it closed. Crossing between the two
  // sets that default again, but the comments' own address keeps them open either way. It is set
  // during render, so the default is in place before the next tap or key press.
  const [seenDesk, setSeenDesk] = useState(desk);
  if (seenDesk !== desk) {
    setSeenDesk(desk);
    setOpen(desk || view === "notes");
  }
  useEffect(() => {
    if (view === "notes") {
      setSide("comments");
      setOpen(true);
    } else if (overlay) {
      setOpen(false);
    }
  }, [view]);
  const showOpen = phone ? view === "notes" : open;
  const plan = panelPlan(layout, showOpen, side);
  const panel = {
    open: showOpen,
    show: (next: Side) => {
      setSide(next);
      setOpen(true);
    },
    close: () => {
      setOpen(false);
      leaveNotes();
    },
    toggle: () => (showOpen ? panel.close() : panel.show(side)),
  };
  // On a phone the comments are a page of their own, and the files a sheet.
  const toggleSide = (next: Side) => {
    if (phone) {
      if (next === "files") setSheet(sheet === "files" ? null : "files");
      else if (view === "notes") leaveNotes();
      else navigate(pullHref(pull.id, "notes"));
      return;
    }
    if (showOpen && side === next) panel.close();
    else panel.show(next);
  };
  const pick = (next: Side) => {
    panel.show(next);
    // Files leave the comments' address behind.
    if (next === "files") leaveNotes();
  };

  const inset = phone ? insets.top + (topHidden ? 0 : TOP_ROW) : insets.top + DESK_HEAD + (wide ? READ_BAR : 0);
  // A phone has the tab row over the page; every other shape has the header above it, in flow.
  const coverTop = phone ? insets.top + (topHidden ? 0 : TOP_ROW) : 0;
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

  useShortcuts((action) => {
    if (action === "next-hunk" && shownView === "changes") void article.step(1);
    else if (action === "previous-hunk" && shownView === "changes") void article.step(-1);
    else if (action === "files") toggleSide("files");
    else if (action === "comments") toggleSide("comments");
    else if (action === "close") {
      if (sheet !== null) setSheet(null);
      else if (phone) leaveNotes();
      else if (showOpen) panel.close();
    }
  });

  const reading = shownView === "artifacts" && view === "artifacts" && artifact !== null;

  const openFile = (path: string) => {
    // A recording's comment stays where it is until it is stopped or discarded.
    if (voiceHeld()) return;
    // A filter that hides the file would leave nothing to scroll to.
    if (!review.shown.some((file) => file.path === path)) review.setFilters(NO_FILTERS);
    review.fold(path, false);
    setSheet(null);
    if (overlay) {
      setOpen(false);
      leaveNotes();
    }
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
        contentContainerStyle={[{ width: "100%", maxWidth: 680, alignSelf: "center", paddingTop: insets.top + TOP_ROW + 8, paddingHorizontal: tab === "changes" ? 12 : gutter, paddingBottom: insets.bottom + 110, gap: 16 }, !phone && { paddingTop: tab === "changes" ? 12 : gutter, paddingBottom: wide ? 40 : 96 }, !phone && tab === "changes" && { maxWidth: "100%" }]}
      >
        {/* The comments are drawn over this page, not in it. */}
        {tab !== "notes" && <Freshness loading={state.loading} error={state.error} />}
        {tab !== "overview" && tab !== "notes" && phone && <ArticleHead review={review} />}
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
      </ScrollView>
    );
  };

  const artifactCount = artifacts.data?.artifacts.length ?? 0;
  const switcher = !phone && !wide ? <PanelSwitch side={side} files={pull.files.length} comments={review.drafts.length} onPick={pick} /> : null;
  const sheets = sheet === "view" && <ViewSheet onClose={() => setSheet(null)} />;

  // The tabs sit in the frame, and the frame sits in the tabs, so a swipe anywhere turns them.
  // A recording stops when its comment's screen is hidden: the page is hidden on a phone's
  // comments, and the comments are hidden when a desk shows the files.
  const live = {
    page: !phone || view === "changes",
    comments: phone ? view === "notes" : wide || (showOpen && side === "comments"),
  };
  const frame = (tabs: ReactNode) => (
    <PullFrame
      live={live}
      plan={plan}
      coverTop={coverTop}
      edge={desk ? { left: insets.left, right: insets.right, bottom: insets.bottom } : { left: 0, right: 0, bottom: 0 }}
      top={
        !phone ? (
          <DeskHeader
            review={review}
            shown={main.current}
            artifacts={artifactCount}
            onSettings={() => setSheet("view")}
            panel={{ open: showOpen, toggle: panel.toggle }}
            hideable={!wide}
          />
        ) : null
      }
      files={
        <>
          {switcher}
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 12 }}>
            <Files panel review={review} fold={fold} current={article.position.path} onOpen={openFile} />
          </ScrollView>
        </>
      }
      page={
        <>
          {wide && shownView === "changes" && <ReadingBar review={review} article={article} fold={fold} />}
          <View aria-hidden={reading} pointerEvents={reading ? "none" : "auto"} style={[{ flex: 1 }, reading && hidden]}>
            {tabs}
          </View>
          {plan.scrim && (
            <Pressable accessibilityLabel="Close side panel" onPress={panel.close} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.18)" }} />
          )}
          {/* The artifact reader stays inside the page on a desk, beside the panels. */}
          {reading && !phone && (
            <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.bg }}>
              <ArtifactReader embedded review={review} number={artifact} />
            </View>
          )}
        </>
      }
      comments={
        <>
          {switcher}
          {wide && (
            <View style={{ height: READ_BAR, justifyContent: "center", paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <Eyebrow>Comments {review.drafts.length}</Eyebrow>
            </View>
          )}
          <Notes
            review={review}
            composing={compose && view === "notes"}
            phone={phone}
            onOpen={(note) => openFile(note.path)}
            header={
              phone ? (
                <>
                  <ArticleHead review={review} />
                  <Freshness loading={state.loading} error={state.error} />
                </>
              ) : null
            }
          />
        </>
      }
      chrome={
        <>
          {phone && (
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
              {pinned && !short && (
                <View testID="pinned-header" style={{ width: "100%", maxWidth: 656, alignSelf: "center", paddingHorizontal: 12 }}>
                  <View style={{ borderWidth: 1, borderColor: c.line }}>
                    <FileHeader {...pinned} onToggle={() => { pinned.onToggle(); void article.toFile(pinned.file.path); }} />
                  </View>
                </View>
              )}
            </View>
          )}
          {!desk && view === "overview" && (
            <View style={{ position: "absolute", left: gutter, right: gutter, bottom: insets.bottom + 12, alignItems: "center" }}>
              <Button
                label={`${continueLabel(review.viewedCount)}${review.viewedCount ? ` ${review.viewedCount}/${review.files.length}` : ""}`}
                kind="primary"
                onPress={() => navigate(pullHref(pull.id, "changes"))}
                style={{ width: "100%", maxWidth: 640, borderRadius: 24, minHeight: 48 }}
              />
            </View>
          )}
          {(shownView === "changes" || shownView === "artifacts") && !wide && !keyboard && !plan.scrim && (
            <BottomPill
              review={review}
              reading={shownView === "changes"}
              hunk={{ current: article.position.hunk, count: article.position.hunks }}
              onStep={(direction) => void article.step(direction)}
              onFiles={() => toggleSide("files")}
              onComments={phone ? undefined : () => toggleSide("comments")}
              fold={fold}
            />
          )}
        </>
      }
      floats={
        <>
          {sheet === "files" && phone && (
            <FilesSheet review={review} fold={fold} current={article.position.path} onOpen={openFile} onClose={() => { Keyboard.dismiss(); setSheet(null); }} />
          )}
          {reading && phone && (
            <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.bg }}>
              <ArtifactReader review={review} number={artifact} />
            </View>
          )}
          {sheets}
        </>
      }
    />
  );

  return (
    <TabPager
      pager={pager}
      count={TABS.length}
      // A phone's comments are a tab, so they swipe too; a panel laid over the page does not.
      enabled={!desk && !reading && !keyboard && sheet === null && (phone || !showOpen)}
      covered={reading}
      onDrag={() => setTopHidden(false)}
      onSwipe={(at) => navigate(pullHref(pull.id, TABS[at]!.view))}
      frame={frame}
    >
      {tabPage}
    </TabPager>
  );
}

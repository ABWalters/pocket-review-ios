// One pull request: the top row, the four tabs, the floating tools and the sheets.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Keyboard, ScrollView, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { continueLabel, topFolderOf } from "../../domain/overview.ts";
import { NO_FILTERS } from "../../domain/files-panel.ts";
import { parsePullRequestId, type PullRequest } from "../../domain/pull-request.ts";
import { pullHref, type PullView } from "../../domain/route.ts";
import { describeError } from "../../github/source.ts";
import { useApp } from "../../state/app.tsx";
import { useResource } from "../../state/resource.ts";
import { navigate } from "../../state/router";
import { Button, IconButton, Notice, Skeleton } from "../../ui/common.tsx";
import { c, gutter } from "../../ui/theme.ts";
import { ArtifactReader } from "./ArtifactReader.tsx";
import { Artifacts } from "./Artifacts.tsx";
import { BottomPill } from "./BottomPill.tsx";
import { ArticleHead, Changes } from "./Changes.tsx";
import { headerProps } from "./FileCard.tsx";
import { FileHeader } from "./FileHeader.tsx";
import { FilesSheet } from "./FilesSheet.tsx";
import { Notes } from "./Notes.tsx";
import { Overview } from "./Overview.tsx";
import { FiltersSheet, ViewSheet } from "./SettingsSheets.tsx";
import { TOP_ROW, TopRow } from "./TopRow.tsx";
import { useArticle } from "./useArticle.ts";
import { useKeyboardOpen } from "../../platform/keyboard";
import { useReview } from "./useReview.ts";
import { ArrowLeft } from "lucide-react-native";

interface Props {
  readonly id: string;
  readonly view: PullView;
  readonly compose: boolean;
  readonly artifact: number | null;
}

export function PullScreen(props: Props) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const ref = parsePullRequestId(props.id);
  const pull = useResource(app.source, `pull:${props.id}`, () =>
    ref ? app.source.getPull(ref) : Promise.reject(new Error("Bad address")),
  );
  if (pull.data) return <Loaded key={pull.data.id} {...props} pull={pull.data} reload={pull.reload} />;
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

function Loaded({ view, compose, artifact, pull, reload }: Props & { pull: PullRequest; reload: () => void }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const review = useReview(pull);
  const artifacts = useResource(app.source, `artifacts:${pull.id}:${pull.headSha}:${app.trusted.join()}`, () =>
    app.source.listArtifacts(review.ref, pull.headSha, app.trusted),
  );
  const [sheet, setSheet] = useState<"files" | "filters" | "view" | null>(null);
  const [topHidden, setTopHidden] = useState(false);
  const lastY = useRef(0);
  const keyboard = useKeyboardOpen();
  const inset = insets.top + (topHidden ? 0 : TOP_ROW);
  const article = useArticle(review.shown, review.collapsed, inset);
  const target = useRef<string | null>(null);

  // A new tab's content fades in. The scroll view stays mounted, so nothing else changes.
  const opacity = useSharedValue(1);
  const faded = useRef(view);
  useLayoutEffect(() => {
    if (faded.current === view) return;
    faded.current = view;
    opacity.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 180 }));
  }, [view]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  // Each tab starts at the top; Changes starts at the first unviewed file, or the one asked for.
  useEffect(() => {
    setTopHidden(false);
    article.scroll.current?.scrollTo({ y: 0, animated: false });
    if (view !== "changes") return;
    const path = target.current ?? (review.viewedCount > 0 ? review.shown.find((file) => !file.viewed)?.path : undefined);
    target.current = null;
    const timer = setTimeout(() => (path ? void article.toFile(path) : article.schedule()), 150);
    return () => clearTimeout(timer);
  }, [view]);
  useEffect(() => article.schedule(), [review.filters, review.files.map((file) => review.collapsed(file.path)).join()]);

  if (view === "artifacts" && artifact !== null) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ArtifactReader review={review} number={artifact} />
      </View>
    );
  }

  const openFile = (path: string) => {
    // A filter that hides the file would leave nothing to scroll to.
    if (!review.shown.some((file) => file.path === path)) review.setFilters(NO_FILTERS);
    review.fold(path, false);
    setSheet(null);
    if (view === "changes") void article.toFile(path);
    else {
      target.current = path;
      navigate(pullHref(pull.id, "changes"));
    }
  };
  const pinned = view === "changes" && article.position.pinned ? headerProps(review, article.position.pinned) : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Animated.View style={[{ flex: 1 }, fade]}>
        <ScrollView
          ref={article.scroll}
          testID="pull-scroll"
          scrollEventThrottle={50}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          onScroll={(event) => {
            article.onScroll(event);
            const y = event.nativeEvent.contentOffset.y;
            if (y <= TOP_ROW) setTopHidden(false);
            else if (y > lastY.current + 6) setTopHidden(true);
            else if (y < lastY.current - 6) setTopHidden(false);
            lastY.current = y;
          }}
          onContentSizeChange={article.schedule}
          contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", paddingTop: insets.top + TOP_ROW + 8, paddingHorizontal: view === "changes" ? 12 : gutter, paddingBottom: insets.bottom + 110, gap: 16 }}
        >
          {view !== "overview" && <ArticleHead review={review} />}
          {view === "overview" && (
            <Overview
              review={review}
              onFolder={(folder) => {
                review.setFilters({ ...NO_FILTERS, query: folder });
                target.current = review.files.find((file) => topFolderOf(file.path) === folder)?.path ?? null;
                navigate(pullHref(pull.id, "changes"));
              }}
            />
          )}
          {view === "overview" && <Button label="Reload pull request" kind="plain" onPress={reload} />}
          {view === "changes" && <Changes review={review} article={article} />}
          {view === "artifacts" && <Artifacts pullId={pull.id} pullUrl={pull.url} list={artifacts} />}
          {view === "notes" && (
            <Notes review={review} composing={compose} onOpen={(note) => openFile(note.path)} />
          )}
        </ScrollView>
      </Animated.View>

      <View style={{ position: "absolute", top: 0, left: 0, right: 0 }} pointerEvents="box-none">
        <View style={{ height: insets.top, backgroundColor: c.bg }} />
        {!topHidden && (
          <View style={{ backgroundColor: c.bg }}>
            <TopRow
              id={pull.id}
              view={view}
              counts={{ changes: pull.files.length, artifacts: artifacts.data?.artifacts.length ?? 0, notes: review.drafts.length }}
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
          onFilters={() => setSheet("filters")}
        />
      )}
      {sheet === "files" && (
        <FilesSheet review={review} current={article.position.path} onOpen={openFile} onClose={() => setSheet(null)} />
      )}
      {sheet === "filters" && <FiltersSheet review={review} onClose={() => { Keyboard.dismiss(); setSheet(null); }} />}
      {sheet === "view" && <ViewSheet onClose={() => setSheet(null)} />}
    </View>
  );
}

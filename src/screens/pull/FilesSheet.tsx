// The files of a pull request: progress, filters, the fold commands, and the list or tree of the
// filtered files, one tap to any of them. A sheet on the phone, a side panel on wide screens.
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Check, ChevronDown, ChevronRight } from "lucide-react-native";
import { CHIPS, filterSummary, groupFiles, isFiltered, NO_FILTERS, orderFiles, statusLetter, type Chip, type PanelFile } from "../../domain/files-panel.ts";
import { isGenerated } from "../../domain/reading-order.ts";
import { allFiles, fileTree, type TreeNode } from "../../domain/tree.ts";
import { folderPaths } from "../../domain/tree-depth.ts";
import { Button, CheckMark, Eyebrow, Notice, SearchField, Segmented, type } from "../../ui/common.tsx";
import { Sheet } from "../../ui/Sheet.tsx";
import { c } from "../../ui/theme.ts";
import type { Fold } from "./useFold.ts";
import type { Review } from "./useReview.ts";

interface Props {
  review: Review;
  fold: Fold;
  current: string;
  onOpen: (path: string) => void;
}

export function FilesSheet({ onClose, ...props }: Props & { onClose: () => void }) {
  return (
    <Sheet title="Files" onClose={onClose}>
      <Files {...props} />
    </Sheet>
  );
}

// `panel` keeps the filter, fold and sort controls behind one button, so the list is in view, and
// wraps the chips instead of scrolling them sideways.
export function Files({ review, fold, current, onOpen, panel }: Props & { panel?: boolean }) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const { files, shown, viewedCount, order, shape, filters, setFilters } = review;
  const { counts } = fold;
  const [more, setMore] = useState(false);
  const controls = !panel || more;
  const chip = (id: Chip) =>
    setFilters({
      ...filters,
      chips: filters.chips.includes(id) ? filters.chips.filter((item) => item !== id) : [...filters.chips, id],
    });
  const list = orderFiles(shown, order);
  const toggle = (path: string) => {
    const next = new Set(closed);
    if (!next.delete(path)) next.add(path);
    setClosed(next);
  };
  const row = (file: PanelFile, depth = 0) => (
    <FileRow key={file.path} file={file} depth={depth} current={file.path === current} onOpen={onOpen} onViewed={() => review.setViewed(file.path, !file.viewed)} />
  );
  const branch = (node: TreeNode<PanelFile>, depth: number): React.ReactNode[] => [
    ...node.folders.map((folder) => {
      const inside = allFiles(folder);
      const open = !closed.has(folder.path);
      const Chevron = open ? ChevronDown : ChevronRight;
      return (
        <View key={folder.path}>
          <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => toggle(folder.path)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: depth * 16 }}>
            <Chevron size={14} color={c.faint} />
            <Text style={[type.uiMedium, { flex: 1 }]}>{folder.name}</Text>
            <Text style={type.meta}>{inside.filter((file) => file.viewed).length}/{inside.length}</Text>
            <Text style={type.meta}>
              +{inside.reduce((sum, file) => sum + file.additions, 0)} −{inside.reduce((sum, file) => sum + file.deletions, 0)}
            </Text>
          </Pressable>
          {open && branch(folder, depth + 1)}
        </View>
      );
    }),
    ...node.files.map((file) => row(file, depth)),
  ];
  const chips = CHIPS.map(({ id, label }) => {
          const on = filters.chips.includes(id);
          return (
            <Pressable key={id} accessibilityRole="button" aria-pressed={on} onPress={() => chip(id)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: on ? c.fg : c.line, backgroundColor: on ? c.fg : c.bg }}>
              {on && <Check size={13} color={c.btnText} />}
              <Text style={[type.uiMedium, on && { color: c.btnText }]}>{label}</Text>
            </Pressable>
          );
        });
  return (
    <>
      <View style={{ gap: 6 }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.fg, width: `${files.length ? (viewedCount / files.length) * 100 : 0}%` }} />
        </View>
        <Text style={type.meta}>
          {viewedCount}/{files.length} viewed · {shown.length === files.length ? `${files.length} files` : `${shown.length} of ${files.length} files`}
        </Text>
      </View>
      <SearchField placeholder="Filter by path" value={filters.query} onChangeText={(query) => setFilters({ ...filters, query })} />
      {panel && (
        <Button kind="plain" label={more ? "Hide filters and sort" : "Filters and sort"} onPress={() => setMore(!more)} style={{ alignSelf: "flex-start" }} />
      )}
      {!controls && isFiltered(filters) && <Button label="Clear filters" kind="plain" onPress={() => setFilters(NO_FILTERS)} style={{ alignSelf: "flex-start" }} />}
      {controls && (
        <>
      {panel ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{chips}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {chips}
        </ScrollView>
      )}
      {isFiltered(filters) && <Button label="Clear filters" kind="plain" onPress={() => setFilters(NO_FILTERS)} style={{ alignSelf: "flex-start" }} />}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: c.line2 }}>
        <Button kind="plain" label="Collapse all" disabled={counts.open === 0} onPress={() => fold.run("collapse-all")} />
        <Button kind="plain" label="Collapse viewed" disabled={counts.viewedOpen === 0} onPress={() => fold.run("collapse-viewed")} />
        <Button kind="plain" label="Expand all" disabled={counts.closed === 0} onPress={() => fold.run("expand-all")} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Segmented label="Shape" value={shape} onChange={review.setShape} options={[{ value: "list", label: "List" }, { value: "tree", label: "Tree" }]} />
        <Segmented label="Sort" value={order} onChange={review.setOrder} options={[{ value: "reading", label: "Reading" }, { value: "changed", label: "Most changed" }]} />
        {shape === "tree" && (
          <>
            <Button label="Collapse folders" onPress={() => setClosed(new Set(folderPaths(files.map((file) => file.path))))} />
            <Button label="Expand folders" onPress={() => setClosed(new Set())} />
          </>
        )}
      </View>
        </>
      )}
      {list.length === 0 ? (
        <Notice title="No files match" body={`Nothing passes “${filterSummary(review.filters)}”. Remove a filter to see more.`} action="Clear filters" onAction={() => review.setFilters(NO_FILTERS)} />
      ) : shape === "tree" ? (
        <View>{branch(fileTree(list), 0)}</View>
      ) : order === "reading" ? (
        groupFiles(list).map((group) => (
          <View key={group.kind}>
            <Eyebrow>{group.label}</Eyebrow>
            {group.files.map((file) => row(file))}
          </View>
        ))
      ) : (
        <View>{list.map((file) => row(file))}</View>
      )}
    </>
  );
}

function FileRow({
  file,
  depth,
  current,
  onOpen,
  onViewed,
}: {
  file: PanelFile;
  depth: number;
  current: boolean;
  onOpen: (path: string) => void;
  onViewed: () => void;
}) {
  const slash = file.path.lastIndexOf("/");
  const letter = statusLetter(file.status);
  return (
    <View style={{ minHeight: 52, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: c.line2, borderLeftWidth: 3, borderLeftColor: current ? c.fg : "transparent", paddingLeft: depth * 16 }}>
      <Pressable role="checkbox" aria-checked={file.viewed} accessibilityLabel={`Viewed ${file.path}`} onPress={onViewed} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
        <CheckMark on={file.viewed} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${file.path}`} onPress={() => onOpen(file.path)} style={{ flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ width: 18, height: 18, borderWidth: 1, borderColor: c.line, borderRadius: 4, alignItems: "center", justifyContent: "center" }}>
          <Text style={[type.meta, { fontSize: 10 }]}>{letter}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[type.uiMedium, file.viewed && { color: c.muted }, letter === "D" && { textDecorationLine: "line-through" }]}>
            {file.path.slice(slash + 1)}
          </Text>
          {depth === 0 && slash > 0 && <Text numberOfLines={1} style={[type.meta, { color: c.faint }]}>{file.path.slice(0, slash)}</Text>}
        </View>
        {file.notes > 0 && <Text style={type.meta}>{file.notes} ✎</Text>}
        <Text style={type.meta}>{isGenerated(file.path) ? "gen" : `+${file.additions} −${file.deletions}`}</Text>
      </Pressable>
    </View>
  );
}

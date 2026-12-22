// The Files sheet: progress, the list or tree of the filtered files, one tap to any of them.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { filterSummary, groupFiles, NO_FILTERS, orderFiles, statusLetter, type PanelFile } from "../../domain/files-panel.ts";
import { isGenerated } from "../../domain/reading-order.ts";
import { allFiles, fileTree, type TreeNode } from "../../domain/tree.ts";
import { folderPaths } from "../../domain/tree-depth.ts";
import { Button, CheckMark, Eyebrow, Notice, Segmented, type } from "../../ui/common.tsx";
import { Sheet } from "../../ui/Sheet.tsx";
import { c } from "../../ui/theme.ts";
import type { Review } from "./useReview.ts";

export function FilesSheet({
  review,
  current,
  onOpen,
  onClose,
}: {
  review: Review;
  current: string;
  onOpen: (path: string) => void;
  onClose: () => void;
}) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const { files, shown, viewedCount, order, shape } = review;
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
  return (
    <Sheet title="Files" onClose={onClose}>
      <View style={{ gap: 6 }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.fg, width: `${files.length ? (viewedCount / files.length) * 100 : 0}%` }} />
        </View>
        <Text style={type.meta}>
          {viewedCount}/{files.length} viewed · {shown.length === files.length ? `${files.length} files` : `${shown.length} of ${files.length} files`}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Segmented label="Shape" value={shape} onChange={review.setShape} options={[{ value: "list", label: "List" }, { value: "tree", label: "Tree" }]} />
        {shape === "tree" ? (
          <>
            <Button label="Collapse folders" onPress={() => setClosed(new Set(folderPaths(files.map((file) => file.path))))} />
            <Button label="Expand folders" onPress={() => setClosed(new Set())} />
          </>
        ) : (
          <>
            <Button label="Collapse all" onPress={() => review.foldAll("collapse-all")} />
            <Button label="Expand all" onPress={() => review.foldAll("expand-all")} />
          </>
        )}
      </View>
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
    </Sheet>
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

// The article: title block, bulk collapse, the filter banner, then the files in reading order.
import { Text, View } from "react-native";
import { Check, ChevronsDownUp, ChevronsUpDown } from "lucide-react-native";
import { filterSummary, hiddenLabel, isFiltered, NO_FILTERS } from "../../domain/files-panel.ts";
import { timeAgo } from "../../domain/time.ts";
import { Button, Eyebrow, Notice, type } from "../../ui/common.tsx";
import { c } from "../../ui/theme.ts";
import { FileCard } from "./FileCard.tsx";
import type { useArticle } from "./useArticle.ts";
import type { Review } from "./useReview.ts";

export function ArticleHead({ review }: { review: Review }) {
  const { pull } = review;
  return (
    <View style={{ gap: 6 }}>
      <Eyebrow>
        #{pull.number} · {pull.author} · {timeAgo(pull.updatedAt)}
      </Eyebrow>
      <Text role="heading" style={type.title}>{pull.title}</Text>
      <Text style={[type.meta, { color: c.fg2 }]}>
        {pull.headRef} → {pull.baseRef}
      </Text>
    </View>
  );
}

export function Changes({ review, article }: { review: Review; article: ReturnType<typeof useArticle> }) {
  const { files, shown, filters } = review;
  const paths = new Set(shown.map((file) => file.path));
  const hidden = files.filter((file) => !paths.has(file.path));
  const clear = () => review.setFilters(NO_FILTERS);
  return (
    <View style={{ gap: 12 }}>
      <Text style={type.small}>
        {review.viewedCount} of {files.length} viewed · head {review.pull.headSha.slice(0, 7)}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button style={{ paddingHorizontal: 8 }} label="Collapse all" icon={<ChevronsDownUp size={14} color={c.fg2} />} onPress={() => review.foldAll("collapse-all")} />
        <Button style={{ paddingHorizontal: 8 }} label="Expand all" icon={<ChevronsUpDown size={14} color={c.fg2} />} onPress={() => review.foldAll("expand-all")} />
        <Button style={{ paddingHorizontal: 8 }} label="Collapse viewed" icon={<Check size={14} color={c.fg2} />} onPress={() => review.foldAll("collapse-viewed")} />
      </View>
      {isFiltered(filters) && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[type.small, { flex: 1 }]}>
            {shown.length} of {files.length} files · {filterSummary(filters)}
          </Text>
          <Button label="Clear" kind="plain" onPress={clear} />
        </View>
      )}
      {shown.length === 0 && (
        <Notice
          title={files.length === 0 ? "No files changed" : "No files match"}
          body={files.length === 0 ? undefined : `Nothing passes “${filterSummary(filters)}”. Remove a filter to see more.`}
          action={files.length === 0 ? undefined : "Clear filters"}
          onAction={clear}
        />
      )}
      {shown.map((file) => (
        <FileCard
          key={file.path}
          review={review}
          path={file.path}
          mounted={article.mounted.has(file.path)}
          onCard={article.onCard}
          onHunk={article.onHunk}
        />
      ))}
      {hidden.length > 0 && (
        <Text style={[type.small, { textAlign: "center", color: c.faint }]}>{hiddenLabel(hidden)}</Text>
      )}
    </View>
  );
}

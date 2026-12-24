// The new text of a Markdown file, block by block. Changed blocks carry a bar. Notes are written
// on the diff, so tapping a block offers to select its lines there.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { commentLabel, commentRange, isChangedBlock, markdownDocument, type LineRange } from "../../domain/markdown.ts";
import { addedLineNumbers, shownLineNumbers } from "../../domain/patch-lines.ts";
import type { PullRequestRef } from "../../domain/pull-request.ts";
import { describeError } from "../../github/source.ts";
import { useApp } from "../../state/app.tsx";
import { useLoad } from "../../state/query.ts";
import { Button, Notice, Skeleton, type } from "../../ui/common.tsx";
import { Markdown } from "../../ui/Markdown.tsx";
import { c } from "../../ui/theme.ts";

export function MarkdownPreview({
  pullRef,
  headSha,
  path,
  patch,
  onComment,
}: {
  pullRef: PullRequestRef;
  headSha: string;
  path: string;
  patch: string | null;
  onComment: (range: LineRange) => void;
}) {
  const { source } = useApp();
  const [picked, setPicked] = useState(-1);
  const file = useLoad(
    "text",
    `${pullRef.repo}:${headSha}:${path}`,
    () => source.getFileText(pullRef, headSha, path),
    { fixed: true },
  );
  if (file.data === undefined) {
    return file.error ? (
      <View style={{ padding: 12 }}>
        <Notice title="Preview did not load" body={describeError(file.error)} action="Try again" onAction={file.reload} />
      </View>
    ) : (
      <Skeleton rows={6} />
    );
  }
  const { blocks, frontMatter } = markdownDocument(file.data);
  const added = addedLineNumbers(patch);
  const shown = shownLineNumbers(patch);
  return (
    <View style={{ padding: 12, gap: 8 }}>
      {frontMatter?.entries.map((entry) => (
        <Text key={entry.key} style={type.meta}>
          {entry.key}: {entry.value}
        </Text>
      ))}
      {blocks.map((block, index) => {
        const range = commentRange(block, shown);
        return (
          <Pressable
            key={block.startLine}
            onPress={() => setPicked(picked === index ? -1 : index)}
            style={{ paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: isChangedBlock(block, added) ? c.fg : "transparent", gap: 6 }}
          >
            <Markdown text={block.source} />
            {picked === index && range && (
              <Button label={commentLabel(range)} kind="quiet" onPress={() => onComment(range)} style={{ alignSelf: "flex-start" }} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

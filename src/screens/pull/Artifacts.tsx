// The Artifacts tab: reports and visual diffs attached to the pull request, newest first.
import { Pressable, Text, View } from "react-native";
import { Bot, TriangleAlert, User } from "lucide-react-native";
import { artifactLabelFor, authorKind, commitLineOf, typeLabel, type CommitLine } from "../../domain/artifact-view.ts";
import type { ArtifactList, ArtifactSummary } from "../../domain/artifact.ts";
import { artifactHref } from "../../domain/route.ts";
import { timeAgo } from "../../domain/time.ts";
import { describeError } from "../../github/source.ts";
import type { Resource } from "../../state/resource.ts";
import { navigate } from "../../state/router";
import { Button, Eyebrow, Meta, Notice, openUrl, Skeleton, type } from "../../ui/common.tsx";
import { c, font, monoFeatures } from "../../ui/theme.ts";

export function ArtifactMeta({ artifact }: { artifact: ArtifactSummary }) {
  const Author = authorKind(artifact) === "bot" ? Bot : User;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
      <Meta>{typeLabel(artifact.type)}</Meta>
      <Author size={14} color={c.muted} />
      <Text style={type.ui}>{artifact.author}</Text>
      {artifact.updatedAt && <Text style={type.small}>· {timeAgo(artifact.updatedAt)}</Text>}
    </View>
  );
}

export function CommitText({ line }: { line: CommitLine }) {
  const warn = line.tone === "warn";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      {warn && <TriangleAlert size={14} color={c.fg} />}
      <Text style={[type.meta, { flexShrink: 1 }, warn && { color: c.fg, fontFamily: font.monoMedium, fontVariant: monoFeatures }]}>{line.text}</Text>
    </View>
  );
}

export function Artifacts({ pullId, pullUrl, list }: { pullId: string; pullUrl: string; list: Resource<ArtifactList> }) {
  if (!list.data) {
    return list.error ? (
      <Notice title="Could not load the artifacts" body={describeError(list.error)} action="Try again" onAction={list.reload} />
    ) : (
      <Skeleton rows={6} />
    );
  }
  const { available, artifacts } = list.data;
  if (!available || artifacts.length === 0) {
    return (
      <View style={{ gap: 8 }}>
        <Notice
          title={available ? "No artifacts yet" : "Artifacts not available"}
          body={
            available
              ? "Markdown and HTML reports that people, agents or workflows attach to the pull request show here."
              : "GitHub did not let this token list artifacts. The feature is a GitHub preview and needs “Pull requests: read”."
          }
        />
        <Button label="Open on GitHub ↗" onPress={() => openUrl(available ? `${pullUrl}/artifacts` : pullUrl)} style={{ alignSelf: "flex-start" }} />
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Eyebrow>{artifacts.length} artifacts</Eyebrow>
      <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 6 }}>
        {artifacts.map((artifact, index) => (
          <Pressable key={artifact.number} accessibilityRole="link" accessibilityLabel={artifactLabelFor(artifact)} onPress={() => navigate(artifactHref(pullId, artifact.number))} style={{ padding: 14, gap: 6, borderTopWidth: index ? 1 : 0, borderTopColor: c.line2 }}>
            <Text style={[type.body, { fontFamily: font.uiSemi }]}>{artifact.name}</Text>
            <ArtifactMeta artifact={artifact} />
            <CommitText line={commitLineOf(artifact.commit)} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// One artifact: Markdown in the app's prose style, or an HTML page behind its trust screen.
import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, ExternalLink, ShieldCheck, X } from "lucide-react-native";
import { commitLineOf } from "../../domain/artifact-view.ts";
import { artifactNoteDraft } from "../../domain/artifact-note.ts";
import type { ArtifactDocument } from "../../domain/artifact.ts";
import { markdownDocument } from "../../domain/markdown.ts";
import { pullHref } from "../../domain/route.ts";
import { describeError } from "../../github/source.ts";
import { useApp } from "../../state/app.tsx";
import { useLoad } from "../../state/query.ts";
import { navigate } from "../../state/router";
import { Button, IconButton, Notice, openUrl, Skeleton, type } from "../../ui/common.tsx";
import { Composer } from "../../ui/Composer.tsx";
import { HtmlFrame } from "../../ui/HtmlFrame";
import { Markdown } from "../../ui/Markdown.tsx";
import { shadow } from "../../ui/shadow.ts";
import { Sheet } from "../../ui/Sheet.tsx";
import { c, gutter } from "../../ui/theme.ts";
import { ArtifactMeta, CommitText } from "./Artifacts.tsx";
import type { Review } from "./useReview.ts";

// `embedded` sits inside a frame that already keeps clear of the screen's top edge.
export function ArtifactReader({ review, number, embedded }: { review: Review; number: number; embedded?: boolean }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const { pull } = review;
  const back = () => navigate(pullHref(pull.id, "artifacts"));
  const doc = useLoad(
    "artifact",
    `${pull.id}:${number}:${pull.headSha}:${app.trusted.join()}`,
    () => app.source.getArtifact(review.ref, number, pull.headSha, app.trusted),
    { fixed: true },
  );
  const [picked, setPicked] = useState("");
  const [noting, setNoting] = useState<string | null>(null);
  const [source, setSource] = useState(false);

  // In a browser, selected text can be quoted in the comment.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onChange = () => {
      const text = window.getSelection()?.toString().trim() ?? "";
      if (noting === null) setPicked(text.slice(0, 2000));
    };
    document.addEventListener("selectionchange", onChange);
    return () => document.removeEventListener("selectionchange", onChange);
  }, [noting]);

  const artifact = doc.data;
  const bar = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <IconButton label="Back to artifacts" onPress={back}>
        <ArrowLeft size={20} color={c.fg2} />
      </IconButton>
      <Text numberOfLines={1} style={[type.subhead, { flex: 1 }]}>{artifact?.name ?? "Artifact"}</Text>
      {artifact && (
        <IconButton label="Open on GitHub" onPress={() => openUrl(artifact.url)}>
          <ExternalLink size={18} color={c.fg2} />
        </IconButton>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", paddingTop: embedded ? 8 : insets.top, paddingHorizontal: gutter, paddingBottom: insets.bottom + 100, gap: 14 }}>
        {bar}
        {!artifact ? (
          doc.error ? (
            <Notice title="This artifact could not be opened" body={describeError(doc.error)} action="Try again" onAction={doc.reload} />
          ) : (
            <Skeleton rows={8} />
          )
        ) : (
          <>
            <ArtifactMeta artifact={artifact} />
            <CommitText line={commitLineOf(artifact.commit)} />
            {artifact.type === "markdown" ? (
              <View style={{ gap: 12 }}>
                {markdownDocument(artifact.body).blocks.map((block) => {
                  const native = Platform.OS !== "web";
                  return (
                    <Pressable key={block.startLine} disabled={!native} onPress={() => setPicked(picked === block.source ? "" : block.source)} style={native && picked === block.source ? { backgroundColor: c.selBg } : null}>
                      <Markdown text={block.source} />
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <HtmlArtifact key={artifact.number} artifact={artifact} source={source} onSource={() => setSource(!source)} onClose={back} />
            )}
          </>
        )}
      </ScrollView>
      {artifact && noting === null && (
        <View style={[{ position: "absolute", right: 12, bottom: insets.bottom + 12, padding: 4, borderRadius: 26, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg }, shadow(8, 28, 0.12)]}>
          <Button label={picked ? "Comment on selection" : "Comment on artifact"} kind={picked ? "primary" : "quiet"} onPress={() => setNoting(picked)} style={{ borderRadius: 22 }} />
        </View>
      )}
      {artifact && noting !== null && (
        <Sheet title="Comment on artifact" onClose={() => setNoting(null)}>
          {noting !== "" && (
            <Text numberOfLines={8} style={[type.body, { color: c.muted, borderLeftWidth: 2, borderLeftColor: c.fg2, paddingLeft: 12 }]}>{noting}</Text>
          )}
          <Composer
            label={`Comment on artifact · ${artifact.name}${artifact.commit ? ` (${artifact.commit.sha.slice(0, 7)})` : ""}`}
            voicePrompt={review.voicePrompt}
            onCancel={() => setNoting(null)}
            onSubmit={(kind, body) => {
              app.notes.add(pull.id, artifactNoteDraft({ headSha: pull.headSha, name: artifact.name, commit: artifact.commit, quote: noting, body, kind }));
              app.notesChanged();
              setNoting(null);
              setPicked("");
            }}
          />
        </Sheet>
      )}
    </View>
  );
}

function HtmlArtifact({ artifact, source, onSource, onClose }: { artifact: ArtifactDocument; source: boolean; onSource: () => void; onClose: () => void }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(artifact.trusted);
  if (!open) {
    return (
      <View style={{ gap: 12, padding: 16, borderWidth: 1, borderColor: c.line, borderRadius: 12 }}>
        <Text style={type.subhead}>This artifact is a web page with scripts</Text>
        <Text style={type.body}>It was written by {artifact.author}, who is not on your trusted list. It opens in a sandbox:</Text>
        {["Its scripts run, so sliders and tours work.", "It cannot load images, scripts or data from the network.", "It cannot see this app, your comments or your GitHub token."].map((line) => (
          <View key={line} style={{ flexDirection: "row", gap: 8 }}>
            <ShieldCheck size={16} color={c.fg2} />
            <Text style={[type.body, { flex: 1 }]}>{line}</Text>
          </View>
        ))}
        <Text style={type.small}>A script in it may still try to send what the page itself holds elsewhere, and it can show fake buttons or forms. Do not type secrets into it.</Text>
        <Button label="Open viewer" kind="primary" onPress={() => setOpen(true)} />
        <Button label={source ? "Hide source" : "View source"} onPress={onSource} />
        <Button label={`Open HTML from ${artifact.author} without asking`} kind="plain" onPress={() => { app.setList("trusted", [...app.trusted, artifact.author]); setOpen(true); }} />
        {source && <Text selectable style={[type.meta, { color: c.fg2 }]}>{artifact.body}</Text>}
      </View>
    );
  }
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View role="dialog" aria-label={artifact.name} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
          <IconButton label="Close" onPress={onClose}>
            <X size={20} color={c.fg2} />
          </IconButton>
          <Text numberOfLines={1} style={[type.uiMedium, { flex: 1 }]}>{artifact.name}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, height: 28, borderRadius: 14, backgroundColor: c.track }}>
            <ShieldCheck size={13} color={c.fg2} />
            <Text style={type.meta}>Sandboxed</Text>
          </View>
          <IconButton label="Open on GitHub" onPress={() => openUrl(artifact.url)}>
            <ExternalLink size={18} color={c.fg2} />
          </IconButton>
        </View>
        <HtmlFrame title={artifact.name} html={artifact.body} />
      </View>
    </Modal>
  );
}

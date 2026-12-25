// Every comment in reading order, the text they become, and Copy. One structure on every shape: a
// phone shows the heading and puts Copy in the list, a panel leaves the heading out and keeps Copy
// at the foot. The composer sits at the same place in both, so a draft survives a change of shape.
import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { locationOf, type Draft } from "../../domain/draft.ts";
import { orderDrafts, promptFor, type FeedbackStyle } from "../../domain/feedback.ts";
import { pullHref } from "../../domain/route.ts";
import { copyText, shareText } from "../../platform/copy.ts";
import { useApp } from "../../state/app.tsx";
import { navigate } from "../../state/router";
import { Button, Eyebrow, Segmented, type } from "../../ui/common.tsx";
import { Composer } from "../../ui/Composer.tsx";
import { NoteItem } from "../../ui/NoteItem.tsx";
import { c, gutter } from "../../ui/theme.ts";
import type { Review } from "./useReview.ts";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function Notes({
  review,
  composing,
  onOpen,
  phone = false,
  header = null,
}: {
  review: Review;
  composing: boolean;
  onOpen: (note: Draft) => void;
  phone?: boolean;
  // The pull request's title and loading notice, which a phone shows above its comments.
  header?: ReactNode;
}) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const { pull, drafts } = review;
  const [style, setStyle] = useState<FeedbackStyle>("full");
  const [status, setStatus] = useState("");
  const [preview, setPreview] = useState(false);
  const notes = orderDrafts(pull.files, drafts);
  const changes = drafts.filter((draft) => draft.kind === "change").length;
  const prompt = promptFor(pull, drafts, style);
  const [held, setHeld] = useState(composing);
  useEffect(() => {
    if (composing) setHeld(true);
  }, [composing]);
  const close = () => {
    setHeld(false);
    if (composing) navigate(pullHref(pull.id, "notes"));
  };

  const copy = async () => {
    const result = (await copyText(prompt)) ? "Copied" : (await shareText(prompt)) ? "Shared" : "Copy failed";
    setStatus(result);
    setTimeout(() => setStatus(""), 2000);
  };

  const copyButton = <Button label={status || `Copy ${plural(notes.length, "comment")}`} kind="primary" onPress={() => void copy()} />;
  const body = (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        {phone && <Eyebrow>Comments</Eyebrow>}
        {phone && <Text role="heading" style={type.heading}>Hand off to an agent</Text>}
        <Text style={type.body}>
          {plural(changes, "change")} to make, {plural(drafts.length - changes, "question")} to answer
        </Text>
      </View>
      {composing || held ? (
        <Composer
          label="General comment"
          voicePrompt={review.voicePrompt}
          onCancel={close}
          onSubmit={(kind, body) => {
            app.notes.add(pull.id, { headSha: pull.headSha, path: "", side: "general", startLine: 0, endLine: 0, quotedLines: "", body, kind });
            app.notesChanged();
            close();
          }}
        />
      ) : (
        <Button
          label="Add general comment"
          onPress={() => {
            setHeld(true);
            navigate(pullHref(pull.id, "notes", true));
          }}
          style={{ alignSelf: "flex-start" }}
        />
      )}
      {notes.length === 0 ? (
        <View style={{ gap: 6 }}>
          <Text style={type.subhead}>No comments yet</Text>
          <Text style={[type.body, { color: c.muted }]}>Tap a line in Changes, or use Comment on a file.</Text>
        </View>
      ) : (
        <>
          <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 6, overflow: "hidden", gap: 1, backgroundColor: c.line2 }}>
            {notes.map((note) => (
              <NoteItem key={note.id} note={note} where={locationOf(note)} removable onOpen={note.path ? () => onOpen(note) : undefined} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
            <Segmented label="Prompt style" value={style} onChange={setStyle} options={[{ value: "full", label: "Full" }, { value: "compact", label: "Compact" }]} />
            {phone && copyButton}
          </View>
          <Button label={preview ? "Hide prompt preview" : "Prompt preview"} kind="plain" onPress={() => setPreview(!preview)} style={{ alignSelf: "flex-start" }} />
          {preview && (
            <View style={{ padding: 14, borderWidth: 1, borderColor: c.line, borderRadius: 6, backgroundColor: c.surface }}>
              <Text testID="prompt" selectable style={[type.meta, { color: c.fg2 }]}>{prompt}</Text>
            </View>
          )}
        </>
      )}
    </View>
  );
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={phone ? { padding: gutter, paddingBottom: insets.bottom + 24, gap: 16 } : { padding: 12 }}
      >
        {header}
        {body}
      </ScrollView>
      {!phone && notes.length > 0 && <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: c.line }}>{copyButton}</View>}
    </View>
  );
}

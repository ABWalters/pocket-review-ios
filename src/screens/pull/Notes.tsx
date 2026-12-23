// Every comment in reading order, the text they become, and Copy.
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { locationOf, type Draft } from "../../domain/draft.ts";
import { orderDrafts, promptFor, type FeedbackStyle } from "../../domain/feedback.ts";
import { pullHref } from "../../domain/route.ts";
import { copyText, shareText } from "../../platform/copy.ts";
import { useApp } from "../../state/app.tsx";
import { navigate } from "../../state/router";
import { Button, Eyebrow, Segmented, type } from "../../ui/common.tsx";
import { Composer } from "../../ui/Composer.tsx";
import { NoteItem } from "../../ui/NoteItem.tsx";
import { c } from "../../ui/theme.ts";
import type { Review } from "./useReview.ts";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// `panel` scrolls by itself, keeps Copy at the bottom, and keeps the general comment open when the
// address moves on.
export function Notes({ review, composing, onOpen, panel }: { review: Review; composing: boolean; onOpen: (note: Draft) => void; panel?: boolean }) {
  const app = useApp();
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
    if (composing || !panel) navigate(pullHref(pull.id, "notes"));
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
        {!panel && <Eyebrow>Comments</Eyebrow>}
        {!panel && <Text role="heading" style={type.heading}>Hand off to an agent</Text>}
        <Text style={type.body}>
          {plural(changes, "change")} to make, {plural(drafts.length - changes, "question")} to answer
        </Text>
      </View>
      {composing || (panel && held) ? (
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
        <Button label="Add general comment" onPress={() => navigate(pullHref(pull.id, "notes", true))} style={{ alignSelf: "flex-start" }} />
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
            {!panel && copyButton}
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
  if (!panel) return body;
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12 }}>{body}</ScrollView>
      {notes.length > 0 && <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: c.line }}>{copyButton}</View>}
    </View>
  );
}

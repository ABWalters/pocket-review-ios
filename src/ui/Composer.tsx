// The comment form: the text, Change or Ask, the mic, Cancel and Add. Change is the default.
import { useRef, useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import { useOpenEditor } from "./tab.ts";
import { CircleQuestionMark, Mic, MicOff, Pencil } from "lucide-react-native";
import type { DraftKind } from "../domain/draft.ts";
import { fromVoiceLabel, insertAtCursor } from "../domain/voice.ts";
import { confirmDiscard } from "../platform/dialog";
import { useApp } from "../state/app.tsx";
import { Button, IconButton, Segmented, type } from "./common.tsx";
import { useLive } from "./live.tsx";
import { Sheet } from "./Sheet.tsx";
import { useLayout } from "./useLayout.ts";
import { c, font } from "./theme.ts";
import { useVoiceNote } from "./useVoiceNote.ts";
import { VoiceDock } from "./VoiceDock.tsx";

const KINDS = [
  { value: "change" as const, label: "Change", icon: (color: string) => <Pencil size={14} color={color} /> },
  { value: "ask" as const, label: "Ask", icon: (color: string) => <CircleQuestionMark size={14} color={color} /> },
];

export function KindToggle({ value, onChange }: { value: DraftKind; onChange: (kind: DraftKind) => void }) {
  return <Segmented label="Comment type" value={value} options={KINDS} onChange={onChange} />;
}

export function Composer({
  label,
  onSubmit,
  onCancel,
  onDraftChange,
  onKindChange,
  initialBody = "",
  initialKind = "change",
  submitLabel = "Add",
  voicePrompt = "",
}: {
  label: string;
  onSubmit: (kind: DraftKind, body: string) => void;
  onCancel: () => void;
  // Set when the caller keeps the text (a line comment's draft). Cancel then closes without asking,
  // and the text is reported on every change so it survives a remount.
  onDraftChange?: (body: string) => void;
  onKindChange?: (kind: DraftKind) => void;
  initialBody?: string;
  initialKind?: DraftKind;
  submitLabel?: string;
  // File and symbol names that help speech-to-text spell code words.
  voicePrompt?: string;
}) {
  useOpenEditor();
  const { openaiKey } = useApp();
  const live = useLive();
  const { short, phone } = useLayout();
  const [kind, setKind] = useState(initialKind);
  const [body, setBody] = useState(initialBody);
  const changeKind = (next: DraftKind) => {
    setKind(next);
    onKindChange?.(next);
  };
  const changeBody = (next: string) => {
    setBody(next);
    setDictated(null);
    onDraftChange?.(next);
  };
  const [error, setError] = useState("");
  const [dictated, setDictated] = useState<{ before: string; seconds: number } | null>(null);
  const caret = useRef({ start: initialBody.length, end: initialBody.length });
  const latest = useRef(body);
  latest.current = body;

  const voice = useVoiceNote(openaiKey, voicePrompt, (text, seconds) => {
    const current = latest.current;
    const start = Math.min(caret.current.start, current.length);
    const end = Math.min(caret.current.end, current.length);
    const next = insertAtCursor(current, start, end, text);
    setBody(next.value);
    onDraftChange?.(next.value);
    caret.current = { start: next.to, end: next.to };
    setDictated({ before: current, seconds });
  }, live);
  const busy = voice.state.phase === "recording" || voice.state.phase === "transcribing";
  const recording = voice.state.phase !== "idle";
  // Backing out of a recording keeps it, as Stop does; an error or a transcription just closes.
  const dismissVoice = () => (voice.state.phase === "recording" ? voice.stop() : voice.discard());

  const add = () => {
    try {
      onSubmit(kind, body.trim());
    } catch {
      setError("Could not save the comment. The device storage may be full.");
    }
  };
  const cancel = () => {
    if (body === initialBody || onDraftChange) onCancel();
    else confirmDiscard("Discard this comment?", onCancel);
  };

  return (
    <View testID="composer" style={{ gap: short ? 6 : 10, padding: short ? 8 : 12, backgroundColor: c.surface }}>
      <Text style={type.eyebrow}>{"// "}{label}</Text>
      {/* On a tablet the recorder takes the form's place; the text is kept and comes back after. */}
      {recording && !phone ? (
        <VoiceDock voice={voice} />
      ) : (
        <>
          {/* The text stays in the field while recording; only editing pauses. */}
          <TextInput
            multiline
            autoFocus
            accessibilityLabel="Comment text"
            value={body}
            placeholder={voice.state.phase === "recording" ? "Listening…" : undefined}
            editable={!busy}
            onChangeText={changeBody}
            onSelectionChange={(event) => (caret.current = event.nativeEvent.selection)}
            textAlignVertical="top"
            style={{ minHeight: short ? 60 : 84, padding: short ? 7 : 10, borderWidth: 1, borderColor: c.line, borderRadius: 6, backgroundColor: c.bg, color: c.fg, fontFamily: font.ui, fontSize: 16, lineHeight: 22 }}
          />
          {dictated && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={type.small}>{fromVoiceLabel(dictated.seconds)}</Text>
              <Button
                label="Undo"
                kind="plain"
                onPress={() => {
                  setBody(dictated.before);
                  setDictated(null);
                  onDraftChange?.(dictated.before);
                }}
              />
            </View>
          )}
          {error !== "" && <Text role="alert" style={type.small}>{error}</Text>}
          <View style={{ flexDirection: "row", flexWrap: phone ? "nowrap" : "wrap", alignItems: "center", gap: 8 }}>
            <KindToggle value={kind} onChange={changeKind} />
            <IconButton
              label={openaiKey ? "Dictate a comment" : "Voice comments are off"}
              disabled={busy}
              onPress={() => {
                Keyboard.dismiss();
                void voice.start();
              }}
              style={{ borderRadius: 22, backgroundColor: c.track }}
            >
              {openaiKey ? <Mic size={18} color={c.fg} /> : <MicOff size={18} color={c.faint} />}
            </IconButton>
            {/* Grows to the row's end, and wraps to its own line when a narrow panel leaves no room. */}
            <View style={{ flexGrow: 1, flexShrink: 1, flexDirection: "row", justifyContent: "flex-end", gap: 6 }}>
              <Button label="Cancel" kind="plain" onPress={cancel} />
              <Button label={submitLabel} kind="primary" disabled={busy || body.trim() === ""} onPress={add} />
            </View>
          </View>
        </>
      )}
      {/* On a phone the recorder is a sheet over the form, so the form stays as it was. */}
      {phone && recording && (
        <Sheet title="Voice comment" onClose={dismissVoice}>
          <VoiceDock voice={voice} />
        </Sheet>
      )}
    </View>
  );
}

// One saved note: its type, where it points, its text, Edit and (on the Notes tab) Delete.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CircleQuestionMark, Pencil } from "lucide-react-native";
import type { Draft } from "../domain/draft.ts";
import { useApp } from "../state/app.tsx";
import { confirmDiscard } from "../platform/dialog";
import { Composer } from "./Composer.tsx";
import { Button, type } from "./common.tsx";
import { c } from "./theme.ts";

export function NoteItem({
  note,
  where,
  onOpen,
  removable,
}: {
  note: Draft;
  where: string;
  // Goes to the place the note points at.
  onOpen?: () => void;
  removable?: boolean;
}) {
  const { notes, notesChanged } = useApp();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <Composer
        label={`Edit comment · ${where}`}
        initialBody={note.body}
        initialKind={note.kind}
        submitLabel="Save"
        onCancel={() => setEditing(false)}
        onSubmit={(kind, body) => {
          notes.update(note.prId, note.id, { kind, body });
          notesChanged();
          setEditing(false);
        }}
      />
    );
  }
  const Icon = note.kind === "change" ? Pencil : CircleQuestionMark;
  return (
    <View testID="note" style={{ padding: 12, gap: 4, backgroundColor: c.surface }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
        <Icon size={13} color={c.muted} />
        <Text style={type.uiMedium}>{note.kind === "change" ? "Change" : "Ask"}</Text>
        <Pressable accessibilityRole={onOpen ? "link" : undefined} disabled={!onOpen} onPress={onOpen} style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.meta, onOpen && { color: c.accent }, { flexShrink: 1 }]}>
            {where}
            {note.outdated ? " · outdated" : ""}
          </Text>
        </Pressable>
        <View style={{ flexDirection: "row" }}>
          <Button label="Edit" kind="plain" onPress={() => setEditing(true)} />
          {removable && (
            <Button
              label="Delete"
              kind="plain"
              onPress={() =>
                confirmDiscard("Delete this comment?", () => {
                  notes.remove(note.prId, note.id);
                  notesChanged();
                })
              }
            />
          )}
        </View>
      </View>
      <Text selectable style={type.body}>{note.body}</Text>
    </View>
  );
}

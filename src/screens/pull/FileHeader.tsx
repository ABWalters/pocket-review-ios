// A file card's header: collapse, name, size, note on the file, Preview and Viewed.
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronRight, Code2, Eye, File, MessageSquarePlus } from "lucide-react-native";
import type { PullFile } from "../../domain/pull-request.ts";
import { isGenerated } from "../../domain/reading-order.ts";
import { CheckMark, IconButton, type } from "../../ui/common.tsx";
import { c } from "../../ui/theme.ts";

export interface FileHeaderProps {
  readonly file: PullFile;
  readonly collapsed: boolean;
  readonly viewed: boolean;
  readonly notes: number;
  readonly preview: boolean | null;
  readonly onToggle: () => void;
  readonly onViewed: () => void;
  readonly onNote: () => void;
  readonly onPreview: () => void;
}

export function FileHeader(props: FileHeaderProps) {
  const { file, collapsed, viewed, notes, preview } = props;
  const slash = file.path.lastIndexOf("/");
  const name = file.path.slice(slash + 1);
  const folder = file.path.slice(0, Math.max(0, slash));
  const Chevron = collapsed ? ChevronRight : ChevronDown;
  return (
    <View testID="file-header" style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: c.surface }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={file.path}
        aria-expanded={!collapsed}
        onPress={props.onToggle}
        style={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 10 }}
      >
        <Chevron size={15} color={c.faint} />
        <File size={14} color={c.faint} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[type.uiMedium, viewed && collapsed && { color: c.muted }]}>{name}</Text>
          {folder !== "" && <Text numberOfLines={1} style={[type.meta, { color: c.faint }]}>{folder}</Text>}
        </View>
        <Text style={type.meta}>
          {isGenerated(file.path) ? "generated" : `+${file.additions} −${file.deletions}`}
        </Text>
      </Pressable>
      <IconButton label={notes ? `Comment on this file, ${notes} comments` : "Comment on this file"} onPress={props.onNote} style={{ minWidth: 40 }}>
        <MessageSquarePlus size={16} color={c.fg2} />
        {notes > 0 && (
          <Text style={[type.meta, { position: "absolute", top: 2, right: 3, color: c.fg }]}>{notes}</Text>
        )}
      </IconButton>
      {preview !== null && (
        <IconButton label="Preview" pressed={preview} onPress={props.onPreview} style={[{ minWidth: 40 }, preview && { backgroundColor: c.fg }]}>
          {preview ? <Code2 size={16} color={c.btnText} /> : <Eye size={16} color={c.fg2} />}
        </IconButton>
      )}
      <Pressable
        role="checkbox"
        aria-checked={viewed}
        accessibilityLabel={`Viewed ${file.path}`}
        onPress={props.onViewed}
        style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderLeftWidth: 1, borderLeftColor: c.line2 }}
      >
        <CheckMark on={viewed} />
        <Text style={type.small}>Viewed</Text>
      </Pressable>
    </View>
  );
}

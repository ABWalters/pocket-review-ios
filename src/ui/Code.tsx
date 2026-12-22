// One line of code with syntax colour and, in a diff, its changed words.
import { Text, type StyleProp, type TextStyle } from "react-native";
import type { Mark } from "../domain/diff-rows.ts";
import { tokenize, type TokenKind } from "../domain/highlight.ts";
import { segments } from "../domain/segments.ts";
import { c, font, monoFeatures } from "./theme.ts";

const COLOR: Record<TokenKind, string> = {
  keyword: c.diffKeyword,
  string: c.diffString,
  number: c.diffQuiet,
  comment: c.diffQuiet,
  plain: c.fg,
};

const NONE: readonly Mark[] = [];

export function Code({
  text,
  path,
  size = 12.5,
  marks = NONE,
  tracked = false,
  quiet = false,
  style,
}: {
  text: string;
  path: string;
  size?: number;
  marks?: readonly Mark[];
  // Old and new words share this line: strike the old and underline the new.
  tracked?: boolean;
  quiet?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const marked = (type: Mark["type"]): TextStyle => ({
    backgroundColor: type === "ins" ? c.addWord : c.delWord,
    ...(tracked && { textDecorationLine: type === "ins" ? "underline" : "line-through" }),
  });
  return (
    <Text style={[{ fontFamily: font.mono, fontVariant: monoFeatures, fontSize: size, lineHeight: size * 1.55, color: c.fg }, style]}>
      {text === "" ? " " : segments(tokenize(text, path), marks).map((part, index) => (
        <Text key={index} style={[{ color: quiet ? c.muted : COLOR[part.kind] }, part.mark && marked(part.mark)]}>
          {part.text}
        </Text>
      ))}
    </Text>
  );
}

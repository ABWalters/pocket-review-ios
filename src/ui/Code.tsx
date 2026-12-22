// One line of code with syntax colour.
import { Text, type StyleProp, type TextStyle } from "react-native";
import { tokenize, type TokenKind } from "../domain/highlight.ts";
import { c, font, monoFeatures } from "./theme.ts";

const COLOR: Record<TokenKind, string> = {
  keyword: c.accent,
  string: c.syntaxString,
  number: c.muted,
  comment: c.syntaxComment,
  plain: c.fg,
};

export function Code({
  text,
  path,
  size = 12.5,
  color,
  style,
}: {
  text: string;
  path: string;
  size?: number;
  // Set for removed lines, which are not coloured.
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text style={[{ fontFamily: font.mono, fontVariant: monoFeatures, fontSize: size, lineHeight: size * 1.55, color: color ?? c.fg }, style]}>
      {text === "" ? " " : tokenize(text, path).map((token, index) => (
        <Text key={index} style={color ? undefined : { color: COLOR[token.kind] }}>
          {token.text}
        </Text>
      ))}
    </Text>
  );
}

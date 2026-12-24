// Attachments and HTML artifacts need an image view and a web view, which the hosts do not have.
// They are links to GitHub instead; nothing is fetched and the token goes nowhere.
import { Pressable, Text } from "react-native";
import { openUrl, type } from "../src/ui/common.tsx";
import { c } from "../src/ui/theme.ts";

export function AssetMedia({ url, alt }: { url: string; alt: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => openUrl(url)}>
      <Text style={[type.small, { color: c.accent }]}>{alt || "Attachment"}: open on GitHub ↗</Text>
    </Pressable>
  );
}

export function HtmlFrame() {
  return <Text style={type.small}>HTML artifacts are not shown on the desktop.</Text>;
}

// An attachment in a browser. github.com sends no CORS headers, so the app cannot fetch it with
// the token; the browser loads it directly, without one. Public attachments show; private ones
// fail and offer the link instead.
import { createElement, useState } from "react";
import { Pressable, Text } from "react-native";
import { openUrl, type } from "./common.tsx";
import { c } from "./theme.ts";

export function AssetMedia({ url, alt }: { url: string; alt: string }) {
  const [kind, setKind] = useState<"image" | "video" | "failed">("image");
  if (kind === "failed") {
    return (
      <Pressable accessibilityRole="link" onPress={() => openUrl(url)} style={{ minHeight: 44, justifyContent: "center" }}>
        <Text style={[type.small, { color: c.accent }]}>
          {alt || "Attachment"}: not loaded. Open on GitHub ↗
        </Text>
      </Pressable>
    );
  }
  return createElement(kind === "image" ? "img" : "video", {
    src: url,
    alt,
    controls: kind === "video" ? true : undefined,
    referrerPolicy: "no-referrer",
    onError: () => setKind(kind === "image" ? "video" : "failed"),
    style: { maxWidth: "100%", borderRadius: 6 },
  });
}

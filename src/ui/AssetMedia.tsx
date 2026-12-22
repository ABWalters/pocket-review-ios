// An attachment on iOS. The token goes to github.com only: redirects are followed by hand, and the
// signed file address it lands on (a GitHub asset host) is then loaded without any token.
import { useEffect, useState } from "react";
import { Image, Pressable, Text } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { resolveAsset, type Asset } from "../github/asset.ts";
import { readSecret } from "../storage/secrets";
import { openUrl, Skeleton, type } from "./common.tsx";
import { usePauseWhenHidden } from "./tab.ts";
import { c } from "./theme.ts";

export function AssetMedia({ url, alt }: { url: string; alt: string }) {
  const [asset, setAsset] = useState<Asset | null | undefined>(undefined);
  const [ratio, setRatio] = useState(16 / 9);

  useEffect(() => {
    let live = true;
    readSecret("github-token")
      .then((token) => (token ? resolveAsset(url, token) : null))
      .then(
        (found) => live && setAsset(found),
        () => live && setAsset(null),
      );
    return () => {
      live = false;
    };
  }, [url]);

  if (asset === undefined) return <Skeleton rows={2} />;
  if (asset === null) {
    return (
      <Pressable accessibilityRole="link" onPress={() => openUrl(url)} style={{ minHeight: 44, justifyContent: "center" }}>
        <Text style={[type.small, { color: c.accent }]}>
          {alt || "Attachment"}: not loaded. Open on GitHub ↗
        </Text>
      </Pressable>
    );
  }
  if (asset.kind === "video") return <Video url={asset.url} />;
  return (
    <Image
      source={{ uri: asset.url }}
      accessibilityLabel={alt}
      onLoad={({ nativeEvent }) => setRatio(nativeEvent.source.width / nativeEvent.source.height || ratio)}
      style={{ width: "100%", aspectRatio: ratio, borderRadius: 6 }}
    />
  );
}

function Video({ url }: { url: string }) {
  const player = useVideoPlayer(url);
  usePauseWhenHidden(() => player.pause());
  return <VideoView player={player} nativeControls style={{ width: "100%", aspectRatio: 16 / 9 }} />;
}

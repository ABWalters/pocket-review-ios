// Markdown drawn as native views from its syntax tree. Raw HTML is skipped, links open only when
// they are https, and images load only from GitHub's attachment hosts.
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import type { Nodes, Root, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { isAssetUrl } from "../domain/artifact.ts";
import { resolveReferences } from "../domain/markdown.ts";
import { AssetMedia } from "./AssetMedia";
import { Code } from "./Code.tsx";
import { openUrl, type } from "./common.tsx";
import { SideScroller } from "./SideScroller.tsx";
import { c, font, monoFeatures } from "./theme.ts";

const parser = unified().use(remarkParse).use(remarkGfm);

const HEADING = [24, 20, 17, 15, 15, 15];

function textOf(node: Nodes): string {
  if ("value" in node) return node.value;
  return "children" in node ? node.children.map(textOf).join("") : "";
}

function inline(node: Nodes, key: number): ReactNode {
  const kids = () => ("children" in node ? node.children.map(inline) : null);
  switch (node.type) {
    case "text":
      return node.value;
    case "strong":
      return <Text key={key} style={{ fontFamily: font.uiBold }}>{kids()}</Text>;
    case "emphasis":
      return <Text key={key} style={{ fontStyle: "italic" }}>{kids()}</Text>;
    case "delete":
      return <Text key={key} style={{ textDecorationLine: "line-through" }}>{kids()}</Text>;
    case "inlineCode":
      return (
        <Text key={key} style={{ fontFamily: font.mono, fontVariant: monoFeatures, fontSize: 13, backgroundColor: c.track }}>
          {node.value}
        </Text>
      );
    case "break":
      return "\n";
    case "link":
      return (
        <Text key={key} role="link" style={{ color: c.accent }} onPress={() => openUrl(node.url)}>
          {kids()}
        </Text>
      );
    case "image":
      return <Text key={key} style={type.small}>Image: {node.alt || "no description"}</Text>;
    case "footnoteReference":
      return <Text key={key} style={type.meta}>[{node.identifier}]</Text>;
    case "html":
      return null;
    default:
      return <Text key={key}>{kids()}</Text>;
  }
}

// Images and attachment links stand alone, as blocks.
function media(node: RootContent): { url: string; alt: string }[] {
  if (node.type === "image" || (node.type === "link" && isAssetUrl(node.url))) {
    const alt = node.type === "image" ? (node.alt ?? "") : textOf(node);
    return isAssetUrl(node.url) ? [{ url: node.url, alt }] : [];
  }
  return "children" in node ? (node.children as RootContent[]).flatMap(media) : [];
}

function Block({ node }: { node: RootContent }): ReactNode {
  switch (node.type) {
    case "heading": {
      const size = HEADING[node.depth - 1] ?? 15;
      return (
        <Text role="heading" selectable style={{ fontFamily: font.uiSemi, fontSize: size, lineHeight: size * 1.3, color: c.fg }}>
          {node.children.map(inline)}
        </Text>
      );
    }
    case "paragraph": {
      const found = media(node);
      const onlyMedia = found.length > 0 && node.children.every((child) => child.type === "image" || child.type === "link");
      return (
        <View style={{ gap: 8 }}>
          {!onlyMedia && <Text selectable style={type.body}>{node.children.map(inline)}</Text>}
          {found.map((item) => <AssetMedia key={item.url} url={item.url} alt={item.alt} />)}
        </View>
      );
    }
    case "code":
      return (
        <SideScroller style={{ backgroundColor: c.surface, borderRadius: 6 }} contentContainerStyle={{ padding: 10 }}>
          <View>
            {node.value.split("\n").map((line, index) => (
              <Code key={index} text={line} path={`x.${node.lang ?? "ts"}`} />
            ))}
          </View>
        </SideScroller>
      );
    case "blockquote":
      return (
        <View style={{ borderLeftWidth: 2, borderLeftColor: c.line, paddingLeft: 12, gap: 8 }}>
          {node.children.map((child, index) => <Block key={index} node={child} />)}
        </View>
      );
    case "list":
      return (
        <View style={{ gap: 6 }}>
          {node.children.map((item, index) => (
            <View key={index} style={{ flexDirection: "row", gap: 8 }}>
              <Text style={[type.body, { color: c.muted, minWidth: 14 }]}>
                {item.checked != null ? (item.checked ? "☑" : "☐") : node.ordered ? `${(node.start ?? 1) + index}.` : "•"}
              </Text>
              <View style={{ flex: 1, gap: 6 }}>
                {item.children.map((child, at) => <Block key={at} node={child} />)}
              </View>
            </View>
          ))}
        </View>
      );
    case "table":
      return (
        <SideScroller>
          <View role="table" style={{ borderWidth: 1, borderColor: c.line, borderRadius: 6 }}>
            {node.children.map((row, index) => (
              <View key={index} role="row" style={{ flexDirection: "row", borderTopWidth: index ? 1 : 0, borderTopColor: c.line2 }}>
                {row.children.map((cell, at) => (
                  <View key={at} role="cell" style={{ width: at === 0 ? 170 : 130, padding: 8 }}>
                    <Text selectable style={[type.ui, index === 0 && { fontFamily: font.uiSemi }]}>
                      {cell.children.map(inline)}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </SideScroller>
      );
    case "thematicBreak":
      return <View style={{ height: 1, backgroundColor: c.line }} />;
    case "footnoteDefinition":
      return (
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Text style={type.meta}>[{node.identifier}]</Text>
          <View style={{ flex: 1 }}>{node.children.map((child, at) => <Block key={at} node={child} />)}</View>
        </View>
      );
    case "html":
    case "definition":
      return null;
    default:
      return <Text selectable style={type.body}>{textOf(node)}</Text>;
  }
}

export function Markdown({ text }: { text: string }) {
  const tree = resolveReferences(parser.parse(text) as Root);
  return (
    <View style={{ gap: 12 }}>
      {tree.children.map((node, index) => <Block key={index} node={node} />)}
    </View>
  );
}

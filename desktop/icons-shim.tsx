// The app's icons as line drawings. `glyph` is for Rune, which draws text instead.
import React from "react";
import { iconLines, type Shape } from "./icon-lines.ts";
import { __iconNode as ListFilterNode } from "lucide-react-native/icons/list-filter";
import { __iconNode as RefreshCwNode } from "lucide-react-native/icons/refresh-cw";
import { __iconNode as SettingsNode } from "lucide-react-native/icons/settings";
import { __iconNode as XNode } from "lucide-react-native/icons/x";
import { __iconNode as CheckNode } from "lucide-react-native/icons/check";
import { __iconNode as SearchNode } from "lucide-react-native/icons/search";
import { __iconNode as ArrowDownNode } from "lucide-react-native/icons/arrow-down";
import { __iconNode as ArrowLeftNode } from "lucide-react-native/icons/arrow-left";
import { __iconNode as ArrowUpNode } from "lucide-react-native/icons/arrow-up";
import { __iconNode as BotNode } from "lucide-react-native/icons/bot";
import { __iconNode as ChevronDownNode } from "lucide-react-native/icons/chevron-down";
import { __iconNode as ChevronRightNode } from "lucide-react-native/icons/chevron-right";
import { __iconNode as ChevronsDownUpNode } from "lucide-react-native/icons/chevrons-down-up";
import { __iconNode as ChevronsUpDownNode } from "lucide-react-native/icons/chevrons-up-down";
import { __iconNode as CircleNode } from "lucide-react-native/icons/circle";
import { __iconNode as CircleQuestionMarkNode } from "lucide-react-native/icons/circle-question-mark";
import { __iconNode as Code2Node } from "lucide-react-native/icons/code-xml";
import { __iconNode as CopyNode } from "lucide-react-native/icons/copy";
import { __iconNode as ExternalLinkNode } from "lucide-react-native/icons/external-link";
import { __iconNode as EyeNode } from "lucide-react-native/icons/eye";
import { __iconNode as FileNode } from "lucide-react-native/icons/file";
import { __iconNode as FileDiffNode } from "lucide-react-native/icons/file-diff";
import { __iconNode as LayersNode } from "lucide-react-native/icons/layers";
import { __iconNode as ListTreeNode } from "lucide-react-native/icons/list-tree";
import { __iconNode as MessageSquareNode } from "lucide-react-native/icons/message-square";
import { __iconNode as MessageSquarePlusNode } from "lucide-react-native/icons/message-square-plus";
import { __iconNode as MessageSquareTextNode } from "lucide-react-native/icons/message-square-text";
import { __iconNode as MicNode } from "lucide-react-native/icons/mic";
import { __iconNode as MicOffNode } from "lucide-react-native/icons/mic-off";
import { __iconNode as PencilNode } from "lucide-react-native/icons/pencil";
import { __iconNode as PlusNode } from "lucide-react-native/icons/plus";
import { __iconNode as ScrollTextNode } from "lucide-react-native/icons/scroll-text";
import { __iconNode as ShieldCheckNode } from "lucide-react-native/icons/shield-check";
import { __iconNode as SlidersHorizontalNode } from "lucide-react-native/icons/sliders-horizontal";
import { __iconNode as SquareNode } from "lucide-react-native/icons/square";
import { __iconNode as TriangleAlertNode } from "lucide-react-native/icons/triangle-exclamation-point";
import { __iconNode as MinusNode } from "lucide-react-native/icons/minus";
import { __iconNode as UserNode } from "lucide-react-native/icons/user";

function icon(shapes: unknown, glyph: string) {
  const lines = iconLines(shapes as Shape[]);
  return ({ color, size = 24, strokeWidth = 2 }:
    { color?: string; size?: number; strokeWidth?: number }) =>
    React.createElement("Icon", { style: { color, fontSize: size }, glyph,
      icon: { size, width: strokeWidth, lines } });
}

export const ListFilter = icon(ListFilterNode, "≡");
export const RefreshCw = icon(RefreshCwNode, "Reload");
export const Settings = icon(SettingsNode, "Set");
export const X = icon(XNode, "×");
export const Check = icon(CheckNode, "✓");
export const Search = icon(SearchNode, "Find");
export const ArrowDown = icon(ArrowDownNode, "↓");
export const ArrowLeft = icon(ArrowLeftNode, "←");
export const ArrowUp = icon(ArrowUpNode, "↑");
export const Bot = icon(BotNode, "Bot");
export const ChevronDown = icon(ChevronDownNode, "↓");
export const ChevronRight = icon(ChevronRightNode, "→");
export const ChevronsDownUp = icon(ChevronsDownUpNode, "↕");
export const ChevronsUpDown = icon(ChevronsUpDownNode, "↕");
export const Circle = icon(CircleNode, "•");
export const CircleQuestionMark = icon(CircleQuestionMarkNode, "?");
export const Code2 = icon(Code2Node, "<>");
export const Copy = icon(CopyNode, "Copy");
export const ExternalLink = icon(ExternalLinkNode, "→");
export const Eye = icon(EyeNode, "View");
export const File = icon(FileNode, "");
export const FileDiff = icon(FileDiffNode, "±");
export const Layers = icon(LayersNode, "Art");
export const ListTree = icon(ListTreeNode, "≡");
export const MessageSquare = icon(MessageSquareNode, "Note");
export const MessageSquarePlus = icon(MessageSquarePlusNode, "+Note");
export const MessageSquareText = icon(MessageSquareTextNode, "Com");
export const Mic = icon(MicNode, "Mic");
export const MicOff = icon(MicOffNode, "Mute");
export const Pencil = icon(PencilNode, "Edit");
export const Plus = icon(PlusNode, "+");
export const ScrollText = icon(ScrollTextNode, "≡");
export const ShieldCheck = icon(ShieldCheckNode, "✓");
export const SlidersHorizontal = icon(SlidersHorizontalNode, "≡");
export const Square = icon(SquareNode, "");
export const TriangleAlert = icon(TriangleAlertNode, "!");
export const Minus = icon(MinusNode, "−");
export const User = icon(UserNode, "User");

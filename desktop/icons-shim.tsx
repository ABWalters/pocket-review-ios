// Icons as text glyphs: neither desktop host draws the SVG set.
import React from "react";

const glyph = (text: string) => ({ color, size }: { color?: string; size?: number }) =>
  React.createElement("Text", { style: { color, fontSize: size } }, text);

export const ListFilter = glyph("≡");
export const RefreshCw = glyph("Reload");
export const Settings = glyph("Set");
export const X = glyph("×");
export const Check = glyph("✓");
export const Search = glyph("Find");
export const ArrowDown = glyph("↓");
export const ArrowLeft = glyph("←");
export const ArrowUp = glyph("↑");
export const Bot = glyph("Bot");
export const ChevronDown = glyph("↓");
export const ChevronRight = glyph("→");
export const ChevronsDownUp = glyph("↕");
export const ChevronsUpDown = glyph("↕");
export const Circle = glyph("•");
export const CircleQuestionMark = glyph("?");
export const Code2 = glyph("<>");
export const Copy = glyph("Copy");
export const ExternalLink = glyph("→");
export const Eye = glyph("View");
export const File = glyph("");
export const FileDiff = glyph("±");
export const Layers = glyph("Art");
export const ListTree = glyph("≡");
export const MessageSquare = glyph("Note");
export const MessageSquarePlus = glyph("+Note");
export const MessageSquareText = glyph("Com");
export const Mic = glyph("Mic");
export const MicOff = glyph("Mute");
export const Pencil = glyph("Edit");
export const Plus = glyph("+");
export const ScrollText = glyph("≡");
export const ShieldCheck = glyph("✓");
export const SlidersHorizontal = glyph("≡");
export const Square = glyph("");
export const TriangleAlert = glyph("!");
export const User = glyph("User");
export const Minus = glyph("−");

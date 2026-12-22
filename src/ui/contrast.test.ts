// The diff colours meet WCAG AA: 4.5 for text and 3 for the marks that carry meaning.
import { expect, it } from "vitest";
import { c } from "./theme.ts";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light! + 0.05) / (dark! + 0.05);
};

it("keeps every text colour readable on every diff background", () => {
  const texts = [c.fg, c.diffKeyword, c.diffString, c.diffQuiet];
  const backgrounds = [c.bg, c.addBg, c.delBg, c.addWord, c.delWord, c.quietBg];
  for (const text of texts) {
    for (const background of backgrounds) expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast(c.addFg, c.addBg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(c.delFg, c.delBg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(c.delFg, c.bg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(c.btnText, c.accent)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(c.muted, c.quietBg)).toBeGreaterThanOrEqual(4.5);
});

it("keeps the edge bars visible on their lines", () => {
  expect(contrast(c.addBar, c.addBg)).toBeGreaterThanOrEqual(3);
  expect(contrast(c.delBar, c.delBg)).toBeGreaterThanOrEqual(3);
});

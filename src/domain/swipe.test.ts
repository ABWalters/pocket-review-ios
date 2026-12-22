import { describe, expect, it } from "vitest";
import { dragPosition, settleIndex } from "./swipe.ts";

describe("swiping between tabs", () => {
  it("follows the finger and only gives a little past either end", () => {
    expect(dragPosition(1, -195, 390, 4)).toBe(1.5);
    expect(dragPosition(0, 195, 390, 4)).toBeCloseTo(-0.075);
    expect(dragPosition(3, -195, 390, 4)).toBeCloseTo(3.075);
  });

  it("settles one tab on after a long drag or a flick, else goes back", () => {
    expect(settleIndex(1, -150, 0, 390, 4)).toBe(2);
    expect(settleIndex(1, 40, 900, 390, 4)).toBe(0);
    expect(settleIndex(1, -40, 0, 390, 4)).toBe(1);
    expect(settleIndex(1, -200, 900, 390, 4)).toBe(1);
  });

  it("does not wrap round", () => {
    expect(settleIndex(0, 300, 0, 390, 4)).toBe(0);
    expect(settleIndex(3, -300, 0, 390, 4)).toBe(3);
  });
});

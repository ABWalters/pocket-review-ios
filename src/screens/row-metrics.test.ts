import { describe, expect, it } from "vitest";
import { MAX_FONT_SCALE, rowMetrics, TITLE_LINES } from "./row-metrics.ts";

describe("rowMetrics", () => {
  it("reserves two title lines and one meta line at the normal text size", () => {
    const phone = rowMetrics(false, 1);
    expect(phone.titleHeight).toBe(TITLE_LINES * phone.titleLine);
    expect(phone.metaHeight).toBe(17);
    const desk = rowMetrics(true, 1);
    expect(desk.titleHeight).toBe(TITLE_LINES * desk.titleLine);
  });

  it("grows with the user's text size, up to the cap the row text sets", () => {
    expect(rowMetrics(false, 1.5).titleHeight).toBe(TITLE_LINES * 25 * 1.5);
    expect(rowMetrics(false, MAX_FONT_SCALE + 1)).toEqual(rowMetrics(false, MAX_FONT_SCALE));
  });

  it("falls back to the normal size for a missing or invalid scale", () => {
    expect(rowMetrics(false, Number.NaN)).toEqual(rowMetrics(false, 1));
    expect(rowMetrics(false, 0)).toEqual(rowMetrics(false, 1));
  });
});

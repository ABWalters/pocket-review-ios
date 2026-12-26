import { describe, expect, it } from "vitest";
import { layoutFor, panelPlan, type Layout } from "./layout.ts";

const shape = (width: number, height = 1000) => {
  const { phone, overlay, desk, wide } = layoutFor(width, height);
  return { phone, overlay, desk, wide };
};

describe("the shape of the pull request screen", () => {
  it("keeps the phone's single column below 700 points", () => {
    expect(shape(390, 844)).toEqual({ phone: true, overlay: false, desk: false, wide: false });
    expect(shape(699)).toMatchObject({ phone: true });
  });

  it("is one tablet column from 700, with the panel over the page below 900", () => {
    expect(shape(744, 1133)).toEqual({ phone: false, overlay: true, desk: false, wide: false });
    expect(shape(834, 1210)).toMatchObject({ overlay: true, desk: false });
  });

  it("docks the panel beside the page from 900, and shows three columns from 1280", () => {
    expect(shape(1133, 744)).toEqual({ phone: false, overlay: false, desk: true, wide: false });
    expect(shape(1210, 834)).toMatchObject({ desk: true, wide: false });
    expect(shape(1376, 1032)).toEqual({ phone: false, overlay: false, desk: true, wide: true });
  });

  it("is short when a landscape keyboard leaves little height", () => {
    expect(layoutFor(1133, 344).short).toBe(true);
    expect(layoutFor(1133, 744).short).toBe(false);
    expect(layoutFor(390, 300).short).toBe(false);
  });
});

describe("where the panels are drawn", () => {
  const plan = (layout: Partial<Layout>, open: boolean, side: "files" | "comments") => {
    const base: Layout = { phone: false, overlay: false, desk: false, wide: false, short: false };
    return panelPlan({ ...base, ...layout }, open, side);
  };

  it("shows the comments as a full page on a phone, only while open", () => {
    const phone = { phone: true };
    expect(plan(phone, true, "comments").comments).toMatchObject({ full: true, shown: true });
    expect(plan(phone, false, "comments").comments.shown).toBe(false);
    expect(plan(phone, true, "comments").files.shown).toBe(false);
  });

  it("lays a slide-over panel over the page, with a dimmed page while open", () => {
    const overlay = { overlay: true };
    expect(plan(overlay, false, "files")).toMatchObject({ scrim: false });
    const files = plan(overlay, true, "files");
    expect(files.files).toMatchObject({ over: true, shown: true });
    expect(files.comments.shown).toBe(false);
    expect(files.scrim).toBe(true);
  });

  it("docks files beside the page, and swaps the comments into the same column", () => {
    const desk = { desk: true };
    const files = plan(desk, true, "files");
    expect(files.files).toMatchObject({ width: 300, over: false, shown: true });
    expect(files.comments.shown).toBe(false);
    // The comments cover the files column; its width, and so the page's, is unchanged.
    const comments = plan(desk, true, "comments");
    expect(comments.files).toMatchObject({ width: 300, shown: false });
    expect(comments.comments).toMatchObject({ width: 300, over: true, shown: true });
    // Hidden, the column is gone and the page takes the room.
    expect(plan(desk, false, "files").files.width).toBe(0);
  });

  it("shows files and comments side by side in three columns", () => {
    const wide = plan({ desk: true, wide: true }, true, "files");
    expect(wide.files).toMatchObject({ over: false, shown: true });
    expect(wide.comments).toMatchObject({ over: false, right: true, shown: true });
  });
});

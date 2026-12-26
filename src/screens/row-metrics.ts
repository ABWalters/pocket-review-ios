// The size of one inbox row. Every row is the same height: the title always reserves TITLE_LINES
// lines, and the meta line always reserves its line, with or without an author badge. The heights
// follow the user's text size (PixelRatio.getFontScale), up to MAX_FONT_SCALE. That cap is also
// set on every row Text, so the reserved space and the text agree.

export const MAX_FONT_SCALE = 2;
export const TITLE_LINES = 2;
// The inbox's side padding on the desk layout. Picked rows bleed into it.
export const DESK_PADDING = 16;

export interface RowMetrics {
  // Base font size and line height. Text scales them itself, so pass these unscaled.
  readonly titleSize: number;
  readonly titleLine: number;
  // Heights after scaling, for the boxes that reserve the space.
  readonly titleHeight: number;
  readonly metaHeight: number;
}

const META_LINE = 17;

export function rowMetrics(desk: boolean, fontScale: number): RowMetrics {
  const valid = Number.isFinite(fontScale) && fontScale > 0;
  const scale = valid ? Math.min(fontScale, MAX_FONT_SCALE) : 1;
  const titleLine = desk ? 21 : 25;
  return {
    titleSize: desk ? 16 : 19,
    titleLine,
    titleHeight: TITLE_LINES * titleLine * scale,
    metaHeight: META_LINE * scale,
  };
}

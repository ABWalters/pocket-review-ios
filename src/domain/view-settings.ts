// How the diff is shown. Saved on the device, for every pull request.
export type TextSize = "s" | "m" | "l";

export interface ViewSettings {
  readonly wrap: boolean;
  readonly textSize: TextSize;
  readonly lineNumbers: boolean;
  // Markdown and prose: old and new words share a line.
  readonly mergeProse: boolean;
  // Dim spacing-only changes, mark moved blocks, fold import and lock file hunks.
  readonly quiet: boolean;
  readonly collapseWhenViewed: boolean;
  readonly collapseGenerated: boolean;
}

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
  wrap: true,
  textSize: "m",
  lineNumbers: true,
  mergeProse: true,
  quiet: true,
  collapseWhenViewed: true,
  collapseGenerated: true,
};

// Font size of the diff code.
export const TEXT_SIZE: Record<TextSize, number> = { s: 11.5, m: 12.5, l: 14 };

// Reads a saved value. Unknown keys and wrong types are dropped; anything missing uses the default.
export function parseViewSettings(raw: string | null): ViewSettings {
  if (raw === null) {
    return DEFAULT_VIEW_SETTINGS;
  }
  let saved: Record<string, unknown>;
  try {
    saved = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return DEFAULT_VIEW_SETTINGS;
  }
  const bool = (value: unknown, fallback: boolean) =>
    typeof value === "boolean" ? value : fallback;
  const size = saved["textSize"];
  return {
    wrap: bool(saved["wrap"], DEFAULT_VIEW_SETTINGS.wrap),
    textSize: size === "s" || size === "m" || size === "l" ? size : DEFAULT_VIEW_SETTINGS.textSize,
    lineNumbers: bool(saved["lineNumbers"], DEFAULT_VIEW_SETTINGS.lineNumbers),
    mergeProse: bool(saved["mergeProse"], DEFAULT_VIEW_SETTINGS.mergeProse),
    quiet: bool(saved["quiet"], DEFAULT_VIEW_SETTINGS.quiet),
    collapseWhenViewed: bool(saved["collapseWhenViewed"], DEFAULT_VIEW_SETTINGS.collapseWhenViewed),
    collapseGenerated: bool(saved["collapseGenerated"], DEFAULT_VIEW_SETTINGS.collapseGenerated),
  };
}

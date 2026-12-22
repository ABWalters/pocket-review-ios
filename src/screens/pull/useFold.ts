// The fold commands for the whole article. The file being read stays under its header, and Expand
// all after Collapse all goes back to the line the reader was on.
import { useRef } from "react";
import { foldCounts, type CollapseMode } from "../../domain/collapse.ts";
import type { useArticle } from "./useArticle.ts";
import type { Review } from "./useReview.ts";

export function useFold(review: Review, article: ReturnType<typeof useArticle>) {
  const left = useRef<{ path: string; past: number } | null>(null);
  const counts = foldCounts(
    review.shown.map((file) => ({ collapsed: review.collapsed(file.path), viewed: file.viewed })),
  );
  const run = async (mode: CollapseMode) => {
    const at = await article.spot();
    const back = mode === "expand-all" ? left.current : null;
    left.current = mode === "collapse-all" ? at : null;
    review.foldAll(mode);
    const path = back?.path ?? at?.path;
    // The cards need their new heights before they can be measured.
    if (path) setTimeout(() => void article.toFile(path, false, back?.past), 160);
  };
  return { counts, run: (mode: CollapseMode) => void run(mode) };
}

export type Fold = ReturnType<typeof useFold>;

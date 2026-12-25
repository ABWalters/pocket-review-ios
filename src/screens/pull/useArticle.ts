// Where the reader is in the article: which cards to draw, the file and hunk on screen, and
// scrolling to them. Positions are measured on demand, in window coordinates.
import type { ViewRef } from "../../ui/refs.ts";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from "react-native";
import { currentHunk, hunksOf, targetHunk } from "../../domain/hunks.ts";
import type { PullFile } from "../../domain/pull-request.ts";

const topOf = (view: ViewRef | null | undefined): Promise<number | null> =>
  new Promise((resolve) => {
    if (!view) return resolve(null);
    view.measureInWindow((_x, y) => resolve(Number.isFinite(y) ? y : null));
  });

export interface Position {
  // The file whose header has scrolled above the reading line, or "".
  readonly pinned: string;
  readonly path: string;
  readonly hunk: number;
  readonly hunks: number;
}

export function useArticle(
  files: readonly PullFile[],
  collapsed: (path: string) => boolean,
  // The height the floating top row takes, in window coordinates from the screen's top.
  topInset: number,
) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const cards = useRef(new Map<string, ViewRef>());
  const hunks = useRef(new Map<string, ViewRef>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { width, height } = useWindowDimensions();
  // The spot the reader was at in the last measurement: a file, and how far into it the reader was
  // (negative above its header). A resize returns to that spot, not to the top of the file.
  const lastSpot = useRef<{ path: string; past: number } | null>(null);
  const [mounted, setMounted] = useState<ReadonlySet<string>>(new Set());
  const [position, setPosition] = useState<Position>({ pinned: "", path: "", hunk: -1, hunks: 0 });
  const latest = useRef({ files, collapsed, topInset });
  latest.current = { files, collapsed, topInset };

  const stops = async () => {
    const open = latest.current.files.filter((file) => !latest.current.collapsed(file.path));
    const found = await Promise.all(
      open.flatMap((file) =>
        hunksOf(file.path, file.patch).map(async (hunk) => {
          const top =
            (await topOf(hunks.current.get(`${file.path}#${hunk.index}`))) ??
            (await topOf(cards.current.get(file.path)));
          return top;
        }),
      ),
    );
    return found.filter((top): top is number => top !== null);
  };

  const measure = async () => {
    const { files: list, topInset: inset } = latest.current;
    const tops = await Promise.all(list.map((file) => topOf(cards.current.get(file.path))));
    const near = list.filter((_, index) => (tops[index] ?? Infinity) < height * 2.5);
    setMounted((current) => {
      if (near.every((file) => current.has(file.path))) return current;
      return new Set([...current, ...near.map((file) => file.path)]);
    });
    let at = -1;
    tops.forEach((top, index) => {
      if (top !== null && top <= inset + 16) at = index;
    });
    const found = await stops();
    const top = tops[at];
    const next: Position = {
      pinned: at >= 0 && top !== null && top !== undefined && top < inset - 1 ? (list[at]?.path ?? "") : "",
      path: list[Math.max(0, at)]?.path ?? "",
      hunk: currentHunk(found, inset + 16),
      hunks: found.length,
    };
    lastSpot.current = { path: next.path, past: at >= 0 && top !== null && top !== undefined ? inset - top : -8 };
    setPosition((current) =>
      current.pinned === next.pinned && current.path === next.path && current.hunk === next.hunk && current.hunks === next.hunks
        ? current
        : next,
    );
  };

  // At most one measurement every 120 ms, with a last one after scrolling stops.
  const schedule = () => {
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      void measure();
    }, 120);
  };

  const scrollBy = (delta: number, animated = true) =>
    scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated });

  const toFile = async (path: string, animated = true, past?: number) => {
    setMounted((current) => new Set([...current, path]));
    const top = await topOf(cards.current.get(path));
    if (top !== null) scrollBy(top - latest.current.topInset + (past ?? -8), animated);
  };

  // A rotation or a window resize reflows the article, so the same offset is a different place.
  // Return to the spot the reader was at, then measure again. The first run has no spot yet and
  // only measures.
  useEffect(() => {
    const spot = lastSpot.current;
    if (!spot) {
      schedule();
      return;
    }
    void toFile(spot.path, false, spot.past).then(schedule);
  }, [width, height]);

  return {
    scroll,
    offset,
    mounted,
    position,
    schedule,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = event.nativeEvent.contentOffset.y;
      schedule();
    },
    onCard: (path: string, view: ViewRef | null) => {
      if (view) cards.current.set(path, view);
      else cards.current.delete(path);
    },
    onHunk: (path: string, index: number, view: ViewRef | null) => {
      if (view) hunks.current.set(`${path}#${index}`, view);
      else hunks.current.delete(`${path}#${index}`);
    },
    async step(direction: 1 | -1) {
      const line = latest.current.topInset + 16;
      const tops = await stops();
      const target = tops[targetHunk(tops, line, direction)];
      if (target !== undefined) scrollBy(target - line);
    },
    // The file under the pinned header and how far the reader is into it, or null.
    async spot() {
      const { pinned } = position;
      const top = pinned ? await topOf(cards.current.get(pinned)) : null;
      return top === null ? null : { path: pinned, past: latest.current.topInset - top };
    },
    // `past` returns to a spot inside the file instead of its header.
    toFile,
  };
}

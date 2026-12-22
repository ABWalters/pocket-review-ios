// Which folders of the Files tree are open at a depth. Depth 1 opens the top-level folders, depth 2
// also opens their child folders, and so on. "all" opens every folder; 0 closes every folder.
export type TreeDepth = 0 | 1 | 2 | 3 | "all";

// The depth the reader chose, with a sequence number. Each tap gets a new number, so tapping the
// same depth again still resets folders opened by hand.
export interface TreeChoice {
  readonly depth: TreeDepth;
  readonly seq: number;
}

export const INITIAL_TREE_CHOICE: TreeChoice = { depth: "all", seq: 0 };

export function nextTreeChoice(previous: TreeChoice, depth: TreeDepth): TreeChoice {
  return { depth, seq: previous.seq + 1 };
}

// Every folder that holds a file in `paths`, as slash-separated paths such as "src" or "src/client".
export function folderPaths(paths: readonly string[]): string[] {
  const folders = new Set<string>();
  for (const path of paths) {
    const parts = path.split("/");
    for (let count = 1; count < parts.length; count += 1) {
      folders.add(parts.slice(0, count).join("/"));
    }
  }
  return [...folders];
}

// The folders that open at `depth`. A folder at level n has n segments, so it opens when n <= depth.
export function foldersAtDepth(paths: readonly string[], depth: TreeDepth): string[] {
  if (depth === 0) {
    return [];
  }
  return folderPaths(paths).filter(
    (folder) => depth === "all" || folder.split("/").length <= depth,
  );
}

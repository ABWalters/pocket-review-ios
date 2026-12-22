// The Files tree: folders first, single-child folders joined ("src/webhooks").
export interface TreeNode<T> {
  readonly path: string;
  readonly name: string;
  readonly files: readonly T[];
  readonly folders: readonly TreeNode<T>[];
}

export function fileTree<T extends { readonly path: string }>(files: readonly T[]): TreeNode<T> {
  const build = (path: string, name: string, items: readonly T[]): TreeNode<T> => {
    const depth = path === "" ? 0 : path.length + 1;
    const own: T[] = [];
    const groups = new Map<string, T[]>();
    for (const file of items) {
      const rest = file.path.slice(depth);
      const slash = rest.indexOf("/");
      if (slash === -1) {
        own.push(file);
      } else {
        const folder = rest.slice(0, slash);
        groups.set(folder, [...(groups.get(folder) ?? []), file]);
      }
    }
    const folders = [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([folder, inside]) => {
      let node = build(path === "" ? folder : `${path}/${folder}`, folder, inside);
      while (node.files.length === 0 && node.folders.length === 1) {
        const child = node.folders[0] as TreeNode<T>;
        node = { ...child, name: `${node.name}/${child.name}` };
      }
      return node;
    });
    return { path, name, files: own, folders };
  };
  return build("", "", files);
}

export function allFiles<T>(node: TreeNode<T>): T[] {
  return [...node.folders.flatMap(allFiles), ...node.files];
}

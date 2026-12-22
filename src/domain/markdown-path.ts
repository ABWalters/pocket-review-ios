// Kept apart from markdown.ts, which pulls in the Markdown parser. The app checks file names on
// every card, so this check must not load the parser into the main bundle.
export function isMarkdownPath(path: string): boolean {
  return /\.mdx?$/i.test(path);
}

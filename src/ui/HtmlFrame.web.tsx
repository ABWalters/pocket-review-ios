// An untrusted page. The frame has no same-origin access, so it cannot reach the app, its storage
// or the token; the page's own policy blocks the network. A script can still move its own frame to
// another address; the app's policy (frame-src 'none') stops that too.
import { createElement } from "react";
import { sandboxDocument } from "../domain/artifact-html.ts";

export function HtmlFrame({ title, html }: { title: string; html: string }) {
  return createElement("iframe", {
    title,
    sandbox: "allow-scripts",
    referrerPolicy: "no-referrer",
    srcDoc: sandboxDocument(html),
    style: { flex: 1, width: "100%", border: 0, background: "#ffffff" },
  });
}

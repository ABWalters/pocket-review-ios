// The document an HTML artifact runs in. The iframe is sandboxed without allow-same-origin, so the
// page sees an opaque origin: no app, no cookies, no storage. This policy also blocks the network.
// Only the page's own script and style run, and images and media may come from data: and blob: URLs.
export const SANDBOX_CSP =
  "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; " +
  "script-src 'unsafe-inline'; media-src data: blob:; frame-src 'none'; base-uri 'none'; " +
  "form-action 'none'";

// The HTML with the policy first, so it applies before any of the page's own markup. The policy goes
// after the doctype, because a doctype must come first to keep standards mode.
export function sandboxDocument(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`;
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  if (doctype) {
    const end = doctype[0].length;
    return `${html.slice(0, end)}${meta}${html.slice(end)}`;
  }
  return `${meta}${html}`;
}

// `fetch` for HTTPS GET, done by the system's curl, which verifies certificates against the system
// store and honours the proxy variables. The URL and headers, token included, go in on stdin.
import { run } from "./run.ts";
import { decodeUtf8 } from "./utf8.ts";

interface Init {
  headers?: Record<string, string>;
  redirect?: "follow" | "manual";
}

const PARALLEL = 6;
let running = 0;
const waiting: (() => void)[] = [];

// One value in a curl config file. Line breaks would start another option.
function quoted(value: string): string {
  if (/[\x00-\x1f\x7f]/.test(value)) throw new TypeError("control character in a request");
  return `"${value.replace(/[\\"]/g, "\\$&")}"`;
}

export async function curlFetch(url: string, init: Init = {}) {
  const config = [`url = ${quoted(url)}`];
  for (const [name, value] of Object.entries(init.headers ?? {})) {
    config.push(`header = ${quoted(`${name}: ${value}`)}`);
  }
  // curl drops `Authorization` when a redirect leads to another host.
  if (init.redirect !== "manual") config.push("location", "max-redirs = 3");
  if (running >= PARALLEL) await new Promise<void>((next) => waiting.push(next));
  else running++;
  try {
    const { code, out } = await run([
      // `-q` first: no `.curlrc`, which could turn certificate checks off.
      "curl", "-q", "--silent", "--show-error", "--include", "--suppress-connect-headers",
      "--globoff", "--proto", "=https", "--proto-redir", "=https",
      "--connect-timeout", "15", "--max-time", "60", "--config", "-",
    ], config.join("\n"));
    if (code !== 0) throw new TypeError(`request failed (curl ${code})`);
    return parse(out);
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

function headerEnd(bytes: Uint8Array, from: number): number {
  for (let i = from; i + 3 < bytes.length; i++) {
    if (bytes[i] === 13 && bytes[i + 1] === 10 && bytes[i + 2] === 13 && bytes[i + 3] === 10) {
      return i;
    }
  }
  return -1;
}

// `--include` writes a header block for every redirect and interim answer before the body.
function parse(bytes: Uint8Array) {
  let at = 0;
  for (;;) {
    const end = headerEnd(bytes, at);
    if (end < 0) throw new TypeError("no HTTP answer");
    const [first = "", ...lines] = decodeUtf8(bytes.subarray(at, end)).split("\r\n");
    const status = Number(first.split(" ")[1]);
    at = end + 4;
    const headers = new Map(lines.map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon).toLowerCase(), line.slice(colon + 1).trim()] as const;
    }));
    const another = decodeUtf8(bytes.subarray(at, at + 5)) === "HTTP/";
    if (another && (status < 200 || (status >= 300 && status < 400))) continue;
    const body = bytes.subarray(at);
    return {
      status,
      ok: status >= 200 && status < 300,
      headers: { get: (name: string) => headers.get(name.toLowerCase()) ?? null },
      text: async () => decodeUtf8(body),
      json: async () => JSON.parse(decodeUtf8(body)) as unknown,
    };
  }
}

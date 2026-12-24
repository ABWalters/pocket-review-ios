// The few globals the screens and React expect that QuickJS does not have. Import this first:
// React reads `setTimeout` while its modules load.
import * as os from "qjs:os";
import * as std from "qjs:std";
import { curlFetch } from "./fetch-curl.ts";
import { Url } from "./url.ts";
import { decodeUtf8 } from "./utf8.ts";

const log = (...args: unknown[]) => {
  std.err.puts(`${args.map(String).join(" ")}\n`);
  std.err.flush();
};

// `fetch` sends strings, so this is only for base64 file contents.
class Decoder {
  decode(bytes: Uint8Array) {
    return decodeUtf8(bytes);
  }
}

// Route and API queries: read one value from a string, or print an object.
class Query {
  private readonly pairs: [string, string][];
  constructor(init: string | Record<string, string>) {
    const decode = (part: string) => decodeURIComponent(part.replace(/\+/g, " "));
    this.pairs = typeof init !== "string" ? Object.entries(init) : init.split("&")
      .filter(Boolean)
      .map((pair) => {
        const [key = "", ...value] = pair.split("=");
        return [decode(key), decode(value.join("="))];
      });
  }
  get(name: string) {
    return this.pairs.find(([key]) => key === name)?.[1] ?? null;
  }
  toString() {
    return this.pairs.map((pair) => pair.map(encodeURIComponent).join("=")).join("&");
  }
}

Object.assign(globalThis, {
  process: {
    env: {
      READTHROUGH_WRAP: std.getenv("READTHROUGH_WRAP"),
      READTHROUGH_INPUTS: std.getenv("READTHROUGH_INPUTS"),
    },
  },
  // stdout carries the protocol, so every log goes to stderr.
  console: { log, info: log, warn: log, error: log, debug: log },
  setTimeout: os.setTimeout,
  clearTimeout: os.clearTimeout,
  URLSearchParams: Query,
  URL: Url,
  TextDecoder: Decoder,
  fetch: curlFetch,
});

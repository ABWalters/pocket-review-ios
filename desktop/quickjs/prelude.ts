// The few globals the screens and React expect that QuickJS does not have. Import this first:
// React reads `setTimeout` while its modules load.
import * as os from "qjs:os";
import * as std from "qjs:std";

const log = (...args: unknown[]) => {
  std.err.puts(`${args.map(String).join(" ")}\n`);
  std.err.flush();
};

// Route queries only: read one value from a string, or print an object.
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
  process: { env: { READTHROUGH_WRAP: std.getenv("READTHROUGH_WRAP") } },
  // stdout carries the protocol, so every log goes to stderr.
  console: { log, info: log, warn: log, error: log, debug: log },
  setTimeout: os.setTimeout,
  clearTimeout: os.clearTimeout,
  URLSearchParams: Query,
});

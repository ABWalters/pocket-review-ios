// JSON lines on stdin and stdout.
import * as os from "qjs:os";
import * as std from "qjs:std";
import { decodeUtf8 } from "./utf8.ts";

export function send(line: string): void {
  std.out.puts(`${line}\n`);
  std.out.flush();
}

export function receive(onLine: (line: string) => void): void {
  const chunk = new Uint8Array(4096);
  let pending: number[] = [];
  os.setReadHandler(0, () => {
    const size = os.read(0, chunk.buffer, 0, chunk.length);
    // The host has gone. Exit even if timers are still waiting.
    if (size <= 0) std.exit(0);
    // Split into lines before decoding, so a character cut by a read stays whole.
    for (const byte of chunk.subarray(0, size)) {
      if (byte !== 10) {
        pending.push(byte);
        continue;
      }
      onLine(decodeUtf8(Uint8Array.from(pending)));
      pending = [];
    }
  });
}

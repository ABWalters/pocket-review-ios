// Runs a system program, feeding it `input` on stdin and collecting its stdout. Secrets go in on
// stdin only, never on the command line, where other processes could read them.
import * as os from "qjs:os";
import { encodeUtf8 } from "./utf8.ts";

// A program that exits before reading must not take the helper down with it.
os.signal(os.SIGPIPE, undefined);

export function run(argv: string[], input = ""): Promise<{ code: number; out: Uint8Array }> {
  const [inRead, inWrite] = os.pipe()!;
  const [outRead, outWrite] = os.pipe()!;
  const pid = os.exec(argv, { block: false, stdin: inRead, stdout: outWrite });
  os.close(inRead);
  os.close(outWrite);
  const bytes = encodeUtf8(input);
  for (let at = 0, sent = 1; at < bytes.length && sent > 0; at += sent) {
    sent = os.write(inWrite, bytes.buffer, at, bytes.length - at);
  }
  os.close(inWrite);
  return new Promise((resolve) => {
    const chunks: Uint8Array[] = [];
    const chunk = new Uint8Array(65536);
    os.setReadHandler(outRead, () => {
      const size = os.read(outRead, chunk.buffer, 0, chunk.length);
      if (size > 0) return void chunks.push(chunk.slice(0, size));
      os.setReadHandler(outRead, null);
      os.close(outRead);
      const [, status] = os.waitpid(pid, 0);
      const out = new Uint8Array(chunks.reduce((total, part) => total + part.length, 0));
      chunks.reduce((at, part) => (out.set(part, at), at + part.length), 0);
      resolve({ code: status & 0x7f ? -1 : status >> 8, out });
    });
  });
}

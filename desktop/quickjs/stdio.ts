// JSON lines on stdin and stdout.
import * as os from "qjs:os";
import * as std from "qjs:std";

export function send(line: string): void {
  std.out.puts(`${line}\n`);
  std.out.flush();
}

export function receive(onLine: (line: string) => void): void {
  const chunk = new Uint8Array(4096);
  let pending = "";
  os.setReadHandler(0, () => {
    const size = os.read(0, chunk.buffer, 0, chunk.length);
    // The host has gone. Exit even if timers are still waiting.
    if (size <= 0) std.exit(0);
    // Hosts only send ASCII (press events), so bytes are characters.
    pending += String.fromCharCode(...chunk.subarray(0, size));
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    lines.forEach(onLine);
  });
}

// Downloads the pinned QuickJS-ng interpreter (a static binary) and checks it before keeping it.
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";

const VERSION = "v0.18.0";
const SHA256 = "85ded23b9fabe8c1644fc40a8d2bbdd71157affcbd807359c618cc717ee24d7d";
const URL_BASE = "https://github.com/quickjs-ng/quickjs/releases/download";

export async function fetchQuickJs(target) {
  if (process.platform !== "linux" || process.arch !== "x64") {
    throw new Error("the pinned QuickJS binary is for Linux x86-64 only");
  }
  const response = await fetch(`${URL_BASE}/${VERSION}/qjs-linux-x86_64`);
  if (!response.ok) throw new Error(`QuickJS download failed: HTTP ${response.status}`);
  const binary = Buffer.from(await response.arrayBuffer());
  const digest = createHash("sha256").update(binary).digest("hex");
  if (digest !== SHA256) throw new Error(`QuickJS checksum mismatch: got ${digest}`);
  await writeFile(target, binary, { mode: 0o755 });
}

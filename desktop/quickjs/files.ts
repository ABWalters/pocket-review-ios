// Small private files under the user's configuration directory, readable by the user alone.
import * as os from "qjs:os";
import * as std from "qjs:std";
import { encodeUtf8 } from "./utf8.ts";

const base = std.getenv("XDG_CONFIG_HOME") || `${std.getenv("HOME")}/.config`;
const directory = `${base}/readthrough`;

export function readPrivate(name: string): string | null {
  return std.loadFile(`${directory}/${name}`);
}

export function removePrivate(name: string): void {
  os.remove(`${directory}/${name}`);
}

// Written aside and renamed, so a file is never half there, and is 0600 from the start.
export function writePrivate(name: string, text: string): void {
  os.mkdir(base, 0o700);
  os.mkdir(directory, 0o700);
  const aside = `${directory}/.${name}.new`;
  os.remove(aside);
  const file = os.open(aside, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600);
  if (file < 0) throw new Error(`cannot write ${name}`);
  const bytes = encodeUtf8(text);
  const written = os.write(file, bytes.buffer, 0, bytes.length);
  os.close(file);
  if (written !== bytes.length || os.rename(aside, `${directory}/${name}`) !== 0) {
    throw new Error(`cannot write ${name}`);
  }
}

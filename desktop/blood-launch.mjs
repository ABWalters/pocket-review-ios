// Runs the React screens and the Blood window, each reading the other's lines.
// Usage: node desktop/blood-launch.mjs <build output directory>
import { spawn } from "node:child_process";
import { join, resolve } from "node:path";

const out = resolve(process.argv[2]);
const run = (command, args) => spawn(command, args, { stdio: ["pipe", "pipe", "inherit"] });
const helper = run(process.execPath, [join(out, "helper.cjs")]);
const host = run(join(out, "readthrough-blood"), []);
helper.stdout.pipe(host.stdin);
host.stdout.pipe(helper.stdin);
for (const pipe of [host.stdin, helper.stdin]) pipe.on("error", () => undefined);
for (const [child, other] of [[host, helper], [helper, host]]) {
  child.on("exit", (code) => {
    other.kill();
    process.exitCode ||= code ?? 0;
  });
}

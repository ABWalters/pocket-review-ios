import { build } from "esbuild";
import { cp, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { fetchQuickJs } from "./quickjs/fetch.mjs";

const desktop = dirname(fileURLToPath(import.meta.url));
const project = resolve(desktop, "..");
const output = resolve(process.env.READTHROUGH_OUT ?? join(project, "desktop", "dist"));
try {
  await stat(output);
  throw new Error(`output path already exists; choose a fresh READTHROUGH_OUT: ${output}`);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
await mkdir(output);

const replacements = new Map([
  ["react-native", join(desktop, "native-shim.ts")],
  ["react-native-safe-area-context", join(desktop, "safe-area-shim.ts")],
  ["lucide-react-native", join(desktop, "icons-shim.tsx")],
  [join(project, "src/storage/kv"), join(desktop, "storage-shim.ts")],
  [join(project, "src/storage/secrets"), join(desktop, "secrets-shim.ts")],
  [join(project, "src/state/router"), join(desktop, "router-shim.ts")],
  [join(project, "src/ui/AssetMedia"), join(desktop, "media-shim.tsx")],
  [join(project, "src/ui/HtmlFrame"), join(desktop, "media-shim.tsx")],
  ["react-native-svg", join(desktop, "svg-shim.tsx")],
  ...["react-native-reanimated", "react-native-gesture-handler", "react-native-worklets"]
    .map((name) => [name, join(desktop, "gesture-shim.tsx")]),
  ...["expo-audio", "expo-clipboard", "expo-file-system", "expo-video", "react-native-webview"]
    .map((name) => [name, join(desktop, "expo-shim.cjs")]),
]);
const bundle = await build({
  entryPoints: [join(desktop, "helper.tsx")],
  outfile: join(output, "helper.mjs"),
  bundle: true,
  // QuickJS is neither Node nor a browser: take each package's plain entry point.
  platform: "neutral",
  mainFields: ["module", "main"],
  format: "esm",
  target: "es2023",
  external: ["qjs:std", "qjs:os"],
  define: { "process.env.NODE_ENV": '"production"' },
  jsx: "automatic",
  metafile: true,
  plugins: [{
    name: "desktop-adapters",
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        const exact = replacements.get(args.path) ??
          replacements.get(resolve(args.resolveDir, args.path).replace(/\.tsx?$/, ""));
        return exact ? { path: exact } : undefined;
      });
    },
  }],
});
await writeFile(join(output, "module-graph.json"), JSON.stringify(bundle.metafile, null, 2));

await fetchQuickJs(join(output, "qjs"));

// The Blood window is the other host for the same helper.
if (process.env.READTHROUGH_HOST === "blood") {
  execFileSync(join(desktop, "build-blood.sh"), [output], { stdio: "inherit" });
  process.exit(0);
}

const host = join(desktop, "rune-host");
execFileSync(
  "cargo",
  ["build", "--release", "--manifest-path", join(host, "Cargo.toml")],
  {
    env: { ...process.env, CARGO_TARGET_DIR: join(output, "cargo-target") },
    stdio: "inherit",
  },
);
const binary = join(output, "cargo-target/release/readthrough-rune-host");
await cp(binary, join(output, "readthrough-rune-host"));

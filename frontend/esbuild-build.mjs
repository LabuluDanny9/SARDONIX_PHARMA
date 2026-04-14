import * as esbuild from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, "dist");
mkdirSync(dist, { recursive: true });

await esbuild.build({
  entryPoints: [join(root, "src/main.jsx")],
  bundle: true,
  outfile: join(dist, "bundle.js"),
  format: "esm",
  platform: "browser",
  target: "es2020",
  jsx: "automatic",
  jsxImportSource: "react",
  loader: { ".css": "css" },
  minify: true,
  define: {
    "process.env.NODE_ENV": '"production"',
    __API_ORIGIN_DEFAULT__: '"http://127.0.0.1:8002"',
  },
});

const html = readFileSync(join(root, "index.html"), "utf8");
writeFileSync(join(dist, "index.html"), html);
console.log("[esbuild] Build terminé → dist/");

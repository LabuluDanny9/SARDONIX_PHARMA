/**
 * Développement : bundle + serveur statique (port 5173), recompilation au fil des changements.
 * Pas de proxy : l’API est appelée en URL absolue (voir src/api.js).
 */
import * as esbuild from "esbuild";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const root = dirname(fileURLToPath(import.meta.url));
const devPort = Number(process.env.DEV_PORT || process.env.PORT) || 5173;
const apiDefault = process.env.PUBLIC_API_URL || "http://127.0.0.1:8002";

const ctx = await esbuild.context({
  entryPoints: [join(root, "src/main.jsx")],
  bundle: true,
  outfile: join(root, "bundle.js"),
  format: "esm",
  platform: "browser",
  target: "es2020",
  jsx: "automatic",
  jsxImportSource: "react",
  loader: { ".css": "css" },
  sourcemap: true,
  logLevel: "info",
  define: {
    "process.env.NODE_ENV": '"development"',
    __API_ORIGIN_DEFAULT__: JSON.stringify(apiDefault),
  },
});

await ctx.rebuild();
await ctx.watch();

const { host, port } = await ctx.serve({
  servedir: root,
  host: "127.0.0.1",
  port: devPort,
});

const h = host || "127.0.0.1";
console.log(`[esbuild] Interface : http://${h}:${port}`);
console.log(`[esbuild] API attendue : ${apiDefault} (Hypercorn : python run_api.py) — surcharge : PUBLIC_API_URL ou window.__SARDONIX_API_ORIGIN__ dans index.html`);

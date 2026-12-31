// Serve the built browser edition the way GitHub Pages does: static files under a sub-path.
// Run: npm run preview:browser (builds first), or node scripts/preview-browser.mjs after a build.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../browser/out", import.meta.url));
const base = process.env.BASE_PATH ?? "/galacticmap";
const port = Number(process.env.PORT ?? 4173);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".json": "application/json" };

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost"); // also resolves any ../
  let file = pathname.startsWith(`${base}/`) ? path.join(root, decodeURIComponent(pathname.slice(base.length))) : null;
  if (file?.endsWith(path.sep)) file += "index.html";
  const body = file?.startsWith(root + path.sep) ? await readFile(file).catch(() => null) : null;
  res.writeHead(body ? 200 : 404, { "content-type": body ? (TYPES[path.extname(file)] ?? "application/octet-stream") : "text/plain" });
  res.end(body ?? "Not found");
}).listen(port, "127.0.0.1", () => console.log(`Browser edition: http://localhost:${port}${base}/`));

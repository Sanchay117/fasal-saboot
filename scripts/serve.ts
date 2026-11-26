/**
 * Local server: the page in public/ plus the same API handlers Vercel runs.
 *   npm run dev            (pays for real if .env.local has a wallet)
 *   FORCE_DRY_RUN=1 npm run dev   (buys nothing)
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { handleEvidence, handlePlaces, handleStatus } from "../server/handler.js";

const PORT = Number(process.env.PORT) || 5174;
const ROOT = resolve("public");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
};

createServer(async (req, res) => {
  const path = new URL(req.url ?? "/", "http://x").pathname;
  try {
    if (path === "/api/evidence") return await handleEvidence(req, res);
    if (path === "/api/places") return await handlePlaces(req, res);
    if (path === "/api/status") return await handleStatus(req, res);

    const file = normalize(join(ROOT, path === "/" ? "index.html" : decodeURIComponent(path)));
    if (!file.startsWith(ROOT)) {
      res.writeHead(403).end();
      return;
    }
    const s = await stat(file).catch(() => null);
    const target = s?.isFile() ? file : join(ROOT, "index.html");
    res.writeHead(200, { "Content-Type": TYPES[extname(target)] ?? "application/octet-stream", "Cache-Control": "no-store" });
    res.end(await readFile(target));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Server error");
  }
}).listen(PORT, () => {
  console.log(`Fasal Saboot on http://localhost:${PORT} (${process.env.FORCE_DRY_RUN ? "dry run" : "pays if a wallet is set"})`);
});

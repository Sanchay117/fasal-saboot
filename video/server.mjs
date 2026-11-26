// Local server for the video renderer: the compositions, the footage, the painting
// (passed through in memory, since its CDN doesn't allow canvas use), and a route
// that saves the finished MP4 to video/out/.
import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const ROOT = resolve("video");
const OUT = join(ROOT, "out");
const ART = "https://openaccess-cdn.clevelandart.org/1973.104/1973.104_print.jpg";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".wav": "audio/wav" };

let art = null;

export function startServer(port = 5190) {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (path === "/art/bhadon.jpg") {
        art ??= Buffer.from(await (await fetch(ART)).arrayBuffer());
        res.writeHead(200, { "Content-Type": "image/jpeg" }).end(art);
        return;
      }
      if (path === "/lib/mp4-muxer.mjs") {
        res.writeHead(200, { "Content-Type": "text/javascript" }).end(await readFile(resolve("node_modules/mp4-muxer/build/mp4-muxer.mjs")));
        return;
      }
      if (path.startsWith("/save/") && req.method === "POST") {
        const name = path.slice(6).replace(/[^a-zA-Z0-9._-]/g, "");
        const chunks = [];
        for await (const c of req) chunks.push(c);
        await mkdir(join(OUT, "stills"), { recursive: true });
        const target = name.endsWith(".png") ? join(OUT, "stills", name) : join(OUT, name);
        await writeFile(target, Buffer.concat(chunks));
        res.writeHead(200).end("saved");
        return;
      }
      const file = normalize(join(ROOT, path === "/" ? "render.html" : path));
      if (!file.startsWith(ROOT) || !(await stat(file).catch(() => null))?.isFile()) {
        res.writeHead(404).end("not found");
        return;
      }
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" });
      res.end(await readFile(file));
    } catch (err) {
      console.error(err);
      if (!res.headersSent) res.writeHead(500);
      res.end("error");
    }
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

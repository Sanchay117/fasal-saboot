/**
 * Render a composition to MP4, or a few stills to check it first.
 *
 *   node video/render.mjs x                       # video/out/fasal-saboot-x.mp4
 *   node video/render.mjs demo
 *   node video/render.mjs x --stills 1,5.5,12     # video/out/stills/x-1_00.png ...
 */
import puppeteer from "puppeteer-core";
import { findChrome } from "./chrome.mjs";
import { startServer } from "./server.mjs";

const [name, flag, list] = process.argv.slice(2);
if (!["x", "demo"].includes(name)) {
  console.error("Usage: node video/render.mjs <x|demo> [--stills 1,2.5,...]");
  process.exit(1);
}

const server = await startServer(5190);
const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: true,
  protocolTimeout: 0,
  args: ["--no-first-run", "--autoplay-policy=no-user-gesture-required"],
});
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    const text = m.text();
    if (/progress|error|Error/.test(text)) console.log(`  ${text}`);
  });
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.goto("http://localhost:5190/render.html", { waitUntil: "networkidle0" });
  await page.waitForFunction(() => window.ready === true);
  const started = Date.now();
  if (flag === "--plan") {
    const p = await page.evaluate((n) => window.plan(n), name);
    console.log(`duration ${p.duration.toFixed(1)} s`);
    if (p.T) console.log("scenes:", Object.entries(p.T).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(" | "));
    for (const a of p.audio) console.log(`  voice ${a.key.padEnd(12)} at ${a.at}`);
  } else if (flag === "--stills") {
    for (const t of (list ?? "1").split(",").map(Number)) {
      await page.evaluate((n, s) => window.still(n, s), name, t);
      console.log(`still ${name} @ ${t}s`);
    }
  } else {
    if (process.env.DEBUG) await page.evaluate(() => (window.DEBUG = true));
    const r = await page.evaluate((n) => window.renderVideo(n), name);
    console.log(`${name}: ${r.frames} frames, ${(r.bytes / 1e6).toFixed(1)} MB, in ${((Date.now() - started) / 1000).toFixed(0)} s -> video/out/fasal-saboot-${name}.mp4`);
  }
} finally {
  await browser.close();
  server.close();
}

/**
 * Record real footage of the live page at phone size, for the videos.
 * Each take makes real testnet purchases on the live site (about $0.02).
 *
 *   node video/capture.mjs flood     # "Try a real past flood", then the Marathi notice
 *   node video/capture.mjs dry       # a dry recent day typed in by hand
 *
 * Writes JPEG frames and meta.json (frame times, event marks, receipts) to video/footage/<take>/.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import puppeteer from "puppeteer-core";
import { findChrome } from "./chrome.mjs";

const SITE = process.env.SITE || "https://fasal-saboot.vercel.app/";
const take = process.argv[2];
if (!["flood", "dry"].includes(take)) {
  console.error("Usage: node video/capture.mjs <flood|dry>");
  process.exit(1);
}

// The dry take needs a recent day still inside its 72-hour window: two days ago in India,
// unless DRY_DATE (YYYY-MM-DD) says otherwise.
const istDay = (offset) => new Date(Date.now() + 5.5 * 3600_000 + offset * 86400_000).toISOString().slice(0, 10);
const date = take === "flood" ? "2025-09-26" : process.env.DRY_DATE || istDay(-2);

const dir = join("video", "footage", take);
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: true,
  args: ["--no-first-run", "--hide-scrollbars", "--lang=en-IN"],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const cdp = await page.createCDPSession();
const frames = [];
const marks = [];
let n = 0;
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  const file = `${String(n++).padStart(5, "0")}.jpg`;
  frames.push({ file, t: metadata.timestamp });
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  await writeFile(join(dir, file), Buffer.from(data, "base64"));
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mark = (name) => {
  marks.push({ name, t: Date.now() / 1000 });
  console.log(`  ${name}`);
};
const smoothTo = (selector, block = "start") =>
  page.evaluate((s, b) => document.querySelector(s)?.scrollIntoView({ behavior: "smooth", block: b }), selector, block);
const settledBadges = () =>
  page.evaluate(() => [...document.querySelectorAll(".step .badge")].filter((b) => !b.classList.contains("busy") && b.textContent !== "Retrying payment").length);

await page.goto("about:blank");
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, everyNthFrame: 1 });
await page.goto(SITE, { waitUntil: "domcontentloaded" });
mark("load");

if (take === "flood") {
  await wait(4200);
  await page.tap("#example");
  mark("tap");
  await page.waitForSelector(".step", { timeout: 30_000 });
  mark("buying1");
  await page.waitForFunction(() => [...document.querySelectorAll(".step .badge")].some((b) => !b.classList.contains("busy") && b.textContent !== "Retrying payment"), { timeout: 70_000, polling: 100 });
  mark("check1");
  await page.waitForFunction(() => [...document.querySelectorAll(".step .badge")].filter((b) => !b.classList.contains("busy") && b.textContent !== "Retrying payment").length >= 2, { timeout: 70_000, polling: 100 }).catch(() => {});
  if ((await settledBadges()) >= 2) mark("check2");
  await page.waitForFunction(() => !document.getElementById("notice").hidden, { timeout: 70_000, polling: 100 });
  mark("done");
  await wait(1800);
  await smoothTo("#verdict");
  mark("verdict");
  await wait(3200);
  await smoothTo("#notice");
  mark("notice");
  await wait(1600);
  await page.tap('.tabs button[data-lang="marathi"]');
  mark("marathi");
  await wait(2800);
  await page.tap('.tabs button[data-lang="hindi"]');
  mark("hindi");
  await wait(2200);
  await page.tap('.tabs button[data-lang="english"]');
  mark("english");
  await wait(2200);
} else {
  await wait(2600);
  await smoothTo("#make");
  mark("form");
  await wait(1400);
  await page.tap("#place");
  await page.type("#place", "Ausa", { delay: 140 });
  await page.waitForSelector("#place-list li[data-i]", { visible: true, timeout: 20_000 });
  mark("suggest");
  await wait(900);
  await page.keyboard.press("Enter");
  mark("picked");
  await wait(700);
  await page.$eval("#date", (el, d) => {
    el.value = d;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, date);
  mark("date");
  await wait(700);
  await page.tap('input[value="cloudburst"] + span');
  mark("peril");
  await wait(900);
  await page.tap("#go");
  mark("go");
  await page.waitForFunction(() => !document.getElementById("notice").hidden, { timeout: 80_000, polling: 100 });
  mark("done");
  await wait(1500);
  await smoothTo("#verdict");
  mark("verdict");
  await wait(3500);
}

await cdp.send("Page.stopScreencast");
await wait(300);

// What the run produced, for the receipt scene and the captions.
const result = await page.evaluate(() => ({
  deadline: [document.getElementById("hours")?.textContent, document.getElementById("hours-label")?.textContent, document.getElementById("deadline-label")?.textContent],
  steps: [...document.querySelectorAll(".step")].map((s) => {
    const rows = Object.fromEntries([...s.querySelectorAll(".rows div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]));
    return {
      badge: s.querySelector(".badge")?.textContent,
      figure: s.querySelector(".figure .num")?.textContent,
      summary: s.querySelector(".step-summary")?.textContent,
      verify: s.querySelector(".rows a")?.href,
      seller: rows.seller ?? null,
      sellerSource: rows["seller's source"] ?? null,
      reference: Object.entries(rows).find(([k]) => /nasa|open-meteo|reference/i.test(k ?? "")) ?? null,
    };
  }),
  verdict: document.getElementById("verdict-tag")?.textContent,
  verdictText: document.getElementById("verdict-text")?.textContent,
  spend: document.getElementById("spend")?.textContent,
  notice: document.getElementById("notice-text")?.textContent,
}));

let signal = null;
const verify = result.steps.find((s) => s.verify)?.verify;
if (verify) {
  const j = await (await fetch(verify)).json().catch(() => null);
  if (j) {
    signal = {
      url: verify,
      hash: j.signal_hash,
      verified: j.verification?.verified ?? null,
      wallet: j.payload?.wallet_address ?? null,
      intent: j.payload?.intent_id ?? null,
      request: j.payload?.request ?? null,
      answer: j.payload?.response?.answer ?? null,
      source: j.payload?.response?.source ?? null,
      precipitation: j.payload?.response?.precipitation_mm ?? null,
      timestamp: j.payload?.timestamp ?? null,
    };
  }
}

await browser.close();
frames.sort((a, b) => a.t - b.t);
const t0 = frames[0]?.t ?? 0;
await writeFile(
  join(dir, "meta.json"),
  JSON.stringify(
    {
      take,
      date,
      site: SITE,
      size: { width: 780, height: 1688 },
      duration: (frames.at(-1)?.t ?? t0) - t0,
      frames: frames.map((f) => ({ file: f.file, t: +(f.t - t0).toFixed(3) })),
      marks: marks.map((m) => ({ name: m.name, t: +(m.t - t0).toFixed(3) })),
      result,
      signal,
    },
    null,
    1,
  ),
);
console.log(`${take}: ${frames.length} frames over ${((frames.at(-1)?.t ?? t0) - t0).toFixed(1)} s -> ${dir}`);
console.log(JSON.stringify(result.steps.map((s) => `${s.badge} ${s.figure ?? ""}`)), result.verdict);

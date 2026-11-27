/**
 * Check a rendered MP4 by decoding it ourselves (WebCodecs), independent of the encoder:
 * reads the MP4's tables, decodes every frame in order, and saves the frames nearest the
 * given times to video/out/stills/check-<name>-<t>.png. Also confirms Chrome can load it.
 *
 *   node video/check.mjs x 2,9,14,19,23,26
 */
import puppeteer from "puppeteer-core";
import { findChrome } from "./chrome.mjs";
import { startServer } from "./server.mjs";

const [name, list = "1"] = process.argv.slice(2);
const server = await startServer(5191);
const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true, args: ["--no-first-run"] });
try {
  const page = await browser.newPage();
  page.on("console", (m) => (/404/.test(m.text()) ? null : console.log("  " + m.text())));
  await page.goto("http://localhost:5191/render.html");
  const info = await page.evaluate(async (n, times) => {
    const url = `/out/fasal-saboot-${n}.mp4`;

    // 1. Chrome's own player accepts it.
    const v = document.createElement("video");
    v.src = url;
    await new Promise((r, j) => { v.onloadedmetadata = r; v.onerror = () => j(new Error("Chrome could not load the video")); });
    const playerDuration = v.duration;

    // 2. Read the MP4 tables.
    const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
    const dv = new DataView(buf.buffer);
    const u32 = (o) => dv.getUint32(o);
    const type = (o) => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
    const CONT = new Set(["moov", "trak", "mdia", "minf", "stbl", "dinf"]);
    const boxes = {};
    (function walk(s, e) {
      for (let p = s; p + 8 <= e; ) {
        const size = u32(p), t = type(p + 4);
        boxes[t] ??= { start: p, size, body: p + 8 };
        if (CONT.has(t)) walk(p + 8, p + size);
        p += size;
      }
    })(0, buf.length);
    // avc1 sample entry: 8-byte header + 78 bytes of fields, then child boxes (avcC).
    const avc1 = boxes.stsd.body + 8;
    let description = null, width = 0, height = 0;
    width = dv.getUint16(avc1 + 32);
    height = dv.getUint16(avc1 + 34);
    for (let p = avc1 + 86; p < avc1 + u32(avc1); ) {
      if (type(p + 4) === "avcC") description = buf.slice(p + 8, p + u32(p));
      p += u32(p);
    }
    const sizesOff = boxes.stsz.body;
    const count = u32(sizesOff + 8);
    const sizes = Array.from({ length: count }, (_, i) => u32(sizesOff + 12 + i * 4));
    const chunkCount = u32(boxes.stco.body + 4);
    const chunkOffsets = Array.from({ length: chunkCount }, (_, i) => u32(boxes.stco.body + 8 + i * 4));
    const stscN = u32(boxes.stsc.body + 4);
    const stsc = Array.from({ length: stscN }, (_, i) => ({ first: u32(boxes.stsc.body + 8 + i * 12), per: u32(boxes.stsc.body + 12 + i * 12) }));
    const keys = new Set(boxes.stss ? Array.from({ length: u32(boxes.stss.body + 4) }, (_, i) => u32(boxes.stss.body + 8 + i * 4) - 1) : [...Array(count).keys()]);
    const offsets = [];
    let s = 0;
    for (let c = 1; c <= chunkCount && s < count; c++) {
      const per = [...stsc].reverse().find((e) => e.first <= c).per;
      let off = chunkOffsets[c - 1];
      for (let k = 0; k < per && s < count; k++, s++) {
        offsets.push(off);
        off += sizes[s];
      }
    }
    const timescale = u32(boxes.mdhd.body + 12);
    const fps = timescale; // one tick per frame, as written by the renderer

    // 3. Decode every frame; save the ones nearest the requested times.
    const wanted = new Map(times.map((t) => [Math.min(count - 1, Math.round(t * fps)), t]));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    let decoded = 0;
    const saves = [];
    const decoder = new VideoDecoder({
      output: (frame) => {
        const idx = decoded++;
        if (wanted.has(idx)) {
          ctx.drawImage(frame, 0, 0);
          const t = wanted.get(idx);
          saves.push(new Promise((r) => canvas.toBlob(r, "image/png")).then((b) => fetch(`/save/check-${n}-${String(t).replace(".", "_")}.png`, { method: "POST", body: b })));
        }
        frame.close();
      },
      error: (e) => console.log("decode error " + e.message),
    });
    decoder.configure({ codec: "avc1.640028", codedWidth: width, codedHeight: height, description });
    for (let i = 0; i < count; i++) {
      decoder.decode(new EncodedVideoChunk({ type: keys.has(i) ? "key" : "delta", timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps), data: buf.subarray(offsets[i], offsets[i] + sizes[i]) }));
      if (decoder.decodeQueueSize > 8) await new Promise((r) => setTimeout(r, 1));
    }
    await decoder.flush();
    await Promise.all(saves);

    // 4. The soundtrack, if any: loudness per second (dBFS), from decoding the whole file.
    let audio = null;
    try {
      const ab = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(buf.buffer.slice(0));
      const ch = ab.getChannelData(0);
      const perSec = [];
      for (let s = 0; s < Math.floor(ab.duration); s++) {
        let sum = 0, peak = 0;
        for (let i = s * ab.sampleRate; i < (s + 1) * ab.sampleRate; i++) {
          sum += ch[i] * ch[i];
          peak = Math.max(peak, Math.abs(ch[i]));
        }
        perSec.push({ rms: 20 * Math.log10(Math.sqrt(sum / ab.sampleRate) + 1e-9), peak });
      }
      // The floor: the quietest 50 ms anywhere. Pauses between lines should be near silent;
      // a background bed (hiss, rain) would hold this around -40 dB.
      const win = Math.round(ab.sampleRate * 0.05);
      let floor = Infinity, quiet = 0, windows = 0;
      for (let i = 0; i + win <= ch.length; i += win) {
        let sum = 0;
        for (let j = i; j < i + win; j++) sum += ch[j] * ch[j];
        const db = 20 * Math.log10(Math.sqrt(sum / win) + 1e-9);
        floor = Math.min(floor, db);
        if (db < -60) quiet++;
        windows++;
      }
      audio = { duration: ab.duration, channels: ab.numberOfChannels, perSec, floor, quietShare: quiet / windows };
    } catch {
      audio = null;
    }
    return { playerDuration, width, height, frames: count, decoded, fps, audio };
  }, name, list.split(",").map(Number));
  console.log(`${name}: ${info.width}x${info.height}, ${info.frames} frames at ${info.fps} fps (${(info.frames / info.fps).toFixed(2)} s), decoded ${info.decoded}; Chrome's player reports ${info.playerDuration.toFixed(2)} s`);
  if (info.audio) {
    const a = info.audio;
    const peak = Math.max(...a.perSec.map((s) => s.peak));
    const blocks = " ▁▂▃▄▅▆▇█";
    const bar = a.perSec.map((s) => blocks[Math.max(0, Math.min(8, Math.round((s.rms + 60) / 6)))]).join("");
    console.log(`audio: ${a.channels} ch, ${a.duration.toFixed(2)} s, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS${peak >= 0.999 ? " (CLIPPING)" : ""}, floor ${a.floor.toFixed(0)} dBFS, ${Math.round(a.quietShare * 100)}% of the time below -60 dB`);
    for (let i = 0; i < bar.length; i += 60) console.log(`  ${String(i).padStart(4)}s ${bar.slice(i, i + 60)}`);
  } else console.log("audio: none");
} finally {
  await browser.close();
  server.close();
}

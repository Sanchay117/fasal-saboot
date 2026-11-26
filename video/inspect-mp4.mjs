// Print an MP4's video track tables: sample count, timing, keyframes. Usage: node video/inspect-mp4.mjs <file>
import { readFileSync } from "node:fs";

const buf = readFileSync(process.argv[2]);
const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf"]);

function walk(start, end, depth, out) {
  let p = start;
  while (p + 8 <= end) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString("latin1", p + 4, p + 8);
    let header = 8;
    if (size === 1) { size = Number(buf.readBigUInt64BE(p + 8)); header = 16; }
    if (size === 0) size = end - p;
    out.push({ type, start: p, size, header, depth });
    if (CONTAINERS.has(type)) walk(p + header, p + size, depth + 1, out);
    p += size;
  }
  return out;
}

const boxes = walk(0, buf.length, 0, []);
console.log("boxes:", boxes.map((b) => `${"  ".repeat(b.depth)}${b.type}(${b.size})`).join("\n"));
const box = (t) => boxes.find((b) => b.type === t);
const body = (b) => b.start + b.header;

const mdhd = box("mdhd");
if (mdhd) {
  const v = buf[body(mdhd)];
  const o = body(mdhd) + 4 + (v === 1 ? 16 : 8);
  const timescale = buf.readUInt32BE(o);
  const duration = v === 1 ? Number(buf.readBigUInt64BE(o + 4)) : buf.readUInt32BE(o + 4);
  console.log(`mdhd: timescale ${timescale}, duration ${duration} (${(duration / timescale).toFixed(2)} s)`);
}
const stts = box("stts");
if (stts) {
  const n = buf.readUInt32BE(body(stts) + 4);
  const entries = [];
  for (let i = 0; i < Math.min(n, 5); i++) entries.push(`${buf.readUInt32BE(body(stts) + 8 + i * 8)}x${buf.readUInt32BE(body(stts) + 12 + i * 8)}`);
  console.log(`stts: ${n} entries: ${entries.join(", ")}`);
}
const stsz = box("stsz");
if (stsz) console.log(`stsz: ${buf.readUInt32BE(body(stsz) + 8)} samples`);
const stss = box("stss");
if (stss) {
  const n = buf.readUInt32BE(body(stss) + 4);
  const s = [];
  for (let i = 0; i < Math.min(n, 6); i++) s.push(buf.readUInt32BE(body(stss) + 8 + i * 4));
  console.log(`stss: ${n} keyframes: ${s.join(", ")}...`);
} else console.log("stss: none (every sample is a keyframe)");
const ctts = box("ctts");
console.log(`ctts: ${ctts ? "present" : "none"}`);
const elst = box("elst");
if (elst) console.log(`elst: present, size ${elst.size}`);

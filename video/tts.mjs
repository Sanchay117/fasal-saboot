/**
 * Narration with Deepgram text-to-speech.
 *
 * The key is read at runtime from DEEPGRAM_KEY in the environment, or from the .env file
 * named by DEEPGRAM_ENV_FILE (only that one variable is read). It is never printed or saved.
 *
 *   node video/tts.mjs voices                 # list English voices
 *   node video/tts.mjs demo [voice]           # speak video/narration-demo.json -> video/audio/demo/*.wav
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function key() {
  if (process.env.DEEPGRAM_KEY) return process.env.DEEPGRAM_KEY.trim();
  const file = process.env.DEEPGRAM_ENV_FILE;
  if (!file) throw new Error("Set DEEPGRAM_KEY, or DEEPGRAM_ENV_FILE to a .env file that contains it.");
  const line = (await readFile(file, "utf8")).split(/\r?\n/).find((l) => /^\s*DEEPGRAM_KEY\s*=/.test(l));
  if (!line) throw new Error(`No DEEPGRAM_KEY in ${file}.`);
  return line.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
}

const [cmd, arg, voiceArg] = process.argv.slice(2);
const auth = { Authorization: `Token ${await key()}` };

if (cmd === "voices") {
  const res = await fetch("https://api.deepgram.com/v1/models", { headers: auth });
  if (!res.ok) throw new Error(`Deepgram models: HTTP ${res.status}`);
  const { tts = [] } = await res.json();
  for (const m of tts.filter((m) => (m.languages ?? []).some((l) => /^en/.test(l)) && /aura-2/.test(m.canonical_name))) {
    const md = m.metadata ?? {};
    console.log(`${m.canonical_name.padEnd(28)} ${String(md.accent ?? "").padEnd(12)} ${String(md.age ?? "").padEnd(12)} ${(md.tags ?? []).join(", ").slice(0, 80)}`);
  }
} else if (cmd === "demo" || cmd === "x") {
  const name = cmd;
  const script = JSON.parse(await readFile(join("video", `narration-${name}.json`), "utf8"));
  const voice = voiceArg ?? arg ?? script.voice;
  const dir = join("video", "audio", name);
  await mkdir(dir, { recursive: true });
  const out = [];
  for (const [i, line] of script.lines.entries()) {
    const url = `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(voice)}&encoding=linear16&sample_rate=48000&container=wav`;
    const res = await fetch(url, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ text: line.text }) });
    if (!res.ok) throw new Error(`Deepgram speak, line ${i + 1}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const wav = Buffer.from(await res.arrayBuffer());
    const file = `${String(i + 1).padStart(2, "0")}.wav`;
    await writeFile(join(dir, file), wav);
    // 16-bit mono at 48 kHz: data bytes / 96000 = seconds (header is 44 bytes).
    const seconds = (wav.length - 44) / 96000;
    out.push({ ...line, file, seconds: +seconds.toFixed(2) });
    const room = line.until ? line.until - line.at : null;
    console.log(`${file}  at ${String(line.at).padStart(6)}s  ${seconds.toFixed(2)}s${room ? `  (room ${room.toFixed(1)}s${seconds > room ? "  TOO LONG" : ""})` : ""}  ${line.text.slice(0, 60)}`);
  }
  await writeFile(join(dir, "index.json"), JSON.stringify({ voice, lines: out }, null, 1));
} else {
  console.error("Usage: node video/tts.mjs voices | demo [voice]");
  process.exit(1);
}

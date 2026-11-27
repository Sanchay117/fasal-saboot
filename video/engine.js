// Small motion-graphics engine for canvas: easing, text, cards, the painting, a phone playing footage.

export const C = {
  bg: "#0f0d0b",
  panel: "#171411",
  panel2: "#1f1b17",
  line: "#2f2923",
  line2: "#463d33",
  cream: "#f1e6d2",
  muted: "#b5a993",
  faint: "#8c8170",
  accent: "#c9482b",
  gold: "#d1a957",
  ok: "#9cc58a",
  warn: "#e0b35e",
  bad: "#ec8467",
};

export const F = {
  display: '"Fraunces", Georgia, serif',
  sans: '"IBM Plex Sans", system-ui, sans-serif',
  mono: '"IBM Plex Mono", Consolas, monospace',
  hiDisplay: '"Tiro Devanagari Hindi", "Fraunces", serif',
  hi: '"IBM Plex Sans Devanagari", "IBM Plex Sans", sans-serif',
};

const DEV = "फ़सल सबूत नुकसानीची सूचना नुकसान की सूचना मराठी हिंदी तयार 72 तासांनंतर विलंबाचे कारण भादों";

export async function loadFonts() {
  const sample = "Fasal Saboot 0123456789 mm $.:·→✓";
  const loads = [
    `500 80px ${F.display}`, `600 80px ${F.display}`, `400 80px ${F.display}`,
    `400 40px ${F.sans}`, `500 40px ${F.sans}`, `600 40px ${F.sans}`,
    `400 40px ${F.mono}`, `500 40px ${F.mono}`,
  ].map((f) => document.fonts.load(f, sample));
  loads.push(document.fonts.load(`400 80px ${F.hiDisplay}`, DEV), document.fonts.load(`400 40px ${F.hi}`, DEV), document.fonts.load(`500 40px ${F.hi}`, DEV));
  await Promise.all(loads);
  await document.fonts.ready;
}

// ---------- time ----------
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Progress of t through [a, b], 0..1. */
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  in: (t) => t * t * t,
  back: (t) => {
    const c1 = 1.5, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};
/** Fade in over `inDur` from `start`, and out over `outDur` before `end`. */
export function life(t, start, end, inDur = 0.5, outDur = 0.4) {
  if (t < start || t > end) return 0;
  return Math.min(ease.out(seg(t, start, start + inDur)), 1 - ease.in(seg(t, end - outDur, end)));
}

// Deterministic randomness, so renders repeat exactly.
export function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ---------- drawing ----------
export function font(ctx, family, size, weight = 400) {
  ctx.font = `${weight} ${size}px ${family}`;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Split text into lines that fit `maxWidth`. */
export function wrap(ctx, text, maxWidth) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

/**
 * Draw text, wrapped, with a fade-and-rise reveal driven by `p` (0..1).
 * Options: family, size, weight, color, align, lh (line height factor), maxWidth, spacing (letter spacing px), upper.
 * Returns the block height.
 */
export function text(ctx, str, x, y, o = {}) {
  const { family = F.sans, size = 32, weight = 400, color = C.cream, align = "left", lh = 1.3, maxWidth = 10000, spacing = 0, upper = false, p = 1, rise = 18 } = o;
  if (p <= 0) return 0;
  ctx.save();
  font(ctx, family, size, weight);
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  const lines = wrap(ctx, upper ? String(str).toUpperCase() : str, maxWidth);
  const e = ease.out(p);
  ctx.globalAlpha *= e;
  lines.forEach((l, i) => ctx.fillText(l, x, y + size + i * size * lh + (1 - e) * rise));
  ctx.restore();
  return lines.length * size * lh;
}

/** Headline revealed word by word, starting at `start`. */
export function words(ctx, str, x, y, t, start, o = {}) {
  const { family = F.display, size = 80, weight = 500, color = C.cream, maxWidth = 10000, lh = 1.08, stagger = 0.07, dur = 0.7, spacing = -1, alpha = 1, align = "left" } = o;
  ctx.save();
  font(ctx, family, size, weight);
  ctx.letterSpacing = `${spacing}px`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  const lines = wrap(ctx, str, maxWidth);
  let k = 0;
  lines.forEach((line, li) => {
    const total = ctx.measureText(line).width;
    let cx = align === "center" ? x - total / 2 : x;
    for (const w of line.split(" ")) {
      const p = ease.out(seg(t, start + k * stagger, start + k * stagger + dur));
      const ww = ctx.measureText(`${w} `).width;
      if (p > 0) {
        ctx.globalAlpha = alpha * p;
        ctx.fillText(w, cx, y + size + li * size * lh + (1 - p) * size * 0.35);
      }
      cx += ww;
      k++;
    }
  });
  ctx.restore();
  return lines.length * size * lh;
}

export function kicker(ctx, str, x, y, p = 1, o = {}) {
  return text(ctx, str, x, y, { family: F.mono, size: o.size ?? 20, color: o.color ?? C.muted, spacing: (o.size ?? 20) * 0.12, upper: true, p, align: o.align ?? "left", maxWidth: o.maxWidth ?? 10000, rise: 10 });
}

export function background(ctx, W, H) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
}

let grainTile = null;
/**
 * A light, still paper grain over everything. It doesn't move between frames: moving grain
 * reads as TV static once the video is compressed.
 */
export function grain(ctx, W, H, _frame, alpha = 0.03) {
  if (!grainTile) {
    grainTile = document.createElement("canvas");
    grainTile.width = grainTile.height = 256;
    const g = grainTile.getContext("2d");
    const img = g.createImageData(256, 256);
    const r = rand(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(r() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(grainTile, "repeat");
  ctx.fillRect(0, 0, W + 256, H + 256);
  ctx.restore();
}

export function vignette(ctx, W, H, strength = 0.55) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, "rgba(15,13,11,0)");
  g.addColorStop(1, `rgba(15,13,11,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// ---------- images ----------
export function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/**
 * Draw the painting cropped like CSS object-fit: cover, focused on (fx, fy) of the source,
 * scaled by `zoom` around that focus.
 */
export function cover(ctx, img, x, y, w, h, { fx = 0.5, fy = 0.5, zoom = 1, alpha = 1 } = {}) {
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * s, dh = img.height * s;
  const dx = clamp(x + w / 2 - fx * dw, x + w - dw, x);
  const dy = clamp(y + h / 2 - fy * dh, y + h - dh, y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/** A flash of lightning in the painted sky: peaks at `at`, flickers, fades. */
export function lightning(ctx, W, H, t, at, { cx = 0.72, cy = 0.12, strength = 0.75 } = {}) {
  const d = t - at;
  if (d < 0 || d > 0.6) return;
  const a = d < 0.06 ? d / 0.06 : d < 0.12 ? 1 - (d - 0.06) / 0.06 * 0.8 : d < 0.2 ? 0.2 + (d - 0.12) / 0.08 * 0.6 : 0.8 * (1 - (d - 0.2) / 0.4);
  const g = ctx.createRadialGradient(W * cx, H * cy, 0, W * cx, H * cy, Math.max(W, H) * 0.75);
  g.addColorStop(0, `rgba(255,244,222,${0.6 * a * strength})`);
  g.addColorStop(1, "rgba(255,244,222,0)");
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------- footage ----------
export class Footage {
  static async load(take) {
    const f = new Footage();
    f.take = take;
    f.meta = await (await fetch(`/footage/${take}/meta.json`)).json();
    f.cache = new Map();
    return f;
  }
  mark(name) {
    return this.meta.marks.find((m) => m.name === name)?.t ?? 0;
  }
  fileAt(ft) {
    const fr = this.meta.frames;
    let lo = 0, hi = fr.length - 1;
    if (ft <= fr[0].t) return fr[0].file;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (fr[mid].t <= ft) lo = mid;
      else hi = mid - 1;
    }
    return fr[lo].file;
  }
  async bitmap(ft) {
    const file = this.fileAt(ft);
    if (!this.cache.has(file)) {
      const blob = await (await fetch(`/footage/${this.take}/${file}`)).blob();
      this.cache.set(file, await createImageBitmap(blob));
      if (this.cache.size > 6) {
        const [oldest, bmp] = this.cache.entries().next().value;
        bmp.close();
        this.cache.delete(oldest);
      }
    }
    return this.cache.get(file);
  }
}

/**
 * A phone with the footage frame at footage time `ft` on its screen.
 * (x, y) is the top-left of the screen; scale 1 draws the 390x844 screen 1:1.
 */
export async function phone(ctx, footage, ft, x, y, scale = 1, { alpha = 1, glow = true } = {}) {
  const sw = 390 * scale, sh = 844 * scale, bz = 14 * scale, r = 46 * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (glow) {
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 80 * scale;
    ctx.shadowOffsetY = 30 * scale;
  }
  roundRect(ctx, x - bz, y - bz, sw + bz * 2, sh + bz * 2, r + bz * 0.6);
  ctx.fillStyle = "#1b1815";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = "#3a332c";
  ctx.stroke();
  roundRect(ctx, x, y, sw, sh, r);
  ctx.save();
  ctx.clip();
  const bmp = await footage.bitmap(ft);
  ctx.drawImage(bmp, x, y, sw, sh);
  ctx.restore();
  ctx.restore();
}

/** A finger-tap ripple at (x, y), `d` seconds after the tap. */
export function tapRipple(ctx, x, y, d, scale = 1) {
  if (d < 0 || d > 0.9) return;
  const p = ease.out(d / 0.9);
  ctx.save();
  ctx.globalAlpha = 1 - p;
  ctx.strokeStyle = C.cream;
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.arc(x, y, (16 + p * 46) * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = (1 - p) * 0.35;
  ctx.fillStyle = C.cream;
  ctx.beginPath();
  ctx.arc(x, y, 18 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function card(ctx, x, y, w, h, { p = 1, border = C.line, fill = C.panel, bar = null } = {}) {
  if (p <= 0) return;
  const e = ease.out(p);
  ctx.save();
  ctx.globalAlpha *= e;
  ctx.translate(0, (1 - e) * 24);
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (bar) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 10);
    ctx.clip();
    ctx.fillStyle = bar;
    ctx.fillRect(x, y, 5, h * ease.out(clamp(p * 1.4)));
    ctx.restore();
  }
  ctx.restore();
}

export function badge(ctx, label, x, y, tone, p = 1, size = 20) {
  if (p <= 0) return 0;
  const colors = { ok: [C.ok, "rgba(156,197,138,0.14)"], warn: [C.warn, "rgba(224,179,94,0.14)"], bad: [C.bad, "rgba(236,132,103,0.14)"], gold: [C.gold, "rgba(209,169,87,0.14)"] };
  const [fg, bgc] = colors[tone] ?? [C.muted, "rgba(241,230,210,0.08)"];
  ctx.save();
  font(ctx, F.mono, size, 500);
  ctx.letterSpacing = `${size * 0.08}px`;
  const label2 = label.toUpperCase();
  const w = ctx.measureText(label2).width + size * 1.3;
  const s = ease.back(clamp(p));
  ctx.translate(x + w / 2, y + size * 0.85);
  ctx.scale(s, s);
  ctx.globalAlpha *= clamp(p * 2);
  roundRect(ctx, -w / 2, -size * 0.85, w, size * 1.7, size);
  ctx.fillStyle = bgc;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label2, 0, 1);
  ctx.restore();
  return w;
}

/** Hex text that resolves left to right, deterministically per frame. */
export function scrambled(str, p, frame) {
  const r = rand(frame * 31 + 3);
  const shown = Math.floor(str.length * clamp(p));
  let out = str.slice(0, shown);
  for (let i = shown; i < str.length; i++) out += /[0-9a-fx]/i.test(str[i]) ? "0123456789abcdef"[Math.floor(r() * 16)] : str[i];
  return out;
}

/** A thin progress line, e.g. under captions. */
export function rule(ctx, x, y, w, p, color = C.accent, thickness = 2) {
  if (p <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * ease.out(clamp(p)), thickness);
}

// ---------- narration and timing ----------

/**
 * Map video time to footage time through pieces. Each piece is [from, to, speed, label]:
 * footage `from`..`to` plays at `speed` (2 = twice as fast).
 */
export function timeline(start, pieces) {
  const out = [];
  let t = start;
  for (const [f0, f1, speed = 1, label = null] of pieces) {
    const dur = (f1 - f0) / speed;
    out.push({ t0: t, t1: t + dur, f0, f1, speed, label });
    t += dur;
  }
  return {
    end: t,
    pieces: out,
    at(tt) {
      const p = out.find((s) => tt < s.t1) ?? out[out.length - 1];
      return p.f0 + (Math.min(tt, p.t1) - p.t0) * p.speed;
    },
    piece(tt) {
      return out.find((s) => tt >= s.t0 && tt < s.t1) ?? null;
    },
  };
}

/** Turn [from, to, videoSeconds, label] pieces into timeline pieces with the speed that fits. */
export const fit = (pieces) => pieces.map(([f0, f1, secs, label]) => [f0, f1, (f1 - f0) / secs, label]);

export const speedLabel = (s) => `${s >= 1 ? s.toFixed(1) : s.toFixed(2)}×`;

/** Narration clips from video/audio/<name>/index.json, with exact lengths. Empty if there are none. */
export async function loadNarration(name) {
  const res = await fetch(`/audio/${name}/index.json`).catch(() => null);
  if (!res?.ok) return {};
  const { lines } = await res.json();
  const ac = new OfflineAudioContext(1, 1, 48000);
  const out = {};
  for (const l of lines) {
    const url = `/audio/${name}/${l.file}`;
    const buf = await ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
    out[l.key] = { url, seconds: buf.duration };
  }
  return out;
}

/**
 * A narration schedule. `say(key, earliest)` places a line no earlier than `earliest` and
 * never over the previous one; `cursor` is when the voice is free again; `len(key)` is a line's length.
 */
export function narrator(voice, gap = 0.35) {
  const audio = [];
  const n = {
    audio,
    cursor: 0,
    len: (key) => voice[key]?.seconds ?? 0,
    say(key, earliest) {
      const v = voice[key];
      if (!v) return earliest;
      const at = Math.max(earliest, n.cursor);
      audio.push({ url: v.url, at, key });
      n.cursor = at + v.seconds + gap;
      return at;
    },
  };
  return n;
}

export const short = (h, a = 10, b = 8) => (h && h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h ?? "");

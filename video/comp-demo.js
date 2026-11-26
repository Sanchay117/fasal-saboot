// Demo video: 1920x1080, about 2:08, captions plus real footage of the live page.
import {
  C, F, Footage, background, badge, card, cover, ease, grain, kicker, life, lightning, loadImage, phone,
  rule, scrambled, seg, short, tapRipple, text, vignette, words,
} from "./engine.js";

/** Map video time to footage time through pieces played at different speeds. */
function timeline(start, pieces) {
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

/** Narration clips from video/audio/<name>/index.json, with exact lengths. Empty if there are none. */
async function loadNarration(name) {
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

const num = (s, re) => {
  const m = String(s ?? "").match(re);
  return m ? m[1] : null;
};

export async function create() {
  const W = 1920, H = 1080, fps = 30;
  const art = await loadImage("/art/bhadon.jpg");
  const flood = await Footage.load("flood");
  const dry = await Footage.load("dry");
  const fm = (n) => flood.mark(n);
  const dm = (n) => dry.mark(n);
  const sig = flood.meta.signal ?? {};
  const [s1 = {}, s2 = {}] = flood.meta.result.steps;
  const d1 = dry.meta.result.steps[0] ?? {};
  const fig = (s, fallback) => String(s.figure ?? fallback).replace("mm", " mm");
  const ref1 = num(s1.summary, /says ([\d.]+) mm/) ?? "38.44";
  const ref2 = num(s2.summary, /says ([\d.]+) mm/) ?? "5.47";
  const seller1 = s1.seller ?? null;
  const dryHours = dry.meta.result.deadline?.[0] ?? "2";

  // Narration (optional): each line is pinned to a moment, and scenes stretch so no line is cut off.
  const voice = await loadNarration("demo");
  const audio = [];
  let cursor = 0;
  const GAP = 0.35;
  const say = (key, earliest) => {
    const v = voice[key];
    if (!v) return;
    const at = Math.max(earliest, cursor);
    audio.push({ url: v.url, at, key });
    cursor = at + v.seconds + GAP;
  };
  // A footage piece played over a set length of video: [from, to, videoSeconds, label].
  const fit = (pieces) => pieces.map(([f0, f1, secs, label]) => [f0, f1, (f1 - f0) / secs, label]);
  const speedLabel = (s) => `${s >= 1 ? s.toFixed(1) : s.toFixed(2)}×`;

  const T = { title: 0 };
  say("title", 0.8);
  T.problem = Math.max(9, cursor + 0.5);
  say("problem", T.problem + 0.5);
  T.how = Math.max(T.problem + 16, cursor + 0.5);
  say("how", T.how + 0.4);
  T.live = Math.max(T.how + 13, cursor + 0.5);
  const live = timeline(T.live, fit([
    [fm("tap") - 1.6, fm("buying1") + 1.0, 3.4],
    [fm("buying1") + 1.0, fm("check1") - 0.2, 6.0, "payment settling on Base Sepolia"],
    [fm("check1") - 0.2, fm("check1") + 4.5, 6.5],
    [fm("check1") + 4.5, fm("check2") - 0.2, 2.5, "buying the day before"],
    [fm("check2") - 0.2, fm("verdict") + 3.2, 8.0],
  ]));
  const L = live.pieces;
  say("live.open", T.live + 0.3);
  say("live.buy1", L[1].t0 + 0.1);
  say("live.check1", L[2].t0 + 0.3);
  say("live.buy2", L[3].t0);
  say("live.check2", L[4].t0 + 0.3);
  T.receipt = Math.max(live.end, cursor + 0.3);
  say("receipt", T.receipt + 0.6);
  T.notice = Math.max(T.receipt + 14, cursor + 0.5);
  const notice = timeline(T.notice, [
    [fm("notice") - 0.4, fm("marathi") + 2.4, 0.6],
    [fm("marathi") + 2.4, flood.meta.duration, 1],
  ]);
  say("notice", T.notice + 0.5);
  T.dry = Math.max(notice.end, T.notice + 13, cursor + 0.5) + 0.3;
  const dryLine = timeline(T.dry, [
    [dm("form") - 0.4, dm("go") + 0.8, 1],
    [dm("go") + 0.8, dm("done") - 0.2, 2.5, "payment settling"],
    [dm("done") - 0.2, dry.meta.duration, 1],
  ]);
  const D = dryLine.pieces;
  const tDryGo = D[0].t1 - 0.8;
  const tDryDone = D[2].t0 + 0.2;
  say("dry.open", T.dry + 0.4);
  say("dry.go", tDryGo + 0.6);
  say("dry.done", tDryDone + 0.3);
  T.why = Math.max(dryLine.end, cursor + 0.5) + 0.3;
  say("why", T.why + 0.5);
  T.end = Math.max(T.why + 16, cursor + 0.6);
  say("end", T.end + 1.0);
  const duration = Math.max(T.end + 10, cursor + 1.5);

  // Live-demo caption moments, in video time.
  const tTap = L[0].t0 + 1.6 / L[0].speed;
  const tCheck1 = L[2].t0 + 0.2 / L[2].speed;
  const tCheck2 = L[4].t0 + 0.2 / L[4].speed;
  const tVerdict = L[4].t1 - 3.2 / L[4].speed;

  const PX = 300, PY = 118; // phone screen top-left
  const CX = 840, CW = 900; // caption column

  function caption(ctx, t, start, end, k, head, body, o = {}) {
    const a = life(t, start, end, 0.45, 0.35);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    let y = o.y ?? 300;
    if (k) {
      kicker(ctx, k, CX, y, seg(t, start, start + 0.4), { size: 20, color: o.kColor ?? C.muted });
      y += 48;
    }
    y += words(ctx, head, CX, y, t, start + 0.1, { size: o.size ?? 60, maxWidth: CW }) + 22;
    if (body) text(ctx, body, CX, y, { size: 30, color: C.muted, maxWidth: CW - 60, lh: 1.45, p: seg(t, start + 0.5, start + 1.0) });
    ctx.restore();
  }

  async function draw(ctx, t, frame) {
    background(ctx, W, H);

    // ---------- 1. Title ----------
    const a1 = life(t, 0, T.problem + 0.4, 0.8, 0.6);
    if (a1 > 0) {
      ctx.save();
      ctx.globalAlpha = a1;
      // Museum plate on the right.
      const pw = 560, ph = Math.round(pw * (art.height / art.width)), px = 1220, py = (H - ph) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.7)";
      ctx.shadowBlur = 80;
      ctx.shadowOffsetY = 30;
      ctx.fillStyle = "#000";
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
      cover(ctx, art, px, py, pw, ph, { fx: 0.5, fy: 0.5, zoom: 1 + t * 0.004, alpha: ease.out(seg(t, 0.2, 1.4)) });
      lightning(ctx, W, H, t, 2.2, { cx: 0.78, cy: 0.2, strength: 0.5 });
      kicker(ctx, "The month of Bhadon · Pahari, c. 1790 · Cleveland Museum of Art, CC0", px, py + ph + 24, seg(t, 1.2, 1.8), { size: 15, color: C.faint, maxWidth: pw });
      kicker(ctx, "Telegraph Hackathon Season II · Apps & Agents · Mission 06", 160, 300, seg(t, 0.4, 0.9), { size: 20 });
      words(ctx, "Fasal Saboot", 156, 350, t, 0.6, { size: 150, spacing: -4 });
      text(ctx, "फ़सल सबूत", 160, 530, { family: F.hiDisplay, size: 56, color: C.gold, p: seg(t, 1.3, 1.8) });
      words(ctx, "Crop-loss proof in 72 hours.", 160, 640, t, 1.8, { size: 56 });
      text(ctx, "For an insured farmer whose crop was just damaged: weather evidence and a ready-to-send loss notice.", 160, 740, { size: 30, color: C.muted, maxWidth: 880, lh: 1.45, p: seg(t, 2.6, 3.2) });
      ctx.restore();
    }

    // ---------- 2. The problem ----------
    const a2 = life(t, T.problem, T.how + 0.3, 0.6, 0.5);
    if (a2 > 0) {
      ctx.save();
      ctx.globalAlpha = a2;
      cover(ctx, art, 0, 0, W, H, { fx: 0.72, fy: 0.32, zoom: 1.6 + (t - T.problem) * 0.006, alpha: 0.38 });
      ctx.fillStyle = "rgba(15,13,11,0.55)";
      ctx.fillRect(0, 0, W, H);
      lightning(ctx, W, H, t, T.problem + 1.0, { strength: 0.5 });
      words(ctx, "A soybean farmer in Latur wakes to a flooded field.", 160, 170, t, T.problem + 0.3, { size: 72, maxWidth: 1300 });
      const el = Math.max(0, t - (T.problem + 3.2));
      const left = 72 * 3600 - Math.floor(el * el * 420);
      const hh = String(Math.floor(left / 3600)).padStart(2, "0");
      const mm = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
      const ss = String(left % 60).padStart(2, "0");
      text(ctx, `${hh}:${mm}:${ss}`, 160, 390, { family: F.mono, size: 150, weight: 500, color: C.gold, p: seg(t, T.problem + 2.8, T.problem + 3.4), spacing: -4 });
      kicker(ctx, "hours left to report the damage", 166, 590, seg(t, T.problem + 3.2, T.problem + 3.7), { size: 22, color: C.gold });
      const facts = [
        ["Local damage from flood, cloudburst or hail must be reported within 72 hours. Insurers can reject a late report.", "Lok Sabha answer, 2025 · PMFBY crop insurance"],
        ["4.19 crore farmers were covered by the scheme in 2024-25.", "Government figures, August 2025"],
      ];
      facts.forEach(([f, src], i) => {
        const s = T.problem + 5.5 + i * 2.6;
        const y = 690 + i * 150;
        rule(ctx, 160, y, 6, seg(t, s, s + 0.3), C.accent, 64);
        text(ctx, f, 200, y - 6, { size: 34, maxWidth: 1250, lh: 1.35, p: seg(t, s, s + 0.5) });
        kicker(ctx, src, 202, y + 92, seg(t, s + 0.4, s + 0.8), { size: 17, color: C.faint });
      });
      ctx.restore();
    }

    // ---------- 3. How it works ----------
    const a3 = life(t, T.how, T.live + 0.3, 0.5, 0.5);
    if (a3 > 0) {
      ctx.save();
      ctx.globalAlpha = a3;
      kicker(ctx, "How it works", 160, 200, seg(t, T.how, T.how + 0.4), { size: 22 });
      words(ctx, "Give the village and the date. Get evidence and the notice.", 160, 245, t, T.how + 0.2, { size: 64, maxWidth: 1500 });
      const cols = [
        ["01", "Pick the village and the date", "Nothing else leaves the page: no name, phone or policy number."],
        ["02", "The agent buys the rain record", "Through Telegraph, $0.01 a record, from the top-ranked seller. Then it checks the answer against NASA’s free data."],
        ["03", "Send the notice", "Hours left, a plain verdict, and a notice in Marathi, Hindi and English, with a public receipt for every record."],
      ];
      cols.forEach(([n, h, b], i) => {
        const s = T.how + 2.0 + i * 1.6;
        const x = 160 + i * 540;
        text(ctx, n, x, 520, { family: F.mono, size: 26, weight: 500, color: C.accent, p: seg(t, s, s + 0.4) });
        rule(ctx, x + 50, 538, 60, seg(t, s + 0.2, s + 0.9), C.accent, 2);
        text(ctx, h, x, 580, { family: F.display, size: 40, weight: 500, maxWidth: 470, p: seg(t, s + 0.15, s + 0.6) });
        text(ctx, b, x, 700, { size: 27, color: C.muted, maxWidth: 460, lh: 1.45, p: seg(t, s + 0.35, s + 0.8) });
      });
      ctx.restore();
    }

    // ---------- 4. Live on the page ----------
    const a4 = life(t, T.live, T.receipt + 0.3, 0.6, 0.45);
    if (a4 > 0) {
      ctx.save();
      ctx.globalAlpha = a4;
      const slide = (1 - ease.outQuint(seg(t, T.live, T.live + 0.9))) * 500;
      await phone(ctx, flood, live.at(t), PX, PY + slide, 1);
      if (t >= tTap && t < tTap + 1) tapRipple(ctx, PX + 195, PY + 698, t - tTap);
      const p = live.piece(t);
      if (p?.label) badge(ctx, `▶▶ ${speedLabel(p.speed)} · ${p.label}`, PX + 20, PY + 860, "warn", seg(t, p.t0, p.t0 + 0.3), 18);

      caption(ctx, t, T.live + 0.4, tTap + 0.6, "Live: fasal-saboot.vercel.app", "No sign-up. No wallet.", "The page pays for its records from a shared test wallet, capped at $0.06 a notice.");
      caption(ctx, t, tTap + 0.6, L[1].t0 + 0.2, "A real past flood", "Tap “Try a real past flood”.", "Ausa, in Latur district, 26 September 2025.");
      caption(ctx, t, L[1].t0 + 0.2, tCheck1, "Step 01 · recorded weather", "The agent buys that day’s rain record.", "It asks Telegraph for the intent WEATHER_FORECAST_VERIFY. Telegraph routes the request to the top-ranked seller, and the agent pays $0.01 for it over x402.");
      const a = life(t, tCheck1, L[3].t0 + 0.2, 0.4, 0.35);
      if (a > 0) {
        ctx.save();
        ctx.globalAlpha *= a;
        kicker(ctx, "Rain on 26 Sep 2025", CX, 260, 1, { size: 20 });
        text(ctx, fig(s1, "36.9mm"), CX, 300, { family: F.mono, size: 150, weight: 500, p: seg(t, tCheck1, tCheck1 + 0.4), spacing: -4 });
        text(ctx, `NASA POWER says ${ref1} mm.`, CX, 500, { family: F.display, size: 48, weight: 500, maxWidth: CW, p: seg(t, tCheck1 + 0.5, tCheck1 + 1.0) });
        badge(ctx, "✓ match", CX, 590, "ok", seg(t, tCheck1 + 0.9, tCheck1 + 1.4), 24);
        text(ctx, "NASA’s figure comes from a different weather model, free to anyone.", CX, 660, { size: 30, color: C.muted, maxWidth: CW - 60, p: seg(t, tCheck1 + 1.3, tCheck1 + 1.8) });
        if (seller1) text(ctx, `Telegraph routed this one to ${seller1}.`, CX, 720, { size: 30, color: C.muted, maxWidth: CW - 60, p: seg(t, tCheck1 + 1.8, tCheck1 + 2.3) });
        ctx.restore();
      }
      caption(ctx, t, L[3].t0 + 0.2, tCheck2, "Step 02 · the day before", "Floods build over days, so it checks the day before too.", null);
      const b = life(t, tCheck2, tVerdict + 0.2, 0.4, 0.35);
      if (b > 0) {
        ctx.save();
        ctx.globalAlpha *= b;
        kicker(ctx, "Rain on 25 Sep 2025", CX, 260, 1, { size: 20 });
        text(ctx, fig(s2, "0.2mm"), CX, 300, { family: F.mono, size: 150, weight: 500, p: seg(t, tCheck2, tCheck2 + 0.4), spacing: -4 });
        text(ctx, `NASA says ${ref2} mm. Different figures, both light rain.`, CX, 500, { family: F.display, size: 48, weight: 500, maxWidth: CW, p: seg(t, tCheck2 + 0.5, tCheck2 + 1.0) });
        badge(ctx, "both light rain", CX, 660, "ok", seg(t, tCheck2 + 0.9, tCheck2 + 1.4), 24);
        text(ctx, "It says exactly that, rather than calling it a match.", CX, 740, { size: 30, color: C.muted, p: seg(t, tCheck2 + 1.4, tCheck2 + 1.9), maxWidth: CW });
        ctx.restore();
      }
      caption(ctx, t, tVerdict + 0.2, T.receipt + 0.3, "Verdict", "It rained, but records alone may not prove the damage.", "So the notice says what was recorded, and tells the farmer to attach photos of the field.");
      ctx.restore();
    }

    // ---------- 5. The receipt ----------
    const a5 = life(t, T.receipt, T.notice + 0.3, 0.5, 0.45);
    if (a5 > 0) {
      ctx.save();
      ctx.globalAlpha = a5;
      const x = 160, y = 200, w = 860, h = 640, s = T.receipt;
      card(ctx, x, y, w, h, { p: seg(t, s, s + 0.6), bar: C.gold });
      kicker(ctx, "Public receipt on Telegraph", x + 50, y + 48, seg(t, s + 0.2, s + 0.6), { size: 20, color: C.gold });
      const hash = short(sig.hash ?? "", 16, 12);
      text(ctx, scrambled(hash, seg(t, s + 0.4, s + 1.4), frame), x + 50, y + 96, { family: F.mono, size: 40, weight: 500, p: seg(t, s + 0.3, s + 0.6) });
      const req = sig.request ?? {};
      const rows = [
        ["verified", sig.verified === false ? "false" : "true ✓", C.ok],
        ["asked", `${req.params?.date ?? req.date ?? "2025-09-26"} · ${req.params?.location ?? req.location ?? "Ausa, Latur"}`.slice(0, 44), C.cream],
        ["answered", sig.precipitation != null ? `${sig.precipitation} mm` : fig(s1, "36.9mm"), C.cream],
        ["paid by", short(sig.wallet ?? "", 8, 6), C.cream],
        ["network", "Base Sepolia testnet", C.cream],
        ["recorded", sig.timestamp ? String(sig.timestamp).replace("T", " ").slice(0, 19) + " UTC" : "26 Nov 2026", C.cream],
      ];
      rows.forEach(([k, v, col], i) => {
        const p = seg(t, s + 1.0 + i * 0.15, s + 1.5 + i * 0.15);
        text(ctx, k, x + 50, y + 210 + i * 66, { family: F.mono, size: 26, color: C.faint, p });
        text(ctx, v, x + w - 50, y + 210 + i * 66, { family: F.mono, size: 26, color: col, p, align: "right" });
      });
      kicker(ctx, short(String(sig.url ?? "").replace("https://", ""), 44, 10), x + 50, y + h - 60, seg(t, s + 2, s + 2.5), { size: 16, color: C.faint });
      const R = 1120;
      kicker(ctx, "Every record has one", R, 260, seg(t, s + 0.6, s + 1.0), { size: 20 });
      words(ctx, "Anyone can check where each number came from.", R, 305, t, s + 0.8, { size: 56, maxWidth: 680 });
      text(ctx, "What it proves: which source said what, and when, and that nobody typed the number in.", R, 560, { size: 30, color: C.cream, maxWidth: 660, lh: 1.45, p: seg(t, s + 3.0, s + 3.5) });
      text(ctx, "What it doesn’t: that rain fell in this exact field. That’s what the photos are for.", R, 720, { size: 30, color: C.muted, maxWidth: 660, lh: 1.45, p: seg(t, s + 5.0, s + 5.5) });
      ctx.restore();
    }

    // ---------- 6. The notice ----------
    const a6 = life(t, T.notice, T.dry + 0.3, 0.5, 0.45);
    if (a6 > 0) {
      ctx.save();
      ctx.globalAlpha = a6;
      await phone(ctx, flood, notice.at(t), PX, PY + (1 - ease.outQuint(seg(t, T.notice, T.notice + 0.8))) * 400, 1);
      const s = T.notice;
      kicker(ctx, "The notice", CX, 230, seg(t, s + 0.3, s + 0.7), { size: 20 });
      words(ctx, "Ready to send in Marathi, Hindi and English.", CX, 275, t, s + 0.4, { size: 60, maxWidth: CW });
      text(ctx, "Crop, cause and dates in the reader’s own language, with blanks for the name and policy number.", CX, 470, { size: 30, color: C.muted, maxWidth: CW - 60, lh: 1.45, p: seg(t, s + 1.2, s + 1.7) });
      const q = seg(t, s + 4.0, s + 4.6);
      card(ctx, CX, 620, CW - 40, 260, { p: q, bar: C.accent });
      kicker(ctx, "When the 72 hours have passed", CX + 40, 650, q, { size: 18, color: C.accent });
      text(ctx, "(72 तासांनंतर; विलंबाचे कारण खाली दिले आहे)", CX + 40, 690, { family: F.hi, size: 34, p: seg(t, s + 4.3, s + 4.8), maxWidth: CW - 120 });
      text(ctx, "“After 72 hours; the reason for the delay is given below.” The notice never claims to be on time when it isn’t.", CX + 40, 760, { size: 26, color: C.muted, p: seg(t, s + 4.8, s + 5.3), maxWidth: CW - 120, lh: 1.4 });
      ctx.restore();
    }

    // ---------- 7. A failure case ----------
    const a7 = life(t, T.dry, T.why + 0.3, 0.6, 0.45);
    if (a7 > 0) {
      ctx.save();
      ctx.globalAlpha = a7;
      await phone(ctx, dry, dryLine.at(t), PX, PY + (1 - ease.outQuint(seg(t, T.dry, T.dry + 0.8))) * 400, 1);
      const p = dryLine.piece(t);
      if (p?.label) badge(ctx, `▶▶ ${speedLabel(p.speed)} · ${p.label}`, PX + 20, PY + 860, "warn", seg(t, p.t0, p.t0 + 0.3), 18);
      caption(ctx, t, T.dry + 0.3, tDryGo + 0.4, "A failure case", "A dry day, typed in by hand.", "Ausa, 24 November 2026, cloudburst. A farmer reporting damage that the records don’t back up.");
      caption(ctx, t, tDryGo + 0.4, tDryDone, "Hours left", `${dryHours} hours left to report.`, "Counted from the start of the day of the damage, so a notice sent in time is never late.");
      const c = life(t, tDryDone, T.why + 0.3, 0.4, 0.35);
      if (c > 0) {
        ctx.save();
        ctx.globalAlpha *= c;
        kicker(ctx, "Rain on 24 Nov 2026", CX, 250, 1, { size: 20 });
        text(ctx, fig(d1, "0mm"), CX, 290, { family: F.mono, size: 150, weight: 500, p: seg(t, tDryDone, tDryDone + 0.4), spacing: -4 });
        words(ctx, "So it keeps weather out of the notice, instead of weakening the claim.", CX, 480, t, tDryDone + 0.6, { size: 48, maxWidth: CW });
        text(ctx, "NASA publishes about 3 days late, and this seller didn’t name its source, so the page doesn’t call the check independent.", CX, 680, { size: 28, color: C.muted, maxWidth: CW - 60, lh: 1.45, p: seg(t, tDryDone + 2.2, tDryDone + 2.7) });
        ctx.restore();
      }
      ctx.restore();
    }

    // ---------- 8. Why Telegraph, and the limits ----------
    const a8 = life(t, T.why, T.end + 0.3, 0.5, 0.45);
    if (a8 > 0) {
      ctx.save();
      ctx.globalAlpha = a8;
      const s = T.why;
      kicker(ctx, "Why Telegraph", 160, 200, seg(t, s, s + 0.4), { size: 22, color: C.gold });
      const why = [
        "A cent per record, paid per request. No data contract.",
        "Routed to the top-ranked seller for each request.",
        "A public receipt for every answer.",
        "Better sellers (station or satellite rainfall) can join without new code.",
      ];
      why.forEach((w, i) => text(ctx, w, 160, 260 + i * 110, { family: F.display, size: 38, weight: 500, maxWidth: 720, lh: 1.2, p: seg(t, s + 0.5 + i * 0.5, s + 1.0 + i * 0.5) }));
      kicker(ctx, "Limits, honestly", 1040, 200, seg(t, s + 2.4, s + 2.8), { size: 22, color: C.accent });
      const lim = [
        "Weather records are modelled on a grid, not a rain gauge in the field.",
        "Weather can’t confirm hail. Photos are the evidence there.",
        "Testnet only. No customers yet. It drafts; the farmer sends.",
      ];
      lim.forEach((w, i) => text(ctx, w, 1040, 260 + i * 140, { size: 32, color: C.muted, maxWidth: 720, lh: 1.4, p: seg(t, s + 3.0 + i * 0.5, s + 3.5 + i * 0.5) }));
      ctx.restore();
    }

    // ---------- 9. End ----------
    const a9 = ease.out(seg(t, T.end, T.end + 0.8));
    if (a9 > 0) {
      ctx.save();
      ctx.globalAlpha = a9;
      cover(ctx, art, 0, 0, W, H, { fx: 0.72, fy: 0.3, zoom: 1.6 + (t - T.end) * 0.01, alpha: 0.45 });
      ctx.fillStyle = "rgba(15,13,11,0.6)";
      ctx.fillRect(0, 0, W, H);
      lightning(ctx, W, H, t, T.end + 1.2, { strength: 0.5 });
      words(ctx, "Fasal Saboot", W / 2, 250, t, T.end + 0.2, { size: 150, align: "center", spacing: -4 });
      text(ctx, "फ़सल सबूत", W / 2, 430, { family: F.hiDisplay, size: 58, color: C.gold, align: "center", p: seg(t, T.end + 0.6, T.end + 1.1) });
      const pw = 700, ph = 90, px = W / 2 - pw / 2, py = 580;
      const pp = seg(t, T.end + 0.9, T.end + 1.4);
      if (pp > 0) {
        ctx.save();
        ctx.globalAlpha *= ease.out(pp);
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 10);
        ctx.fillStyle = C.accent;
        ctx.fill();
        ctx.restore();
        text(ctx, "fasal-saboot.vercel.app", W / 2, py + 24, { family: F.mono, size: 38, weight: 500, align: "center", p: pp });
      }
      kicker(ctx, "Code and tutorial: github.com/Sanchay117/fasal-saboot", W / 2, 730, seg(t, T.end + 1.3, T.end + 1.8), { size: 22, align: "center" });
      kicker(ctx, "Built on Telegraph · Base Sepolia testnet · Telegraph Hackathon Season II", W / 2, 780, seg(t, T.end + 1.5, T.end + 2.0), { size: 20, align: "center", color: C.faint });
      if (audio.length) kicker(ctx, "Narration: AI voice (Deepgram Aura) · rain and thunder synthesised", W / 2, 820, seg(t, T.end + 1.7, T.end + 2.2), { size: 16, align: "center", color: C.faint });
      ctx.restore();
    }

    vignette(ctx, W, H, 0.45);
    grain(ctx, W, H, frame, 0.05);
  }

  const thunder = [2.2, T.problem + 1.0, T.end + 1.2];
  return { width: W, height: H, fps, duration, bitrate: 7_000_000, draw, T, audio, rain: audio.length ? 0.018 : 0, thunder: audio.length ? thunder : [] };
}

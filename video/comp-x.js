// X / social clip: 1080x1080, 27 s, captions only (X autoplays muted).
import {
  C, F, Footage, background, badge, card, cover, ease, grain, kicker, life, lightning, loadImage, phone,
  rule, scrambled, seg, short, tapRipple, text, vignette, words,
} from "./engine.js";

export async function create() {
  const W = 1080, H = 1080, fps = 30, duration = 27;
  const art = await loadImage("/art/bhadon.jpg");
  const flood = await Footage.load("flood");
  const sig = flood.meta.signal ?? {};
  const m = (n) => flood.mark(n);
  const steps = flood.meta.result.steps;
  const first = steps[0] ?? {};

  // Footage time for each moment of scene 3 (7.0–17.5 s): real time, then 3x through the payment wait.
  const TAP = m("tap"), CHECK1 = m("check1");
  const ft3 = (t) => {
    if (t < 8.6) return TAP - 1.2 + (t - 7.4);
    if (t < 10.6) return TAP + (t - 8.6);
    if (t < 13.3) return TAP + 2 + ((t - 10.6) / 2.7) * (CHECK1 - TAP - 2);
    return CHECK1 + (t - 13.3);
  };

  async function draw(ctx, t, frame) {
    background(ctx, W, H);

    // Painting behind scenes 1–2 and the end card.
    const artA = Math.max(1 - ease.in(seg(t, 6.4, 7.2)), ease.out(seg(t, 24.0, 24.8)));
    if (artA > 0) {
      const z = 1.9 + t * 0.008;
      cover(ctx, art, 0, 0, W, H, { fx: 0.72, fy: 0.3, zoom: z, alpha: artA });
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(15,13,11,0.45)");
      g.addColorStop(0.45, "rgba(15,13,11,0.35)");
      g.addColorStop(1, "rgba(15,13,11,0.92)");
      ctx.save();
      ctx.globalAlpha = artA;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      for (const at of [0.9, 2.7, 25.0]) lightning(ctx, W, H, t, at, { strength: artA });
    }

    // 1. The flood (0–3.4)
    const s1 = life(t, 0.2, 3.5, 0.4, 0.35);
    if (s1 > 0) {
      ctx.save();
      ctx.globalAlpha = s1;
      kicker(ctx, "For insured farmers in India", 72, 600, seg(t, 0.3, 0.9), { size: 22 });
      words(ctx, "Flood took the crop.", 70, 640, t, 0.6, { size: 104, maxWidth: 940 });
      ctx.restore();
    }

    // 2. The clock (3.4–7.0)
    const s2 = life(t, 3.4, 7.0, 0.4, 0.4);
    if (s2 > 0) {
      ctx.save();
      ctx.globalAlpha = s2;
      const el = Math.max(0, t - 3.7);
      const left = 72 * 3600 - Math.floor(el * el * 900);
      const hh = String(Math.floor(left / 3600)).padStart(2, "0");
      const mm = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
      const ss = String(left % 60).padStart(2, "0");
      text(ctx, `${hh}:${mm}:${ss}`, W / 2, 250, { family: F.mono, size: 168, weight: 500, color: C.gold, align: "center", p: seg(t, 3.45, 3.9), spacing: -4 });
      kicker(ctx, "hours left to report", W / 2, 460, seg(t, 3.7, 4.2), { size: 22, align: "center", color: C.gold });
      words(ctx, "The 72-hour clock started.", W / 2, 560, t, 3.9, { size: 72, align: "center", maxWidth: 960 });
      text(ctx, "Local crop damage must be reported within 72 hours, or the claim can be rejected.", W / 2, 700, { size: 32, color: C.muted, align: "center", maxWidth: 820, p: seg(t, 4.6, 5.2), lh: 1.4 });
      kicker(ctx, "PMFBY crop insurance · Lok Sabha answer", W / 2, 840, seg(t, 5.0, 5.5), { size: 18, align: "center", color: C.faint });
      ctx.restore();
    }

    // 3. Live on the page (7.0–17.5)
    const s3 = life(t, 7.0, 17.6, 0.6, 0.45);
    if (s3 > 0) {
      ctx.save();
      ctx.globalAlpha = s3;
      const slide = (1 - ease.outQuint(seg(t, 7.0, 7.9))) * 420;
      const sx = 620, sy = 128 + slide, sc = 0.98;
      await phone(ctx, flood, ft3(t), sx, sy, sc);
      if (t >= 8.6 && t < 9.6) tapRipple(ctx, sx + 195 * sc, sy + 698 * sc, t - 8.6, sc);

      const L = 72, CW = 480;
      // a. the case
      const a = life(t, 7.4, 10.5, 0.5, 0.3);
      if (a > 0) {
        ctx.save();
        ctx.globalAlpha *= a;
        kicker(ctx, "Live on fasal-saboot.vercel.app", L, 300, 1, { size: 18 });
        words(ctx, "A real past flood: Ausa, Latur, 26 Sep 2025.", L, 340, t, 7.6, { size: 54, maxWidth: CW });
        text(ctx, "Tap. No sign-up, no wallet.", L, 600, { size: 28, color: C.muted, p: seg(t, 8.6, 9.1) });
        ctx.restore();
      }
      // b. buying
      const b = life(t, 10.6, 13.3, 0.4, 0.3);
      if (b > 0) {
        ctx.save();
        ctx.globalAlpha *= b;
        kicker(ctx, "Step 01 · recorded weather", L, 300, 1, { size: 18 });
        words(ctx, "The agent buys that day’s rain record.", L, 340, t, 10.7, { size: 54, maxWidth: CW });
        text(ctx, "Through Telegraph · $0.01 · paid per request", L, 560, { family: F.mono, size: 22, color: C.gold, p: seg(t, 11.0, 11.5) });
        badge(ctx, "▶▶ 3× · payment settling", L, 640, "warn", seg(t, 10.8, 11.3), 18);
        ctx.restore();
      }
      // c. the answer
      const c = life(t, 13.3, 17.6, 0.4, 0.4);
      if (c > 0) {
        ctx.save();
        ctx.globalAlpha *= c;
        kicker(ctx, "Rain on 26 Sep 2025", L, 260, 1, { size: 18 });
        text(ctx, `${first.figure ?? "36.9mm"}`.replace("mm", " mm"), L, 290, { family: F.mono, size: 120, weight: 500, p: seg(t, 13.35, 13.8), spacing: -3 });
        text(ctx, "NASA POWER says 38.44 mm.", L, 455, { family: F.display, size: 44, weight: 500, p: seg(t, 13.8, 14.3), maxWidth: CW });
        badge(ctx, "✓ match", L, 600, "ok", seg(t, 14.2, 14.7), 22);
        text(ctx, "Checked against NASA before it goes in the notice.", L, 665, { size: 26, color: C.muted, p: seg(t, 14.6, 15.1), maxWidth: CW, lh: 1.4 });
        ctx.restore();
      }
      ctx.restore();
    }

    // 4. The receipt (17.5–21.0)
    const s4 = life(t, 17.5, 21.1, 0.5, 0.4);
    if (s4 > 0) {
      ctx.save();
      ctx.globalAlpha = s4;
      const x = 110, y = 230, w = 860, h = 500;
      card(ctx, x, y, w, h, { p: seg(t, 17.5, 18.1), bar: C.gold });
      kicker(ctx, "Public receipt on Telegraph", x + 48, y + 44, seg(t, 17.7, 18.1), { size: 20, color: C.gold });
      const hash = short(sig.hash ?? "0x40fbd360f37efbc69d43ed52851b63a8f15f12b121cd8b896f46bef7fe4b779e", 14, 10);
      text(ctx, scrambled(hash, seg(t, 17.9, 18.7), frame), x + 48, y + 90, { family: F.mono, size: 46, weight: 500, p: seg(t, 17.8, 18.1) });
      const rows = [
        ["verified", sig.verified === false ? "false" : "true ✓", C.ok],
        ["asked", "rain at Ausa on 26 Sep 2025", C.cream],
        ["answered", "36.9 mm", C.cream],
        ["paid by", short(sig.wallet ?? "0xA321F2AC92A2e1089Aeee5188D1873953DDBe3BB", 8, 6), C.cream],
        ["network", "Base Sepolia testnet", C.cream],
      ];
      rows.forEach(([k, v, col], i) => {
        const p = seg(t, 18.4 + i * 0.12, 18.9 + i * 0.12);
        text(ctx, k, x + 48, y + 190 + i * 54, { family: F.mono, size: 26, color: C.faint, p });
        text(ctx, v, x + w - 48, y + 190 + i * 54, { family: F.mono, size: 26, color: col, p, align: "right" });
      });
      words(ctx, "Anyone can check where each number came from.", W / 2, 785, t, 19.0, { size: 48, align: "center", maxWidth: 720 });
      ctx.restore();
    }

    // 5. The notice (21.0–24.2)
    const s5 = life(t, 21.0, 24.3, 0.4, 0.4);
    if (s5 > 0) {
      ctx.save();
      ctx.globalAlpha = s5;
      kicker(ctx, "The notice, ready to send", W / 2, 300, seg(t, 21.1, 21.5), { size: 22, align: "center" });
      const langs = [
        { s: 21.2, word: "नुकसानीची सूचना", name: "मराठी", fam: F.hiDisplay },
        { s: 22.2, word: "नुकसान की सूचना", name: "हिंदी", fam: F.hiDisplay },
        { s: 23.2, word: "Loss notice", name: "English", fam: F.display },
      ];
      for (const l of langs) {
        const a = life(t, l.s, l.s + 1.05, 0.3, 0.3);
        if (a <= 0) continue;
        text(ctx, l.word, W / 2, 420, { family: l.fam, size: 104, weight: l.fam === F.display ? 500 : 400, align: "center", p: a, rise: 30 });
        text(ctx, l.name, W / 2, 580, { family: l.fam === F.display ? F.mono : F.hi, size: 30, color: C.gold, align: "center", p: a });
      }
      rule(ctx, W / 2 - 160, 660, 320, seg(t, 21.3, 23.9), C.accent, 2);
      text(ctx, "In Marathi, Hindi and English. If it’s past 72 hours, it says so and asks why.", W / 2, 700, { size: 30, color: C.muted, align: "center", maxWidth: 780, p: seg(t, 21.6, 22.1), lh: 1.4 });
      ctx.restore();
    }

    // 6. End card (24.2–27.0)
    const s6 = ease.out(seg(t, 24.3, 24.9));
    if (s6 > 0) {
      ctx.save();
      ctx.globalAlpha = s6;
      kicker(ctx, "Crop-loss proof in 72 hours", W / 2, 300, 1, { size: 22, align: "center" });
      words(ctx, "Fasal Saboot", W / 2, 350, t, 24.35, { size: 132, align: "center", spacing: -3 });
      text(ctx, "फ़सल सबूत", W / 2, 510, { family: F.hiDisplay, size: 56, color: C.gold, align: "center", p: seg(t, 24.8, 25.3) });
      const pw = 620, ph = 84, px = W / 2 - pw / 2, py = 650;
      const pp = seg(t, 25.0, 25.5);
      if (pp > 0) {
        ctx.save();
        ctx.globalAlpha *= ease.out(pp);
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 10);
        ctx.fillStyle = C.accent;
        ctx.fill();
        ctx.restore();
        text(ctx, "fasal-saboot.vercel.app", W / 2, py + 22, { family: F.mono, size: 34, weight: 500, align: "center", p: pp });
      }
      kicker(ctx, "Built on @Telegraphprotoc · Base Sepolia testnet", W / 2, 790, seg(t, 25.4, 25.9), { size: 19, align: "center", color: C.faint });
      kicker(ctx, "Telegraph Hackathon Season II", W / 2, 826, seg(t, 25.5, 26.0), { size: 19, align: "center", color: C.faint });
      ctx.restore();
    }

    vignette(ctx, W, H, 0.5);
    grain(ctx, W, H, frame, 0.06);
  }

  return { width: W, height: H, fps, duration, bitrate: 6_000_000, draw, rain: 0.02, thunder: [0.9, 2.7, 25.0] };
}

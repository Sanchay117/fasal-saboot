// X / social clip: 1080x1080, narrated, with captions for anyone watching muted.
// Scene lengths stretch to fit the narration in video/audio/x/.
import {
  C, F, Footage, background, badge, card, cover, ease, fit, grain, kicker, life, lightning, loadImage, loadNarration,
  narrator, phone, rule, scrambled, seg, short, speedLabel, tapRipple, text, timeline, vignette, words,
} from "./engine.js";

export async function create() {
  const W = 1080, H = 1080, fps = 30;
  const art = await loadImage("/art/bhadon.jpg");
  const flood = await Footage.load("flood");
  const sig = flood.meta.signal ?? {};
  const m = (n) => flood.mark(n);
  const first = flood.meta.result.steps[0] ?? {};
  const TAP = m("tap"), CHECK1 = m("check1");

  // ----- timing, driven by the narration -----
  const nar = narrator(await loadNarration("x"), 0.3);
  const T = { s1: 0 };
  nar.say("x.flood", 0.6);
  T.s2 = Math.max(3.4, nar.cursor + 0.2);
  nar.say("x.clock", T.s2 + 0.3);
  T.s3 = Math.max(T.s2 + 3.6, nar.cursor + 0.2);
  // The still hero takes the slack; the tap and the page's scroll fade play at real speed,
  // since slowing the fade leaves the phone dark for a beat.
  const phoneLine = timeline(T.s3 + 0.4, fit([
    [TAP - 2.4, TAP, Math.max(1.4, nar.len("x.case") + 0.5 - 2.0)],
    [TAP, TAP + 2.0, 2.0],
    [TAP + 2.0, CHECK1, Math.max(2.7, nar.len("x.buy") + 0.4), "payment settling"],
    [CHECK1, CHECK1 + 4.2, Math.max(4.2, nar.len("x.answer") + 0.8)],
  ]));
  const [A, , B, Cp] = phoneLine.pieces;
  const tTap = A.t1;
  nar.say("x.case", T.s3 + 0.3);
  nar.say("x.buy", B.t0 + 0.1);
  nar.say("x.answer", Cp.t0 + 0.2);
  T.s4 = Math.max(Cp.t1, nar.cursor + 0.2);
  nar.say("x.receipt", T.s4 + 0.5);
  T.s5 = Math.max(T.s4 + 3.6, nar.cursor + 0.2);
  nar.say("x.notice", T.s5 + 0.3);
  T.s6 = Math.max(T.s5 + 3.3, nar.cursor + 0.2);
  nar.say("x.end", T.s6 + 0.5);
  const duration = Math.max(T.s6 + 2.8, nar.cursor + 0.6);

  async function draw(ctx, t, frame) {
    background(ctx, W, H);

    // Painting behind scenes 1–2 and the end card.
    const artA = Math.max(1 - ease.in(seg(t, T.s3 - 0.6, T.s3 + 0.2)), ease.out(seg(t, T.s6 - 0.2, T.s6 + 0.6)));
    if (artA > 0) {
      cover(ctx, art, 0, 0, W, H, { fx: 0.72, fy: 0.3, zoom: 1.9 + t * 0.006, alpha: artA });
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(15,13,11,0.45)");
      g.addColorStop(0.45, "rgba(15,13,11,0.35)");
      g.addColorStop(1, "rgba(15,13,11,0.92)");
      ctx.save();
      ctx.globalAlpha = artA;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      for (const at of [0.9, T.s2 + 0.4, T.s6 + 0.8]) lightning(ctx, W, H, t, at, { strength: artA });
    }

    // 1. The flood
    const s1 = life(t, 0.2, T.s2 + 0.1, 0.4, 0.35);
    if (s1 > 0) {
      ctx.save();
      ctx.globalAlpha = s1;
      kicker(ctx, "For insured farmers in India", 72, 600, seg(t, 0.3, 0.9), { size: 22 });
      words(ctx, "Flood took the crop.", 70, 640, t, 0.6, { size: 104, maxWidth: 940 });
      ctx.restore();
    }

    // 2. The clock
    const s2 = life(t, T.s2, T.s3, 0.4, 0.4);
    if (s2 > 0) {
      ctx.save();
      ctx.globalAlpha = s2;
      const el = Math.max(0, t - (T.s2 + 0.3));
      const left = 72 * 3600 - Math.floor(el * el * 900);
      const hh = String(Math.floor(left / 3600)).padStart(2, "0");
      const mm = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
      const ss = String(left % 60).padStart(2, "0");
      text(ctx, `${hh}:${mm}:${ss}`, W / 2, 250, { family: F.mono, size: 168, weight: 500, color: C.gold, align: "center", p: seg(t, T.s2 + 0.05, T.s2 + 0.5), spacing: -4 });
      kicker(ctx, "hours left to report", W / 2, 460, seg(t, T.s2 + 0.3, T.s2 + 0.8), { size: 22, align: "center", color: C.gold });
      words(ctx, "The 72-hour clock started.", W / 2, 560, t, T.s2 + 0.5, { size: 72, align: "center", maxWidth: 960 });
      text(ctx, "Local crop damage must be reported within 72 hours, or the claim can be rejected.", W / 2, 700, { size: 32, color: C.muted, align: "center", maxWidth: 820, p: seg(t, T.s2 + 1.2, T.s2 + 1.8), lh: 1.4 });
      kicker(ctx, "PMFBY crop insurance · Lok Sabha answer", W / 2, 840, seg(t, T.s2 + 1.6, T.s2 + 2.1), { size: 18, align: "center", color: C.faint });
      ctx.restore();
    }

    // 3. Live on the page
    const s3 = life(t, T.s3, T.s4 + 0.1, 0.6, 0.45);
    if (s3 > 0) {
      ctx.save();
      ctx.globalAlpha = s3;
      const slide = (1 - ease.outQuint(seg(t, T.s3, T.s3 + 0.9))) * 420;
      const sx = 620, sy = 128 + slide, sc = 0.98;
      await phone(ctx, flood, phoneLine.at(t), sx, sy, sc);
      if (t >= tTap && t < tTap + 1) tapRipple(ctx, sx + 195 * sc, sy + 698 * sc, t - tTap, sc);

      const L = 72, CW = 480;
      const a = life(t, T.s3 + 0.4, B.t0, 0.5, 0.3);
      if (a > 0) {
        ctx.save();
        ctx.globalAlpha *= a;
        kicker(ctx, "Live on fasal-saboot.vercel.app", L, 300, 1, { size: 18 });
        words(ctx, "A real past flood: Ausa, Latur, 26 Sep 2025.", L, 340, t, T.s3 + 0.6, { size: 54, maxWidth: CW });
        text(ctx, "Tap. No sign-up, no wallet.", L, 600, { size: 28, color: C.muted, p: seg(t, tTap, tTap + 0.5) });
        ctx.restore();
      }
      const b = life(t, B.t0, Cp.t0, 0.4, 0.3);
      if (b > 0) {
        ctx.save();
        ctx.globalAlpha *= b;
        kicker(ctx, "Step 01 · recorded weather", L, 300, 1, { size: 18 });
        words(ctx, "The agent buys that day’s rain record.", L, 340, t, B.t0 + 0.1, { size: 54, maxWidth: CW });
        text(ctx, "Through Telegraph · $0.01 · paid per request", L, 560, { family: F.mono, size: 22, color: C.gold, p: seg(t, B.t0 + 0.4, B.t0 + 0.9) });
        badge(ctx, `▶▶ ${speedLabel(B.speed)} · payment settling`, L, 640, "warn", seg(t, B.t0 + 0.2, B.t0 + 0.7), 18);
        ctx.restore();
      }
      const c = life(t, Cp.t0, T.s4 + 0.1, 0.4, 0.4);
      if (c > 0) {
        ctx.save();
        ctx.globalAlpha *= c;
        kicker(ctx, "Rain on 26 Sep 2025", L, 260, 1, { size: 18 });
        text(ctx, `${first.figure ?? "36.9mm"}`.replace("mm", " mm"), L, 290, { family: F.mono, size: 120, weight: 500, p: seg(t, Cp.t0 + 0.05, Cp.t0 + 0.5), spacing: -3 });
        text(ctx, "NASA POWER says 38.44 mm.", L, 455, { family: F.display, size: 44, weight: 500, p: seg(t, Cp.t0 + 0.5, Cp.t0 + 1.0), maxWidth: CW });
        badge(ctx, "✓ match", L, 600, "ok", seg(t, Cp.t0 + 0.9, Cp.t0 + 1.4), 22);
        text(ctx, "Checked against NASA before it goes in the notice.", L, 665, { size: 26, color: C.muted, p: seg(t, Cp.t0 + 1.3, Cp.t0 + 1.8), maxWidth: CW, lh: 1.4 });
        ctx.restore();
      }
      ctx.restore();
    }

    // 4. The receipt
    const s4 = life(t, T.s4, T.s5 + 0.1, 0.5, 0.4);
    if (s4 > 0) {
      ctx.save();
      ctx.globalAlpha = s4;
      const x = 110, y = 230, w = 860, h = 500, s = T.s4;
      card(ctx, x, y, w, h, { p: seg(t, s, s + 0.6), bar: C.gold });
      kicker(ctx, "Public receipt on Telegraph", x + 48, y + 44, seg(t, s + 0.2, s + 0.6), { size: 20, color: C.gold });
      const hash = short(sig.hash ?? "", 14, 10);
      text(ctx, scrambled(hash, seg(t, s + 0.4, s + 1.2), frame), x + 48, y + 90, { family: F.mono, size: 46, weight: 500, p: seg(t, s + 0.3, s + 0.6) });
      const rows = [
        ["verified", sig.verified === false ? "false" : "true ✓", C.ok],
        ["asked", "rain at Ausa on 26 Sep 2025", C.cream],
        ["answered", `${sig.precipitation ?? 36.9} mm`, C.cream],
        ["paid by", short(sig.wallet ?? "", 8, 6), C.cream],
        ["network", "Base Sepolia testnet", C.cream],
      ];
      rows.forEach(([k, v, col], i) => {
        const p = seg(t, s + 0.9 + i * 0.12, s + 1.4 + i * 0.12);
        text(ctx, k, x + 48, y + 190 + i * 54, { family: F.mono, size: 26, color: C.faint, p });
        text(ctx, v, x + w - 48, y + 190 + i * 54, { family: F.mono, size: 26, color: col, p, align: "right" });
      });
      words(ctx, "Anyone can check where each number came from.", W / 2, 785, t, s + 1.5, { size: 48, align: "center", maxWidth: 720 });
      ctx.restore();
    }

    // 5. The notice: the title in each language, sharing the scene's length.
    const s5 = life(t, T.s5, T.s6 + 0.1, 0.4, 0.4);
    if (s5 > 0) {
      ctx.save();
      ctx.globalAlpha = s5;
      const span = (T.s6 - T.s5 - 0.2) / 3;
      kicker(ctx, "The notice, ready to send", W / 2, 300, seg(t, T.s5 + 0.1, T.s5 + 0.5), { size: 22, align: "center" });
      const langs = [
        { word: "नुकसानीची सूचना", name: "मराठी", fam: F.hiDisplay },
        { word: "नुकसान की सूचना", name: "हिंदी", fam: F.hiDisplay },
        { word: "Loss notice", name: "English", fam: F.display },
      ];
      langs.forEach((l, i) => {
        const st = T.s5 + 0.2 + i * span;
        const a = life(t, st, st + span + 0.05, 0.3, 0.3);
        if (a <= 0) return;
        text(ctx, l.word, W / 2, 420, { family: l.fam, size: 104, weight: l.fam === F.display ? 500 : 400, align: "center", p: a, rise: 30 });
        text(ctx, l.name, W / 2, 580, { family: l.fam === F.display ? F.mono : F.hi, size: 30, color: C.gold, align: "center", p: a });
      });
      rule(ctx, W / 2 - 160, 660, 320, seg(t, T.s5 + 0.3, T.s6 - 0.1), C.accent, 2);
      text(ctx, "In Marathi, Hindi and English. If it’s past 72 hours, it says so and asks why.", W / 2, 700, { size: 30, color: C.muted, align: "center", maxWidth: 780, p: seg(t, T.s5 + 0.6, T.s5 + 1.1), lh: 1.4 });
      ctx.restore();
    }

    // 6. End card
    const s6 = ease.out(seg(t, T.s6, T.s6 + 0.6));
    if (s6 > 0) {
      ctx.save();
      ctx.globalAlpha = s6;
      kicker(ctx, "Crop-loss proof in 72 hours", W / 2, 300, 1, { size: 22, align: "center" });
      words(ctx, "Fasal Saboot", W / 2, 350, t, T.s6 + 0.05, { size: 132, align: "center", spacing: -3 });
      text(ctx, "फ़सल सबूत", W / 2, 510, { family: F.hiDisplay, size: 56, color: C.gold, align: "center", p: seg(t, T.s6 + 0.5, T.s6 + 1.0) });
      const pw = 620, ph = 84, px = W / 2 - pw / 2, py = 650;
      const pp = seg(t, T.s6 + 0.7, T.s6 + 1.2);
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
      kicker(ctx, "Built on @Telegraphprotoc · Base Sepolia testnet", W / 2, 790, seg(t, T.s6 + 1.1, T.s6 + 1.6), { size: 19, align: "center", color: C.faint });
      kicker(ctx, "Telegraph Hackathon Season II · AI voice narration", W / 2, 826, seg(t, T.s6 + 1.2, T.s6 + 1.7), { size: 19, align: "center", color: C.faint });
      ctx.restore();
    }

    vignette(ctx, W, H, 0.5);
    grain(ctx, W, H, frame);
  }

  return { width: W, height: H, fps, duration, bitrate: 6_000_000, draw, T, audio: nar.audio };
}

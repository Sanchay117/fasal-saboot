// Fasal Saboot page. Plain JS, no build step.

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const browserLang = navigator.language || "";
const state = {
  place: null,
  notice: null,
  lang: browserLang.startsWith("mr") ? "marathi" : browserLang.startsWith("hi") ? "hindi" : "english",
  running: false,
};

const EXAMPLE = {
  place: { name: "Ausa", district: "Latur", state: "Maharashtra", lat: 18.2473, lon: 76.4993 },
  date: "2025-09-26",
  peril: "inundation",
  crop: "Soybean",
};

// ---------- small effects, after React Bits (Count Up, Decrypted Text) ----------

/**
 * Run a frame-by-frame text animation that always lands on its final text,
 * even if the browser never paints a frame (a background tab, a screenshot tool).
 */
function animateText(el, ms, frame, final) {
  const token = {};
  el._anim = token;
  if (reduceMotion) { el.textContent = final; return; }
  const start = performance.now();
  const tick = (now) => {
    if (el._anim !== token) return;
    const t = Math.min(1, (now - start) / ms);
    el.textContent = t < 1 ? frame(t) : final;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(() => { if (el._anim === token) el.textContent = final; }, ms + 120);
}

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function countUp(el, to, ms = 900) {
  animateText(el, ms, (t) => String(Math.round(to * easeOut(t))), String(to));
}

/** Reveal text left to right out of random hex, like a receipt being decoded. */
function unscramble(el, text, ms = 900) {
  const glyphs = "0123456789abcdef";
  animateText(el, ms, (t) => {
    const shown = Math.floor(text.length * t);
    let out = text.slice(0, shown);
    for (let i = shown; i < text.length; i++) out += /[0-9a-fx]/i.test(text[i]) ? glyphs[(Math.random() * 16) | 0] : text[i];
    return out;
  }, text);
}

/** Count a number up (or down) to its new value, keeping its decimals. */
function animateCount(el, to = Number(el.dataset.count), decimals = Number(el.dataset.decimals || 0), ms = 1300) {
  if (!Number.isFinite(to)) return;
  const from = el.dataset.counted ? Number(el.textContent) || 0 : 0;
  el.dataset.counted = "1";
  animateText(el, from === to ? 0 : ms, (t) => (from + (to - from) * easeOut(t)).toFixed(decimals), to.toFixed(decimals));
}

// ---------- motion ----------

/** Split the wordmark into letters that settle one by one. Screen readers get the plain name. */
function splitWordmark() {
  const wm = document.querySelector(".wordmark");
  const node = [...wm.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
  if (!node || reduceMotion) return;
  const visual = document.createElement("span");
  visual.setAttribute("aria-hidden", "true");
  let i = 0;
  for (const word of node.textContent.trim().split(/\s+/)) {
    const w = document.createElement("span");
    w.style.whiteSpace = "nowrap";
    for (const ch of word) {
      const s = document.createElement("span");
      s.className = "ch";
      s.style.setProperty("--i", String(i++));
      s.textContent = ch;
      w.append(s);
    }
    visual.append(w, " ");
  }
  const label = document.createElement("span");
  label.className = "visually-hidden";
  label.textContent = node.textContent.trim();
  node.replaceWith(label, visual);
}

const REVEALS = [
  // selector, stagger between items (ms), delay before the first (ms)
  [".hero-inner > :not(.wordmark)", 90, 300],
  [".stats .stat", 90, 0],
  [".story > *", 0, 0],
  [".steps-how .how", 140, 0],
  ["#make", 0, 0],
  [".limits > :not(ul), .limits li", 70, 0],
  ["footer > *", 80, 0],
];

function revealed(el) {
  el.querySelectorAll("[data-count]").forEach((n) => animateCount(n));
}

function setupReveals() {
  const io = !reduceMotion && "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("in");
          revealed(e.target);
          io.unobserve(e.target);
        }
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 })
    : null;
  for (const [sel, step, base] of REVEALS) {
    document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add("reveal");
      el.style.setProperty("--d", `${base + i * step}ms`);
      if (io) io.observe(el);
      else { el.classList.add("in"); revealed(el); }
    });
  }
}

/** The painting drifts a little slower than the page as you scroll past it. */
function setupParallax() {
  const wrap = document.querySelector(".hero-art-wrap");
  if (!wrap || reduceMotion) return;
  let queued = false;
  addEventListener("scroll", () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      const y = Math.min(scrollY, innerHeight * 1.2);
      wrap.style.transform = `translate3d(0, ${(y * 0.3).toFixed(1)}px, 0)`;
      queued = false;
    });
  }, { passive: true });
}

/** Restart a CSS animation by toggling its class. */
function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

const short = (h) => (h && h.length > 20 ? `${h.slice(0, 8)}…${h.slice(-6)}` : h || "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmtDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
};

// ---------- status ----------

async function loadStatus() {
  try {
    const s = await (await fetch("/api/status")).json();
    const chip = $("status");
    if (s.mode === "paid") {
      chip.classList.remove("dry");
      $("status-text").innerHTML = 'Live<span class="wide-only"> · Base Sepolia</span> testnet';
      chip.title = `Agent wallet ${s.wallet}`;
      const bal = $("stat-balance");
      if (typeof s.balanceUsdc === "number") {
        bal.dataset.count = String(s.balanceUsdc);
        bal.dataset.decimals = "2";
        // Count now if the stat is already on screen; otherwise it counts when it scrolls in.
        if (bal.closest(".stat")?.classList.contains("in") || reduceMotion) animateCount(bal);
      } else {
        bal.textContent = "—";
      }
      $("cost-hint").textContent = `at most $${s.spendCapUsd.toFixed(2)} test USDC`;
    } else {
      chip.classList.add("dry");
      $("status-text").innerHTML = 'Dry run<span class="wide-only"> · buys nothing</span>';
      $("stat-balance").textContent = "dry run";
      $("cost-hint").textContent = "dry run · free";
    }
    if (s.today) $("date").max = s.today;
  } catch {
    $("status-text").textContent = "Status unavailable";
  }
}

// ---------- place search ----------

const placeInput = $("place");
const list = $("place-list");
let searchTimer = 0;
let results = [];
let active = -1;

function showPicked(p) {
  const where = [p.district, p.state].filter(Boolean).join(", ");
  $("picked").hidden = false;
  $("picked").textContent = `✓ ${p.name}${where ? `, ${where}` : ""} · ${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}`;
}

function choose(i) {
  const p = results[i];
  if (!p) return;
  state.place = p;
  placeInput.value = p.name;
  showPicked(p);
  closeList();
}

function closeList() {
  list.hidden = true;
  placeInput.setAttribute("aria-expanded", "false");
  active = -1;
}

function renderList() {
  list.innerHTML = results.length
    ? results.map((p, i) => `<li role="option" id="opt-${i}" data-i="${i}" aria-selected="${i === active}">${esc(p.name)}<small>${esc([p.district, p.state].filter(Boolean).join(", "))}</small></li>`).join("")
    : `<li aria-disabled="true">No place in India by that name. Add the district ("Ausa, Latur" or "औसा, लातूर"), or try the nearest town. Typed it in Marathi or Hindi? Try English letters too.</li>`;
  list.hidden = false;
  placeInput.setAttribute("aria-expanded", "true");
  placeInput.setAttribute("aria-activedescendant", active >= 0 ? `opt-${active}` : "");
}

placeInput.addEventListener("input", () => {
  state.place = null;
  $("picked").hidden = true;
  clearTimeout(searchTimer);
  const q = placeInput.value.trim();
  if (q.length < 2) return closeList();
  searchTimer = setTimeout(async () => {
    try {
      const r = await (await fetch(`/api/places?q=${encodeURIComponent(q)}`)).json();
      if (placeInput.value.trim() !== q) return;
      results = r.places || [];
      active = results.length ? 0 : -1;
      renderList();
    } catch {
      closeList();
    }
  }, 250);
});

placeInput.addEventListener("keydown", (e) => {
  if (list.hidden) return;
  if (e.key === "ArrowDown") { active = Math.min(results.length - 1, active + 1); renderList(); e.preventDefault(); }
  else if (e.key === "ArrowUp") { active = Math.max(0, active - 1); renderList(); e.preventDefault(); }
  else if (e.key === "Enter" && active >= 0) { choose(active); e.preventDefault(); }
  else if (e.key === "Escape") closeList();
});
list.addEventListener("mousedown", (e) => {
  const li = e.target.closest("li[data-i]");
  if (li) { choose(Number(li.dataset.i)); e.preventDefault(); }
});
placeInput.addEventListener("blur", () => setTimeout(closeList, 120));

// ---------- form ----------

$("date").value = new Date(Date.now() + 5.5 * 3600e3 - 24 * 3600e3).toISOString().slice(0, 10);
$("date").min = "2020-01-01";

function showError(msg) {
  $("form-error").textContent = msg;
  $("form-error").hidden = !msg;
}

$("example").addEventListener("click", () => {
  state.place = EXAMPLE.place;
  placeInput.value = EXAMPLE.place.name;
  showPicked(EXAMPLE.place);
  $("date").value = EXAMPLE.date;
  $("crop").value = EXAMPLE.crop;
  document.querySelector(`input[name="peril"][value="${EXAMPLE.peril}"]`).checked = true;
  $("claim").requestSubmit();
});

$("claim").addEventListener("submit", (e) => {
  e.preventDefault();
  if (state.running) return;
  showError("");
  // Typed a name without picking: take it if the search found only one place, or only one exact match.
  if (!state.place && results.length) {
    const typed = placeInput.value.split(",")[0].trim().toLowerCase();
    const exact = results.filter((p) => p.name.toLowerCase() === typed);
    if (results.length === 1) choose(0);
    else if (exact.length === 1) choose(results.indexOf(exact[0]));
  }
  if (!state.place) return showError("Pick your village or nearest town from the list.");
  if (!$("date").value) return showError("Enter the date the damage happened.");
  run({
    place: state.place,
    lossDate: $("date").value,
    peril: document.querySelector('input[name="peril"]:checked').value,
    crop: $("crop").value.trim() || "Soybean",
  });
});

// ---------- rendering the agent's steps ----------

const BADGES = {
  agrees: (c) => (c.agreement === "both_light" ? ["Both light rain", "ok"] : [`Matches ${c.referenceSource || "reference"}`, "ok"]),
  same_source: () => ["Not independently checked", "warn"],
  disagrees: () => ["Sources disagree", "warn"],
  unreadable: () => ["No usable answer", "warn"],
  informational: (c) => (typeof c.rainMm === "number" ? ["No reference yet", "warn"] : ["Bought", "ok"]),
  failed: (c) => (c.maybeCharged ? ["Failed · may be charged", "bad"] : ["Failed · not charged", "bad"]),
  quoted: () => ["Priced, not bought", "warn"],
};

const INTENT_LABEL = {
  WEATHER_FORECAST_VERIFY_GENERAL: "Recorded weather",
  STORM_ALERT_GENERAL: "Storm risk",
  SATELLITE_IMAGERY_ANALYSIS_GENERAL: "Satellite events",
};

function stepEl(step) {
  let li = document.querySelector(`.step[data-step="${step}"]`);
  if (!li) {
    li = document.createElement("li");
    li.className = "step card";
    li.dataset.step = step;
    $("steps").append(li);
  }
  return li;
}

const pad = (n) => String(n).padStart(2, "0");

function head(step, intent, badge, tone) {
  return `<div class="step-top">
      <p class="kicker">${pad(step)} · ${esc(INTENT_LABEL[intent] || intent)}</p>
      <span class="badge ${tone}">${esc(badge)}</span>
    </div>`;
}

function onBuying(e) {
  stepEl(e.step).innerHTML = `${head(e.step, e.intent, "Buying", "busy")}<p class="step-why">${esc(e.why)}</p>`;
}

function onRetry(e) {
  const li = stepEl(e.step);
  const badge = li.querySelector(".badge");
  if (badge) badge.textContent = "Retrying payment";
  let note = li.querySelector(".retry-note");
  if (!note) {
    note = document.createElement("p");
    note.className = "retry-note";
    li.append(note);
  }
  note.textContent = `Telegraph refused the payment, trying again (${e.attempt} of 2). Refused payments are not charged.`;
}

function onCheck(c) {
  const [label, tone] = (BADGES[c.status] || (() => [c.status, ""]))(c);
  const isRain = typeof c.rainMm === "number";
  const rows = [];
  if (c.sellerName && !["none", "not chosen yet"].includes(c.sellerName)) rows.push(["seller", esc(c.sellerName)]);
  if (c.sellerSource) rows.push(["seller's source", esc(c.sellerSource)]);
  if (isRain && typeof c.referenceRainMm === "number") rows.push([esc(c.referenceSource || "reference"), `${c.referenceRainMm} mm`]);
  rows.push(["intent", esc(c.intent)]);
  if (c.costUsd) rows.push([c.maybeCharged ? "may have paid" : "paid", `$${c.costUsd.toFixed(2)} test USDC`]);
  // The payment is on chain, so anyone can look it up; Telegraph's own receipt hash isn't public.
  if (c.paymentTx && c.paymentUrl) rows.push(["payment", `<a href="${esc(c.paymentUrl)}" target="_blank" rel="noopener"><span class="receipt" title="${esc(c.paymentTx)}"></span> ↗</a>`]);
  if (c.verifyUrl) rows.push(["public record", `<a href="${esc(c.verifyUrl)}" target="_blank" rel="noopener">verify on Telegraph ↗</a>`]);

  const date = typeof c.params?.date === "string" ? c.params.date : null;
  stepEl(c.step).innerHTML = `
    ${head(c.step, c.intent, label, tone)}
    <p class="step-why">${esc(c.why)}</p>
    ${isRain ? `<div class="figure"><p class="num">${c.rainMm}<small>mm</small></p><p class="kicker">rain${date ? ` on ${esc(fmtDate(date))}` : ""}</p></div>` : ""}
    <p class="step-summary">${esc(c.summary)}</p>
    <dl class="rows">${rows.map(([k, v], i) => `<div style="--r:${i}"><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  const li = stepEl(c.step);
  li.querySelector(".badge")?.classList.add("pop");
  const r = li.querySelector(".receipt");
  if (r) unscramble(r, short(c.paymentTx), 420);
}

const VERDICT_TAGS = {
  supports: "Weather records support your report",
  weak: "It rained · records alone may not prove the damage",
  contradicts: "Records show almost no rain",
  cannot_confirm: "Weather records can't confirm this",
};

function onDone({ file, notice }) {
  const v = $("verdict");
  v.hidden = false;
  v.className = `card verdict ${file.verdict.level}`;
  $("verdict-tag").textContent = VERDICT_TAGS[file.verdict.level] || "";
  $("verdict-text").textContent = file.verdict.text;
  $("warnings").innerHTML = file.warnings
    .filter((w) => !/72-hour deadline passed/.test(w))
    .map((w, i) => `<li style="--r:${i}">${esc(w)}</li>`)
    .join("");

  state.notice = notice;
  $("notice").hidden = false;
  renderNotice();

  const bought = file.checks.filter((c) => c.costUsd > 0 && !c.maybeCharged).length;
  $("spend").textContent = file.dryRun
    ? "Dry run · nothing was bought"
    : `Spent $${file.totalCostUsd.toFixed(2)} on ${bought} record${bought === 1 ? "" : "s"} · cap $${file.spendCapUsd.toFixed(2)} · Base Sepolia testnet`;
}

function renderNotice() {
  if (!state.notice) return;
  const text = state.notice[state.lang];
  const pre = $("notice-text");
  if (pre.textContent && pre.textContent !== text) replay(pre, "swap");
  pre.textContent = text;
  pre.lang = { hindi: "hi", marathi: "mr", english: "en" }[state.lang];
  pre.classList.toggle("hi", state.lang !== "english");
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.lang === state.lang)));
  $("whatsapp").href = `https://wa.me/?text=${encodeURIComponent(text)}`;
}

document.querySelectorAll(".tabs button").forEach((b) =>
  b.addEventListener("click", () => { state.lang = b.dataset.lang; renderNotice(); }),
);

$("copy").addEventListener("click", async () => {
  const text = state.notice?.[state.lang] ?? "";
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("notice-text"));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    document.execCommand("copy");
  }
  $("copy").textContent = "Copied ✓";
  setTimeout(() => ($("copy").textContent = "Copy notice"), 1800);
});

function onStart(e) {
  const d = e.deadline;
  const box = $("deadline");
  // A loss whose window closed more than a few days ago is a past case (like the demo flood),
  // not an emergency: show it calmly instead of a red alarm.
  const pastCase = d.passed && Date.now() - Date.parse(d.at) > 4 * 24 * 3600e3;
  box.classList.toggle("passed", d.passed && !pastCase);
  box.classList.toggle("past", pastCase);
  if (pastCase) {
    $("hours").textContent = "PAST";
    $("hours-label").textContent = "A past case";
    $("deadline-label").textContent = `This loss's 72-hour window closed on ${d.label}.`;
    $("deadline-sub").textContent = "The evidence below is real. For damage today, use your own village and date to see the hours left.";
  } else if (d.passed && d.mayStillBeOnTime) {
    $("hours").textContent = "NOW";
    $("hours-label").textContent = "Send it now";
    $("deadline-label").textContent = `72 hours from the start of the day ended on ${d.label}.`;
    $("deadline-sub").textContent = "If the damage happened later that day, you may still be on time. The notice asks for the exact time of the damage.";
  } else if (d.passed) {
    $("hours").textContent = "LATE";
    $("hours-label").textContent = "72-hour window closed";
    $("deadline-label").textContent = `The safe deadline passed on ${d.label}.`;
    $("deadline-sub").textContent = "Send the notice now anyway. It says it is late and asks for the reason, so nothing in it is false.";
  } else {
    countUp($("hours"), d.hoursLeft);
    $("hours-label").textContent = d.hoursLeft === 1 ? "Hour left to report" : "Hours left to report";
    $("deadline-label").textContent = `Send before ${d.label}.`;
    $("deadline-sub").textContent = "Counted from the start of the day of the damage, so a notice sent before this is never late.";
  }
  $("result-kicker").textContent = e.dryRun ? "Evidence file · dry run" : "Evidence file · Base Sepolia testnet";
  $("steps-hint").textContent = e.dryRun ? "· priced, not bought" : "· each record has a public receipt";
}

function onLog(line) {
  if (/^Step \d+:|^You have about/.test(line)) return;
  const li = document.createElement("li");
  li.textContent = line;
  $("notes").append(li);
}

// ---------- running the agent ----------

async function run(body) {
  state.running = true;
  state.notice = null;
  $("go").disabled = true;
  $("example").disabled = true;
  $("go").classList.add("loading");
  $("example").classList.add("loading");
  $("go-label").textContent = "Getting proof…";
  replay($("deadline"), "enter");
  $("result").hidden = false;
  $("steps").innerHTML = "";
  $("notes").innerHTML = "";
  $("verdict").hidden = true;
  $("notice").hidden = true;
  $("spend").textContent = "";
  $("hours").textContent = "…";
  $("deadline-label").textContent = "";
  $("deadline-sub").textContent = "";
  $("result").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });

  try {
    const res = await fetch("/api/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `The agent could not start (HTTP ${res.status}).`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        const e = JSON.parse(line);
        if (e.type === "start") onStart(e);
        else if (e.type === "buying") onBuying(e);
        else if (e.type === "retry") onRetry(e);
        else if (e.type === "check") onCheck(e.check);
        else if (e.type === "log") onLog(e.line);
        else if (e.type === "done") onDone(e);
        else if (e.type === "error") throw new Error(e.message);
      }
    }
  } catch (err) {
    $("result").hidden = !$("steps").children.length;
    showError(err.message || "Something went wrong. Please try again.");
    document.querySelectorAll(".badge.busy").forEach((b) => { b.className = "badge bad"; b.textContent = "Stopped"; });
    $("make").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  } finally {
    state.running = false;
    $("go").disabled = false;
    $("example").disabled = false;
    $("go").classList.remove("loading");
    $("example").classList.remove("loading");
    $("go-label").textContent = "Get proof";
    loadStatus();
  }
}

splitWordmark();
setupReveals();
setupParallax();
loadStatus();

// Safety net: if the browser isn't painting frames (a throttled phone, a screenshot tool),
// entrance animations never finish. After 2.5 s, show the first screen regardless.
setTimeout(() => {
  document.documentElement.classList.add("settled");
  document.querySelectorAll(".reveal").forEach((el) => {
    if (el.getBoundingClientRect().top >= innerHeight) return;
    el.classList.add("force");
    if (!el.classList.contains("in")) { el.classList.add("in"); revealed(el); }
  });
}, 2500);

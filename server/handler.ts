import type { IncomingMessage, ServerResponse } from "node:http";
import { gatherEvidence } from "../lib/agent.js";
import { DEFAULT_SPEND_CAP_USD, NETWORKS } from "../lib/config.js";
import { addDays, isIsoDate, reportingDeadline, todayInIndia } from "../lib/deadline.js";
import { draftNotice } from "../lib/notice.js";
import { createReferenceWeather, findPlaces, isKnownIndianPlace } from "../lib/reference.js";
import { createDryRunClient, createPaidClient } from "../lib/telegraph.js";
import type { AgentEvent, Peril, Place, TelegraphClient } from "../lib/types.js";
import { usdcBalance } from "../lib/wallet.js";
import { createLimiter } from "./limits.js";

const PERILS: Peril[] = ["inundation", "cloudburst", "hailstorm", "post_harvest_rain"];
const EARLIEST_DATE = "2020-01-01";

/** Rough box around India: a cheap first filter. Paid runs also confirm the place with the search. */
const INDIA = { latMin: 6, latMax: 37.6, lonMin: 68, lonMax: 97.5 };

const limiter = createLimiter({
  perKeyPerHour: Number(process.env.RUNS_PER_IP_PER_HOUR) || 6,
  totalPerDay: Number(process.env.RUNS_PER_DAY) || 150,
});

type Mode =
  | { kind: "paid"; client: TelegraphClient & { address: string } }
  | { kind: "dry"; client: TelegraphClient; reason: KeyStatus };

/** Why the server is or isn't paying. Never includes the key itself. */
export type KeyStatus = "ok" | "missing" | "malformed" | "forced_dry_run";

/**
 * Read a private key pasted into a hosting dashboard, forgiving the usual slips:
 * surrounding quotes or spaces, a trailing newline, a missing 0x, or the whole
 * "EVM_PRIVATE_KEY=0x..." line pasted as the value.
 */
export function parsePrivateKey(raw: string | undefined): { key: `0x${string}` } | { problem: "missing" | "malformed" } {
  if (!raw || !raw.trim()) return { problem: "missing" };
  let k = raw.trim().replace(/^EVM_PRIVATE_KEY\s*=\s*/i, "").trim().replace(/^["']|["']$/g, "").trim();
  if (/^[0-9a-fA-F]{64}$/.test(k)) k = `0x${k}`;
  return /^0x[0-9a-fA-F]{64}$/.test(k) ? { key: k as `0x${string}` } : { problem: "malformed" };
}

let mode: Mode | null = null;
function getMode(): Mode {
  if (mode) return mode;
  if (process.env.FORCE_DRY_RUN) {
    mode = { kind: "dry", client: createDryRunClient(), reason: "forced_dry_run" };
    return mode;
  }
  const parsed = parsePrivateKey(process.env.EVM_PRIVATE_KEY);
  mode = "key" in parsed
    ? { kind: "paid", client: createPaidClient({ privateKey: parsed.key, network: "base-sepolia" }) }
    : { kind: "dry", client: createDryRunClient(), reason: parsed.problem };
  return mode;
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function clientKey(req: IncomingMessage): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim();
  return first || req.socket.remoteAddress || "unknown";
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  // Vercel parses JSON bodies for us; a plain Node server does not.
  const parsed = (req as IncomingMessage & { body?: unknown }).body;
  if (parsed !== undefined) return typeof parsed === "string" ? JSON.parse(parsed) : parsed;
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new Error("Request too large.");
  }
  return raw ? JSON.parse(raw) : {};
}

export interface EvidenceRequest {
  place: Place;
  lossDate: string;
  peril: Peril;
  crop: string;
}

/** Check a request from the page. Returns a plain-language problem, or the cleaned request. */
export function validateRequest(body: unknown, today: string): { error: string } | { ok: EvidenceRequest } {
  const b = (body ?? {}) as Record<string, unknown>;
  const p = (b.place ?? {}) as Record<string, unknown>;
  const name = typeof p.name === "string" ? p.name.trim() : "";
  const lat = Number(p.lat);
  const lon = Number(p.lon);
  if (!name || name.length > 80) return { error: "Pick your village or nearest town from the list." };
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { error: "Pick your village or nearest town from the list." };
  if (lat < INDIA.latMin || lat > INDIA.latMax || lon < INDIA.lonMin || lon > INDIA.lonMax) {
    return { error: "This demo only covers places in India." };
  }
  const lossDate = typeof b.lossDate === "string" ? b.lossDate : "";
  if (!isIsoDate(lossDate)) return { error: "Enter the date the damage happened." };
  if (lossDate > today) return { error: "The date of damage is in the future. Check the date." };
  if (lossDate < EARLIEST_DATE) return { error: "This demo covers damage from 2020 onwards." };
  const peril = b.peril as Peril;
  if (!PERILS.includes(peril)) return { error: "Choose what damaged the crop." };
  const crop = typeof b.crop === "string" ? b.crop.trim().slice(0, 40) : "";
  if (!crop) return { error: "Enter the crop." };
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : undefined);
  return {
    ok: {
      place: { name, district: text(p.district), state: text(p.state), lat: Math.round(lat * 1e4) / 1e4, lon: Math.round(lon * 1e4) / 1e4 },
      lossDate,
      peril,
      crop,
    },
  };
}

/** POST /api/evidence: runs the agent and streams each step as one JSON object per line. */
export async function handleEvidence(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Use POST." });
  let body: unknown;
  try {
    body = await readBody(req);
  } catch {
    return sendJson(res, 400, { error: "The request could not be read." });
  }
  const now = new Date();
  const checked = validateRequest(body, todayInIndia(now));
  if ("error" in checked) return sendJson(res, 400, { error: checked.error });

  const m = getMode();
  if (m.kind === "paid") {
    // The box check above is rough (it takes in Nepal and Bangladesh), so before paying,
    // confirm the place is one the search knows in India.
    const known = await isKnownIndianPlace(checked.ok.place).catch(() => null);
    if (known === null) return sendJson(res, 502, { error: "Place search is unavailable right now, so nothing was bought. Try again in a minute." });
    if (!known) return sendJson(res, 400, { error: "This demo only covers places in India. Pick your village or nearest town from the list." });
    const refusal = limiter.take(clientKey(req), now.getTime());
    if (refusal) return sendJson(res, 429, { error: refusal });
  }

  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders?.();
  const send = (obj: unknown) => {
    if (!res.writableEnded) res.write(`${JSON.stringify(obj)}\n`);
  };

  const input = { ...checked.ok };
  const deadline = reportingDeadline(input.lossDate, now);
  send({
    type: "start",
    dryRun: m.kind === "dry",
    network: NETWORKS["base-sepolia"].label,
    wallet: m.kind === "paid" ? m.client.address : null,
    spendCapUsd: DEFAULT_SPEND_CAP_USD,
    deadline: {
      hoursLeft: deadline.hoursLeft,
      passed: deadline.passed,
      mayStillBeOnTime: deadline.mayStillBeOnTime,
      label: deadline.label,
      at: deadline.at.toISOString(),
    },
  });

  try {
    const file = await gatherEvidence(input, {
      telegraph: m.client,
      reference: createReferenceWeather(),
      now,
      spendCapUsd: DEFAULT_SPEND_CAP_USD,
      onEvent: (e: AgentEvent) => send(e),
      // Hosted requests stop at 60 s; a purchase with retries can take ~20 s, so stop starting new ones at 35 s.
      timeBudgetMs: 35_000,
    });
    send({ type: "done", file, notice: draftNotice(file, now) });
  } catch (err) {
    send({ type: "error", message: err instanceof Error ? err.message : "Something went wrong." });
  }
  res.end();
}

/** GET /api/places?q=Ausa: villages and towns in India matching a name. */
export async function handlePlaces(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const q = new URL(req.url ?? "/", "http://x").searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return sendJson(res, 200, { places: [] });
  try {
    sendJson(res, 200, { places: await findPlaces(q.slice(0, 60)) });
  } catch {
    sendJson(res, 502, { error: "Place search is unavailable right now." });
  }
}

let balanceCache: { at: number; value: number | null } | null = null;

/** GET /api/status: whether the agent pays for real, and what it has left. */
export async function handleStatus(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  const m = getMode();
  let balance: number | null = null;
  if (m.kind === "paid") {
    if (!balanceCache || balanceCache.value === null || Date.now() - balanceCache.at > 60_000) {
      const fresh = await usdcBalance(m.client.address as `0x${string}`).catch(() => null);
      // A slow public RPC shouldn't blank the number: keep the last good reading.
      balanceCache = { at: Date.now(), value: fresh ?? balanceCache?.value ?? null };
    }
    balance = balanceCache.value;
  }
  sendJson(res, 200, {
    mode: m.kind,
    keyStatus: m.kind === "paid" ? "ok" : m.reason,
    network: NETWORKS["base-sepolia"].label,
    wallet: m.kind === "paid" ? m.client.address : null,
    balanceUsdc: balance,
    spendCapUsd: DEFAULT_SPEND_CAP_USD,
    today: todayInIndia(new Date()),
    earliest: EARLIEST_DATE,
    example: { date: "2025-09-26", earliestRecent: addDays(todayInIndia(new Date()), -3) },
  });
}

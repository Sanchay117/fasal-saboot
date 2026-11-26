import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
import { MAX_PER_PAYMENT_UUSDC, NETWORKS, TELEGRAPH_NODE, type NetworkName } from "./config.js";
import type { AskOptions, PaidAnswer, TelegraphClient, TelegraphReceipt } from "./types.js";

export class TelegraphError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
    this.name = "TelegraphError";
  }
}

type Fetch = typeof fetch;

function askUrl(base: string, sellerId?: string): string {
  return sellerId ? `${base}/engine/v1/ask/${encodeURIComponent(sellerId)}` : `${base}/engine/v1/ask`;
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function decodeReceipt(header: string | null): TelegraphReceipt | undefined {
  if (!header) return undefined;
  try {
    return JSON.parse(Buffer.from(header, "base64").toString("utf8")) as TelegraphReceipt;
  } catch {
    return undefined;
  }
}

/** The seller's own "source" field from the public signal record, if it gave one. */
async function sourceOf(fetchImpl: Fetch, base: string, signalHash: string): Promise<string | undefined> {
  try {
    const res = await fetchImpl(`${base}/engine/v1/signal/${signalHash}`);
    if (!res.ok) return undefined;
    const body = (await res.json()) as { payload?: { response?: { source?: unknown } } };
    const s = body.payload?.response?.source;
    return typeof s === "string" && s.trim() ? s.trim() : undefined;
  } catch {
    return undefined;
  }
}

async function listSellers(fetchImpl: Fetch, base: string, intent: string): Promise<string[]> {
  const res = await fetchImpl(`${base}/engine/v1/intents/${encodeURIComponent(intent)}`);
  if (!res.ok) return [];
  const body = (await readJson(res)) as { miners?: Array<{ id?: string | number }> };
  return (body.miners ?? []).map((m) => String(m.id)).filter(Boolean);
}

/**
 * A signed payment is valid for about 60 seconds counted from this machine's clock.
 * If the clock is off by more than this, Telegraph sees every payment as expired
 * and answers a bare "payment required", so check before paying.
 */
export const MAX_CLOCK_SKEW_SECONDS = 30;

/** Seconds this machine's clock is behind (positive) or ahead (negative) of the node's. */
export async function clockSkewSeconds(fetchImpl: Fetch = fetch, base = TELEGRAPH_NODE): Promise<number | null> {
  try {
    const res = await fetchImpl(`${base}/engine/v1/intents/WEATHER_CHECK_TEMPERATURE`, { method: "HEAD" });
    const header = res.headers.get("date");
    if (!header) return null;
    const server = Date.parse(header);
    if (Number.isNaN(server)) return null;
    return Math.round((server - Date.now()) / 1000);
  } catch {
    return null;
  }
}

function describeSkew(seconds: number): string {
  const abs = Math.abs(seconds);
  const h = Math.floor(abs / 3600);
  const m = Math.round((abs % 3600) / 60);
  const amount = h ? `${h} h ${m} min` : m ? `${m} min` : `${abs} s`;
  return `${amount} ${seconds > 0 ? "slow" : "fast"}`;
}

/** Throw a plain-language error if this machine's clock would make payments fail. */
export async function assertClockOk(fetchImpl: Fetch = fetch, base = TELEGRAPH_NODE): Promise<void> {
  const skew = await clockSkewSeconds(fetchImpl, base);
  if (skew !== null && Math.abs(skew) > MAX_CLOCK_SKEW_SECONDS) {
    throw new TelegraphError(
      `This computer's clock is ${describeSkew(skew)}, so Telegraph rejects every payment as expired. ` +
        "Set the clock to update automatically, then try again. Nothing was paid.",
      0,
      { skewSeconds: skew },
    );
  }
}

/** How many fresh payments to try after a refused one. */
export const PAYMENT_RETRIES = 2;

/** The public address a signal can be looked up at. */
export function verifyUrl(signalHash: string, base = TELEGRAPH_NODE): string {
  return `${base}/engine/v1/signal/${signalHash}`;
}

export interface PaidClientOptions {
  privateKey: `0x${string}`;
  network: NetworkName;
  baseUrl?: string;
  fetchImpl?: Fetch;
  /** Wait before retrying a refused payment. */
  retryDelayMs?: number;
}

/**
 * A client that pays for each request on its own with x402.
 * No human approves a payment; the per-payment limit below and the agent's
 * per-notice cap are the only brakes, so both are kept small.
 */
export function createPaidClient(opts: PaidClientOptions): TelegraphClient & { address: string } {
  const base = opts.baseUrl ?? TELEGRAPH_NODE;
  const rawFetch = opts.fetchImpl ?? fetch;
  const net = NETWORKS[opts.network];
  const account = privateKeyToAccount(opts.privateKey);

  // TELEGRAPH_DEBUG=1 logs each request the payment library makes, without headers or keys.
  const t0 = Date.now();
  const traced: Fetch = process.env.TELEGRAPH_DEBUG
    ? async (input, init) => {
        const req = new Request(input as RequestInfo, init);
        const paid = req.headers.has("payment-signature");
        const res = await rawFetch(req);
        console.error(`[telegraph +${((Date.now() - t0) / 1000).toFixed(1)}s] ${paid ? "paid " : "plain"} ${new URL(req.url).pathname} -> ${res.status}`);
        return res;
      }
    : rawFetch;

  const payingFetch = wrapFetchWithPaymentFromConfig(traced, {
    schemes: [{ network: net.caip2, client: new ExactEvmScheme(account) }],
    spendControls: {
      allowedAssets: [{ network: net.caip2, asset: net.usdc, maxAmountPerPayment: MAX_PER_PAYMENT_UUSDC }],
    },
  });

  let clockChecked: Promise<void> | null = null;
  const retryDelayMs = opts.retryDelayMs ?? 3000;

  return {
    address: account.address,
    sellers: (intent) => listSellers(rawFetch, base, intent),
    async ask(intent, params, askOpts?: AskOptions): Promise<PaidAnswer> {
      clockChecked ??= assertClockOk(rawFetch, base);
      await clockChecked;
      const send = () =>
        payingFetch(askUrl(base, askOpts?.sellerId), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ intent, params }),
        });
      let res = await send();
      // A signed payment is now and then refused with a bare 402, with no pattern we could
      // find (same request succeeds alone). Nothing settles in that case (checked against
      // the wallet balance on 2026-11-22), so a fresh payment is safe. Wait longer each time.
      for (let attempt = 1; res.status === 402 && attempt <= PAYMENT_RETRIES; attempt++) {
        askOpts?.onRetry?.(attempt);
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
        res = await send();
      }
      const body = (await readJson(res)) as Record<string, unknown>;
      if (!res.ok) {
        const reason = typeof body === "object" && body && "error" in body ? String(body.error) : `HTTP ${res.status}`;
        throw new TelegraphError(`Telegraph refused the request: ${reason}`, res.status, body);
      }
      const shape = body.result_shape === "intent" ? "intent" : "raw";
      const signalHash = typeof body.signal_hash === "string" ? body.signal_hash : undefined;
      return {
        intent,
        params,
        sellerId: String(body.miner_id ?? askOpts?.sellerId ?? "unknown"),
        sellerName: String(body.miner_name ?? "unknown seller"),
        result: (body.result as Record<string, unknown> | null) ?? null,
        resultShape: shape,
        fieldStatus: body.field_status as Record<string, string> | undefined,
        costUsd: typeof body.cost_usd === "number" ? body.cost_usd : 0.01,
        signalHash,
        receipt: decodeReceipt(res.headers.get("x-telegraph-receipt")),
        source: signalHash ? await sourceOf(rawFetch, base, signalHash) : undefined,
      };
    },
  };
}

/**
 * A client that buys nothing. It sends each request without payment, so the node
 * checks the intent name and params and answers with its price (HTTP 402).
 */
export function createDryRunClient(opts: { baseUrl?: string; fetchImpl?: Fetch } = {}): TelegraphClient {
  const base = opts.baseUrl ?? TELEGRAPH_NODE;
  const rawFetch = opts.fetchImpl ?? fetch;
  return {
    sellers: (intent) => listSellers(rawFetch, base, intent),
    async ask(intent, params, askOpts?: AskOptions): Promise<PaidAnswer> {
      const res = await rawFetch(askUrl(base, askOpts?.sellerId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, params }),
      });
      const body = (await readJson(res)) as { error?: string; accepts?: Array<{ price?: string }> };
      if (res.status !== 402) {
        throw new TelegraphError(
          `Telegraph rejected the request before payment: ${body?.error ?? `HTTP ${res.status}`}`,
          res.status,
          body,
        );
      }
      const price = body.accepts?.find((a) => a.price)?.price ?? "$0.01";
      return {
        intent,
        params,
        sellerId: askOpts?.sellerId ?? "not chosen yet",
        sellerName: "not chosen yet",
        result: null,
        resultShape: "none",
        costUsd: Number(price.replace("$", "")) || 0.01,
        quotedOnly: true,
      };
    },
  };
}

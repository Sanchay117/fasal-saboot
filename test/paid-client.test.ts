import { describe, expect, it } from "vitest";
import { generatePrivateKey } from "viem/accounts";
import { TelegraphError, createPaidClient } from "../lib/telegraph.js";

const CHALLENGE = {
  x402Version: 2,
  error: "Payment required",
  resource: { url: "https://node.test/engine/v1/ask", description: "test", mimeType: "application/json" },
  accepts: [
    {
      scheme: "exact",
      network: "eip155:84532",
      asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      amount: "10000",
      payTo: "0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e",
      maxTimeoutSeconds: 60,
      extra: { name: "USDC", version: "2" },
    },
  ],
};

const paymentRequired = () =>
  new Response(JSON.stringify({ error: "payment required" }), {
    status: 402,
    headers: { "content-type": "application/json", "payment-required": Buffer.from(JSON.stringify(CHALLENGE)).toString("base64") },
  });

const answer = () =>
  Response.json({
    miner_id: "9002",
    miner_name: "TxLens",
    result: { precipitation_mm: 36.9 },
    result_shape: "intent",
    field_status: { precipitation_mm: "ok" },
    cost_usd: 0.01,
    signal_hash: "0xabc",
  });

/**
 * A stand-in node. `refusePaid` paid attempts get a bare 402 before one succeeds.
 * Unpaid requests always get the challenge; the date header matches this clock.
 */
function fakeNode(refusePaid: number) {
  let paidAttempts = 0;
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input as RequestInfo, init);
    const date = { date: new Date().toUTCString() };
    if (req.method === "HEAD") return new Response(null, { status: 200, headers: date });
    if (req.url.includes("/engine/v1/signal/")) return Response.json({ payload: { response: { source: "Open-Meteo (historical archive)" } } });
    if (!req.headers.get("payment-signature")) return paymentRequired();
    paidAttempts++;
    return paidAttempts <= refusePaid ? paymentRequired() : answer();
  }) as typeof fetch;
  return { fetchImpl, paidAttempts: () => paidAttempts };
}

const client = (fetchImpl: typeof fetch) =>
  createPaidClient({ privateKey: generatePrivateKey(), network: "base-sepolia", baseUrl: "https://node.test", fetchImpl, retryDelayMs: 0 });

describe("paying for a request", () => {
  it("pays, reads the answer and the seller's source", async () => {
    const node = fakeNode(0);
    const a = await client(node.fetchImpl).ask("WEATHER_FORECAST_VERIFY_GENERAL", { location: "Ausa", date: "2025-09-26" });
    expect(a.result).toEqual({ precipitation_mm: 36.9 });
    expect(a.source).toBe("Open-Meteo (historical archive)");
    expect(node.paidAttempts()).toBe(1);
  });

  it("tries a fresh payment when a signed one is refused", async () => {
    const node = fakeNode(2);
    const a = await client(node.fetchImpl).ask("WEATHER_FORECAST_VERIFY_GENERAL", { location: "Ausa", date: "2025-09-26" });
    expect(a.sellerName).toBe("TxLens");
    expect(node.paidAttempts()).toBe(3);
  });

  it("says a failure after paying may have been charged, and a refusal was not", async () => {
    const afterPaying = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input as RequestInfo, init);
      if (req.method === "HEAD") return new Response(null, { status: 200, headers: { date: new Date().toUTCString() } });
      if (!req.headers.get("payment-signature")) return paymentRequired();
      return new Response("<html>origin error</html>", { status: 520 });
    }) as typeof fetch;
    const err = (await client(afterPaying)
      .ask("WEATHER_FORECAST_VERIFY_GENERAL", { location: "Ausa", date: "2025-09-26" })
      .then(() => null, (e: unknown) => e)) as TelegraphError;
    expect(err.maybeCharged).toBe(true);
    expect(err.message).toContain("failed after paying");

    const refused = (await client(fakeNode(5).fetchImpl)
      .ask("WEATHER_FORECAST_VERIFY_GENERAL", { location: "Ausa", date: "2025-09-26" })
      .then(() => null, (e: unknown) => e)) as TelegraphError;
    expect(refused.maybeCharged).toBe(false);
  });

  it("gives up on a stuck request instead of hanging, and says the cent may be lost", async () => {
    const stuckAfterPaying = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input as RequestInfo, init);
      if (req.method === "HEAD") return new Response(null, { status: 200, headers: { date: new Date().toUTCString() } });
      if (!req.headers.get("payment-signature")) return paymentRequired();
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    }) as typeof fetch;
    const slow = createPaidClient({
      privateKey: generatePrivateKey(),
      network: "base-sepolia",
      baseUrl: "https://node.test",
      fetchImpl: stuckAfterPaying,
      retryDelayMs: 0,
      timeoutMs: 50,
    });
    const started = Date.now();
    const err = (await slow
      .ask("WEATHER_FORECAST_VERIFY_GENERAL", { location: "Ausa", date: "2025-09-26" })
      .then(() => null, (e: unknown) => e)) as TelegraphError;
    expect(Date.now() - started).toBeLessThan(2000);
    expect(err.message).toContain("didn't answer within");
    expect(err.maybeCharged).toBe(true);
  });

  it("gives up after two retries", async () => {
    const node = fakeNode(5);
    await expect(
      client(node.fetchImpl).ask("WEATHER_FORECAST_VERIFY_GENERAL", { location: "Ausa", date: "2025-09-26" }),
    ).rejects.toThrow("payment required");
    expect(node.paidAttempts()).toBe(3);
  });
});

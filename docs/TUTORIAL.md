# Buying weather data through Telegraph, from an agent

How Fasal Saboot pays a cent for a rain record and checks it before trusting it. Follow along to make the same purchase from your own code in about 15 minutes.

**What Telegraph does here:** the app asks for an *intent* (a kind of answer, such as "recorded weather for a place and date"). Telegraph routes the request to a ranked seller (a "miner"), the app pays per request over HTTP with [x402](https://anjoman.ai/docs/using/x402-inference), and the answer is recorded as a public *signal* that anyone can look up. No API key, no account, no data contract.

## What you need

- Node 22.9 or newer (the scripts use `--env-file-if-exists`).
- A throwaway wallet. Never use a key that holds real money.
- Test USDC on **Base Sepolia**, free from https://faucet.circle.com. Pick Base Sepolia: the faucet defaults to Ethereum Sepolia, which the node only accepts for escrow payments, not per-request ones (checked 22 Nov 2026).

## 1. Find the intent and its exact params

```bash
curl -s https://devnode.telegraphprotocol.com/engine/v1/intents/WEATHER_FORECAST_VERIFY_GENERAL
```

The `request.params` say it takes a `location` (a place name) and a past `date`. The `response.fields` include `precipitation_mm`. Use the exact live intent name: guessed names can return a null schema.

## 2. Ask once without paying

```bash
curl -i -X POST https://devnode.telegraphprotocol.com/engine/v1/ask \
  -H "Content-Type: application/json" \
  -d '{"intent":"WEATHER_FORECAST_VERIFY_GENERAL","params":{"location":"Ausa, Latur, Maharashtra, India","date":"2025-09-26"}}'
```

You get `402 Payment Required` with the price ($0.01) and the networks it accepts. That's not an error: the node has checked your params for free. Fasal Saboot's `--dry` mode works this way, so you can build the whole flow before spending anything.

## 3. Pay and get the answer

```bash
npm install @x402/fetch @x402/evm viem
```

```js
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";

const BASE_SEPOLIA = "eip155:84532";
const USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e"; // Circle's test USDC on Base Sepolia

const pay = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: BASE_SEPOLIA, client: new ExactEvmScheme(privateKeyToAccount(process.env.EVM_PRIVATE_KEY)) }],
  // Test USDC isn't one of the library's built-in assets, so allow it, and cap each payment at $0.05.
  spendControls: { allowedAssets: [{ network: BASE_SEPOLIA, asset: USDC, maxAmountPerPayment: "50000" }] },
});

const res = await pay("https://devnode.telegraphprotocol.com/engine/v1/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ intent: "WEATHER_FORECAST_VERIFY_GENERAL", params: { location: "Ausa, Latur, Maharashtra, India", date: "2025-09-26" } }),
});
const answer = await res.json();
console.log(answer.miner_name, answer.result.precipitation_mm, "mm");
console.log("receipt:", JSON.parse(Buffer.from(res.headers.get("x-telegraph-receipt"), "base64")).receipt_hash);
console.log("public record:", `https://devnode.telegraphprotocol.com/engine/v1/signal/${answer.signal_hash}`);
```

It takes 5–8 seconds, because the payment settles on chain before the seller is called. Our run printed `TxLens 36.9 mm`.

## 4. Don't trust one seller: check where the number came from

The public signal record includes the seller's raw answer, and many sellers say what their source is:

```js
const signal = await (await fetch(`https://devnode.telegraphprotocol.com/engine/v1/signal/${answer.signal_hash}`)).json();
console.log(signal.verification.verified, signal.payload.response.source); // true "Open-Meteo (historical archive)"
```

That source matters. The seller Telegraph routed us to uses Open-Meteo, so checking its answer against Open-Meteo would only compare a number with itself. Fasal Saboot cross-checks against [NASA POWER](https://power.larc.nasa.gov), a different model:

```bash
curl -s "https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR&community=AG&latitude=18.2473&longitude=76.4993&start=20250926&end=20250926&format=JSON"
```

NASA says 38.44 mm, so the two agree. NASA publishes about 3 days late; for newer dates, Fasal Saboot says the record couldn't be checked independently instead of pretending it was. If an answer disagrees with NASA, the app keeps both figures rather than asking a seller that copies NASA to settle it. If an answer fails or has no figure, it asks another seller the same question (`POST /engine/v1/ask/{minerId}`). Choose those sellers by testing them: of the 30 sellers listed on this intent on 27 Nov, many cover only one country or aren't rain history, and of the 8 we tested for an Indian village, three answered.

## Gotchas we hit

| Symptom | Cause | Fix |
|---|---|---|
| Every payment answers a bare `402` | The computer's clock was 5½ hours slow, so each signed payment had expired before it arrived | Sync the clock. Fasal Saboot now compares its clock with the node's `Date` header before paying |
| One payment in a run answers `402`, the same request works alone | Intermittent; the refused payment is not charged (checked against the wallet balance) | Retry with a fresh payment, waiting a few seconds |
| `HTTP 522` or `525` from the node, as an HTML page | Cloudflare couldn't reach the node for a moment; on 26 Nov the next request took 30 s, then it was normal | Retry once, and don't parse the body as JSON until the status is 200 |
| A named seller takes 68 s, then `HTTP 520` | The seller failed *after* the payment settled. On Base Sepolia that cent isn't refunded automatically (our balance dropped by it) | Treat a 5xx on a paid request as possibly charged, count it against your spending cap, and prefer the seller Telegraph routes to |
| The satellite intent's answer is about the wrong days | On 22 Nov its answer covered the 30 days before today, whatever date was asked. Re-tested 27 Nov, it searched 15 days either side of the asked date, but its imagery is still the latest | Read the dates inside each answer before trusting it, and re-test sellers: they change |

## Costs

$0.01 per request. A full Fasal Saboot notice buys two to four records, so $0.02–0.04, and the agent stops at $0.06.

The full client, with the clock check and retries, is [`lib/telegraph.ts`](../lib/telegraph.ts); the agent that decides what to buy and cross-checks it is [`lib/agent.ts`](../lib/agent.ts).

/**
 * Ask one named seller for one recorded-weather answer and print what it says.
 * Costs $0.01 of test USDC per seller. Used to vet a second seller before relying on it.
 *
 *   npm run try-seller -- 77031 [2025-09-26]
 */
import { INTENT } from "../lib/config.js";
import { createPaidClient } from "../lib/telegraph.js";

const [sellerId, date = "2025-09-26"] = process.argv.slice(2);
if (!sellerId) {
  console.error("Usage: npm run try-seller -- <sellerId> [YYYY-MM-DD]");
  process.exit(1);
}
const key = process.env.EVM_PRIVATE_KEY as `0x${string}`;
const client = createPaidClient({ privateKey: key, network: "base-sepolia" });
const t0 = Date.now();
try {
  const a = await client.ask(INTENT.pastWeather, { location: "Ausa, Latur, Maharashtra, India", date }, { sellerId });
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`, a.sellerName, "|", JSON.stringify(a.result), "| source:", a.source ?? "-", "| cost", a.costUsd);
  if (a.signalHash) console.log(`https://devnode.telegraphprotocol.com/engine/v1/signal/${a.signalHash}`);
} catch (err) {
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s FAILED:`, err instanceof Error ? err.message : err);
}

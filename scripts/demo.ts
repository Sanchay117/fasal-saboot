/**
 * Run the agent from the terminal.
 *
 *   npm run demo -- --place "Ausa" --date 2025-09-26 --peril inundation --crop soybean --dry
 *
 * --dry buys nothing: Telegraph checks and prices each request, and the verdict
 * uses free reference weather. Without --dry the agent pays from the testnet
 * wallet in .env.local.
 */
import { parseArgs } from "node:util";
import { gatherEvidence } from "../lib/agent.js";
import { DEFAULT_SPEND_CAP_USD, NETWORKS, type NetworkName } from "../lib/config.js";
import { draftNotice } from "../lib/notice.js";
import { createReferenceWeather, findPlaces, placeLine } from "../lib/reference.js";
import { assertClockOk, createDryRunClient, createPaidClient } from "../lib/telegraph.js";
import type { Peril, TelegraphClient } from "../lib/types.js";

const PERILS: Peril[] = ["inundation", "cloudburst", "hailstorm", "post_harvest_rain"];

const { values } = parseArgs({
  options: {
    place: { type: "string" },
    date: { type: "string" },
    peril: { type: "string", default: "inundation" },
    crop: { type: "string", default: "soybean" },
    dry: { type: "boolean", default: false },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!values.place || !values.date) fail('Usage: npm run demo -- --place "Ausa" --date 2025-09-26 [--peril inundation] [--crop soybean] [--dry]');
if (!PERILS.includes(values.peril as Peril)) fail(`--peril must be one of: ${PERILS.join(", ")}`);

const places = await findPlaces(values.place);
const place = places[0];
if (!place) fail(`No place in India found for "${values.place}". Try the nearest town.`);

let telegraph: TelegraphClient;
if (values.dry) {
  telegraph = createDryRunClient();
  console.log("DRY RUN: nothing will be bought.\n");
} else {
  const key = process.env.EVM_PRIVATE_KEY;
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) {
    fail("No testnet wallet found. Run `npm run wallet:new`, fund it, then try again. Or add --dry to buy nothing.");
  }
  const network = (process.env.TELEGRAPH_NETWORK ?? "base-sepolia") as NetworkName;
  if (!NETWORKS[network]) fail(`TELEGRAPH_NETWORK must be one of: ${Object.keys(NETWORKS).join(", ")}`);
  try {
    await assertClockOk();
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err));
  }
  const paid = createPaidClient({ privateKey: key as `0x${string}`, network });
  telegraph = paid;
  console.log(`Paying from ${paid.address} on ${NETWORKS[network].label}.\n`);
}

const now = new Date();
const file = await gatherEvidence(
  { place, crop: values.crop!, lossDate: values.date, peril: values.peril as Peril },
  {
    telegraph,
    reference: createReferenceWeather(),
    now,
    spendCapUsd: Number(process.env.SPEND_CAP_USD) || DEFAULT_SPEND_CAP_USD,
  },
);

console.log(`Place: ${placeLine(place)} (${place.lat}, ${place.lon})\n`);
console.log("WHAT THE AGENT DID");
for (const line of file.log) console.log(`- ${line}`);

console.log("\nEVIDENCE");
for (const c of file.checks) {
  console.log(`${c.step}. [${c.status}] ${c.intent} -> ${c.summary}`);
  if (c.receiptHash) console.log(`   receipt ${c.receiptHash}`);
  if (c.verifyUrl) console.log(`   ${c.verifyUrl}`);
}

console.log(`\nVERDICT: ${file.verdict.text}`);
for (const w of file.warnings) console.log(`WARNING: ${w}`);
console.log(`\nTotal spent: $${file.totalCostUsd.toFixed(2)} of a $${file.spendCapUsd.toFixed(2)} cap.`);

const notice = draftNotice(file, now);
console.log("\n================ NOTICE (English) ================\n");
console.log(notice.english);
console.log("\n================ सूचना (हिंदी) ================\n");
console.log(notice.hindi);

# Fasal Saboot

**For an insured farmer whose crop was just damaged: weather proof and a ready-to-send loss notice, inside the 72-hour window.**

**Try it, no sign-up: https://fasal-saboot.vercel.app** · Code: this repo · [Tutorial: buy data through Telegraph](docs/TUTORIAL.md)

Built for Telegraph Hackathon Season II (Apps & Agents, Mission 06: Resources & Agriculture). Runs on testnet. No paying customers yet.

## The problem

Under India's crop insurance scheme (PMFBY), a farmer hit by a local calamity such as flooding, a cloudburst or hail must report the loss within 72 hours. A late report can be rejected ([SBI General's PMFBY claim steps](https://sbigeneral.in/claimprocess); an insurer's CEO in [Rural Voice, Sep 2026](https://eng.ruralvoice.in/fasal-bima-why-farmers-face-low-payouts-and-claim-rejections)).

## What it does

1. The farmer gives a village (typed in English, Marathi or Hindi), a date, a crop and what happened.
2. An agent buys weather records for that place through Telegraph, at about $0.01 each, and checks each answer against NASA's free POWER data, a different model from the one the main seller uses (both are modelled weather, not rain gauges). If an answer tells a different story from NASA, both figures go in the notice, side by side: grid models often under-read a local downpour, so neither is quietly dropped. If an answer fails or has no figure, it asks another seller known to cover India. NASA publishes about 3 days late, and until then the page says a record couldn't be checked independently. For damage today it buys yesterday's record, since today's isn't out yet, and says to run again after midnight.
3. It returns the hours left, a plain verdict, and a notice in Marathi, Hindi and English with a receipt for every record.

The agent buys evidence and drafts. The farmer sends the notice. It never files anything and never holds the farmer's money.

## Try it

Live page: **https://fasal-saboot.vercel.app**. Tap **Try a real past flood** to watch the agent buy two records for Ausa (Latur) on 26 Sep 2025, during the late-September floods there: roads to villages in Ausa taluka were cut off on 22 Sep ([News on AIR, 22 Sep](https://www.newsonair.gov.in/heavy-rains-in-maharashtra-cause-flood-like-conditions-across-several-areas)) and heavy rain returned to the district on 26–28 Sep ([News on AIR, 28 Sep](https://www.newsonair.gov.in/maharashtra-4-dead-houses-damaged-after-rain-havoc-in-marathwada)). It buys the rain on that day and the day before, with a public record and an on-chain payment for each. No sign-up and no wallet needed: the page pays from a shared testnet wallet, capped at $0.06 per notice and a few runs per hour from each address (soft limits, kept in memory on each server instance).

## Run it

```bash
npm install
```

The page, on http://localhost:5174. It pays from your wallet if `.env.local` has one; set `FORCE_DRY_RUN=1` to buy nothing (in PowerShell: `$env:FORCE_DRY_RUN=1; npm run dev`):

```bash
npm run dev
```

The same agent from the command line. With `--dry` it buys nothing; Telegraph checks and prices each request:

```bash
npm run demo -- --place "Ausa" --date 2025-09-26 --peril inundation --crop soybean --dry
```

To make real testnet purchases, create a throwaway wallet (the key is saved to `.env.local` and never printed), fund it with free test USDC from https://faucet.circle.com on Base Sepolia, then run the same command without `--dry`:

```bash
npm run wallet:new
```

```bash
npm run wallet:address
```

```bash
npm test
```

`--peril` is one of `inundation`, `cloudburst`, `hailstorm`, `post_harvest_rain`. The agent spends at most $0.06 per notice (`SPEND_CAP_USD`).

## Limits

- Reference weather is modelled on a grid tens of kilometres wide, not a rain gauge in the field.
- NASA publishes about 3 days late, so for a fresh loss the only reference may be the seller's own source. The agent labels those records "not independently checked".
- Weather records cannot confirm hail. Photos are the evidence there.
- The satellite check, bought only for floods in the last 30 days and asked of the seller that uses NASA's event list (an answer that names no source isn't shown), lists only large events NASA tracks, within about 15 days of the date; a local flood often isn't one (the 26 Sep 2025 Ausa flood wasn't). It is shown for context and never enters the verdict or the notice.
- The notice is a draft for the farmer to complete and send.
- Requests to Telegraph are public, so the agent sends only the place and date.

## Build your own

[docs/TUTORIAL.md](docs/TUTORIAL.md) walks through buying a weather record through Telegraph from your own code in about 15 minutes: finding the intent, a free unpaid check, paying with x402, verifying the public record, and the gotchas we hit.

## How it is built

TypeScript. `lib/agent.ts` decides what to buy and cross-checks it, `lib/telegraph.ts` pays per request with x402, `lib/notice.ts` drafts the notice. `server/handler.ts` runs the agent for the page and streams each step as it happens; `public/` is the page, plain HTML, CSS and JS with no build step.

## Deploy (Vercel)

`vercel.json` bundles the server into `api/_server.mjs` at build time and serves `public/`. Set one environment variable, `EVM_PRIVATE_KEY`, to a testnet-only key. Optional: `RUNS_PER_IP_PER_HOUR` (default 6) and `RUNS_PER_DAY` (default 150). Without a key the page runs as a dry run.

## Mainnet readiness

Not possible yet: Telegraph's x402 payment challenge offers per-request payment only on test networks, Base Sepolia and Solana Devnet (plus escrow on Ethereum Sepolia), checked on 22 and 27 Nov 2026. This is the plan for when a mainnet network is offered. None of it is built.

- **Network.** Today `lib/config.ts` lists one network, Base Sepolia, which the server and `lib/wallet.ts` name directly, on Telegraph's dev node (`TELEGRAPH_NODE`). Add Base mainnet with Circle's USDC and the mainnet node, chosen by an explicit setting that defaults to testnet, so a deploy can't start spending real money by accident.
- **Who pays, and how.** Today one shared testnet wallet, filled from Circle's faucet, pays for every visitor. On mainnet there is no shared wallet: each organisation that files for farmers (a farmer producer organisation, a service-centre operator, an insurer) keeps a small USDC float in its own wallet on Base and tops it up. Farmers never pay, and the app never holds anyone's money.
- **Spend caps.** Keep the agent's caps ($0.06 a notice, $0.05 a payment, a failure after payment counted as spent) and add a daily cap per organisation. No person approves each payment, so the caps are the brakes.
- **Rate limits that persist.** Today's limits (6 runs per address per hour, 150 a day) live in each server instance's memory and reset on restart. They move to a shared store, counted per organisation as well as per address.
- **Keys per organisation.** Today the server holds one key, `EVM_PRIVATE_KEY`. Each organisation gets its own API key for the service and its own wallet key in a secrets store, so one can be capped or revoked without touching the others.

## Videos

`video/` makes the demo and social videos with your installed Chrome; no ffmpeg needed. `npm run video:capture -- flood` (and `dry`) records the live page at phone size, making real testnet purchases. `npm run video:render -- x` or `-- demo` draws the motion graphics on a canvas, composites that footage, and encodes H.264 MP4 to `video/out/`. `npm run video:check -- demo 5,30,60` decodes the finished file, saves frames, and prints the audio's loudness over time. Narration is optional: put the lines in `video/narration-demo.json` or `video/narration-x.json`, then run `node video/tts.mjs demo` (or `x`) with `DEEPGRAM_KEY` set (or `DEEPGRAM_ENV_FILE` pointing at a `.env` that has it); the renderer places each line at its moment and stretches scenes to fit.

## Licence

MIT. See [LICENSE](LICENSE).

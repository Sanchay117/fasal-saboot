# Fasal Saboot

**For an insured farmer whose crop was just damaged: weather proof and a ready-to-send loss notice, inside the 72-hour window.**

Built for Telegraph Hackathon Season II (Apps & Agents, Mission 06: Resources & Agriculture). Runs on testnet. No paying customers yet.

## The problem

Under India's crop insurance scheme (PMFBY), a farmer hit by a local calamity such as flooding, a cloudburst or hail must report the loss within 72 hours. A late report is a ground for rejection ([Rajya Sabha answer](https://rsdebate.nic.in/bitstream/123456789/714185/1/PQ_253_05022021_U483_p50_p50.pdf)).

## What it does

1. The farmer gives a village, a date, a crop and what happened.
2. An agent buys weather records for that place through Telegraph, at about $0.01 each, and checks every answer against NASA's free POWER data, an independent source. If an answer does not hold up, it buys a second opinion from a different seller. When no independent check exists yet, it says so.
3. It returns the hours left, a plain verdict, and a notice in Hindi and English with a receipt for every record.

The agent buys evidence and drafts. The farmer sends the notice. It never files anything and never holds the farmer's money.

## Run it

```bash
npm install
```

Buy nothing; Telegraph checks and prices each request:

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
- The notice is a draft for the farmer to complete and send.
- Requests to Telegraph are public, so the agent sends only the place and date.

## How it is built

TypeScript. `lib/agent.ts` decides what to buy and cross-checks it, `lib/telegraph.ts` pays per request with x402, `lib/notice.ts` drafts the notice. Planning notes are in [HACKATHON.md](HACKATHON.md).

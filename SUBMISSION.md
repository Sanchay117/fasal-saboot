# Submission package

Drafts for the Season II form, the public posts and the bounties issue.

- Live page: https://fasal-saboot.vercel.app
- Update 1 on X (26 Nov): https://x.com/eepy_engineer/status/2125979579198398939

Still to fill before submitting: the link to update 3. The form's character limits weren't published as of 26 Nov; check each field when the form opens.

---

## 1. Project details

- **Project name:** Fasal Saboot
- **Track:** Apps & Agents
- **Mission:** 06, Resources & Agriculture
- **Team:** solo
- **Working link:** https://fasal-saboot.vercel.app (no sign-up, no wallet; the page pays from a capped testnet wallet)
- **Code:** https://github.com/Sanchay117/fasal-saboot
- **GitHub username that starred the bounties repo:** Sanchay117 (star https://github.com/telegraphprotocol/bounties first)
- **Network:** Base Sepolia testnet, test USDC

## 2. Tagline (15 words or fewer)

> For insured Indian farmers: weather proof and a ready-to-send crop-loss notice inside 72 hours.

(14 words)

## 3. Short public summary (the pitch, about 260 words)

> A soybean farmer in Latur wakes to a flooded field. Under India's crop insurance scheme, local damage has to be reported within 72 hours, and insurers can reject a report for being late ([Lok Sabha answer](https://eparlib.sansad.in/bitstream/123456789/2993761/1/AS125_opgcdx.pdf)). The scheme covered 4.19 crore farmers in 2024-25 ([government figures, Aug 2025](https://ianslive.in/7841-crore-applications-insured-rs-183-lakh-crore-claims-paid-under-pmfby--20250812112404)).
>
> So I built Fasal Saboot ("crop proof"). Give the village and the date; get weather evidence and the notice.
>
> 1. Pick the village and the date of damage. Nothing else leaves the page.
> 2. An agent buys the day's rain record through Telegraph for $0.01 (yesterday's, for damage today) and compares it with NASA's free POWER data, a different model. If the two tell different stories, the record stays out of the notice and the agent asks another seller that covers India. NASA runs about 3 days behind; until then, the page says the check isn't independent.
> 3. You get the hours left, a plain verdict, and a notice in Marathi, Hindi and English with a public receipt for every record. If the 72 hours have passed, the notice says so and asks for the reason, rather than claiming it's on time.
>
> The agent buys evidence and drafts. The farmer sends the notice. It never files anything and never holds money.
>
> **Why Telegraph:** a receipt doesn't prove the rain fell. It proves which source said what, and when, and that the farmer didn't type the number in. Telegraph lets the agent buy that record from whichever seller ranks best, at a cent, with no data contract, and as better sellers join (station or satellite rainfall), the agent buys from them without new code.
>
> **Proof:** between 22 and 27 Nov the demo wallet made 53 payments of $0.01 test USDC on Base Sepolia, all public on the chain: from the command line, the live page, an outside review and tests of other sellers (a few paid for requests that then failed). For heavy rain at Ausa, Latur, on 26 Sep 2025, the seller sold 36.9 mm of rain and NASA POWER says 38.44 mm ([public record](https://devnode.telegraphprotocol.com/engine/v1/signal/0x8a5022750453d7973ee593cb52e4d6c4790e1550f08253370fab3c2390bf4519)).
>
> Testnet only. No customers yet.
>
> Try it, no sign-up: https://fasal-saboot.vercel.app · Video: https://youtu.be/vxO2MnEy_Us · Code: https://github.com/Sanchay117/fasal-saboot

## 4. Commercial summary (the form's five questions)

**Who is it for?**
Insured farmers hit by a local calamity (flooding, a cloudburst, hail), and the people who already file for them: farmer producer organisations, Common Service Centre operators and insurance agents. The scheme covered 4.19 crore farmers in 2024-25 ([source](https://ianslive.in/7841-crore-applications-insured-rs-183-lakh-crore-claims-paid-under-pmfby--20250812112404)). Every local calamity starts a new 72-hour clock.

**What does it improve?**
It turns "it rained heavily" into a dated rainfall figure from a named source, with a receipt an insurer can check, plus the exact hours left to report, in about 30 seconds.

**What does it do today?**
A live page on Base Sepolia testnet. Real paid requests through Telegraph, a NASA cross-check, a verdict, and a notice in Marathi, Hindi and English with copy and WhatsApp share. It does not file claims and has no customers. Demand is unconfirmed: we have not yet spoken to an insurer or a farmer organisation.

**Why would someone adopt it?**
$0.02–0.04 of data per notice (measured by us, 22–27 Nov), capped at $0.06, with no subscription. Every number in the notice carries its source and a public receipt. It works on a phone and shares to WhatsApp, where farmers already are.

Who pays on mainnet: the two or three records cost about ₹2–3 per notice. The plan is for the person filing to cover it, such as a farmer organisation or service-centre operator as part of the help it already gives, or an insurer that wants checkable evidence with each report. This is a plan, not a confirmed arrangement.

**How can someone try it?**
Open https://fasal-saboot.vercel.app and tap **Try a real past flood**. In about 20 seconds the agent buys two rain records for heavy rain at Ausa on 26 Sep 2025, during the late-September Marathwada floods ([report](https://www.newsonair.gov.in/maharashtra-4-dead-houses-damaged-after-rain-havoc-in-marathwada)), shows each receipt, and drafts the notice. Or pick any village in India and a recent date to see the hours left.

## 5. What to try (judge path, and failure cases)

1. Open https://fasal-saboot.vercel.app on a phone. Tap **Try a real past flood**.
2. Watch two purchases land, each with a receipt and a "verify on Telegraph" link. Open one: the public signal shows the request, the answer and the paying wallet.
3. Switch the notice between Marathi, Hindi and English; copy it.

Failure cases worth trying:
- **A dry day:** village Ausa, date 25 Nov 2026, cloudburst. The records show no rain, so the agent keeps weather evidence out of the notice and says to check the date.
- **Flooding on paddy:** the page warns that flooding isn't covered for paddy, sugarcane, jute and mesta.
- **A future date:** refused before anything is bought. **A place outside India** can't be picked on the page, and the server refuses one sent directly: before paying, it confirms the place with the place search.
- **Damage today:** today's record isn't published yet, so the agent buys yesterday's and says to run again after midnight, when 48 hours are still left.
- **Hail:** the agent says plainly that weather records can't confirm hail, and that photos are the evidence.

## 6. How to run it

```bash
git clone https://github.com/Sanchay117/fasal-saboot && cd fasal-saboot && npm install
```

```bash
npm test
```

```bash
FORCE_DRY_RUN=1 npm run dev
```

Dry run: open http://localhost:5174; Telegraph checks and prices each request and nothing is bought. For real purchases, `npm run wallet:new`, get test USDC on **Base Sepolia** from https://faucet.circle.com, then `npm run dev`.

- **Network:** Base Sepolia. Payment is per request with x402, $0.01 each.
- **Spending limits:** $0.06 per notice; 6 runs per hour from each address and 150 per day on the shared demo wallet (soft limits, kept in memory on each server instance); places in India only, confirmed with the place search before paying.
- **Known limits:** reference weather is modelled on a grid tens of kilometres wide; NASA publishes about 3 days late, so a fresh loss may have no independent check (the page says so); weather can't confirm hail; no insurer has confirmed the notice format.

## 7. Evidence

Paid requests from wallet `0xA321F2AC92A2e1089Aeee5188D1873953DDBe3BB` on Base Sepolia:

| What | Result | Public record |
|---|---|---|
| Rain at Ausa, 26 Sep 2025 (flood day) | 36.9 mm; NASA POWER 38.44 mm; agrees | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x233eac1aaf0e6bf89f4a3b7de63500fe5bc713831ee600162b13fa609f5656d4) |
| Rain at Ausa, 21 Nov 2026 (dry day) | 0 mm; only reference was the same source, labelled "not independently checked"; weather kept out of the notice | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0xa5e882cdf56e3bfeabc2d0ab93ca43e1bf826ee9fe1129abf68352b01d674cf2) |
| Storm risk at Ausa, next 48 h | LOW, gusts 35.3 km/h, from a different seller | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x907a7e441743d9021c2517b3840a8b90ffc8a819ae578c1e6cb7fc35f17f67f2) |

From the live deployment (https://fasal-saboot.vercel.app, 26 Nov, 18 s end to end, $0.02):

| What | Result | Public record |
|---|---|---|
| Rain at Ausa, 26 Sep 2025 | 36.9 mm; NASA POWER 38.44 mm; agrees | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x8a5022750453d7973ee593cb52e4d6c4790e1550f08253370fab3c2390bf4519) |
| Rain at Ausa, 25 Sep 2025 | 0.2 mm; NASA POWER 5.47 mm; agrees | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x82f1578b11bc0826e135eb925bf291c62b7823a24ce8df07d31bd6f260ab70a0) |

## 8. Demo video (aim for 2:15; the rules allow 2–5 min)

Made: `video/out/fasal-saboot-demo.mp4` (2:38, 1920×1080, AI voice narration), built by `video/` from real purchases on the live page. Upload it unlisted on YouTube and put the link in the form. The plan it was built from:

| Time | On screen | Say |
|---|---|---|
| 0:00–0:15 | The hero, already loaded | "A farmer whose crop is flooded has 72 hours to report it to crop insurance, or the claim can be rejected. Fasal Saboot gets them weather proof and the notice." |
| 0:15–0:30 | Tap **Try a real past flood** | "This is a real flood: Ausa, in Latur, 26 September 2025." |
| 0:30–1:05 | Purchases land one by one | "The agent buys that day's rain record through Telegraph, for one cent, and checks it against NASA. 36.9 millimetres; NASA says 38.4. They agree. It also checks the day before." |
| 1:05–1:25 | Open a **verify on Telegraph** link | "Every record has a public receipt: what was asked, what the seller answered, and who paid. An insurer can check it." |
| 1:25–1:45 | The verdict and the Marathi notice; copy, WhatsApp | "A plain verdict, and a notice in Marathi, Hindi and English, ready to fill in and send." |
| 1:45–2:05 | Run the dry day (21 Nov) | "On a dry day it says so, and keeps weather out of the notice instead of weakening the claim." |
| 2:05–2:15 | The link | "It's on testnet, it drafts and never files. Try it at [link]." |

## 9. Public updates (3 needed on separate dates)

**Update 1 (problem and first purchase): posted 26 Nov, https://x.com/eepy_engineer/status/2125979579198398939**

> Farmers in India get 72 hours to report flood or hail damage, or the insurance claim can be rejected.
>
> Fasal Saboot: an agent buys that day's rain record via @Telegraphprotoc, checks it against NASA data, and drafts the notice in Hindi.
>
> Telegraph hackathon entry (testnet).

Reply with: "First paid lookup: 36.9 mm at Ausa, Latur on 26 Sep 2025. NASA says 38.4 mm. Public receipt: [signal link above]"

**Update 2 (the page is live, with the narrated clip): posted 27 Nov, https://x.com/eepy_engineer/status/2126255782153044461**

> Fasal Saboot is live (testnet). Tap "Try a real past flood" and watch an agent buy rain records for a real 2025 flood through @Telegraphprotoc, one cent each, every one with a public receipt.
>
> No sign-up, no wallet: https://fasal-saboot.vercel.app
>
> Telegraph hackathon entry.

**Update 3 (what we learned, for other builders): post 29 Nov–1 Dec, as a post plus a reply**

> Three things I learned buying weather data through @Telegraphprotoc:
>
> 1. Check the seller's source. Mine used Open-Meteo, so I cross-check with NASA.
> 2. A refused x402 payment isn't charged. Retry.
> 3. A slow laptop clock makes every payment expire.
>
> Telegraph hackathon entry.

Reply: "Code and the agent's cross-check: https://github.com/Sanchay117/fasal-saboot. Which data would you want an agent to buy for you?"

All three posts are under 280 characters (274, 266, 276 with links counted as 23).

## 10. Progress comment for issue #194

The bot only registers a claim when the whole comment is exactly `/claim`, with nothing after it (a `/claim` with anything after it is ignored). Post `/claim` alone, wait for "Claimed by @Sanchay117", then post this. After that, a `/progress` at least every 72 hours keeps the claim.

```markdown
/progress Fasal Saboot now has a public page: https://fasal-saboot.vercel.app. No sign-up or wallet: "Try a real past flood" buys two rain records for the 26 Sep 2025 Ausa flood through Telegraph and shows each receipt.

Since the claim:
- Cross-check moved from Open-Meteo to NASA POWER, because the routed `WEATHER_FORECAST_VERIFY_GENERAL` seller uses Open-Meteo itself. Where NASA hasn't published yet (about 3 days), the record is labelled "not independently checked".
- Failed requests (HTTP 522 and 525 from the node on 26 Nov) are retried once; refused x402 payments are retried up to twice and are never charged. A seller failure *after* payment can cost the cent on Base Sepolia, and the page now says "may be charged" instead of "not charged".
- A check is only called independent when the seller names its source and that source differs from the reference. Otherwise the page says so.
- Notice in Marathi, Hindi and English, with copy and WhatsApp share. Past the 72 hours, it says it is late and asks for the reason.
- A narrated demo video and a 45-second clip, both recorded from real purchases on the live page.

Next: publish the demo video, post what I learned, submit.
```

## 11. Seller feedback for the bounties repo (optional; counts as technical feedback)

Draft issue: **[App] WEATHER_FORECAST_VERIFY_GENERAL: most listed sellers can't answer a past-rain question for India, and some charge before failing**

```markdown
### App / mission
Fasal Saboot (Season II Apps & Agents, Mission 06 Resources & Agriculture). Drafts crop-loss notices with rain records bought through Telegraph: https://fasal-saboot.vercel.app

### What is supposed to work?
An app that gets a doubtful rain figure asks a second seller on the same intent, by id:
`POST /engine/v1/ask/{minerId}` with `{"location":"Ausa, Latur, Maharashtra, India","date":"2025-09-26"}`. The intent lists 30 sellers, so picking any of them should give a second opinion.

### What happened
On 27 Nov 2026 (Base Sepolia, wallet 0xA321F2AC92A2e1089Aeee5188D1873953DDBe3BB) I asked 8 sellers that looked like past-weather sellers:
- Answered: SecondSky NASA Rainfall 77031 (38.44 mm, source named: NASA POWER), OathCast 64174 (36.9 mm, no source named), Pinpoint Weather 3672120 (36.9 mm, no source named).
- Paid, then failed: SkyWire Original Recorded Weather 79448 ("no GHCN temperature station … within 50 km"), SkyWire Recorded Weather Verification 78131 ("a live weather reading … could not be retrieved"), Counterproof 731004 (UNKNOWN_PLACE for the full place name). Each cost $0.01.
- Refused without charge (no_compatible_miner): Open-Meteo Historical (ERA5) 170039, Open-Meteo Archive Verify 76008.
The list also includes air-quality, marine, flood-forecast and wind sellers, and ones covering only the US, Canada, Germany or Japan. Before this, our app took the first other seller listed; an outside reviewer's run paid a US-only seller and got UNSUPPORTED_LOCATION.

### Suggestion
Publish coverage (countries, past vs forecast) per seller on the intent, so apps can filter before paying; refuse out-of-coverage requests before payment rather than after. Ask sellers to fill `source` (two of the three that answered left it empty, so a caller can't tell whether two answers are independent). Our app now keeps its own list of sellers that answered for India.
```

Before filing, re-test the older satellite finding (answers covered the 30 days before the request, not the date asked about): an outside review on 27 Nov saw the seller answer for a window around the asked date, so it may be fixed.

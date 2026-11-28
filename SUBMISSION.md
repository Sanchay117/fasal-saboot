# Submission package

Drafts for the Season II form, the public posts and the bounties issue.

- Live page: https://fasal-saboot.vercel.app
- Update 1 on X (26 Nov): https://x.com/eepy_engineer/status/2125979579198398939

Nothing left to fill in: all three update links are below. The form's character limits weren't published as of 26 Nov; check each field when the form opens.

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

> A soybean farmer in Latur wakes to a flooded field. Under India's crop insurance scheme, local damage must be reported within 72 hours, and a late report can be rejected ([SBI General](https://sbigeneral.in/claimprocess); an insurer's CEO in [Rural Voice](https://eng.ruralvoice.in/fasal-bima-why-farmers-face-low-payouts-and-claim-rejections)). The scheme covered 4.19 crore farmers in 2024-25 ([government figures](https://ianslive.in/7841-crore-applications-insured-rs-183-lakh-crore-claims-paid-under-pmfby--20250812112404)).
>
> Fasal Saboot ("crop proof") is the step before that report:
>
> 1. The farmer picks the village, in English, Marathi or Hindi, and the date of damage. Nothing else leaves the page.
> 2. An agent buys that day's rain record through Telegraph for $0.01 and checks it against NASA's free POWER data, a different model. When the two disagree, both figures go in the notice, because grid models often under-read a local downpour. NASA runs about 3 days behind, and the page says when a record couldn't be checked independently.
> 3. The farmer gets the hours left, a plain verdict, and a notice in Marathi, Hindi and English. Every record links its public Telegraph record and its on-chain payment. If the 72 hours have passed, the notice says so.
>
> It drafts; the farmer sends it through the 14447 helpline, the Crop Insurance app or an agent. It never files anything or holds money.
>
> **Why Telegraph:** a receipt doesn't prove rain fell. It proves which source said what, and when, and that nobody typed the number in. Telegraph lets an agent buy that from the top-ranked seller for a cent, with no data contract.
>
> **Proof:** 67 payments of $0.01 on Base Sepolia between 22 and 27 Nov, all public on chain. For Ausa on 26 Sep 2025 the seller sold 36.9 mm and NASA says 38.44 mm ([public record](https://devnode.telegraphprotocol.com/engine/v1/signal/0x8a5022750453d7973ee593cb52e4d6c4790e1550f08253370fab3c2390bf4519)).
>
> Testnet only, no customers yet. Try it, no sign-up: https://fasal-saboot.vercel.app · Video: https://youtu.be/vxO2MnEy_Us · Code: https://github.com/Sanchay117/fasal-saboot

## 4. Commercial summary (the form's five questions)

**Who is it for?**
Insured farmers hit by a local calamity (flooding, a cloudburst, hail), and the people who already file for them: farmer producer organisations, Common Service Centre operators and insurance agents. The scheme covered 4.19 crore farmers in 2024-25 ([source](https://ianslive.in/7841-crore-applications-insured-rs-183-lakh-crore-claims-paid-under-pmfby--20250812112404)).

**What does it improve?**
It turns "it rained heavily" into a dated rainfall figure from a named source, with a public record and an on-chain payment anyone can look up, plus the exact hours left to report, in about 30 seconds. It doesn't replace the 14447 helpline, the bank branch or the crop app, which take the report ([SBI General](https://sbigeneral.in/claimprocess)); it prepares what the farmer brings to them. Whether insurers give the records weight is unconfirmed.

**What does it do today?**
A live page on Base Sepolia testnet: real paid requests through Telegraph, a NASA cross-check, a verdict, and a notice in Marathi, Hindi and English with copy and WhatsApp share. No customers, and we haven't yet spoken to an insurer or a farmer organisation.

**Why would someone adopt it?**
$0.02–0.04 of data per notice (measured by us), capped at $0.06, with no subscription, on a phone, shared to WhatsApp. On mainnet the plan is for whoever files (a farmer organisation, a service centre or an insurer) to pay the ₹2–3 per notice. That is a plan, not an arrangement.

**How can someone try it?**
Open https://fasal-saboot.vercel.app and tap **Try a real past flood**. In about 20 seconds it buys two rain records for Ausa on 26 Sep 2025, during the late-September floods there ([News on AIR](https://www.newsonair.gov.in/heavy-rains-in-maharashtra-cause-flood-like-conditions-across-several-areas)), and drafts the notice. Or type any Indian village, even in Marathi or Hindi.

## 5. What to try (judge path, and failure cases)

1. Open https://fasal-saboot.vercel.app on a phone. Tap **Try a real past flood**.
2. Watch two purchases land (rain on the flood day and the day before), each with a receipt and a "verify on Telegraph" link. Open one: the public signal shows the request, the answer and the paying wallet.
3. Switch the notice between Marathi, Hindi and English; copy it.
4. Type the village in Marathi: `औसा` (or misspelt, `Ausaa`) finds Ausa, Latur.

Failure cases worth trying:
- **The satellite check says no:** for a flood in the last 30 days the agent also asks the seller that uses NASA's event list which large events were tracked nearby. Usually none. The card always says NASA lists only large events, so it's context, not evidence; an answer that names no source isn't shown; and it never enters the verdict or the notice.
- **Sources disagree:** village Mukhed (type `मुखेड`), 18 Aug 2025, cloudburst. The seller and NASA give very different figures; the page and the notice show both, and the verdict says the records alone may not prove the damage.
- **A dry day:** village Ausa, date 25 Nov 2026, cloudburst. The records show no rain, so the agent keeps weather evidence out of the notice and says to check the date.
- **Flooding on sugarcane or paddy:** the page warns that flooding isn't covered for sugarcane, jute and mesta. For paddy it says flood cover is back as a local calamity from Kharif 2026 ([PIB, 18 Nov 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2191224); [News on AIR](https://www.newsonair.gov.in/wild-animal-attacks-paddy-inundation-to-be-covered-under-pmfby-from-kharif-2026/)) and asks the farmer to confirm it with the insurer; for earlier losses it says paddy flooding wasn't covered.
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
- **Mainnet:** not possible yet, because Telegraph's payment challenge offers per-request payment only on test networks (Base Sepolia, Solana Devnet; checked 27 Nov). The plan, in the README under Mainnet readiness: a network setting that defaults to testnet, a wallet and keys per organisation, a daily spend cap, and a shared rate-limit store.
- **Known limits:** reference weather is modelled on a grid tens of kilometres wide; NASA publishes about 3 days late, so a fresh loss may have no independent check (the page says so); weather can't confirm hail; no insurer has confirmed the notice format.

## 7. Evidence

Paid requests from wallet `0xA321F2AC92A2e1089Aeee5188D1873953DDBe3BB` on Base Sepolia:

| What | Result | Public record |
|---|---|---|
| Rain at Ausa, 26 Sep 2025 (flood day) | 36.9 mm; NASA POWER 38.44 mm; agrees | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x233eac1aaf0e6bf89f4a3b7de63500fe5bc713831ee600162b13fa609f5656d4) |
| Rain at Ausa, 21 Nov 2026 (dry day) | 0 mm; only reference was the same source, labelled "not independently checked"; weather kept out of the notice | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0xa5e882cdf56e3bfeabc2d0ab93ca43e1bf826ee9fe1129abf68352b01d674cf2) |
| Storm risk at Ausa, next 48 h | LOW, gusts 35.3 km/h, from a different seller | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x907a7e441743d9021c2517b3840a8b90ffc8a819ae578c1e6cb7fc35f17f67f2) |
| Satellite events near Ausa around 26 Sep 2025 (re-test, 27 Nov) | Searched 11 Sep–11 Oct 2025, the asked date ±15 days (on 22 Nov it had ignored the date); no large event tracked within 300 km | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x1c21d14619f4716de16c0e16cbaac1f33e1efad0d20b56438a3c7160678b720d) |
| Satellite events near Ausa around 20 Nov 2026 (re-test, 27 Nov) | Searched 5 Nov–5 Dec 2026; no large event tracked | [signal](https://devnode.telegraphprotocol.com/engine/v1/signal/0x83c994ff0797179be1f97caefaa06d602f38cca923665b3fe23bfd9daeabe515) |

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

Links for the form: 26 Nov https://x.com/eepy_engineer/status/2125979579198398939 · 27 Nov https://x.com/eepy_engineer/status/2126255782153044461 · 28 Nov https://x.com/eepy_engineer/status/2126600591447310776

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

**Update 3 (what we learned, for other builders): posted 28 Nov, https://x.com/eepy_engineer/status/2126600591447310776**

> Lessons from buying weather data via @Telegraphprotoc:
>
> 1. Check each seller's source. Mine used Open-Meteo, so I check against NASA.
> 2. Of 8 rain sellers I tested, 3 answered for an Indian village. Test before routing.
> 3. A slow laptop clock makes every x402 payment expire.

Reply: "Code, tutorial and the seller test: https://github.com/Sanchay117/fasal-saboot
Try it, no sign-up: https://fasal-saboot.vercel.app
Which data would you want an agent to buy for you?"

Update 3 is about 271 characters by a plain count (X showed the first version 2 over, so its count runs a few higher); keep it short if you edit it.

## 10. Progress comment for issue #194

The bot only registers a claim when the whole comment is exactly `/claim`, with nothing after it. After that, a `/progress` at least every 72 hours keeps the claim.

**First update:** posted 27 Nov, 15:31 IST (accepted by the bot).

**Second update:** posted 28 Nov, 14:20 IST (accepted by the bot). **Next `/progress` due by Tue 1 Dec, 14:20 IST**, or submit before then.

```markdown
/progress Two independent test runs of the live page found problems with real events. Fixed and live at https://fasal-saboot.vercel.app:

- A rain figure that disagrees with NASA is now kept, with both numbers in the notice, instead of being settled by a seller that resells NASA. Example, Mukhed (Nanded), 18 Aug 2025: the seller sold 87.6 mm and NASA reads 28.15 mm.
- Fallback sellers are only ones that answered for an Indian village: of 8 I tested on `WEATHER_FORECAST_VERIFY_GENERAL`, 3 did and 3 failed after payment. Filed as #241.
- The satellite check is asked of TxLens (NASA EONET) by id, because a routed request was answered by a seller that named no source. Answers with no source aren't shown.
- When a routed rain request fails (twice on 28 Nov it went to an unlisted seller that took more than 20 s after payment), the rest of the run uses a seller that has answered reliably.
- Village search in Marathi and Hindi (`औसा`, `मुखेड`) and with misspellings.
- Damage today: buys yesterday's record and says to run again after midnight. The day after the safe deadline, the notice says the farmer may still be on time.
- Every record links its on-chain payment on Base Sepolia, next to its public signal.
- Places are confirmed in India before paying, and the warnings reflect paddy flood cover from Kharif 2026 (PIB, 18 Nov 2025).

Also: demo video https://youtu.be/vxO2MnEy_Us, a tutorial for buying through Telegraph from your own code (docs/TUTORIAL.md in https://github.com/Sanchay117/fasal-saboot), and a mainnet-readiness plan in the README (Telegraph's x402 is testnet-only today).

Next: real users and one farmer organisation, then the submission.
```

## 11. Seller feedback: GitHub issue on the bounties repo (counts as technical feedback)

**Filed 27 Nov: https://github.com/telegraphprotocol/bounties/issues/241** (App / Agent integration gap form).

**Title:** `[App] WEATHER_FORECAST_VERIFY_GENERAL: no way to tell which listed sellers cover India before paying`

**App / mission / integration**

```markdown
Fasal Saboot: Season II Apps & Agents, Mission 06 Resources & Agriculture (#194). Drafts a crop-insurance loss notice for an Indian farmer, with rain records bought through Telegraph.
Live: https://fasal-saboot.vercel.app · Code: https://github.com/Sanchay117/fasal-saboot
Integration: x402 per request on Base Sepolia. A routed ask, then `POST /engine/v1/ask/{minerId}` for a second opinion on the same intent.
```

**What is supposed to work?**

```markdown
When the routed seller's rain figure for an Indian village disagrees with NASA POWER, the app asks a second seller on `WEATHER_FORECAST_VERIFY_GENERAL` the same question, by miner id:
`{"location":"Ausa, Latur, Maharashtra, India","date":"2025-09-26"}`
Expected: the seller answers, or refuses before payment if the place or date is outside what it covers.
```

**What blocks it?**

```markdown
The intent lists 30 sellers with no coverage information (countries, past vs forecast), so an app can't tell which ones can answer before paying. Some only cover one country or aren't rain history at all (air quality, marine, wind), and some refuse only after the x402 payment has gone through. Of the sellers that do answer, most leave `source` empty, so an app can't tell whether two answers are independent.
```

**Public-safe evidence / reproduction**

```markdown
27 Nov 2026, Base Sepolia, payer 0xA321F2AC92A2e1089Aeee5188D1873953DDBe3BB. The same request as above, sent to 8 sellers that looked like past-weather sellers. Reproduce with `npm run try-seller -- <minerId> 2025-09-26` in the repo above.

Answered:
- SecondSky NASA Rainfall (77031): 38.44 mm, source named (NASA POWER). https://devnode.telegraphprotocol.com/engine/v1/signal/0x1f2b07ce8d599a5c8d8ccaddfb09c89b734a90e07687ff7c38f3845607bb77e7
- OathCast Forecast Verification (64174): 36.9 mm, no source named. https://devnode.telegraphprotocol.com/engine/v1/signal/0xf3e5bcbd77ce4bc9b7d48b1ca4a674ffc3a96b1cd34ba81a33e01c9af536b57b
- Pinpoint Weather (3672120): 36.9 mm, no source named. https://devnode.telegraphprotocol.com/engine/v1/signal/0xc21050c0cc9b95d8c993d3eb282352633c5426aff0fa838b5c200d7f5a4fec27

Failed after the payment was sent ($0.01 each):
- SkyWire Original Recorded Weather (79448): "no GHCN temperature station with matching inventory period within 50 km"
- SkyWire Recorded Weather Verification (78131): "A live weather reading for Ausa, Latur, Maharashtra, India could not be retrieved at this time."
- Counterproof Weather Verify (731004): UNKNOWN_PLACE for "Ausa, Latur, Maharashtra, India"

Refused before payment (no_compatible_miner): Open-Meteo Historical (ERA5) (170039), Open-Meteo Archive Verify (76008).

Before we kept our own list, the app asked whichever other seller was listed first. In an outside review on 27 Nov that was a US-only seller: it answered UNSUPPORTED_LOCATION after payment (tx 0xbb814399469b20c147352d14178cd7ec86d89d9f47874c7ee14846a68e3c51d2).
```

**What observable result would make the App unblocked?**

```markdown
Either of these:
1. `GET /engine/v1/intents/WEATHER_FORECAST_VERIFY_GENERAL` shows each seller's coverage (countries or regions, and past vs forecast dates), so an app can filter before paying; or
2. A request outside a seller's coverage is refused before payment, the way `no_compatible_miner` is today.
And ideally sellers fill `source`, so an app can tell whether two answers are independent. Until then, our app only asks the three sellers above for a second opinion.
```

## 12. Discord posts

**#showcase**: posted 27 Nov. Tags: **Apps & Agents**, **Tutorials & Guides**. Attach `video/out/discord-showcase.png` (a frame from the clip). Links in `<>` don't expand into previews, so only the site and the video do.

Title: `Fasal Saboot: crop-loss proof in 72 hours (Apps & Agents, Mission 06)`

```markdown
In India, a farmer whose insured crop is hit by flood, cloudburst or hail has 72 hours to report it under PMFBY, or the claim can be rejected.

**Fasal Saboot** takes a village, a date and a crop. An agent buys that day's rain record through Telegraph ($0.01, x402 on Base Sepolia), checks it against NASA POWER, and drafts the loss notice in Marathi, Hindi and English, with a public receipt for every record.

**Try it, no sign-up or wallet:** https://fasal-saboot.vercel.app → "Try a real past flood" (about 20 seconds, 2 records)
**Demo video (2:38):** https://youtu.be/vxO2MnEy_Us

What it does when things go wrong:
- A figure that disagrees with NASA stays out of the notice, and a second seller is asked.
- NASA is ~3 days behind, so newer days are marked "not independently checked".
- A dry day keeps weather out of the notice instead of weakening the claim.
- Damage today: it buys yesterday's record and says to run again after midnight.

**For builders:** a tutorial to make the same paid purchase from your own code in about 15 minutes, including the gotchas we hit (clock skew, bare 402s, sellers that share a source): <https://github.com/Sanchay117/fasal-saboot/blob/main/docs/TUTORIAL.md>

Found while building: of 8 sellers on `WEATHER_FORECAST_VERIFY_GENERAL` I tested for an Indian village, 3 answered and 3 failed after payment: <https://github.com/telegraphprotocol/bounties/issues/241>

If you try the tutorial or the app, reply with what you got, or open an issue on the repo. I'll fix what you find. Testnet only, no customers yet.
```

**#help** (payout question):

```markdown
Are Season II prize winners based in India eligible for payout? I couldn't find the payment terms published yet (bounties issue #204 asks the same). Thanks!
```

**#feedback** (optional, after filing the GitHub issue):

```markdown
Rain sellers on WEATHER_FORECAST_VERIFY_GENERAL: of 8 I tested for an Indian village, 3 answered, 3 failed after the x402 payment went through, 2 were refused. There's no coverage info on the intent to filter by before paying. Details and receipts: https://github.com/telegraphprotocol/bounties/issues/241
```

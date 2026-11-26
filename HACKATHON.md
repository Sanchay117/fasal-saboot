# HACKATHON.md

The source of truth for this entry. Check every decision against it, and keep it current.

## The event
- **Name and link:** Telegraph Hackathon Season II, https://hackathon.telegraphprotocol.com (rules: /rules)
- **Track:** Apps & Agents. Mission 06, Resources & Agriculture.
- **Deadline:** 1 Dec 2026, 23:59 UTC = **Wed 2 Dec 2026, 05:29 IST**
- **Judges:** Telegraph's independent reviewers. They rerun the app with new inputs, inspect the Telegraph receipts, try a failure case, and reproduce it from our instructions.
- **Prizes (Apps & Agents, $3,000):** 8 delivery awards of $225, plus 1st $700, 2nd $350, 3rd $150. One team can win one of each. Needs 70/100 and 24/35 on technical quality to win anything.
- **Cost to enter:** free. Testnet only.

## Judging criteria (quoted exactly)
| Criterion | Weight | What would score a 10 here |
|---|---|---|
| Technical quality and mainnet readiness (minimum 24/35) | 35 | Live URL works end to end with new inputs; failure cases handled; spending cap; tests |
| Commercial viability | 25 | A named buyer (farmer co-ops, insurance agents), cost per notice, why they would adopt |
| Genuine independent adoption and retention | 10 | Real people outside the team used it, with proof |
| Telegraph network integration and usage quality | 5 | Real routed purchases, receipts and signal hashes shown, second opinions bought from other sellers |
| Reproducibility, demo/tutorial, and verifiable proof | 5 | Anyone can run it from the README; every receipt can be looked up |
| Organic growth, education, and developer activation | 20 | 3+ public updates on separate dates, a tutorial, and another developer reproducing or filing feedback |

Delivery awards go to the set of entries that covers the most distinct missions, then the most distinct apps, then **missions only one team covered**.

## Must-do items
- [ ] Register at hackathon.telegraphprotocol.com (free; one registration covers all tracks)
- [ ] Star github.com/telegraphprotocol/bounties (required; the form asks for the GitHub username)
- [ ] Comment `/claim` on mission issue #194, then `/progress` at least every 72 hours
- [ ] At least one autonomous purchase through Telegraph, with receipts, made during the event
- [ ] 3 public updates on separate dates, tagging @Telegraphprotoc (plan: 18, 23 and 28 Nov)
- [ ] Say plainly that this runs on testnet and has no paying customers
- [ ] Final entry through the official Season II form (a GitHub comment is not an entry)
- [ ] Ask in Discord whether India is eligible for payout (terms unpublished; bounties issue #204 asks the same)

## Submission form
| Field | Limit | Status |
|---|---|---|
| Team/contact, track, project name, missions | | |
| Working or reviewer-access link | | |
| GitHub username that starred the bounties repo | | |
| Demo video | 2–5 minutes | |
| How to run it (steps, costs, network, limits) | | |
| Evidence (receipts, requests, tests) | | |
| Short public summary + links to public updates | | |
| Five commercial questions (who, what it improves, what it does today, why adopt, how to try) | short | |
| Showcase permission | | |

## What the sponsor is pushing this round
- Working apps that **buy** data through Telegraph, not registrations: "If the intelligence cannot power a working application, it needs to improve." (hackathon home page)
- Their suggested demo flow: problem → Telegraph request → answer and seller evidence → observed cost → completed result → how to try it.
- Cross-checking sellers and filing honest bug reports is valued: other teams (RugReceipt, Receipts Desk) did exactly this in bounties issues #181, #207, #208.

## Past winners (Season I, Apps)
- Scam Shield (1st, 0.69/1): scam detection inside Gmail and SMS, where users already are.
- Truvian Shield (2nd): buys four checks before an agent signs a transaction, returns SAFE / CAUTION / BLOCK with evidence.
- ProofPact (3rd): buys independent checks before releasing a payment.
- Shared: several purchases combined into one decision, shown with evidence, on a real user surface.

## The user
- Hours available: not stated yet (asked on 16 Nov)
- Team and skills: assumed solo; TypeScript, React, smart contracts (built Dock)
- Already built: nothing for this entry before 16 Nov 2026

## Chosen idea: Fasal Saboot ("crop proof")
- **Who:** an insured soybean farmer in Maharashtra whose field was just hit by flooding, a cloudburst or hail. Likely buyer: farmer co-ops and insurance agents who file for many farmers.
- **What they lose (number + source):** under PMFBY, local damage must be reported within 72 hours and a late report is a ground for rejection ([Rajya Sabha answer](https://rsdebate.nic.in/bitstream/123456789/714185/1/PQ_253_05022021_U483_p50_p50.pdf), [Rural Voice](https://eng.ruralvoice.in/fasal-bima-why-farmers-face-low-payouts-and-claim-rejections)). How many claims are rejected for lateness: **no source found**.
- **The demo moment:** enter a village, a date and a crop. The agent buys three checks for about $0.03, shows each receipt, and returns a ready-to-send notice in Hindi and English with the hours left.
- **Why it needs the sponsor's tech:** every rain record comes from an independent seller with a receipt the insurer can look up, and a wrong answer triggers a second purchase from a different seller.
- **Safety line:** the agent buys evidence and drafts. The farmer sends the notice. It never files anything and never holds the farmer's money.
- **Picked by the user on:** 16 Nov 2026

### Scheme facts the app relies on (check against the official guidelines before the pitch)
- Local calamities covered: hailstorm, landslide, inundation, cloud burst, natural fire from lightning. Post-harvest: cyclonic and unseasonal rain, and hail, for up to 14 days on crop left cut and spread to dry. ([Vikaspedia](https://en.vikaspedia.in/viewcontent/agriculture/agri-insurance/pradhan-mantri-fasal-bima-yojana), [PIB 2021](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2021/dec/doc202112701.pdf))
- Inundation is not covered for paddy, sugarcane, jute and mesta. ([Odisha notice](https://ct.odisha.gov.in/sites/default/files/2023-11/13139_0.pdf))
- Where to report: Krishi Rakshak helpline 14447, the Crop Insurance app, pmfby.gov.in.
- All of these came from secondary sources. The primary text is Sections 5.2 and 21 of the Revamped Operational Guidelines; not yet read.

### What we learned about Telegraph (16 Nov 2026)
- Node: https://devnode.telegraphprotocol.com. Each request costs $0.01, paid per call with x402. Payments are gasless for the payer.
- Exact intents and params (from GET /engine/v1/intents/{name}):
  - `WEATHER_FORECAST_VERIFY_GENERAL` {location, date} → temp_max_c, temp_min_c, precipitation_mm, condition. Past dates only; today is refused.
  - `STORM_ALERT_GENERAL` {location, window_hours 1–240} → risk_level, risk_score, peak_gust_kmh, precipitation_mm.
  - `SATELLITE_IMAGERY_ANALYSIS_GENERAL` {location, question} → findings, capture_date, summary. The busiest seller reports NASA-detected events near a point; it does not look at field pixels.
- `location` is a place name. Whether sellers accept coordinates is **untested**.
- Requests are public (they appear in a public feed with the paying wallet), so the agent sends only the place and date, never anything about the farmer.
- Seller quality is uneven, so every paid rain answer is cross-checked against Open-Meteo's free archive at the field's coordinates.
- Base Sepolia needs only test USDC (Circle faucet), no gas.
- **Changed by 22 Nov:** the node's payment challenge now offers per-request payment only on Base Sepolia and Solana Devnet. Ethereum Sepolia is escrow-only. So we stay on Base Sepolia. Its receipts say `epoch_id: 0` (the payment goes to a Telegraph wallet, not their main contract); say so in the pitch.
- A signed payment is valid for 60 s from the payer's clock. On 22 Nov the dev machine's clock was 5 h 30 min slow, so every payment was rejected as expired with a bare "payment required". The paid client now checks the clock against the node first and says so plainly. A hosted server's clock is correct, so this only bites local runs.
- Circle's faucet defaults to Ethereum Sepolia. On 22 Nov our wallet got 20 USDC there by mistake, which Telegraph does not accept. `npm run wallet:address` now warns about this.

### First real purchases (22 Nov 2026, Base Sepolia, wallet 0xA321F2AC92A2e1089Aeee5188D1873953DDBe3BB)
- Ausa flood, 26 Sep 2025: TxLens sold 36.9 mm (its source: Open-Meteo archive). NASA POWER, the independent reference, says 38.44 mm, so it agrees. Receipt `0x43b62f4ddb15593ab5b8cfd6efe7657484c113eef1e6a54e536ec616bd09739f`, public record https://devnode.telegraphprotocol.com/engine/v1/signal/0x233eac1aaf0e6bf89f4a3b7de63500fe5bc713831ee600162b13fa609f5656d4 (verified: true).
- Ausa, 21 Nov 2026 (a dry day, used as the failure case): seller said 0 mm. NASA had not published the day yet, and the Open-Meteo fallback is the seller's own source, so the agent marked it "not independently checked" and kept weather out of the notice. Storm check bought from a different seller (PREFLIGHT Infrastructure Signals): risk LOW.
- About 14 paid requests so far, $0.13 of test USDC spent. Failed payments were never charged (balance checked after each run).

### What the real answers taught us
- **The busiest weather seller uses Open-Meteo**, so checking it against Open-Meteo proved nothing. The reference is now NASA POWER (independent), falling back to Open-Meteo for the ~3 days NASA has not published, and the agent says when a seller and the reference share a source. The agent reads each seller's own `source` field from the public signal record.
- **The satellite seller ignores the date.** It reports open NASA events from the last 30 days counted from today. The agent now buys it only for losses inside that window.
- **Signed payments are now and then refused** with a bare 402, with no pattern we could find. Nothing is charged, so the client tries up to two fresh payments, 3 s and 6 s apart. `TELEGRAPH_DEBUG=1` traces each request.
- On 26 Nov the node returned an HTTP 522 (Cloudflare origin timeout) on one request; it was not charged. The agent now retries a failed request once before moving on.
- Each paid request takes about 5–8 s, because the payment settles on chain before the seller is called. Three checks take about 20 s; the page needs a progress view, not a spinner.

### Known limits (say these in the pitch)
- Reference weather (NASA POWER, Open-Meteo) is modelled on a grid tens of kilometres wide, not a rain gauge in the field. It under-reads extreme local rain: both put the 26 Sep 2025 Ausa flood day at about 37–38 mm, "moderate".
- For the last ~3 days, NASA has not published yet, so there is no independent check for a fresh loss. The agent says so instead of claiming a cross-check.
- Weather records cannot confirm hail. Photos are the evidence there.
- The notice is a draft. Nobody at an insurer has confirmed they accept it in this form.

## Timeline (IST)
| By | Milestone | Done |
|---|---|---|
| 16 Nov | Agent core, tests, dry run against the live node | yes |
| 17 Nov | First real paid purchase; first public update | purchase done 22 Nov (5 days late); no public update yet |
| 20 Nov | Community showcase: post progress in issue #194 | |
| 40% · Sun 22 Nov, 20:00 | Core flow live at the public URL (web page + Telegram bot) | page built and tested locally 26 Nov (real payments, phone width); not deployed yet. Telegram bot cut. |
| 70% · Fri 27 Nov, 12:45 | Judge path on the live URL, real purchases. Feature freeze. | done 26 Nov: live paid run, 2 receipts in 18 s. Phone sideways-scroll fix not deployed yet. |
| 80% · Sun 29 Nov, 02:15 | Judge test done, fixes on the live URL | |
| Deadline − 2 h · Wed 2 Dec, 03:29 | Submitted | |

## Judge-test findings

Fresh-agent judge, 26 Nov, on the live URL at 375 px: **47/100** (technical 24.5/35, commercial 12.5/25, adoption 1/10, integration 3.5/5, reproducibility 3.5/5, growth 2/20). Finished the main flow and a failure case with real payments.

- "0.2 mm vs NASA 5.47 mm, so the two agree" read as a fake check → agreement now "close" (within 3 mm or 25%) or "both light rain" (stated as such, never as a match) → tested; on live after the next push: no
- Notice said "within 72 hours" after the window closed (a false line) → late notices now say "sent after 72 hours" and ask for the reason, in all languages → tested; on live: no
- The demo opened on a red "LATE" → losses whose window closed days ago show as a calm "PAST case" with a line on using your own date → checked locally
- Receipt scramble caused a misread → shortened to 0.4 s → checked locally
- Hindi notice partly English; Latur farmers read Marathi → Marathi notice added; crops, causes and dates localised → checked locally
- Only one seller ever seen → tested a NASA-based seller (SecondSky, 77031): 68 s then HTTP 520, and the cent was lost. Kept the ranked seller; the pitch no longer implies two sellers by default
- Pitch overclaimed what a receipt proves → reworded: it proves which source said what, and when
- No stated mainnet payer → commercial answer now names who would pay, marked as a plan
- Also found while fixing: no timeout on Telegraph requests (a stuck connection hung a run for 35 s+) → 20 s per request, 10 s per free lookup; failures after paying now show "may be charged"
- Adoption and growth (3/30) need the user: a real FPO / service-centre / agent conversation, updates 2 and 3, the video

## Links
- Live (no sign-up): https://fasal-saboot.vercel.app (Vercel, deployed 26 Nov)
- Video:
- Code: https://github.com/Sanchay117/fasal-saboot (first commit b1bdf28 not pushed as of 26 Nov)
- Social post: update 1 on X, 26 Nov: https://x.com/eepy_engineer/status/2125979579198398939

## Retro (after results)
- Result:
- What placed in the track, and why:
- What we'd do differently:

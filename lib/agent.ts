import { DEFAULT_SPEND_CAP_USD, INTENT, paymentLink } from "./config.js";
import { addDays, formatDate, isIsoDate, reportingDeadline, todayInIndia } from "./deadline.js";
import { placeLine, sourceFamily } from "./reference.js";
import { verifyUrl } from "./telegraph.js";
import type {
  AgentEvent,
  CheckStatus,
  ClaimInput,
  EvidenceCheck,
  EvidenceFile,
  PaidAnswer,
  Peril,
  ReferenceDay,
  ReferenceWeather,
  TelegraphClient,
  VerdictLevel,
} from "./types.js";

export interface AgentDeps {
  telegraph: TelegraphClient;
  reference: ReferenceWeather;
  now?: Date;
  spendCapUsd?: number;
  /** Called as the agent works. A listener that throws never stops the agent. */
  onEvent?: (event: AgentEvent) => void;
  /** Stop starting new purchases after this long, so a hosted request finishes in time. */
  timeBudgetMs?: number;
}

/** What one check is expected to cost, used to stay under the cap before buying. */
const EXPECTED_PRICE_USD = 0.01;

/**
 * Sellers to ask when the first rain answer fails or has no figure, most useful first. Each
 * answered a past-rain question for an Indian village when tested on 27 Nov 2026. Most other
 * sellers on this intent cover only the US, Canada, Germany or Japan, or aren't rain history.
 *
 * A figure that disagrees with NASA is not sent to them to settle: SecondSky resells NASA POWER,
 * so it would only repeat NASA, and the other two named no source and gave Open-Meteo's exact
 * figure. Neither can break a tie, so a disagreement is shown with both figures instead.
 */
export const RAIN_SECOND_OPINION_SELLERS = ["77031", "64174", "3672120"];

/**
 * The satellite check is asked of TxLens by id. Its answer comes from NASA's event list (EONET)
 * and says it covers only large events. Routed to any seller, one reviewer's runs on 27 Nov got an
 * answer with no source that described "normal river levels" during a cyclone.
 */
export const SATELLITE_SELLER = "9002";

/**
 * Rain records are routed to the top-ranked seller first. If a routed request fails, the retry and
 * the rest of the run go to TxLens by id: on 28 Nov routed requests twice went to an unlisted seller
 * (6121) that took longer than 20 s after payment, while TxLens answered in 5–14 s and names its source.
 */
export const FALLBACK_RAIN_SELLER = "9002";

/** Crops the scheme does not cover for flooding, because they grow in standing water. */
const NOT_COVERED_FOR_FLOODING = ["sugarcane", "jute", "mesta", "ganna", "गन्ना", "ऊस", "जूट", "पटसन", "ताग"];

/**
 * Paddy flooding was dropped from local-calamity cover in 2018 and is covered again from the
 * Kharif 2026 season (Ministry of Agriculture, PIB, 18 Nov 2025). How it applies can vary by state,
 * so the warning asks the farmer to confirm with the insurer.
 * Kharif sowing starts with the monsoon, so losses from June 2026 count as Kharif 2026 or later.
 */
const PADDY = ["paddy", "rice", "dhan", "chawal", "धान", "चावल", "भात", "तांदूळ"];
const PADDY_FLOOD_COVER_FROM = "2026-06-01";

/**
 * The satellite check is bought only while a loss is recent. The seller lists the large flood and
 * storm events NASA tracked within about 15 days of the asked date (re-tested 27 Nov 2026; on
 * 22 Nov it ignored the date). That is context for a live report, not evidence: it never enters
 * the verdict or the notice, and a village-level flood is usually too small for NASA's list. For an
 * older loss it would add a cent and 10–20 seconds without changing anything the farmer sends.
 */
export const SATELLITE_RECENT_DAYS = 30;

const usd = (n: number) => `$${n.toFixed(2)}`;
const cents = (n: number) => Math.round(n * 100) / 100;

/** India Meteorological Department's names for 24-hour rainfall amounts. */
export function rainCategory(mm: number): "none" | "very light" | "light" | "moderate" | "heavy" | "very heavy" | "extremely heavy" {
  if (mm < 0.1) return "none";
  if (mm < 2.5) return "very light";
  if (mm < 15.6) return "light";
  if (mm < 64.5) return "moderate";
  if (mm < 115.6) return "heavy";
  if (mm < 204.5) return "very heavy";
  return "extremely heavy";
}

/** "heavy rain", or "no rain" for a dry day. */
export function rainPhrase(mm: number): string {
  const c = rainCategory(mm);
  return c === "none" ? "no rain" : `${c} rain`;
}

/**
 * Do a paid answer and the free reference describe the same day?
 * The seller answers for the named town and the reference for the exact field,
 * so small gaps are normal: allow 10 mm, or half of the larger reading.
 */
export function rainAgrees(paidMm: number, referenceMm: number): boolean {
  return compareRain(paidMm, referenceMm) !== "differ";
}

/** The top of "light rain" on the India Meteorological Department's 24-hour scale. */
const LIGHT_RAIN_MAX_MM = 15.6;

/**
 * How a paid rain figure compares with the independent reference.
 * - close: within 3 mm, or within a quarter of the larger figure.
 * - both_light: the numbers differ, but both are light rain or less, so they tell the
 *   same story for a claim. Reported as such, never as a close match.
 * - differ: they tell different stories; the record is left out and a second seller is asked.
 */
export function compareRain(paidMm: number, referenceMm: number): "close" | "both_light" | "differ" {
  const gap = Math.abs(paidMm - referenceMm);
  if (gap <= Math.max(3, 0.25 * Math.max(paidMm, referenceMm))) return "close";
  if (paidMm < LIGHT_RAIN_MAX_MM && referenceMm < LIGHT_RAIN_MAX_MM) return "both_light";
  return "differ";
}

function readNumber(answer: PaidAnswer, field: string): number | null {
  if (answer.resultShape !== "intent" || !answer.result) return null;
  if (answer.fieldStatus && answer.fieldStatus[field] && answer.fieldStatus[field] !== "ok") return null;
  const v = answer.result[field];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function readText(answer: PaidAnswer, ...fields: string[]): string | null {
  if (!answer.result) return null;
  for (const f of fields) {
    const v = answer.result[f];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (Array.isArray(v) && v.length) return v.map(String).join("; ");
  }
  return null;
}

interface Purchase {
  why: string;
  intent: string;
  params: Record<string, unknown>;
  kind: "rain" | "satellite" | "storm";
  date?: string;
  /** Ask this seller by id instead of the top-ranked one. */
  sellerId?: string;
}

/** Decide what to buy for this claim, most important first. */
export function planPurchases(input: ClaimInput, today: string): Purchase[] {
  const where = placeLine(input.place);
  const plan: Purchase[] = [];
  const { lossDate, peril } = input;

  const bothDays = peril === "inundation" || peril === "post_harvest_rain";
  if (lossDate < today) {
    plan.push({
      kind: "rain",
      date: lossDate,
      intent: INTENT.pastWeather,
      params: { location: where, date: lossDate },
      why: `To record how much rain fell at ${input.place.name} on ${formatDate(lossDate)}, the day of the damage.`,
    });
  } else if (!bothDays && peril !== "hailstorm") {
    // Sellers only have finished days, so for damage today the latest record is yesterday's.
    // Not for hail: yesterday's rain says nothing about a hailstorm today.
    const dayBefore = addDays(lossDate, -1);
    plan.push({
      kind: "rain",
      date: dayBefore,
      intent: INTENT.pastWeather,
      params: { location: where, date: dayBefore },
      why: `Today's rain record isn't published until the day is over, so I checked ${formatDate(dayBefore)}, the day before.`,
    });
  }
  if (bothDays) {
    const dayBefore = addDays(lossDate, -1);
    plan.push({
      kind: "rain",
      date: dayBefore,
      intent: INTENT.pastWeather,
      params: { location: where, date: dayBefore },
      why:
        peril === "inundation"
          ? `Flooding builds up over more than one day, so I also checked ${formatDate(dayBefore)}, the day before.`
          : `Cut crop lying in the field is damaged by rain on either day, so I also checked ${formatDate(dayBefore)}.`,
    });
  }
  // Context for a recent flood only; see SATELLITE_RECENT_DAYS.
  if (peril === "inundation" && lossDate >= addDays(today, -SATELLITE_RECENT_DAYS)) {
    plan.push({
      kind: "satellite",
      intent: INTENT.satellite,
      sellerId: SATELLITE_SELLER,
      params: {
        location: where,
        question: `Was a flood, storm or other severe weather event detected near here around ${lossDate}?`,
      },
      why: "To see whether NASA tracked a large flood or storm near the field around that date.",
    });
  }
  if (lossDate >= addDays(today, -1)) {
    plan.push({
      kind: "storm",
      intent: INTENT.stormAlert,
      params: { location: where, window_hours: 48 },
      why: "The damage is recent, so I checked whether more bad weather is coming in the next 48 hours.",
    });
  }
  return plan;
}

function verdictFor(
  peril: Peril,
  rain: Array<{ date: string; mm: number }>,
  basis: string,
  /** The damage happened today, so the records are for earlier days only. */
  sameDay = false,
  /** Set when a paid figure and the reference disagree: a sentence naming both. */
  disagree?: string,
): { level: VerdictLevel; text: string } {
  if (rain.length === 0) {
    const none =
      "I could not get a rain record that held up for these dates, so the notice goes out without weather evidence. The steps above show what each seller said.";
    return {
      level: "cannot_confirm",
      text:
        peril === "hailstorm"
          ? `Weather records do not record hail, and ${none.charAt(0).toLowerCase()}${none.slice(1)} Attach photos of the hail and the damaged crop; the photos are your main evidence.`
          : none,
    };
  }
  const wettest = rain.reduce((a, b) => (b.mm > a.mm ? b : a));
  const total = cents(rain.reduce((s, r) => s + r.mm, 0));
  const dayLine = `${wettest.mm} mm on ${formatDate(wettest.date)} (${rainPhrase(wettest.mm)} on the India Meteorological Department's scale)`;
  const totalLine = rain.length > 1 ? ` and ${total} mm over ${rain.length} days` : "";

  if (peril === "hailstorm") {
    return {
      level: "cannot_confirm",
      text: `Weather records do not record hail. ${basis} show ${disagree ? "up to " : ""}${dayLine}.${disagree ? ` ${disagree}` : ""} Attach photos of the hail and the damaged crop; the photos are your main evidence.`,
    };
  }
  if (disagree) {
    // Two models telling different stories can't support a report on their own, and the
    // lower figure isn't quietly preferred: both go in the notice.
    return {
      level: "weak",
      text: `${basis} show up to ${dayLine}${totalLine}. ${disagree} On their own these records may not prove the damage. Attach photos of the field.`,
    };
  }
  const strong = peril === "post_harvest_rain" ? wettest.mm >= 15.6 : wettest.mm >= 64.5 || total >= 64.5;
  const some = peril === "post_harvest_rain" ? wettest.mm >= 2.5 : wettest.mm >= 15.6;
  if (strong) return { level: "supports", text: `${basis} show ${dayLine}${totalLine}. This supports your report.` };
  if (some) {
    return {
      level: "weak",
      text: `${basis} show ${dayLine}${totalLine}. This shows it rained, but on its own it may not prove the damage. Attach photos of the field.`,
    };
  }
  if (sameDay) {
    // A dry yesterday says nothing against damage today, so don't tell the farmer to check the date.
    return {
      level: "contradicts",
      text: `${basis} show almost no rain the day before: ${dayLine}. Today's record isn't out until the day is over, so this can't tell yet whether rain caused today's damage. I have left weather evidence out of the notice for now; run this again after midnight to add today's record.`,
    };
  }
  return {
    level: "contradicts",
    text: `${basis} show almost no rain: ${dayLine}${totalLine}. Check the date and the place. I have left weather evidence out of the notice, because it would work against your report.`,
  };
}

/**
 * How the verdict describes the paid records it rests on. "Passed an independent cross-check"
 * only when every record's source was named, differs from the reference, and came out close:
 * two different light-rain figures tell the same story but are not a passed check.
 */
function basisFor(checks: EvidenceCheck[]): string {
  const used = checks.filter((c) => c.status === "agrees" || c.status === "same_source" || c.status === "disagrees");
  if (used.some((c) => c.status === "disagrees")) return "The records";
  if (used.length && used.every((c) => c.status === "same_source")) return "Paid records that couldn't be checked independently";
  if (used.some((c) => c.status === "same_source")) return "Paid records (not all could be checked independently)";
  if (!used.every((c) => c.independent)) return "Paid records checked against the free reference";
  return used.every((c) => c.agreement === "close")
    ? "Paid records that passed an independent cross-check"
    : "Paid records checked against an independent source";
}

/**
 * Buy evidence for one crop-loss report, cross-check it, and stay under the cap.
 * The agent only gathers evidence. It never files a claim.
 */
export async function gatherEvidence(input: ClaimInput, deps: AgentDeps): Promise<EvidenceFile> {
  const now = deps.now ?? new Date();
  const cap = deps.spendCapUsd ?? DEFAULT_SPEND_CAP_USD;
  const today = todayInIndia(now);

  if (!isIsoDate(input.lossDate)) throw new Error("The date of loss must look like 2026-11-14.");
  if (input.lossDate > today) throw new Error("The date of loss is in the future. Check the date.");

  const log: string[] = [];
  const warnings: string[] = [];
  const checks: EvidenceCheck[] = [];
  let spent = 0;
  let dryRun = false;

  const emit = (event: AgentEvent) => {
    try {
      deps.onEvent?.(event);
    } catch {
      // A broken listener must not stop a paid run halfway.
    }
  };
  const note = (line: string) => {
    log.push(line);
    emit({ type: "log", line });
  };
  const record = (check: EvidenceCheck) => {
    checks.push(check);
    emit({ type: "check", check });
  };

  const deadline = reportingDeadline(input.lossDate, now);
  if (deadline.passed && deadline.mayStillBeOnTime) {
    warnings.push(
      `72 hours from the start of the day of the damage ended on ${deadline.label}. If the damage happened later that day, you may still be on time: send the notice now and write the exact time of the damage.`,
    );
  } else if (deadline.passed) {
    warnings.push(
      `The safe 72-hour deadline passed on ${deadline.label}. Send the notice now anyway, and write the exact time the damage happened.`,
    );
  } else {
    note(`You have about ${deadline.hoursLeft} hours left. Send the notice before ${deadline.label} to be safe.`);
  }
  if (input.lossDate === today && input.peril !== "hailstorm") {
    warnings.push(
      "Today's rain record is only published after the day is over. Run this again tomorrow to add it: at midnight you will still have 48 hours to report.",
    );
  }
  const crop = input.crop.toLowerCase();
  if (input.peril === "inundation" && NOT_COVERED_FOR_FLOODING.some((c) => crop.includes(c))) {
    warnings.push(
      "Under the scheme rules, flooding is not covered for sugarcane, jute and mesta. Ask your insurer before relying on this notice.",
    );
  } else if (input.peril === "inundation" && PADDY.some((c) => crop.includes(c))) {
    warnings.push(
      input.lossDate < PADDY_FLOOD_COVER_FROM
        ? "Flooding of paddy was not covered as a local calamity before the Kharif 2026 season. Ask your insurer before relying on this notice."
        : "Flooding of paddy is covered again as a local calamity from the Kharif 2026 season. Ask your insurer to confirm it applies where you farm.",
    );
  }
  if (input.peril === "inundation" && input.lossDate < addDays(today, -SATELLITE_RECENT_DAYS)) {
    note(
      `Skipped the satellite check: NASA lists only large flood and storm events, so for a loss more than ${SATELLITE_RECENT_DAYS} days old it would add a cent without changing the notice.`,
    );
  }

  // Free reference first: it costs nothing and every paid answer is checked against it.
  let reference: ReferenceDay[] = [];
  try {
    reference = await deps.reference.days(input.place.lat, input.place.lon, addDays(input.lossDate, -1), input.lossDate);
    const sources = [...new Set(reference.filter((d) => d.rainMm !== null).map((d) => d.source))];
    note(
      sources.length
        ? `Looked up free reference weather from ${sources.join(" and ")} at the village's coordinates, to check paid answers against.`
        : "Free reference weather has no record for these dates yet, so paid answers could not be cross-checked.",
    );
  } catch {
    note("Free reference weather is unavailable, so paid answers could not be cross-checked this time.");
  }
  const referenceDay = (date: string) => reference.find((d) => d.date === date && d.rainMm !== null);

  const canAfford = () => cents(spent + EXPECTED_PRICE_USD) <= cap;

  async function buy(p: Purchase, sellerId = p.sellerId, secondOpinionOf?: number): Promise<EvidenceCheck> {
    const step = checks.length + 1;
    const base = { step, why: p.why, intent: p.intent, params: p.params, secondOpinionOf };
    emit({ type: "buying", step, why: p.why, intent: p.intent, secondOpinionOf });
    let answer: PaidAnswer;
    try {
      answer = await deps.telegraph.ask(p.intent, p.params, {
        sellerId,
        onRetry: (attempt) => emit({ type: "retry", step, attempt }),
      });
    } catch (err) {
      const maybeCharged = err instanceof Error && "maybeCharged" in err && (err as { maybeCharged?: boolean }).maybeCharged === true;
      // Count a possible charge against the cap, so a run of failures can't overspend.
      if (maybeCharged) spent = cents(spent + EXPECTED_PRICE_USD);
      const message = err instanceof Error ? err.message : "The request failed.";
      const check: EvidenceCheck = {
        ...base,
        sellerId: sellerId ?? "none",
        sellerName: "none",
        status: "failed",
        summary: maybeCharged
          ? `${message}. The payment had already gone through, so this cent may be lost: on this test network Telegraph doesn't refund failed requests automatically.`
          : `${message}. Nothing was charged.`,
        costUsd: maybeCharged ? EXPECTED_PRICE_USD : 0,
        maybeCharged,
      };
      record(check);
      note(
        `Step ${step}: ${p.why} The request failed${maybeCharged ? " after paying, so its cent may be lost" : ", and nothing was charged"}.`,
      );
      return check;
    }

    if (answer.quotedOnly) {
      dryRun = true;
      const check: EvidenceCheck = {
        ...base,
        sellerId: answer.sellerId,
        sellerName: answer.sellerName,
        status: "quoted",
        summary: `Telegraph accepted this request and priced it at ${usd(answer.costUsd)}. Nothing was bought.`,
        costUsd: 0,
      };
      record(check);
      note(`Step ${step}: ${p.why} Priced at ${usd(answer.costUsd)}, not bought (dry run).`);
      return check;
    }

    spent = cents(spent + answer.costUsd);
    let status: CheckStatus = "informational";
    let summary = "";
    let rainMm: number | null | undefined;
    let referenceRainMm: number | null | undefined;
    let referenceSource: string | undefined;
    let agreement: "close" | "both_light" | "differ" | undefined;
    let independent: boolean | undefined;

    if (p.kind === "rain" && p.date) {
      rainMm = readNumber(answer, "precipitation_mm");
      const ref = referenceDay(p.date);
      referenceRainMm = ref?.rainMm ?? null;
      referenceSource = ref?.source;
      const sellerFamily = sourceFamily(answer.source);
      const sameSource = sellerFamily !== null && sellerFamily !== "other" && sellerFamily === sourceFamily(ref?.source);
      const from = answer.source ? ` (its source: ${answer.source})` : "";
      if (rainMm === null) {
        status = "unreadable";
        summary = "The seller's answer had no usable rain figure.";
      } else if (referenceRainMm === null) {
        status = "informational";
        summary = `${rainMm} mm of rain on ${formatDate(p.date)}${from}. No free reference to check it against yet.`;
      } else if (sameSource) {
        status = "same_source";
        summary =
          `${rainMm} mm of rain on ${formatDate(p.date)}${from}. The reference for this day, ${ref!.source}, ` +
          `is the same data, so it could not be checked independently.`;
      } else if ((agreement = compareRain(rainMm, referenceRainMm)) !== "differ") {
        status = "agrees";
        // Independent only when the seller names its source and it isn't the reference's.
        independent = sellerFamily !== null && sellerFamily !== sourceFamily(ref?.source);
        summary =
          (agreement === "close"
            ? `${rainMm} mm of rain on ${formatDate(p.date)}${from}. ${ref!.source} says ${referenceRainMm} mm, so the two agree.`
            : `${rainMm} mm of rain on ${formatDate(p.date)}${from}. ${ref!.source} says ${referenceRainMm} mm. ` +
              `The figures differ, but both are light rain or less, so they tell the same story for the claim.`) +
          (independent ? "" : ` The seller didn't say where its data comes from, so this may not be an independent check.`);
      } else {
        agreement = undefined;
        status = "disagrees";
        summary =
          `${rainMm} mm of rain on ${formatDate(p.date)}${from}, but ${ref!.source} says ${referenceRainMm} mm. ` +
          `The two weather models disagree, so both figures go in the notice.`;
      }
    } else if (p.kind === "storm") {
      const level = readText(answer, "risk_level");
      const gust = readNumber(answer, "peak_gust_kmh");
      const rain = readNumber(answer, "precipitation_mm");
      const parts = [
        level ? `storm risk ${level}` : null,
        gust !== null ? `gusts up to ${gust} km/h` : null,
        rain !== null ? `${rain} mm of rain expected` : null,
      ].filter(Boolean);
      summary = parts.length ? `Next 48 hours: ${parts.join(", ")}.` : "The seller's answer had no usable storm reading.";
      if (!parts.length) status = "unreadable";
      if (level === "HIGH" || level === "SEVERE") {
        warnings.push("More severe weather is likely in the next 48 hours. Move any cut crop under cover if you can.");
      }
    } else {
      const text = readText(answer, "summary", "brief", "findings");
      // Only an answer that says where it comes from is shown, always with its limit.
      const named = Boolean(answer.source) || /eonet|nasa/i.test(text ?? "");
      if (!text) {
        status = "unreadable";
        summary = "The seller's answer had no usable summary.";
      } else if (!named) {
        status = "unreadable";
        summary = "The seller didn't say where this comes from, so it isn't shown.";
      } else {
        summary = `${text} (NASA's list covers only large events, so this is context, not evidence.)`;
      }
    }

    const check: EvidenceCheck = {
      ...base,
      sellerId: answer.sellerId,
      sellerName: answer.sellerName,
      status,
      summary,
      rainMm,
      referenceRainMm,
      sellerSource: answer.source,
      referenceSource,
      agreement: agreement === "differ" ? undefined : agreement,
      independent,
      costUsd: answer.costUsd,
      signalHash: answer.signalHash,
      receiptHash: answer.receipt?.receipt_hash,
      verifyUrl: answer.signalHash ? verifyUrl(answer.signalHash) : undefined,
      paymentTx: answer.receipt?.tx_hash,
      paymentUrl: paymentLink(answer.receipt?.chain, answer.receipt?.tx_hash),
    };
    record(check);
    note(`Step ${step}: ${p.why} Paid ${usd(answer.costUsd)} to ${answer.sellerName}. ${summary}`);
    return check;
  }

  const skipped: string[] = [];
  const outOfTime: string[] = [];
  const started = Date.now();
  const hasTime = () => !deps.timeBudgetMs || Date.now() - started < deps.timeBudgetMs;
  /** Set once a routed rain request fails: later rain records go to this seller by id. */
  let rainFallback: string | undefined;
  for (const p of planPurchases(input, today)) {
    if (!hasTime()) {
      outOfTime.push(p.why);
      continue;
    }
    if (!dryRun && !canAfford()) {
      skipped.push(p.why);
      continue;
    }
    const routedRain = p.kind === "rain" && !p.sellerId;
    let first = await buy(p, p.sellerId ?? (routedRain ? rainFallback : undefined));

    // A failed request (node timeout, seller down) is worth one more try. A failure after paying
    // may have cost its cent already, and that is counted against the cap. A routed rain request
    // that failed is retried with a seller that has answered reliably, and so is the rest of the run.
    if (first.status === "failed" && hasTime() && (dryRun || canAfford())) {
      const switchSeller = routedRain && !rainFallback;
      if (switchSeller) rainFallback = FALLBACK_RAIN_SELLER;
      const lead = first.maybeCharged
        ? `The request in step ${first.step} failed after paying, so its cent may be lost.`
        : `The request in step ${first.step} failed and was not charged.`;
      first = await buy(
        {
          ...p,
          why: switchSeller ? `${lead} I asked a seller that has answered reliably instead.` : `${lead} I tried it once more.`,
        },
        p.sellerId ?? (routedRain ? rainFallback : undefined),
      );
    }

    // A rain answer that failed or has no figure is worth asking a seller known to cover India.
    // If that seller fails, one more is tried. A figure that disagrees with NASA isn't re-asked:
    // see RAIN_SECOND_OPINION_SELLERS.
    if (p.kind === "rain" && (first.status === "failed" || first.status === "unreadable")) {
      const listed = await deps.telegraph.sellers(p.intent).catch(() => [] as string[]);
      // After a failure (which may already have cost a cent, twice), try one other seller, not two.
      const candidates = RAIN_SECOND_OPINION_SELLERS.filter(
        (id) => id !== first.sellerId && (listed.length === 0 || listed.includes(id)),
      ).slice(0, first.status === "failed" ? 1 : 2);
      if (!candidates.length) {
        note(`No other seller known to cover India offers this check, so step ${first.step} stays out of the notice.`);
        continue;
      }
      for (const [i, next] of candidates.entries()) {
        if (!hasTime()) {
          outOfTime.push(`A second opinion on step ${first.step}.`);
          break;
        }
        if (!canAfford()) {
          skipped.push(`A second opinion on step ${first.step}.`);
          break;
        }
        const second = await buy(
          {
            ...p,
            why:
              i === 0
                ? `Step ${first.step} got no usable rain figure, so I asked a different seller the same question.`
                : `That seller failed too, so I asked another one.`,
          },
          next,
          first.step,
        );
        if (second.status !== "failed") break;
      }
    }
  }
  if (skipped.length) {
    warnings.push(`I stopped at the spending cap of ${usd(cap)} and skipped ${skipped.length} check(s).`);
    note(`Reached the spending cap of ${usd(cap)}. Skipped: ${skipped.join(" ")}`);
  }
  if (outOfTime.length) {
    warnings.push(`The sellers were slow, so I stopped early and skipped ${outOfTime.length} check(s). Try again for a fuller file.`);
    note(`Ran out of time. Skipped: ${outOfTime.join(" ")}`);
  }

  // The verdict rests on the paid answers. Where one disagrees with the reference, the higher of
  // the two figures counts and the verdict names both. With none (a dry run), it rests on the free reference.
  const used = checks.filter(
    (c) =>
      (c.status === "agrees" || c.status === "same_source" || c.status === "disagrees") &&
      typeof c.rainMm === "number" &&
      typeof c.params.date === "string",
  );
  const accepted = used.map((c) => ({
    date: c.params.date as string,
    mm: c.status === "disagrees" ? Math.max(c.rainMm as number, c.referenceRainMm ?? 0) : (c.rainMm as number),
  }));
  const disagreements = used.filter((c) => c.status === "disagrees");
  const disagree = disagreements.length
    ? disagreements
        .map(
          (c) =>
            `For ${formatDate(c.params.date as string)}, ${c.sellerName} sold ${c.rainMm} mm and ${c.referenceSource} reads ${c.referenceRainMm} mm: the two weather models disagree, and grid models often under-read a local downpour.`,
        )
        .join(" ")
    : undefined;
  const fromReference = reference
    .filter((d) => typeof d.rainMm === "number")
    .map((d) => ({ date: d.date, mm: d.rainMm as number }));
  const verdict = accepted.length
    ? verdictFor(input.peril, accepted, basisFor(checks), input.lossDate === today, disagree)
    : dryRun
      ? verdictFor(input.peril, fromReference, "Free reference records (nothing was bought)")
      : verdictFor(input.peril, [], "");

  return {
    input,
    checks,
    reference,
    verdict,
    warnings,
    totalCostUsd: cents(spent),
    spendCapUsd: cap,
    log,
    dryRun,
  };
}

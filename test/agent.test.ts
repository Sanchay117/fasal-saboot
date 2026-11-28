import { describe, expect, it } from "vitest";
import { compareRain, gatherEvidence, planPurchases, rainAgrees, rainCategory } from "../lib/agent.js";
import { INTENT } from "../lib/config.js";
import { reportingDeadline } from "../lib/deadline.js";
import { draftNotice, noticeEvidence } from "../lib/notice.js";
import type { ClaimInput, PaidAnswer, ReferenceWeather, TelegraphClient } from "../lib/types.js";

const AUSA = { name: "Ausa", district: "Latur", state: "Maharashtra", lat: 18.2473, lon: 76.4993 };
const CLAIM: ClaimInput = { place: AUSA, crop: "soybean", lossDate: "2025-09-26", peril: "inundation" };
/** 28 Sep 2025, 10:00 IST: two days after the loss, inside the window. */
const NOW = new Date("2025-09-28T04:30:00Z");

const reference = (rain: Record<string, number>, source = "NASA POWER"): ReferenceWeather => ({
  days: async (_lat, _lon, from, to) =>
    Object.entries(rain)
      .filter(([d]) => d >= from && d <= to)
      .map(([date, rainMm]) => ({ date, rainMm, source })),
});

interface FakeSeller {
  id: string;
  /** Rain this seller reports for any date, or null for an unreadable answer. */
  rain: number | null;
  /** Where the seller says its data comes from. */
  source?: string;
  /** The seller fails after being paid. */
  fails?: boolean;
}

/** A Telegraph stand-in: the first seller answers routed asks, and others can be asked by id. */
function fakeTelegraph(sellers: FakeSeller[]) {
  const calls: Array<{ intent: string; params: Record<string, unknown>; sellerId?: string }> = [];
  const client: TelegraphClient = {
    sellers: async () => sellers.map((s) => s.id),
    ask: async (intent, params, opts): Promise<PaidAnswer> => {
      calls.push({ intent, params, sellerId: opts?.sellerId });
      const seller = sellers.find((s) => s.id === opts?.sellerId) ?? sellers[0]!;
      if (seller.fails) throw Object.assign(new Error("The request failed after paying: HTTP 520"), { maybeCharged: true });
      const n = calls.length;
      const base = {
        intent,
        params,
        sellerId: seller.id,
        sellerName: `Seller ${seller.id}`,
        costUsd: 0.01,
        signalHash: `0xsignal${n}`,
        receipt: { receipt_hash: `0xreceipt${n}`, tx_hash: `0x${n.toString(16).padStart(64, "0")}`, chain: "eip155:84532" },
        source: seller.source ?? "Open-Meteo (historical archive)",
      };
      if (intent === INTENT.pastWeather) {
        return {
          ...base,
          resultShape: "intent",
          result: { precipitation_mm: seller.rain },
          fieldStatus: { precipitation_mm: seller.rain === null ? "missing" : "ok" },
        };
      }
      if (intent === INTENT.stormAlert) {
        return { ...base, resultShape: "intent", result: { risk_level: "HIGH", peak_gust_kmh: 70, precipitation_mm: 30 } };
      }
      return { ...base, resultShape: "intent", result: { summary: "A flood event was detected 40 km away." } };
    },
  };
  return { client, calls };
}

describe("rain scale and cross-check", () => {
  it("uses the India Meteorological Department's category boundaries", () => {
    expect(rainCategory(0)).toBe("none");
    expect(rainCategory(15.5)).toBe("light");
    expect(rainCategory(15.6)).toBe("moderate");
    expect(rainCategory(64.5)).toBe("heavy");
    expect(rainCategory(204.5)).toBe("extremely heavy");
  });

  it("treats close readings as agreeing and far ones as not", () => {
    expect(rainAgrees(36.9, 30)).toBe(true);
    expect(rainAgrees(0, 8)).toBe(true);
    expect(rainAgrees(0, 37)).toBe(false);
    expect(rainAgrees(120, 40)).toBe(false);
  });
});

describe("comparing a paid figure with NASA", () => {
  it("calls close figures a match", () => {
    expect(compareRain(36.9, 38.44)).toBe("close");
    expect(compareRain(70, 68)).toBe("close");
    expect(compareRain(0, 0.2)).toBe("close");
  });
  it("never calls 0.2 mm and 5.47 mm a match, only both light rain", () => {
    expect(compareRain(0.2, 5.47)).toBe("both_light");
  });
  it("calls different stories different", () => {
    expect(compareRain(0, 37)).toBe("differ");
    expect(compareRain(120, 40)).toBe("differ");
  });
});

describe("the notice is honest about the deadline", () => {
  it("says 'within 72 hours' only while the window is open", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const open = await gatherEvidence(CLAIM, { telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: NOW });
    const n = draftNotice(open, NOW);
    expect(n.english).toContain("within 72 hours");
    expect(n.english).not.toContain("Reason for the delay");
  });

  it("says 'sent after 72 hours' and asks for the reason once it has closed, in every language", async () => {
    const late = new Date("2025-10-05T00:00:00Z");
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const file = await gatherEvidence(CLAIM, { telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: late });
    const n = draftNotice(file, late);
    expect(n.english).not.toContain("within 72 hours");
    expect(n.english).toContain("sent after 72 hours");
    expect(n.english).toContain("Reason for the delay");
    expect(n.hindi).toContain("देरी का कारण");
    expect(n.hindi).not.toContain("72 घंटे के भीतर");
    expect(n.marathi).toContain("विलंबाचे कारण");
    expect(n.marathi).not.toContain("72 तासांच्या आत");
  });
});

describe("the notice in Hindi and Marathi", () => {
  it("names the crop, cause and rain in the reader's language", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const file = await gatherEvidence(
      { ...CLAIM, crop: "Cotton" },
      { telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: NOW },
    );
    const n = draftNotice(file, NOW);
    expect(n.marathi).toContain("पीक: कापूस (Cotton)");
    expect(n.marathi).toContain("पूर (शेतात पाणी साचणे)");
    expect(n.marathi).toContain("26 सप्टेंबर 2025");
    expect(n.marathi).toContain("मुसळधार पाऊस");
    expect(n.hindi).toContain("फसल: कपास (Cotton)");
    expect(n.hindi).toContain("26 सितंबर 2025");
  });

  it("only calls a check independent when the seller names a different source", async () => {
    const named = fakeTelegraph([{ id: "A", rain: 36.9, source: "Open-Meteo (historical archive)" }]);
    const a = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: named.client, reference: reference({ "2025-09-26": 38.44 }), now: NOW },
    );
    expect(a.checks[0]!.independent).toBe(true);
    expect(a.verdict.text).toContain("passed an independent cross-check");

    const unnamed = fakeTelegraph([{ id: "B", rain: 0, source: "" }]);
    const b = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: unnamed.client, reference: reference({ "2025-09-26": 0 }, "Open-Meteo"), now: NOW },
    );
    expect(b.checks[0]!.status).toBe("agrees");
    expect(b.checks[0]!.independent).toBe(false);
    expect(b.checks[0]!.summary).toContain("may not be an independent check");
    expect(b.verdict.text).not.toContain("independent cross-check");
    expect(b.verdict.text).toContain("checked against the free reference");
  });

  it("doesn't call two different light-rain figures a passed cross-check", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 0.2 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "post_harvest_rain" },
      { telegraph: client, reference: reference({ "2025-09-25": 5.47, "2025-09-26": 5 }), now: NOW },
    );
    expect(file.verdict.text).not.toContain("passed an independent cross-check");
    expect(file.verdict.text).toContain("checked against an independent source");
  });

  it("reports two different light-rain figures as such, not as a match", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 0.2 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 5.47 }), now: NOW },
    );
    const c = file.checks[0]!;
    expect(c.agreement).toBe("both_light");
    expect(c.summary).not.toContain("so the two agree");
    expect(c.summary).toContain("both are light rain or less");
  });
});

describe("the 72-hour deadline", () => {
  it("counts from the start of the loss day in India", () => {
    const d = reportingDeadline("2025-09-26", NOW);
    expect(d.label).toBe("28 Sep 2025, 11:59 PM IST");
    expect(d.passed).toBe(false);
    expect(d.hoursLeft).toBe(14);
  });

  it("says when the window has passed", () => {
    expect(reportingDeadline("2025-09-26", new Date("2025-09-30T00:00:00Z")).passed).toBe(true);
  });
});

describe("what the agent buys", () => {
  it("buys both days and a satellite check for flooding", () => {
    const plan = planPurchases(CLAIM, "2025-09-28");
    expect(plan.map((p) => p.kind)).toEqual(["rain", "rain", "satellite"]);
    expect(plan[1]!.params.date).toBe("2025-09-25");
  });

  it("asks the satellite seller about the day of the loss", () => {
    // Re-tested 27 Nov 2026: the seller answers for a window around the asked date.
    expect(planPurchases(CLAIM, "2025-09-28")[2]!.params.question).toContain("2025-09-26");
  });

  it("skips the satellite check for an older flood, and says why", async () => {
    expect(planPurchases(CLAIM, "2025-11-15").map((p) => p.kind)).toEqual(["rain", "rain"]);
    const { client } = fakeTelegraph([{ id: "1", rain: 68 }]);
    const file = await gatherEvidence(CLAIM, {
      telegraph: client,
      reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }),
      now: new Date("2026-11-27T04:30:00Z"),
    });
    expect(file.checks.some((c) => c.intent === INTENT.satellite)).toBe(false);
    expect(file.log.join(" ")).toContain("Skipped the satellite check: NASA lists only large");
  });

  it("keeps the satellite answer out of the verdict and the notice", async () => {
    const { client } = fakeTelegraph([{ id: "1", rain: 68, source: "Seller archive" }]);
    const file = await gatherEvidence(CLAIM, {
      telegraph: client,
      reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }),
      now: NOW,
    });
    const satellite = file.checks.find((c) => c.intent === INTENT.satellite)!;
    expect(satellite.status).toBe("informational");
    expect(file.log.join(" ")).not.toContain("Skipped the satellite check");
    expect(draftNotice(file).english).not.toContain(satellite.summary);
  });

  it("adds a storm check only when the damage is recent", () => {
    expect(planPurchases(CLAIM, "2025-09-27").map((p) => p.kind)).toContain("storm");
    expect(planPurchases(CLAIM, "2025-09-28").map((p) => p.kind)).not.toContain("storm");
  });

  it("buys yesterday's record for damage today, since today's isn't published yet", () => {
    const plan = planPurchases({ ...CLAIM, peril: "cloudburst" }, "2025-09-26");
    expect(plan.map((p) => p.kind)).toEqual(["rain", "storm"]);
    expect(plan[0]!.params.date).toBe("2025-09-25");
    expect(plan[0]!.why).toContain("isn't published until the day is over");
  });

  it("buys only the day before for a flood today, not today twice", () => {
    const plan = planPurchases(CLAIM, "2025-09-26");
    expect(plan.filter((p) => p.kind === "rain").map((p) => p.params.date)).toEqual(["2025-09-25"]);
  });

  it("sends no personal details to sellers, only the place and date", () => {
    const plan = planPurchases(CLAIM, "2025-09-28");
    for (const p of plan) expect(Object.keys(p.params).sort()).toEqual(expect.arrayContaining(["location"]));
    expect(JSON.stringify(plan)).not.toMatch(/soybean/);
  });
});

describe("gathering evidence", () => {
  it("accepts answers that match the reference and puts them in the notice", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const file = await gatherEvidence(CLAIM, {
      telegraph: client,
      reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }),
      now: NOW,
    });
    expect(file.checks.map((c) => c.status)).toEqual(["agrees", "agrees", "informational"]);
    expect(file.verdict.level).toBe("supports");
    expect(file.totalCostUsd).toBe(0.03);
    const notice = draftNotice(file, NOW);
    expect(notice.english).toContain("70 mm of rain (heavy rain");
    expect(notice.english).toContain(`payment on chain: https://sepolia.basescan.org/tx/0x${"1".padStart(64, "0")}`);
    expect(notice.english).not.toContain("0xreceipt");
    expect(notice.hindi).toContain("भारी बारिश");
  });

  it("does not call it a cross-check when the seller and the reference are the same data", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 68, source: "Open-Meteo (historical archive)" }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 68 }, "Open-Meteo"), now: NOW },
    );
    expect(file.checks[0]!.status).toBe("same_source");
    expect(file.checks[0]!.summary).toContain("could not be checked independently");
    expect(file.verdict.text).toContain("couldn't be checked independently");
    const notice = draftNotice(file, NOW);
    expect(notice.english).toContain("Not independently checked");
    expect(notice.english).toContain("using Open-Meteo (historical archive)");
  });

  it("names the independent reference in the notice when the check passes", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 36.9 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 38.44 }), now: NOW },
    );
    expect(file.checks[0]!.status).toBe("agrees");
    expect(draftNotice(file, NOW).english).toContain("Matches NASA POWER (38.44 mm)");
  });

  it("asks a seller that covers India when the first answer has no figure, never one listed first by chance", async () => {
    const { client, calls } = fakeTelegraph([
      { id: "9002", rain: null },
      { id: "1900999000", rain: 66 }, // listed, but only covers the US
      { id: "77031", rain: 66, source: "NASA POWER daily" },
    ]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 68 }), now: NOW },
    );
    expect(file.checks.map((c) => c.status)).toEqual(["unreadable", "same_source"]);
    expect(calls[1]!.sellerId).toBe("77031");
    expect(file.checks[1]!.secondOpinionOf).toBe(1);
    expect(noticeEvidence(file).map((c) => c.sellerId)).toEqual(["77031"]);
    expect(file.verdict.text).toContain("couldn't be checked independently");
    expect(file.totalCostUsd).toBe(0.02);
  });

  it("asks the next seller when the second one fails", async () => {
    const { client, calls } = fakeTelegraph([
      { id: "9002", rain: null },
      { id: "77031", rain: null, fails: true },
      { id: "64174", rain: 66 },
    ]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 68 }), now: NOW },
    );
    expect(calls.map((c) => c.sellerId)).toEqual([undefined, "77031", "64174"]);
    expect(file.checks.map((c) => c.status)).toEqual(["unreadable", "failed", "agrees"]);
    expect(file.checks[2]!.why).toContain("failed too");
  });

  it("keeps both figures when a seller and NASA disagree, and doesn't let a NASA copy settle it", async () => {
    // Mukhed, 18 Aug 2025: a cloudburst. The seller sold 87.6 mm (Open-Meteo); NASA reads 28.15 mm.
    const { client, calls } = fakeTelegraph([
      { id: "9002", rain: 87.6 },
      { id: "77031", rain: 28.15, source: "NASA POWER daily" },
    ]);
    const file = await gatherEvidence(
      { ...CLAIM, lossDate: "2025-08-18", peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-08-18": 28.15 }), now: new Date("2025-08-19T04:30:00Z") },
    );
    expect(calls.filter((c) => c.intent === INTENT.pastWeather).length).toBe(1);
    expect(file.checks[0]!.status).toBe("disagrees");
    expect(file.verdict.level).toBe("weak");
    expect(file.verdict.text).toContain("up to 87.6 mm");
    expect(file.verdict.text).toContain("NASA POWER reads 28.15 mm");
    const notice = draftNotice(file, new Date("2025-08-19T04:30:00Z")).english;
    expect(notice).toContain("87.6 mm of rain (heavy rain");
    expect(notice).toContain("NASA POWER reads 28.15 mm for this day; the two weather models disagree");
  });

  it("says when to run again for damage today", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 30 }]);
    const today = new Date("2025-09-26T06:30:00Z");
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-25": 31 }), now: today },
    );
    expect(file.checks[0]!.params.date).toBe("2025-09-25");
    expect(file.warnings.join(" ")).toContain("Run this again tomorrow");
  });

  it("doesn't tell the farmer to check the date when only yesterday was dry", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 0 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-25": 0.2 }), now: new Date("2025-09-26T06:30:00Z") },
    );
    expect(file.verdict.level).toBe("contradicts");
    expect(file.verdict.text).toContain("the day before");
    expect(file.verdict.text).not.toContain("Check the date");
    expect(noticeEvidence(file)).toEqual([]);
  });

  it("leaves weather out of the notice when records show no rain", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 0 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 0.2 }), now: NOW },
    );
    expect(file.verdict.level).toBe("contradicts");
    const notice = draftNotice(file, NOW);
    expect(notice.english).toContain("Weather records: none attached");
    expect(notice.english).not.toContain("0xreceipt");
  });

  it("never spends more than the cap", async () => {
    const { client, calls } = fakeTelegraph([
      { id: "9002", rain: null },
      { id: "77031", rain: null },
    ]);
    const file = await gatherEvidence(CLAIM, {
      telegraph: client,
      reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }),
      now: NOW,
      spendCapUsd: 0.03,
    });
    expect(calls.length).toBe(3);
    expect(file.totalCostUsd).toBeLessThanOrEqual(0.03);
    expect(file.warnings.join(" ")).toContain("spending cap");
  });

  it("reports each step as it happens, including payment retries", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 36.9 }]);
    const retrying: TelegraphClient = {
      ...client,
      ask: async (intent, params, opts) => {
        opts?.onRetry?.(1);
        return client.ask(intent, params, opts);
      },
    };
    const events: string[] = [];
    await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: retrying, reference: reference({ "2025-09-26": 38.44 }), now: NOW, onEvent: (e) => events.push(e.type) },
    );
    expect(events.filter((t) => t !== "log")).toEqual(["buying", "retry", "check"]);
  });

  it("stops starting new purchases when out of time", async () => {
    const { client, calls } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const slow: TelegraphClient = {
      ...client,
      ask: async (intent, params, opts) => {
        await new Promise((r) => setTimeout(r, 30));
        return client.ask(intent, params, opts);
      },
    };
    const file = await gatherEvidence(CLAIM, {
      telegraph: slow,
      reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }),
      now: NOW,
      timeBudgetMs: 10,
    });
    expect(calls.length).toBe(1);
    expect(file.warnings.join(" ")).toContain("stopped early");
  });

  it("retries a failed routed rain request with a seller that has answered reliably", async () => {
    const { client, calls } = fakeTelegraph([{ id: "A", rain: 36.9 }]);
    let failures = 1;
    const flaky: TelegraphClient = {
      ...client,
      ask: async (intent, params, opts) => {
        if (failures-- > 0) throw new Error("Telegraph refused the request: HTTP 522");
        return client.ask(intent, params, opts);
      },
    };
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: flaky, reference: reference({ "2025-09-26": 38.44 }), now: NOW },
    );
    expect(file.checks.map((c) => c.status)).toEqual(["failed", "agrees"]);
    expect(file.checks[1]!.why).toContain("failed and was not charged");
    expect(file.checks[1]!.why).toContain("a seller that has answered reliably");
    expect(calls[0]!.sellerId).toBe("9002");
    expect(file.totalCostUsd).toBe(0.01);
  });

  it("does not charge for a request that fails", async () => {
    const client: TelegraphClient = {
      sellers: async () => [],
      ask: async () => {
        throw new Error("The seller is down.");
      },
    };
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 68 }), now: NOW },
    );
    expect(file.checks[0]!.status).toBe("failed");
    expect(file.checks[0]!.summary).toContain("Nothing was charged");
    expect(file.totalCostUsd).toBe(0);
    expect(file.verdict.level).toBe("cannot_confirm");
  });

  it("counts a failure after paying as a possible charge, and says so", async () => {
    const client: TelegraphClient = {
      sellers: async () => [],
      ask: async () => {
        throw Object.assign(new Error("The request failed after paying: HTTP 520"), { maybeCharged: true });
      },
    };
    const file = await gatherEvidence(
      { ...CLAIM, peril: "cloudburst" },
      { telegraph: client, reference: reference({ "2025-09-26": 68 }), now: NOW },
    );
    // The first try, one retry, and one other seller: each failed after paying.
    expect(file.checks.map((c) => c.maybeCharged)).toEqual([true, true, true]);
    expect(file.checks[0]!.summary).toContain("may be lost");
    expect(file.checks[1]!.why).toContain("may be lost");
    expect(file.checks[1]!.why).not.toContain("not charged");
    expect(file.checks[0]!.summary).not.toContain("Nothing was charged");
    expect(file.totalCostUsd).toBe(0.03);
  });

  it("warns when the window has passed and when the crop is not covered for flooding", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const file = await gatherEvidence(
      { ...CLAIM, crop: "Paddy" },
      { telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: new Date("2025-10-05T00:00:00Z") },
    );
    expect(file.warnings.join(" ")).toContain("deadline passed");
    expect(file.warnings.join(" ")).toContain("Flooding of paddy was not covered as a local calamity before the Kharif 2026 season");
  });

  it("says paddy flooding is covered again from Kharif 2026, and still not for sugarcane", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const later = { ...CLAIM, lossDate: "2026-09-10" };
    const deps = { telegraph: client, reference: reference({ "2026-09-09": 60, "2026-09-10": 68 }), now: new Date("2026-09-11T04:30:00Z") };
    const paddy = await gatherEvidence({ ...later, crop: "Rice" }, deps);
    expect(paddy.warnings.join(" ")).toContain("covered again as a local calamity from the Kharif 2026 season");
    const cane = await gatherEvidence({ ...later, crop: "Sugarcane" }, deps);
    expect(cane.warnings.join(" ")).toContain("not covered for sugarcane, jute and mesta");
  });

  it("cannot confirm hail from weather records and says so", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 12 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "hailstorm" },
      { telegraph: client, reference: reference({ "2025-09-26": 10 }), now: NOW },
    );
    expect(file.verdict.level).toBe("cannot_confirm");
    expect(file.verdict.text).toContain("do not record hail");
  });

  it("still gives the hail advice when no rain record held up", async () => {
    const { client } = fakeTelegraph([{ id: "9002", rain: 0 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "hailstorm" },
      { telegraph: client, reference: reference({ "2025-09-26": 40 }), now: NOW },
    );
    expect(file.verdict.text).toContain("do not record hail");
    expect(file.verdict.text).toContain("photos");
  });

  it("rejects a loss date in the future", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 1 }]);
    await expect(
      gatherEvidence({ ...CLAIM, lossDate: "2025-10-01" }, { telegraph: client, reference: reference({}), now: NOW }),
    ).rejects.toThrow("future");
  });
});

describe("fixes from the second outside review", () => {
  it("asks the satellite seller by id, and hides an answer that names no source", async () => {
    const { client, calls } = fakeTelegraph([
      { id: "9002", rain: 68 },
      { id: "302", rain: null, source: "" },
    ]);
    const sourceless: TelegraphClient = {
      ...client,
      ask: async (intent, params, opts) => {
        const a = await client.ask(intent, params, opts);
        return intent === INTENT.satellite ? { ...a, source: undefined, result: { summary: "The scene shows normal river levels." } } : a;
      },
    };
    const file = await gatherEvidence(CLAIM, { telegraph: sourceless, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: NOW });
    expect(calls.find((c) => c.intent === INTENT.satellite)!.sellerId).toBe("9002");
    const sat = file.checks.find((c) => c.intent === INTENT.satellite)!;
    expect(sat.status).toBe("unreadable");
    expect(sat.summary).not.toContain("normal river levels");
  });

  it("always shows the satellite answer's limit", async () => {
    const { client } = fakeTelegraph([{ id: "9002", rain: 68 }]);
    const file = await gatherEvidence(CLAIM, { telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: NOW });
    expect(file.checks.find((c) => c.intent === INTENT.satellite)!.summary).toContain("only large events, so this is context, not evidence");
  });

  it("buys no rain record for hail today, and keeps a dry record out of a hail notice", async () => {
    expect(planPurchases({ ...CLAIM, peril: "hailstorm" }, "2025-09-26").map((p) => p.kind)).toEqual(["storm"]);
    const { client } = fakeTelegraph([{ id: "A", rain: 0 }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "hailstorm" },
      { telegraph: client, reference: reference({ "2025-09-26": 0.2 }), now: NOW },
    );
    expect(noticeEvidence(file)).toEqual([]);
    expect(draftNotice(file, NOW).english).toContain("Weather records: none attached");
  });

  it("says 'may still be on time' on the day after the safe deadline, and 'late' after that", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const deps = (now: Date) => ({ telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now });
    // Safe deadline: 28 Sep 2025, 11:59 PM IST. 29 Sep, 6 pm IST is less than a day after it.
    const day3 = new Date("2025-09-29T12:30:00Z");
    const maybe = draftNotice(await gatherEvidence(CLAIM, deps(day3)), day3);
    expect(maybe.english).not.toContain("sent after 72 hours");
    expect(maybe.english).toContain("you may still be on time");
    expect(maybe.english).toContain("If more than 72 hours have passed since the damage, reason for the delay");
    expect(maybe.hindi).toContain("अभी भी समय पर हो सकते हैं");
    expect(maybe.marathi).toContain("अजूनही वेळेत असू शकता");
    const later = new Date("2025-09-30T12:30:00Z");
    const late = draftNotice(await gatherEvidence(CLAIM, deps(later)), later);
    expect(late.english).toContain("sent after 72 hours");
  });

  it("recognises paddy and sugarcane typed in Marathi or Hindi", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 70 }]);
    const deps = { telegraph: client, reference: reference({ "2025-09-25": 60, "2025-09-26": 68 }), now: NOW };
    for (const crop of ["धान", "भात"]) {
      expect((await gatherEvidence({ ...CLAIM, crop }, deps)).warnings.join(" ")).toContain("Flooding of paddy");
    }
    for (const crop of ["गन्ना", "ऊस"]) {
      expect((await gatherEvidence({ ...CLAIM, crop }, deps)).warnings.join(" ")).toContain("not covered for sugarcane");
    }
  });

  it("says none of the records could be checked when that's true", async () => {
    const { client } = fakeTelegraph([{ id: "A", rain: 30, source: "Open-Meteo (historical archive)" }]);
    const file = await gatherEvidence(
      { ...CLAIM, peril: "post_harvest_rain" },
      { telegraph: client, reference: reference({ "2025-09-25": 31, "2025-09-26": 30 }, "Open-Meteo"), now: NOW },
    );
    expect(file.verdict.text).toContain("Paid records that couldn't be checked independently");
    expect(file.verdict.text).not.toContain("not all");
  });
});

import { describe, expect, it } from "vitest";
import { createLimiter } from "../server/limits.js";
import { parsePrivateKey, validateRequest } from "../server/handler.js";

describe("reading the wallet key from the hosting dashboard", () => {
  const hex = "ab".repeat(32);
  it("accepts the usual pasting slips", () => {
    for (const raw of [`0x${hex}`, ` 0x${hex}\n`, `"0x${hex}"`, `'0x${hex}'`, hex, `EVM_PRIVATE_KEY=0x${hex}`]) {
      expect(parsePrivateKey(raw)).toEqual({ key: `0x${hex}` });
    }
  });
  it("says whether the key is missing or malformed, without echoing it", () => {
    expect(parsePrivateKey(undefined)).toEqual({ problem: "missing" });
    expect(parsePrivateKey("   ")).toEqual({ problem: "missing" });
    expect(parsePrivateKey("0x1234")).toEqual({ problem: "malformed" });
  });
});

const TODAY = "2026-11-26";
const AUSA = { name: "Ausa", district: "Latur", state: "Maharashtra", lat: 18.2473, lon: 76.4993 };
const GOOD = { place: AUSA, lossDate: "2025-09-26", peril: "inundation", crop: "Soybean" };

describe("checking a request from the page", () => {
  it("accepts a valid request and keeps only what the agent needs", () => {
    const r = validateRequest({ ...GOOD, phone: "9999999999" }, TODAY);
    expect("ok" in r && r.ok).toEqual({ ...GOOD, place: AUSA });
  });

  it("refuses places outside India, so the shared wallet only pays for Indian places", () => {
    const r = validateRequest({ ...GOOD, place: { ...AUSA, lat: 51.5, lon: -0.12 } }, TODAY);
    expect(r).toEqual({ error: "This demo only covers places in India." });
  });

  it("refuses future dates, dates before 2020, and unknown causes", () => {
    expect(validateRequest({ ...GOOD, lossDate: "2026-12-01" }, TODAY)).toHaveProperty("error");
    expect(validateRequest({ ...GOOD, lossDate: "2019-06-01" }, TODAY)).toHaveProperty("error");
    expect(validateRequest({ ...GOOD, peril: "drought" }, TODAY)).toHaveProperty("error");
  });

  it("asks for a place picked from the list", () => {
    expect(validateRequest({ ...GOOD, place: { name: "Ausa" } }, TODAY)).toEqual({
      error: "Pick your village or nearest town from the list.",
    });
  });
});

describe("limits on the shared wallet", () => {
  it("allows a few runs per person per hour, then explains the wait", () => {
    const limiter = createLimiter({ perKeyPerHour: 2, totalPerDay: 100 });
    const t = Date.parse("2026-11-26T10:00:00Z");
    expect(limiter.take("a", t)).toBeNull();
    expect(limiter.take("a", t + 1000)).toBeNull();
    expect(limiter.take("a", t + 2000)).toContain("try again in about 60 minutes");
    expect(limiter.take("b", t + 2000)).toBeNull();
    expect(limiter.take("a", t + 60 * 60 * 1000 + 1)).toBeNull();
  });

  it("stops everyone at the daily total", () => {
    const limiter = createLimiter({ perKeyPerHour: 10, totalPerDay: 2 });
    expect(limiter.take("a", 0)).toBeNull();
    expect(limiter.take("b", 1)).toBeNull();
    expect(limiter.take("c", 2)).toContain("today's limit");
  });
});

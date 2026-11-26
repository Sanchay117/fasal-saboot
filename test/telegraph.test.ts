import { afterEach, describe, expect, it, vi } from "vitest";
import { assertClockOk, clockSkewSeconds } from "../lib/telegraph.js";

const NOW = Date.parse("2026-11-22T06:08:54Z");

/** A fetch stand-in that answers with the given server Date header. */
const serverAt = (iso: string | null): typeof fetch =>
  (async () => new Response(null, { status: 200, headers: iso ? { date: new Date(iso).toUTCString() } : {} })) as typeof fetch;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("clock check before paying", () => {
  it("measures how far this machine's clock is behind the node", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    expect(await clockSkewSeconds(serverAt("2026-11-22T11:38:54Z"))).toBe(19800);
  });

  it("refuses to pay when the clock is 5.5 hours slow, and says why", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    await expect(assertClockOk(serverAt("2026-11-22T11:38:54Z"))).rejects.toThrow("clock is 5 h 30 min slow");
  });

  it("allows a few seconds of drift", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    await expect(assertClockOk(serverAt("2026-11-22T06:09:04Z"))).resolves.toBeUndefined();
  });

  it("does not block payment when the node sends no date", async () => {
    await expect(assertClockOk(serverAt(null))).resolves.toBeUndefined();
  });

  it("does not block payment when the node cannot be reached", async () => {
    const down = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    await expect(assertClockOk(down)).resolves.toBeUndefined();
  });
});

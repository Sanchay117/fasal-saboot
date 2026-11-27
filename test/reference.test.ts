import { describe, expect, it } from "vitest";
import { createReferenceWeather, findPlaces, isKnownIndianPlace, sourceFamily } from "../lib/reference.js";

/** Answers NASA POWER and Open-Meteo URLs with canned bodies. */
function fakeWeatherApis(nasa: Record<string, number> | "down", meteo: Record<string, number>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("power.larc.nasa.gov")) {
      if (nasa === "down") return new Response("oops", { status: 503 });
      return Response.json({ header: { fill_value: -999 }, properties: { parameter: { PRECTOTCORR: nasa } } });
    }
    if (url.includes("archive-api.open-meteo.com")) {
      const days = Object.keys(meteo).sort();
      return Response.json({ daily: { time: days, precipitation_sum: days.map((d) => meteo[d]) } });
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
}

describe("reference weather", () => {
  it("uses NASA POWER where it has published the day, and Open-Meteo for newer days", async () => {
    const ref = createReferenceWeather(
      fakeWeatherApis({ "20261119": 4.2, "20261120": -999 }, { "2026-11-20": 12.5 }),
    );
    expect(await ref.days(18.25, 76.5, "2026-11-19", "2026-11-20")).toEqual([
      { date: "2026-11-19", rainMm: 4.2, source: "NASA POWER" },
      { date: "2026-11-20", rainMm: 12.5, source: "Open-Meteo" },
    ]);
  });

  it("falls back to Open-Meteo for every day when NASA POWER is down", async () => {
    const ref = createReferenceWeather(fakeWeatherApis("down", { "2025-09-25": 0.2, "2025-09-26": 36.9 }));
    const days = await ref.days(18.25, 76.5, "2025-09-25", "2025-09-26");
    expect(days.map((d) => d.source)).toEqual(["Open-Meteo", "Open-Meteo"]);
    expect(days[1]!.rainMm).toBe(36.9);
  });

  it("groups sources that are really the same data", () => {
    expect(sourceFamily("Open-Meteo (historical archive)")).toBe("open-meteo");
    expect(sourceFamily("ERA5 reanalysis")).toBe("open-meteo");
    expect(sourceFamily("NASA POWER")).toBe("nasa");
    expect(sourceFamily("JMA AMeDAS")).toBe("other");
    expect(sourceFamily(undefined)).toBeNull();
  });
});

/** A stand-in for the place search: two villages called Ausa, and nothing for anything else. */
const fakeGeocoder = (async (input: RequestInfo | URL) => {
  const name = new URL(String(input)).searchParams.get("name");
  const results =
    name?.toLowerCase() === "ausa"
      ? [
          { name: "Ausa", latitude: 16.5, longitude: 75.1, admin1: "Karnataka", admin2: "Bagalkot", country_code: "IN" },
          { name: "Ausa", latitude: 18.2473, longitude: 76.4993, admin1: "Maharashtra", admin2: "Latur", country_code: "IN" },
        ]
      : [];
  return Response.json({ results });
}) as typeof fetch;

describe("place search", () => {
  it("takes the district after a comma, or as the last word", async () => {
    for (const q of ["Ausa, Latur", "Ausa Latur", "ausa, maharashtra"]) {
      const found = await findPlaces(q, fakeGeocoder);
      expect(found.map((p) => p.district)).toEqual(["Latur"]);
    }
    expect((await findPlaces("Ausa", fakeGeocoder)).length).toBe(2);
  });

  it("only confirms places the search knows in India, near the given point", async () => {
    const ausa = { name: "Ausa", district: "Latur", state: "Maharashtra", lat: 18.2473, lon: 76.4993 };
    expect(await isKnownIndianPlace(ausa, fakeGeocoder)).toBe(true);
    // Inside the rough box around India, but not in India.
    expect(await isKnownIndianPlace({ name: "Kathmandu", lat: 27.72, lon: 85.32 }, fakeGeocoder)).toBe(false);
    expect(await isKnownIndianPlace({ name: "Dhaka", lat: 23.81, lon: 90.41 }, fakeGeocoder)).toBe(false);
    // A real Indian name with made-up coordinates.
    expect(await isKnownIndianPlace({ ...ausa, lat: 27.72, lon: 85.32 }, fakeGeocoder)).toBe(false);
  });
});

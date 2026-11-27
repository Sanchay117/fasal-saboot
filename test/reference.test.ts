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

/**
 * Places for the stand-in search, with their English, Marathi and Hindi names. Like the real
 * one (checked 27 Nov), it matches names only in the language asked for, English by default,
 * and answers in that language; /get looks a place up by id and answers in English.
 */
type Lang = "en" | "mr" | "hi";
interface FakePlace {
  id: number;
  names: { en: string } & Partial<Record<Lang, string>>;
  latitude: number;
  longitude: number;
  admin1: string;
  admin2: string;
}

const PLACES: FakePlace[] = [
  { id: 2, names: { en: "Ausa" }, latitude: 16.5, longitude: 75.1, admin1: "Karnataka", admin2: "Bagalkot" },
  { id: 1, names: { en: "Ausa", mr: "औसा", hi: "औसा" }, latitude: 18.2473, longitude: 76.4993, admin1: "Maharashtra", admin2: "Latur District" },
  // वर्धा spells as "vardha", which is a different place; only its Marathi name finds Wardha.
  { id: 3, names: { en: "Wardha", mr: "वर्धा", hi: "वर्धा" }, latitude: 20.74, longitude: 78.6, admin1: "Maharashtra", admin2: "Wardha" },
  { id: 4, names: { en: "Vardha" }, latitude: 24.6, longitude: 77.3, admin1: "Madhya Pradesh", admin2: "Guna" },
  { id: 5, names: { en: "Udgīr" }, latitude: 18.39, longitude: 77.11, admin1: "Maharashtra", admin2: "Latur" },
  { id: 6, names: { en: "Parli" }, latitude: 18.85, longitude: 76.53, admin1: "Maharashtra", admin2: "Bīd" },
  { id: 7, names: { en: "Parli" }, latitude: 17.6, longitude: 73.9, admin1: "Maharashtra", admin2: "Sātāra" },
];

const asResult = (p: FakePlace, lang: Lang) => ({
  id: p.id,
  name: p.names[lang] ?? p.names.en,
  latitude: p.latitude,
  longitude: p.longitude,
  admin1: p.admin1,
  admin2: p.admin2,
  country_code: "IN",
});

/** Like the real search, it ignores case and accents: "udgir" finds "Udgīr". */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** The stand-in search. `seen` collects each request, as "search ausa", "search औसा mr" or "get 1". */
function fakeGeocoder(seen: string[] = [], down: { languages?: boolean; get?: boolean } = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/get")) {
      const id = Number(url.searchParams.get("id"));
      seen.push(`get ${id}`);
      const p = PLACES.find((x) => x.id === id);
      if (down.get || !p) return new Response("unavailable", { status: 503 });
      return Response.json(asResult(p, "en"));
    }
    const name = url.searchParams.get("name") ?? "";
    const lang = (url.searchParams.get("language") ?? "en") as Lang;
    seen.push(`search ${name}${lang === "en" ? "" : ` ${lang}`}`);
    if (lang !== "en" && down.languages) return new Response("unavailable", { status: 503 });
    const results = PLACES.filter((p) => p.names[lang] !== undefined && plain(p.names[lang]!) === plain(name));
    return Response.json({ results: results.map((p) => asResult(p, lang)) });
  }) as typeof fetch;
}

const where = (places: Array<{ name: string; district?: string }>) => places.map((p) => `${p.name}, ${p.district}`);

describe("place search", () => {
  it("takes the district after a comma, or as the last word", async () => {
    for (const q of ["Ausa, Latur", "Ausa Latur", "ausa, maharashtra"]) {
      const found = await findPlaces(q, fakeGeocoder());
      expect(found.map((p) => p.district)).toEqual(["Latur"]);
    }
    expect((await findPlaces("Ausa", fakeGeocoder())).length).toBe(2);
  });

  it("asks once for a name in English letters that it finds", async () => {
    const seen: string[] = [];
    await findPlaces("Ausa", fakeGeocoder(seen));
    expect(seen).toEqual(["search Ausa"]);
  });

  it("finds a place typed in Marathi or Hindi, and gives back its English name", async () => {
    // The search's own Marathi name is exact, so Ausa in Latur comes first.
    expect(where(await findPlaces("औसा", fakeGeocoder()))).toEqual(["Ausa, Latur", "Ausa, Bagalkot"]);
    expect(where(await findPlaces("औसा, लातूर", fakeGeocoder()))).toEqual(["Ausa, Latur"]);
    expect(where(await findPlaces("औसा लातूर", fakeGeocoder()))).toEqual(["Ausa, Latur"]);
    // Spelt out, वर्धा finds only the wrong place; its Marathi name finds Wardha, first.
    expect(where(await findPlaces("वर्धा", fakeGeocoder()))).toEqual(["Wardha, Wardha", "Vardha, Guna"]);
    // A district typed in Devanagari, matched against the search's accented English one.
    expect(where(await findPlaces("परळी, बीड", fakeGeocoder()))).toEqual(["Parli, Bīd"]);
  });

  it("looks up an English name only for places the spelling didn't already find", async () => {
    const seen: string[] = [];
    await findPlaces("वर्धा", fakeGeocoder(seen));
    expect(seen.sort()).toEqual(["get 3", "search vardha", "search वर्धा hi", "search वर्धा mr"]);
    const again: string[] = [];
    await findPlaces("औसा", fakeGeocoder(again));
    expect(again.filter((s) => s.startsWith("get"))).toEqual([]);
  });

  it("still answers from the spelling when the Marathi and Hindi search is down", async () => {
    expect(where(await findPlaces("औसा", fakeGeocoder([], { languages: true })))).toEqual(["Ausa, Bagalkot", "Ausa, Latur"]);
    expect(where(await findPlaces("वर्धा", fakeGeocoder([], { get: true })))).toEqual(["Vardha, Guna"]);
  });

  it("tries a plainer spelling when a name finds nothing", async () => {
    for (const q of ["Ausaa", "Aussa", "AUSAA"]) expect((await findPlaces(q, fakeGeocoder())).length).toBe(2);
    expect(where(await findPlaces("Ausaa, Latur", fakeGeocoder()))).toEqual(["Ausa, Latur"]);
    expect(where(await findPlaces("Ausaa Latur", fakeGeocoder()))).toEqual(["Ausa, Latur"]);
    expect(where(await findPlaces("Udgeer", fakeGeocoder()))).toEqual(["Udgīr, Latur"]);
    // No plainer spelling to try: one request, nothing found.
    const seen: string[] = [];
    expect(await findPlaces("Kathmandu", fakeGeocoder(seen))).toEqual([]);
    expect(seen).toEqual(["search Kathmandu"]);
  });

  it("only confirms places the search knows in India, near the given point", async () => {
    const ausa = { name: "Ausa", district: "Latur", state: "Maharashtra", lat: 18.2473, lon: 76.4993 };
    expect(await isKnownIndianPlace(ausa, fakeGeocoder())).toBe(true);
    // Inside the rough box around India, but not in India.
    expect(await isKnownIndianPlace({ name: "Kathmandu", lat: 27.72, lon: 85.32 }, fakeGeocoder())).toBe(false);
    expect(await isKnownIndianPlace({ name: "Dhaka", lat: 23.81, lon: 90.41 }, fakeGeocoder())).toBe(false);
    // A real Indian name with made-up coordinates.
    expect(await isKnownIndianPlace({ ...ausa, lat: 27.72, lon: 85.32 }, fakeGeocoder())).toBe(false);
  });

  it("confirms a place picked from a Marathi search, since it carries the English name", async () => {
    const [picked] = await findPlaces("वर्धा", fakeGeocoder());
    expect(picked!.name).toBe("Wardha");
    expect(await isKnownIndianPlace(picked!, fakeGeocoder())).toBe(true);
  });
});

import { addDays } from "./deadline.js";
import { withTimeout } from "./telegraph.js";

/** Most a free weather or place lookup may take. */
const REFERENCE_TIMEOUT_MS = 10_000;
import type { Place, ReferenceDay, ReferenceWeather } from "./types.js";

type Fetch = typeof fetch;

export const NASA_POWER = "NASA POWER";
export const OPEN_METEO = "Open-Meteo";

/** NASA POWER daily rain at a point. Days it has not published yet (about 3 days behind) come back null. */
async function nasaPowerRain(fetchImpl: Fetch, lat: number, lon: number, from: string, to: string): Promise<Map<string, number | null>> {
  const compact = (d: string) => d.replaceAll("-", "");
  const url =
    `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR&community=AG` +
    `&latitude=${lat}&longitude=${lon}&start=${compact(from)}&end=${compact(to)}&format=JSON`;
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`NASA POWER is unavailable (HTTP ${res.status}).`);
  const body = (await res.json()) as {
    header?: { fill_value?: number };
    properties?: { parameter?: { PRECTOTCORR?: Record<string, number> } };
  };
  const fill = body.header?.fill_value ?? -999;
  const out = new Map<string, number | null>();
  for (const [k, v] of Object.entries(body.properties?.parameter?.PRECTOTCORR ?? {})) {
    const date = `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`;
    out.set(date, typeof v === "number" && v !== fill && v >= 0 ? v : null);
  }
  return out;
}

async function openMeteoRain(fetchImpl: Fetch, lat: number, lon: number, from: string, to: string): Promise<Map<string, number | null>> {
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
    `&start_date=${from}&end_date=${to}&daily=precipitation_sum&timezone=Asia%2FKolkata`;
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`Open-Meteo is unavailable (HTTP ${res.status}).`);
  const body = (await res.json()) as { daily?: { time?: string[]; precipitation_sum?: (number | null)[] } };
  const out = new Map<string, number | null>();
  (body.daily?.time ?? []).forEach((date, i) => out.set(date, body.daily?.precipitation_sum?.[i] ?? null));
  return out;
}

/**
 * Free reference weather at the farmer's exact coordinates, used to cross-check
 * every answer the agent pays for. NASA POWER comes first because the busiest
 * Telegraph sellers use Open-Meteo, and checking a seller against its own source
 * proves nothing. NASA publishes about 3 days late, so newer days fall back to
 * Open-Meteo and are labelled that way. Both are modelled weather on a grid tens of
 * kilometres wide, not a rain gauge in the field.
 */
export function createReferenceWeather(baseFetch: Fetch = fetch): ReferenceWeather {
  const fetchImpl = withTimeout(baseFetch, REFERENCE_TIMEOUT_MS);
  return {
    async days(lat, lon, from, to): Promise<ReferenceDay[]> {
      const nasa = await nasaPowerRain(fetchImpl, lat, lon, from, to).catch(() => new Map<string, number | null>());
      const dates: string[] = [];
      for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
      const missing = dates.filter((d) => nasa.get(d) == null);
      const meteo = missing.length
        ? await openMeteoRain(fetchImpl, lat, lon, missing[0]!, missing[missing.length - 1]!).catch(() => new Map<string, number | null>())
        : new Map<string, number | null>();
      return dates.map((date) => {
        const n = nasa.get(date);
        if (n != null) return { date, rainMm: n, source: NASA_POWER };
        return { date, rainMm: meteo.get(date) ?? null, source: OPEN_METEO };
      });
    },
  };
}

/**
 * Rough family of a data source, so the agent can tell when a seller and the
 * reference are really the same data. Open-Meteo's archive is built on ERA5.
 */
export function sourceFamily(source: string | undefined): "open-meteo" | "nasa" | "other" | null {
  if (!source) return null;
  const s = source.toLowerCase();
  if (s.includes("open-meteo") || s.includes("openmeteo") || s.includes("era5")) return "open-meteo";
  if (s.includes("nasa") || s.includes("merra") || s.includes("imerg")) return "nasa";
  return "other";
}

/**
 * Find places in India by village or town name, best matches first. Also takes the name with
 * its district or state, as people write it: "Ausa, Latur" or "Ausa Latur".
 */
export async function findPlaces(query: string, baseFetch: Fetch = fetch, count = 5): Promise<Place[]> {
  const fetchImpl = withTimeout(baseFetch, REFERENCE_TIMEOUT_MS);
  const search = async (name: string, n: number): Promise<Place[]> => {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=${n}&countryCode=IN`;
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Place search is unavailable (HTTP ${res.status}).`);
    const body = (await res.json()) as {
      results?: Array<{ name: string; latitude: number; longitude: number; admin1?: string; admin2?: string; country_code?: string }>;
    };
    return (body.results ?? [])
      .filter((r) => r.country_code === "IN")
      .map((r) => ({
        name: r.name,
        district: r.admin2?.replace(/ District$/i, ""),
        state: r.admin1,
        lat: r.latitude,
        lon: r.longitude,
      }));
  };

  const parts = query.split(",").map((s) => s.trim()).filter(Boolean);
  let name = parts[0] ?? query.trim();
  let hint = parts.slice(1).join(" ");
  let found = await search(name, hint ? 20 : count);
  // "Ausa Latur": nothing by the whole phrase, so try the last word as the district or state.
  if (!found.length && !hint && /\s/.test(name)) {
    const words = name.split(/\s+/);
    hint = words.pop()!;
    name = words.join(" ");
    found = await search(name, 20);
  }
  if (hint) {
    const h = hint.toLowerCase();
    const narrowed = found.filter((p) => [p.district, p.state].some((x) => x?.toLowerCase().includes(h)));
    if (narrowed.length) found = narrowed;
  }
  return found.slice(0, count);
}

/**
 * Is this a place the search knows in India, within about 2 km of the given point?
 * The page only offers places from the search, but a request can be sent without the page,
 * and the shared test wallet should only pay for Indian places.
 */
export async function isKnownIndianPlace(place: Place, baseFetch: Fetch = fetch): Promise<boolean> {
  const found = await findPlaces(place.name, baseFetch, 20);
  return found.some((p) => Math.abs(p.lat - place.lat) < 0.02 && Math.abs(p.lon - place.lon) < 0.02);
}

/** The place as one line a seller can resolve: "Ausa, Latur, Maharashtra, India". */
export function placeLine(p: Place): string {
  return [p.name, p.district, p.state, "India"].filter(Boolean).join(", ");
}

import type * as T from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const UNREACHABLE =
  "We couldn't reach the data. The analysis service may be starting up; this page keeps retrying.";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True when the response is the hosting layer, not the API: gateway errors, or a 404 with no JSON body. */
function unreachable(res: Response, body: unknown): boolean {
  if ([500, 502, 503, 504].includes(res.status)) return true;
  return res.status === 404 && (typeof body !== "object" || body === null || !("detail" in body));
}

async function once<R>(path: string, init?: RequestInit): Promise<R> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {}
    if (unreachable(res, body)) throw new ApiError(0, UNREACHABLE);
    const d = (body as { detail?: unknown } | null)?.detail;
    throw new ApiError(res.status, typeof d === "string" ? d : body ? JSON.stringify(d ?? body) : `${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<R>;
}

/** Fetch from the API, retrying while it is unreachable (a sleeping host wakes on the first request). */
async function req<R>(path: string, init?: RequestInit): Promise<R> {
  const waits = [2000, 4000, 8000, 15000, 30000, 30000];
  for (let i = 0; ; i++) {
    try {
      return await once<R>(path, init);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 0 || i >= waits.length) throw e;
      await sleep(waits[i]);
    }
  }
}

const cache = new Map<string, Promise<unknown>>();
function cached<R>(key: string, f: () => Promise<R>): Promise<R> {
  if (!cache.has(key)) {
    const p = f().catch((e) => {
      cache.delete(key);
      throw e;
    });
    cache.set(key, p);
  }
  return cache.get(key) as Promise<R>;
}

const post = <R,>(path: string, body: unknown) => req<R>(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  meta: () => cached("meta", () => req<T.Meta>("/meta")),
  countries: () => cached("countries", () => req<T.CountryRef[]>("/countries")),
  boundaries: () => cached("boundaries", () => req<GeoJSON.FeatureCollection>("/boundaries")),
  overview: (year: number) => cached(`overview:${year}`, () => req<T.Overview>(`/overview?year=${year}`)),
  layer: (indicator: string, year: number) =>
    cached(`layer:${indicator}:${year}`, () => req<T.Layer>(`/layer?indicator=${encodeURIComponent(indicator)}&year=${year}`)),
  country: (iso3: string, year: number) => cached(`country:${iso3}:${year}`, () => req<T.Profile>(`/country/${iso3}?year=${year}`)),
  dots: (year: number) => cached(`dots:${year}`, () => req<T.Dots>(`/dots?year=${year}`)),
  chemistry: () => cached("chemistry", () => req<T.Chemistry>("/chemistry")),
  offTrack: () => cached("offTrack", () => req<T.OffTrack>("/off-track")),
  howItWorks: () => cached("howItWorks", () => req<T.HowItWorks>("/how-it-works")),
  kitchen: (p: { emission: number; vented: boolean; volume: number; aer: number; burn: number; stove?: string | null }) =>
    cached(`kitchen:${p.emission}:${p.vented}:${p.volume}:${p.aer}:${p.burn}:${p.stove ?? ""}`, () =>
      req<T.Kitchen>(`/kitchen?emission=${p.emission}&vented=${p.vented}&volume=${p.volume}&aer=${p.aer}&burn=${p.burn}${p.stove ? `&stove=${p.stove}` : ""}`)),
  lookup: (iso3: string) => cached(`lookup:${iso3}`, () => req<T.Lookup>(`/lookup/${iso3}`)),
  feasVsEquity: () => cached("feasVsEquity", () => req<T.FeasVsEquity>("/feasibility-vs-equity?year=2024")),
  languages: () => cached("languages", () => req<T.Languages>("/languages?year=2024")),
  quality: () => cached("quality", () => req<T.Quality>("/quality")),
  vulnerability: (year: number, thresholds?: Record<string, number>) =>
    req<T.Vulnerability>(`/vulnerability?year=${year}${thresholds ? `&thresholds=${encodeURIComponent(JSON.stringify(thresholds))}` : ""}`),
  priorities: (cfg: T.ConfigIn) => post<T.Priorities>("/priorities", cfg),
  compareStrategies: (cfg: T.ConfigIn, k: number) => post<T.StrategyComparison>(`/compare-strategies?k=${k}`, cfg),
  sensitivity: (cfg: T.ConfigIn, k: number) => post<T.Sensitivity>(`/sensitivity?k=${k}&samples=400`, cfg),
  allocate: (s: T.ScenarioIn) => post<T.ScenarioResult>("/allocate", s),
  compareScenarios: (scenarios: T.ScenarioIn[]) => post<T.ScenarioComparison>("/scenarios/compare", { scenarios }),
};

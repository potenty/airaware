import type * as T from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function req<R>(path: string, init?: RequestInit): Promise<R> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  } catch {
    throw new ApiError(0, "The analysis service could not be reached. Is the backend running?");
  }
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j);
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<R>;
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
  quality: () => cached("quality", () => req<T.Quality>("/quality")),
  vulnerability: (year: number, thresholds?: Record<string, number>) =>
    req<T.Vulnerability>(`/vulnerability?year=${year}${thresholds ? `&thresholds=${encodeURIComponent(JSON.stringify(thresholds))}` : ""}`),
  priorities: (cfg: T.ConfigIn) => post<T.Priorities>("/priorities", cfg),
  compareStrategies: (cfg: T.ConfigIn, k: number) => post<T.StrategyComparison>(`/compare-strategies?k=${k}`, cfg),
  sensitivity: (cfg: T.ConfigIn, k: number) => post<T.Sensitivity>(`/sensitivity?k=${k}&samples=400`, cfg),
  allocate: (s: T.ScenarioIn) => post<T.ScenarioResult>("/allocate", s),
  compareScenarios: (scenarios: T.ScenarioIn[]) => post<T.ScenarioComparison>("/scenarios/compare", { scenarios }),
};

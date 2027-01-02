// Typed contracts for the Hearth API (backend/hearth/api/app.py).

export type Evidence = "observed" | "modeled" | "derived" | "hypothetical";
export type PillarId = "exposure" | "reach" | "vulnerability" | "access" | "feasibility";
export type StrategyId = "population" | "exposure" | "feasibility" | "equity" | "balanced";
export type N = number | null;

export interface Source {
  id: string; name: string; publisher: string; url: string; api: string; coverage: string; temporal: string;
  methodology: string; limitations: string[]; license: string; citation: string;
}
export interface IndicatorMeta {
  id: string; label: string; short: string; unit: string; evidence: Evidence; category: string;
  description: string; higher_is: "worse" | "better" | "neutral"; has_interval: boolean; source: string;
  source_id: string; source_code?: string; notes?: string[]; formula?: string;
}
export interface PillarMeta {
  id: PillarId; label: string; question: string; rationale: string;
  indicators: { column: string; method: string; direction: number; lo: N; hi: N; transform: string | null }[];
}
export interface StrategyMeta { id: StrategyId; label: string; summary: string; kind: string; weights: Record<string, number>; rank_column: string | null }
export interface Meta {
  built_at: string; retrieved_earliest: string; retrieved_latest: string; vintage?: Vintage;
  years: { min: number; max: number; default: number };
  sources: Source[]; raw_files: Record<string, { url: string; retrieved_at: string; sha256: string; bytes: number; publisher_lastupdated?: string }>;
  transformations: string[]; boundary_notes: { unit: string; rule: string }[];
  indicators: Record<string, IndicatorMeta>; pillars: PillarMeta[]; strategies: StrategyMeta[];
  weights_note: string; lookback: Record<string, number | null>;
  unavailable: { id: string; label: string; available: boolean; reason: string }[];
  allocation_rules: string[]; alert_rules: Record<string, string>;
}
export interface CountryRef { iso3: string; name: string; who_region: string | null; wb_region: string | null; income_level: string | null; has_estimate: boolean; lon: N; lat: N }

export interface AggValue { value: N; low: N; high: N; year: number; evidence: Evidence; source: string }
export interface Alert {
  id: string; severity: "concern" | "notice"; rule: string; title: string; body: string; count: number;
  evidence: Evidence; countries: ({ iso3: string; name: string; value: N } & Record<string, unknown>)[];
}
export interface SeriesPoint { year: number; value: N; low?: N; high?: N }
export interface Explanation {
  iso3: string; strategy: StrategyId; rank: N; score: N; score_low: N; score_high: N;
  contributions: { pillar: PillarId; weight: number; value: N; contribution: N; percentile: N }[];
  missing_indicators: { pillar: PillarId; indicator: string; label: string }[];
  sentences: string[]; text: string;
}
export interface OverlookedRow {
  iso3: string; name: string; ranks: Record<StrategyId, N>; people_without: N; deficit_total: N;
  pillars: Record<PillarId, N>; explanation: Explanation;
}
export interface Overview {
  vintage?: Vintage;
  year: number;
  kpis: {
    countries_with_estimate: number; geographies_total: number; people_without: number; people_without_countries: number;
    population_covered: number; population_total: number; global_clean_share: AggValue | null;
    global_clean_share_urban: AggValue | null; global_clean_share_rural: AggValue | null;
    eligible_countries: number; eligible_missing_poverty: number; overlooked_count: number; top10_share: N;
  };
  fuel_mix: { year: number; note: string; fuels: { fuel: string; label: string; clean: boolean; value: N; low?: N; high?: N }[] };
  time_series: { countries: number; note: string; evidence: Evidence; series: { year: number; people_without: number }[] };
  concentration: { iso3: string; name: string; people_without: number; low: N; high: N; deficit_total: number }[];
  regions: { code: string; name: string; series: SeriesPoint[] }[];
  urban_rural: { iso3: string; name: string; urban: number; rural: number; who_region: string | null; people_without: N }[];
  poverty_clean: { iso3: string; name: string; poverty: number; poverty_year: number; clean: number; who_region: string | null; people_without: N }[];
  poverty_note: string; alerts: Alert[]; overlooked: OverlookedRow[];
  dots: { year: number; population: number; polluting_people: number; clean_people: number; note: string; evidence: Evidence;
    categories: { fuel: string; label: string; clean: boolean | null; people: number; share: number | null }[] };
}
export interface LayerValue { iso3: string; name: string; value: N; low?: N; high?: N; year?: N; rank?: N }
export interface Layer {
  indicator: string; year: number; kind: "indicator" | "pillar" | "score";
  meta: Partial<IndicatorMeta> & { label: string; unit: string; evidence: Evidence; higher_is: string };
  breaks: number[]; domain: [number, number] | null; available: number; total: number; values: LayerValue[];
}
export interface ValueRecord { indicator: string; label: string; short: string; unit: string; evidence: Evidence; source: string; value: N; year: N; low: N; high: N }
export interface Peer { iso3: string; name: string; deficit_total: N; deficit_total__low: N; deficit_total__high: N; people_without: N; vulnerability: N; equity_rank: N }
export interface Profile {
  iso3: string; name: string; year: number;
  identification: { who_region: string | null; who_region_code: string | null; wb_region: string | null; income_level: string | null; resolution: string; neighbors: { iso3: string; name: string }[] };
  values: Record<string, ValueRecord>;
  fuel_mix: (ValueRecord & { fuel: string; clean: boolean })[];
  fuel_mix_rural: (ValueRecord & { fuel: string; clean: boolean })[];
  fuel_mix_urban: (ValueRecord & { fuel: string; clean: boolean })[];
  regional_estimate: AggValue | null;
  trends: {
    clean_total: SeriesPoint[]; clean_urban: SeriesPoint[]; clean_rural: SeriesPoint[]; people_without: SeriesPoint[];
    fuels: Record<string, SeriesPoint[]>; poverty: SeriesPoint[]; u5_mortality: SeriesPoint[]; uhc_index: SeriesPoint[]; electricity_access: SeriesPoint[];
  };
  pillars: Record<PillarId, { label: string; value: N; coverage: N }>;
  ranks: Record<StrategyId, N>; eligible_count: Record<StrategyId, number>;
  explanations: Record<StrategyId, Explanation>;
  rank_uncertainty: { rank: number; best: number; worst: number; rank_at_low_deficit: N; rank_at_high_deficit: N } | null;
  neighbors: Peer[]; region_peers: Peer[]; summary: string[]; missing: string[];
  quality: { indicator: string; label: string; available: boolean; year: N; evidence: Evidence; source: string; interval: boolean; stale: boolean }[];
  fuel_note: string;
}
export interface Quality {
  geographies: number;
  indicators: { indicator: string; countries: number; coverage_pct: number; first_year: N; last_year: N; median_latest_year: N; share_with_interval?: number; observations?: number; label?: string; unit?: string; evidence?: Evidence; source?: string }[];
  missingness_diagnostic: {
    by_strategy: Record<string, { eligible: number; complete: number; incomplete: number; mean_rank_pct_complete: N; mean_rank_pct_incomplete: N }>;
    pillar_correlation: Record<PillarId, Record<PillarId, number>>; correlation_universe: number; note: string;
  };
}
export interface Vulnerability {
  year: number; thresholds: Record<string, number>; note: string;
  dimensions: { id: string; label: string; column: string; op: string; threshold: number; default: number; unit: string; yes: number; unknown: number }[];
  countries: { iso3: string; name: string; who_region: string | null; flags: Record<string, boolean | null>; count: number; unknown: number; values: Record<string, N>; people_without: N }[];
  pairs: { a: string; b: string; count: number; unknown: number; people_without: number; countries: string[] }[];
  distribution: Record<string, number>;
}
export interface ScopeIn { type: "all" | "who_region" | "wb_region" | "income_level" | "countries"; values: string[] }
export interface ConfigIn { year: number; strategy: StrategyId; weights?: Partial<Record<PillarId, number>> | null; scope: ScopeIn; min_deficit: number; missing_rule: "renormalize" | "exclude" }
export interface AllocationIn { units: number; max_countries: number; rule: "equal" | "need" | "priority_need"; people_per_unit: number | null }
export interface ScenarioIn { name: string; config: ConfigIn; allocation: AllocationIn }
export interface PriorityRow {
  iso3: string; name: string; rank: N; score: N; score_low: N; score_high: N; complete: boolean; eligible: boolean; reason: string;
  contributions: Partial<Record<PillarId, N>>; pillars: Record<PillarId, N>; coverage: Record<PillarId, N>;
  ranks: Record<StrategyId, N>; people_without: N; deficit_total: N; who_region: string | null; income_level: string | null;
  explanation?: Explanation;
}
export interface Priorities { strategy: StrategyId; weights: Record<string, number>; eligible: number; year: number; rows: PriorityRow[]; weights_note: string }
export interface StrategyComparison {
  k: number; year: number; eligible: number; selections: Record<StrategyId, string[]>;
  table: { iso3: string; name: string; ranks: Record<StrategyId, N>; selected_by: StrategyId[]; people_without: N; deficit_total: N; pillars: Record<PillarId, N>; who_region: string | null }[];
  overlap: Record<StrategyId, Record<StrategyId, number>>; overlooked: OverlookedRow[];
}
export interface Sensitivity {
  weights: { applicable: boolean; reason?: string; samples?: number; concentration?: number; seed?: number; top_k?: number; weights?: Record<string, number>;
    countries?: { iso3: string; rank: number; p05: number; p50: number; p95: number; p_top_k: number }[] };
  data: { method: string; countries: { iso3: string; rank: number; rank_at_low_deficit: N; rank_at_high_deficit: N; best: number; worst: number }[] };
  oat: { applicable: boolean; reason?: string; weights?: Record<string, number>; changes?: { iso3: string; pillar: PillarId; factor: number; rank: number; new_rank: number }[] };
}
export interface AllocationRow {
  iso3: string; name: string; rank: number; score: N; score_low: N; score_high: N; complete: boolean; units: number; unit_share: number; need_missing?: boolean;
  people_without: N; deficit_total: N; deficit_total__low: N; deficit_total__high: N; who_region: string | null; income_level: string | null;
  pillars: Record<PillarId, N>; vulnerability_quartile: number | null; potential_reach: N; explanation?: Explanation; ranks?: Record<StrategyId, N>;
}
export interface ScenarioResult {
  name: string; strategy: StrategyId; strategy_label: string; weights: Record<string, number>; year: number; scope: string;
  params: AllocationIn; min_deficit: number; missing_rule: string; allocations: AllocationRow[];
  excluded_next: { iso3: string; name: string; rank: number; score: N; people_without: N; reason: string }[];
  summary: {
    selected: number; eligible: number; units: number; units_allocated: number; units_unallocated: number;
    people_without_selected: number; people_without_scope: number; share_of_scope_need: N; popweighted_deficit: N;
    mean_vulnerability: N; mean_feasibility: N; mean_access: N; vulnerability_quartiles: Record<string, number>; vulnerability_cuts: number[];
    share_selected_most_vulnerable: N; share_units_most_vulnerable: N; incomplete_data: number; not_sized?: string[];
    by_region: Record<string, { countries: number; units: number; people_without: number }>; by_income: Record<string, number>; potential_reach: N;
  };
  evidence: Evidence;
}
export interface ScenarioPair {
  a: string; b: string; only_a: string[]; only_b: string[]; only_a_iso: string[]; only_b_iso: string[]; both: string[]; jaccard: number;
  moves: { iso3: string; name: string; rank_a: N; rank_b: N; units_a: number; units_b: number }[]; sentences: string[]; text: string;
}
export interface ScenarioComparison { scenarios: ScenarioResult[]; pairs: ScenarioPair[] }

export interface DotCountry {
  iso3: string; name: string; people_without: number; deficit: N; low: N; high: N; population: N; dots: number; income_level: string | null;
  mix: Record<string, number> | null; fuel_dots: Record<string, number>; drawn: boolean; lon?: number; lat?: number; bbox?: [number, number, number, number];
}
export interface Dots {
  year: number; per_dot: number; seed: number; people_without: number; dots_total: number; dots_drawn: number;
  not_drawn: { iso3: string; name: string; dots: number }[]; fuels: { code: string; label: string }[];
  lon: number[]; lat: number[]; fuel: number[]; country: number[]; countries: DotCountry[]; evidence: Evidence; note: string;
}

export interface ChemRef { source: string; where: string }
export interface ChemSource { short: string; citation: string; url: string; read_from: string }
export interface ChemSpecies { id: string; name: string; formula: string; what: string; home_line: string; endpoint: string; guideline: string; claims: ChemRef[] }
export type ChemLevel = "specific" | "general" | "unverified";
export interface ChemStatement extends ChemRef { text: string; strength?: string }
export interface ChemFuel {
  id: string; name: string; group: string; who_code: string; summary: string; distinct: ChemStatement[];
  recommendation?: ChemStatement; matrix: Record<string, ChemLevel>; claims: ChemRef[];
}
export interface ChemBody {
  deaths: number; year: number; evidence: Evidence;
  split: { cause: string; share: number; note: string }[]; split_ref: ChemRef; rounding: string; people: ChemStatement[];
}
export interface Chemistry {
  checked: string; sources: Record<string, ChemSource>; species: ChemSpecies[]; body?: ChemBody; fuels: ChemFuel[];
  kerosene: {
    id: string; name: string; who_code: string; perception: ChemStatement; classification: ChemStatement; emits: ChemStatement;
    recommendation: ChemStatement; why_conditional: ChemStatement; safety: ChemStatement[]; matrix: Record<string, ChemLevel>;
  };
  ert: {
    recommendation: string; strength: string; remark: string; source: string; where: string;
    rows: { pollutant: string; unit: string; venting: string; intermediate: number; final: number; final_meets: string; intermediate_meets: string }[];
  };
  general_basis: ChemRef; not_scored: string; evidence: Evidence; note: string;
}

export interface Vintage {
  indicator: string; latest_year: number; first_year: number; who_published: string | null; who_publication_dates: string[];
  retrieved_at: string | null; lag_months_after_year_end: number | null; lag_years: number | null; note: string; evidence: Evidence;
}

export interface OffTrackPoint { year: number; value: number; low: number; high: number }
export interface OffTrackCountry {
  iso3: string; name: string; direction: "flat" | "negative"; clean_2000: number; clean_2024: number;
  slope_pp_per_yr: number; people_without_2024: number; series: OffTrackPoint[];
}
export interface OffTrack {
  evidence: "derived"; series: string; threshold_pct: number;
  countries_total: number; already_95: number; countries_projected: number; people_without_projected: number;
  no_date: { count: number; people_without_2024: number; countries: OffTrackCountry[] };
  off_2030: { primary: number; by_method: Record<string, number>; spread: [number, number]; people_without_2024_primary: number; bound_paths: [number, number] };
  century: {
    primary: number; by_method: Record<string, number>; spread: [number, number]; people_without_2024_primary: number;
    core_all_methods: number; core_people_without_2024: number; core_countries: string[]; core_detail: { iso3: string; name: string; people_without_2024: number | null }[]; bound_paths: [number, number];
    window_2015_2024: number; threshold_99: number; window_flips: number; horizon_years: number; data_years: number;
  };
  direction_counts: Record<string, number>;
  methods: { primary: string; comparators: string[]; prespecified_in: string };
}

export interface LangRow { language: string; people_without: number; share: number; countries: number; largest: { iso3: string; name: string; people_without: number }[] }
export interface Languages {
  year: number; evidence: "derived"; people_without_total: number; ranking: LangRow[];
  published: string[]; prepared: string[]; share_published: number; share_published_and_prepared: number;
  other: { share: number; largest: { iso3: string; name: string; people_without: number }[] }; rule: string;
}

export interface HowItWorks {
  evidence: "derived"; note: string;
  countries: { iso3: string; name: string; v: Record<"exposure" | "vulnerability" | "access", number> }[];
  strategies: Record<"equity" | "exposure", { label: string; weights: Record<"exposure" | "vulnerability" | "access", number>; rank: Record<string, number> }>;
}

export interface Lookup {
  iso3: string; name: string; year: number; income_level: string | null;
  clean: { value: number | null; low: number | null; high: number | null; evidence: "modeled" };
  people_without: { value: number | null; evidence: "derived" };
  series: { year: number; value: number; low: number | null; high: number | null }[];
  top_polluting_fuel: { label: string; value: number; low: number | null; high: number | null; year: number | null; evidence: "modeled" } | null;
  status: { group: "already" | "by_2030" | "after_2030" | "after_2100" | "no_date"; window_sensitive: boolean } | null;
}

export interface FeasVsEquity {
  year: number; eligible: number; headline_n: number; first_shared_n: number | null; evidence: "derived"; cutoff_rule: string;
  cutoffs: { n: number; both: number; only_feasibility: number; only_equity: number; both_countries: string[] }[];
  first_three: Record<"feasibility" | "equity", { iso3: string; name: string }[]>;
}

export interface Kitchen {
  inputs: { emission_mg_min: number; vented: boolean; volume_m3: number; aer_per_h: number; burn_h: number };
  evidence: "hypothetical";
  curve: number[]; step_min: number; mean24: number; peak: number;
  kitchens: { evidence: "modeled"; n: number; share_meeting_10: number; share_meeting_35: number; median: number; p10: number; p90: number };
  stove_spread: { stove: string; label: string; evidence: "modeled"; n: number; p10: number; median: number; p90: number; share_meeting_10: number; share_meeting_35: number } | null;
  reference: { guideline: number; it1: number; observed_solid_fuel: { mean: number; sd: number; note: string } };
  targets: { id: string; label: string; vented: boolean; pm25_mg_min: number; co_g_min: number; who_share_meeting_10: number; who_share_meeting_35: number }[];
  stoves: { id: string; label: string; basis: string; evidence: "derived"; pm25_mg_min: number; burn_h: number }[];
  reproduction: {
    who: { id: string; label: string; ours_10: number; who_10: number; ours_35: number; who_35: number }[];
    johnson: { id: string; label: string; ours_median: number; paper_median: number; ours_35: number; paper_35: number }[];
  };
  sources: Record<string, string>; checked: string;
}

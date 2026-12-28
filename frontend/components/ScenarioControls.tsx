"use client";

import { useId, useMemo } from "react";
import { api } from "@/lib/api";
import { PILLAR_LABEL, PILLAR_ORDER, STRATEGY_COLOR, STRATEGY_LABEL, STRATEGY_ORDER } from "@/lib/palette";
import type { PillarId, ScenarioIn, ScopeIn, StrategyId } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

export const RULE_LABEL: Record<ScenarioIn["allocation"]["rule"], string> = {
  equal: "Equal units to each selected country",
  need: "In proportion to people without clean cooking",
  priority_need: "In proportion to need × priority score",
};

export const DEFAULT_WEIGHTS: Record<PillarId, number> = { exposure: 0.2, reach: 0.2, vulnerability: 0.2, access: 0.2, feasibility: 0.2 };

export function defaultScenario(name: string, strategy: StrategyId, year: number, scope: ScopeIn): ScenarioIn {
  return {
    name,
    config: { year, strategy, weights: strategy === "balanced" ? { ...DEFAULT_WEIGHTS } : null, scope, min_deficit: 10, missing_rule: "renormalize" },
    allocation: { units: 1000, max_countries: 15, rule: "priority_need", people_per_unit: null },
  };
}

const SCOPE_TYPES: { id: ScopeIn["type"]; label: string; field?: "who_region" | "wb_region" | "income_level" }[] = [
  { id: "all", label: "All countries" },
  { id: "who_region", label: "WHO region", field: "who_region" },
  { id: "wb_region", label: "World Bank region", field: "wb_region" },
  { id: "income_level", label: "Income group", field: "income_level" },
];

export default function ScenarioControls({ value, onChange, compact = false }: { value: ScenarioIn; onChange: (s: ScenarioIn) => void; compact?: boolean }) {
  const id = useId();
  const countries = useAsync(() => api.countries(), []);
  const c = value.config, a = value.allocation;
  const set = (patch: Partial<ScenarioIn["config"]>) => onChange({ ...value, config: { ...c, ...patch } });
  const setA = (patch: Partial<ScenarioIn["allocation"]>) => onChange({ ...value, allocation: { ...a, ...patch } });
  const scopeOpts = useMemo(() => {
    const f = SCOPE_TYPES.find((s) => s.id === c.scope.type)?.field;
    if (!f || !countries.data) return [];
    return Array.from(new Set(countries.data.map((x) => x[f]).filter((x): x is string => !!x))).sort();
  }, [countries.data, c.scope.type]);
  const w = (c.weights ?? DEFAULT_WEIGHTS) as Record<PillarId, number>;
  const wSum = PILLAR_ORDER.reduce((s, p) => s + (w[p] ?? 0), 0);

  return (
    <div className="space-y-6 text-[13px]">
      <fieldset>
        <legend className="kicker mb-2">Strategy</legend>
        <div className={`grid gap-1 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-5"}`} role="radiogroup">
          {STRATEGY_ORDER.map((s) => (
            <label key={s} className={`flex cursor-pointer items-center gap-2 px-2 py-2 transition-colors ${c.strategy === s ? "tint text-ink" : "text-ink-2 hover:text-ink"}`}>
              <input type="radio" name={`${id}-s`} className="sr-only" checked={c.strategy === s} onChange={() => set({ strategy: s, weights: s === "balanced" ? (c.weights ?? { ...DEFAULT_WEIGHTS }) : null })} />
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STRATEGY_COLOR[s], boxShadow: c.strategy === s ? "0 0 0 3px var(--bg), 0 0 0 4px currentColor" : undefined }} />
              {STRATEGY_LABEL[s]}
            </label>
          ))}
        </div>
      </fieldset>

      {c.strategy === "balanced" && (
        <fieldset>
          <legend className="kicker mb-2">Pillar weights <span className="normal-case tracking-normal text-ink-3">(renormalised to sum to 1; illustrative)</span></legend>
          <ul className="space-y-2">
            {PILLAR_ORDER.map((p) => (
              <li key={p}>
                <label htmlFor={`${id}-w-${p}`} className="flex justify-between text-ink-2"><span>{PILLAR_LABEL[p]}</span><span className="tnum text-ink">{wSum > 0 ? Math.round(((w[p] ?? 0) / wSum) * 100) : 0}%</span></label>
                <input id={`${id}-w-${p}`} type="range" min={0} max={1} step={0.05} value={w[p] ?? 0} className="aa-range" onChange={(e) => set({ weights: { ...w, [p]: Number(e.target.value) } })} />
              </li>
            ))}
          </ul>
          {wSum === 0 && <p className="mt-1 text-severe">At least one weight must be above zero.</p>}
        </fieldset>
      )}

      <div className={`grid gap-4 ${compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}>
        <label className="flex flex-col gap-1 text-ink-2">Year
          <select className="aa-select tnum" value={c.year} onChange={(e) => set({ year: Number(e.target.value) })}>
            {Array.from({ length: 25 }, (_, i) => 2024 - i).map((y) => <option key={y}>{y}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-ink-2">Geographic scope
          <select className="aa-select" value={c.scope.type} onChange={(e) => set({ scope: { type: e.target.value as ScopeIn["type"], values: [] } })}>
            {SCOPE_TYPES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        {c.scope.type !== "all" && c.scope.type !== "countries" && (
          <label className="col-span-2 flex flex-col gap-1 text-ink-2">{SCOPE_TYPES.find((s) => s.id === c.scope.type)?.label}
            <select className="aa-select" value={c.scope.values[0] ?? ""} onChange={(e) => set({ scope: { ...c.scope, values: e.target.value ? [e.target.value] : [] } })}>
              <option value="">Choose…</option>
              {scopeOpts.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-ink-2">Minimum deficit
          <span className="flex items-center gap-2"><input type="number" min={0} max={90} step={5} value={c.min_deficit} onChange={(e) => set({ min_deficit: Math.max(0, Math.min(90, Number(e.target.value) || 0)) })} className="aa-input tnum w-16" />%</span>
        </label>
        <label className="flex flex-col gap-1 text-ink-2">Missing data
          <select className="aa-select" value={c.missing_rule} onChange={(e) => set({ missing_rule: e.target.value as "renormalize" | "exclude" })}>
            <option value="renormalize">Score on available pillars</option>
            <option value="exclude">Exclude incomplete countries</option>
          </select>
        </label>
      </div>

      <fieldset className="rule pt-5">
        <legend className="kicker mb-2">Allocation <span className="normal-case tracking-normal text-ink-3">(hypothetical resource units — no cost data)</span></legend>
        <div className={`grid gap-4 ${compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}>
          <label className="flex flex-col gap-1 text-ink-2">Resource units
            <input type="number" min={1} max={1000000} step={100} value={a.units} onChange={(e) => setA({ units: Math.max(1, Math.min(1e6, Math.round(Number(e.target.value) || 1))) })} className="aa-input tnum" />
          </label>
          <label className="flex flex-col gap-1 text-ink-2">Max countries
            <input type="number" min={1} max={60} value={a.max_countries} onChange={(e) => setA({ max_countries: Math.max(1, Math.min(60, Math.round(Number(e.target.value) || 1))) })} className="aa-input tnum" />
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-ink-2">Distribution rule
            <select className="aa-select" value={a.rule} onChange={(e) => setA({ rule: e.target.value as ScenarioIn["allocation"]["rule"] })}>
              {(Object.keys(RULE_LABEL) as (keyof typeof RULE_LABEL)[]).map((r) => <option key={r} value={r}>{RULE_LABEL[r]}</option>)}
            </select>
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-ink-2">People reached per unit <span className="text-[11px] text-ink-3">optional assumption; caps each country at its need</span>
            <input type="number" min={0} step={100} placeholder="not set" value={a.people_per_unit ?? ""} onChange={(e) => setA({ people_per_unit: e.target.value === "" || Number(e.target.value) <= 0 ? null : Number(e.target.value) })} className="aa-input tnum" />
          </label>
        </div>
      </fieldset>
    </div>
  );
}

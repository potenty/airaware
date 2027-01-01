"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ScenarioControls, { RULE_LABEL, defaultScenario } from "@/components/ScenarioControls";
import { Caveat, ErrorState, EvidenceTag, Loading, PageHeader, Section, downloadCsv } from "@/components/ui";
import { api } from "@/lib/api";
import { isNum, num, people, pct, score } from "@/lib/format";
import { PILLAR_LABEL, STRATEGY_COLOR, STRATEGY_LABEL } from "@/lib/palette";
import { useAppState } from "@/lib/state";
import type { ScenarioComparison, ScenarioIn, StrategyId } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];

export default function ScenariosView() {
  const { year, scope } = useAppState();
  const [list, setList] = useState<ScenarioIn[]>(() => [
    defaultScenario("A · Feasibility-first", "feasibility", year, scope),
    defaultScenario("B · Equity-first", "equity", year, scope),
  ]);
  const [editing, setEditing] = useState(0);
  const [res, setRes] = useState<ScenarioComparison | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deb, setDeb] = useState(list);
  useEffect(() => { const t = setTimeout(() => setDeb(list), 400); return () => clearTimeout(t); }, [list]);

  useEffect(() => {
    if (deb.some((s) => s.config.scope.type !== "all" && !s.config.scope.values.length)) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busy flag for the request this effect starts
    setBusy(true);
    api.compareScenarios(deb).then((r) => { if (live) { setRes(r); setErr(null); } }, (e) => live && setErr(String(e.message ?? e))).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [deb]);

  const update = (i: number, s: ScenarioIn) => setList((l) => l.map((x, j) => {
    if (j !== i) return x;
    // keep auto-generated names in step with the strategy
    const auto = /^[A-D] · /.test(x.name) && x.name.endsWith(STRATEGY_LABEL[x.config.strategy]);
    return auto && s.config.strategy !== x.config.strategy ? { ...s, name: `${LETTERS[i]} · ${STRATEGY_LABEL[s.config.strategy]}` } : s;
  }));
  const add = () => {
    if (list.length >= 4) return;
    const used = new Set(list.map((s) => s.config.strategy));
    const next = (["population", "balanced", "exposure", "equity", "feasibility"] as StrategyId[]).find((s) => !used.has(s)) ?? "balanced";
    setList([...list, defaultScenario(`${LETTERS[list.length]} · ${STRATEGY_LABEL[next]}`, next, year, scope)]);
    setEditing(list.length);
  };
  const remove = (i: number) => {
    if (list.length <= 2) return;
    setList(list.filter((_, j) => j !== i).map((s, j) => ({ ...s, name: s.name.replace(/^[A-D] · /, `${LETTERS[j]} · `) })));
    setEditing(0);
  };

  // union of selected countries across scenarios, ordered by best rank
  const matrix = useMemo(() => {
    if (!res) return [];
    const m = new Map<string, { iso3: string; name: string; cells: ({ rank: number; units: number; unsized?: boolean } | null)[]; best: number }>();
    res.scenarios.forEach((sc, i) => sc.allocations.forEach((a) => {
      const row = m.get(a.iso3) ?? { iso3: a.iso3, name: a.name, cells: res.scenarios.map(() => null), best: Infinity };
      row.cells[i] = { rank: a.rank, units: a.units, unsized: a.need_missing };
      row.best = Math.min(row.best, a.rank);
      m.set(a.iso3, row);
    }));
    return Array.from(m.values()).sort((a, b) => b.cells.filter(Boolean).length - a.cells.filter(Boolean).length || a.best - b.best);
  }, [res]);
  const maxUnits = Math.max(1, ...matrix.flatMap((r) => r.cells.map((c) => c?.units ?? 0)));

  const metrics: { label: string; get: (s: ScenarioComparison["scenarios"][number]) => string; hint?: string }[] = [
    { label: "Countries selected", get: (s) => `${s.summary.selected} of ${s.summary.eligible}` },
    { label: "People without clean cooking in selected countries", get: (s) => people(s.summary.people_without_selected, { short: true }) },
    { label: "Share of in-scope need covered", get: (s) => pct(isNum(s.summary.share_of_scope_need) ? s.summary.share_of_scope_need * 100 : null) },
    { label: "Population-weighted deficit", get: (s) => pct(s.summary.popweighted_deficit) },
    { label: "Units to most-vulnerable quartile", get: (s) => pct(isNum(s.summary.share_units_most_vulnerable) ? s.summary.share_units_most_vulnerable * 100 : null) },
    { label: "Mean vulnerability index", get: (s) => score(s.summary.mean_vulnerability), hint: "0–1, higher = more vulnerable" },
    { label: "Mean readiness (feasibility) index", get: (s) => score(s.summary.mean_feasibility), hint: "0–1, higher = more delivery-ready (proxy)" },
    { label: "Mean access-disadvantage index", get: (s) => score(s.summary.mean_access) },
    { label: "Selected with incomplete data", get: (s) => String(s.summary.incomplete_data) },
    { label: "Units unallocated", get: (s) => num(s.summary.units_unallocated) },
  ];

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <PageHeader kicker="Scenario laboratory" title={<>same budget,<br />different choices</>}>
        Build two to four allocation scenarios and compare who is reached, who is excluded, and how much of the need each covers. Comparisons are computed;
        the narrative below only states differences that pass explicit thresholds. All outcomes are <span className="text-ink">hypothetical</span>.
      </PageHeader>

      <section aria-label="Scenario definitions" className="pb-6">
        <div className="mb-4 flex flex-wrap items-center gap-2" role="tablist" aria-label="Scenarios">
          {list.map((s, i) => (
            <button key={i} role="tab" aria-selected={editing === i} onClick={() => setEditing(i)} className={`flex items-center gap-2 px-3 py-2 text-[13px] ${editing === i ? "tint text-ink" : "text-ink-2 hover:text-ink"}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: STRATEGY_COLOR[s.config.strategy] }} />{s.name}
            </button>
          ))}
          {list.length < 4 && <button className="aa-btn px-3 py-1.5 text-[13px]" onClick={add}>+ Add scenario</button>}
          {list.length > 2 && <button className="px-3 py-1.5 text-[13px] text-ink-3 hover:text-severe" onClick={() => remove(editing)}>Remove {LETTERS[editing]}</button>}
        </div>
        <div className="tint px-5 py-6" role="tabpanel">
          <label className="mb-5 flex max-w-md flex-col gap-1 text-[13px] text-ink-2">Scenario name
            <input className="aa-input" value={list[editing].name} maxLength={60} onChange={(e) => update(editing, { ...list[editing], name: e.target.value })} />
          </label>
          <ScenarioControls value={list[editing]} onChange={(s) => update(editing, s)} />
        </div>
        <p className="mt-2 text-[12px] text-ink-3" aria-live="polite">{busy ? "Recomputing…" : ""}</p>
      </section>

      {err && <ErrorState error={err} />}
      {!res && !err && <Loading />}
      {res && (
        <>
          <Section id="narrative" kicker="What changes" title="the difference, in words">
            <div className="max-w-3xl space-y-6">
              {res.pairs.map((p) => (
                <div key={`${p.a}-${p.b}`}>
                  <p className="kicker mb-2">{p.a} → {p.b} · {Math.round(p.jaccard * 100)}% overlap</p>
                  {p.sentences.length ? <ul className="space-y-2 text-lg leading-relaxed text-ink-2">{p.sentences.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    : <p className="text-ink-3">No difference passes the reporting thresholds; the two scenarios are effectively equivalent.</p>}
                </div>
              ))}
              <div className="flex items-center gap-3"><EvidenceTag e="derived" /><span className="text-[12px] text-ink-3">Generated from the computed results, not written by hand.</span></div>
            </div>
          </Section>

          <Section id="metrics" kicker="Side by side" title="summary metrics" aside={<button className="aa-btn text-[13px]" onClick={() => downloadCsv(`airaware_scenarios_${year}.csv`, res.scenarios.flatMap((s) => s.allocations.map((a) => ({ scenario: s.name, strategy: s.strategy, weights: JSON.stringify(s.weights), rule: s.params.rule, units_total: s.params.units, year: s.year, scope: s.scope, rank: a.rank, iso3: a.iso3, name: a.name, units: a.need_missing ? "" : a.units, units_note: a.need_missing ? "not sized: no count of people without clean cooking" : "", score: a.score, people_without: a.people_without, evidence: "hypothetical" }))))}>Export CSV</button>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[13.5px]">
                <caption className="sr-only">Summary metrics by scenario</caption>
                <thead>
                  <tr><th className="w-[34%]" />{res.scenarios.map((s) => (
                    <th key={s.name} scope="col" className="pb-4 text-left align-bottom font-normal">
                      <span className="flex items-center gap-2 text-ink"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STRATEGY_COLOR[s.strategy] }} />{s.name}</span>
                      <span className="mt-1 block text-[11px] leading-snug text-ink-3">{Object.entries(s.weights).filter(([, v]) => v > 0).map(([k, v]) => `${PILLAR_LABEL[k as keyof typeof PILLAR_LABEL]} ${Math.round(v * 100)}%`).join(" · ")}<br />{s.year} · {s.scope} · {num(s.params.units)} units · top {s.params.max_countries} · {RULE_LABEL[s.params.rule].toLowerCase()}</span>
                    </th>
                  ))}</tr>
                </thead>
                <tbody>
                  {metrics.map((m) => (
                    <tr key={m.label} className="rule">
                      <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-2">{m.label}{m.hint && <span className="block text-[11px] text-ink-3">{m.hint}</span>}</th>
                      {res.scenarios.map((s) => <td key={s.name} className="tnum font-display py-2.5 text-lg font-light text-ink">{m.get(s)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center gap-3"><EvidenceTag e="hypothetical" /><span className="text-[12px] text-ink-3">Indices are relative (0–1 against all countries with data), not absolute measures.</span></div>
          </Section>

          <Section id="matrix" kicker="Who is in, who is out" title="countries across scenarios">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[13px]">
                <caption className="sr-only">Rank and units by country in each scenario; empty means not selected</caption>
                <thead className="text-left text-ink-3"><tr><th className="py-2 font-normal">Country</th>{res.scenarios.map((s, i) => <th key={s.name} scope="col" className="py-2 font-normal"><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: STRATEGY_COLOR[s.strategy] }} />{LETTERS[i]}</th>)}</tr></thead>
                <tbody>
                  {matrix.map((r) => {
                    const n = r.cells.filter(Boolean).length;
                    return (
                      <tr key={r.iso3} className="rule">
                        <td className="py-1.5 pr-4"><Link href={`/country/${r.iso3}`} className={n === res.scenarios.length ? "text-ink" : "text-ink-2 hover:text-ink"}>{r.name}</Link>{n < res.scenarios.length && <span className="ml-2 text-[11px] text-ink-3">in {n} of {res.scenarios.length}</span>}</td>
                        {r.cells.map((c, i) => (
                          <td key={i} className="py-1.5 pr-4">
                            {c ? (
                              <span className="flex items-center gap-2">
                                <span className="tnum w-6 text-right text-ink-3">{c.rank}</span>
                                <span className="relative h-2 w-24"><span className="absolute inset-y-0 left-0 rounded-r-[3px]" style={{ width: `${(c.units / maxUnits) * 100}%`, background: STRATEGY_COLOR[res.scenarios[i].strategy] }} /></span>
                                {c.unsized
                                  ? <span className="text-[12px] text-ink-3" title="No count of people without clean cooking, so a need-based split cannot size this country">not sized</span>
                                  : <span className="tnum text-ink">{num(c.units)}</span>}
                              </span>
                            ) : <span className="text-ink-3">— not selected</span>}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[12px] text-ink-3">Each cell: rank, units allocated. Sorted by how many scenarios select the country.</p>
            <Caveat className="mt-6">Scenario outcomes describe how a fixed, abstract budget would be distributed under stated rules. They are not forecasts of health impact, households reached or cost-effectiveness — no such data are integrated.</Caveat>
          </Section>
        </>
      )}
    </div>
  );
}

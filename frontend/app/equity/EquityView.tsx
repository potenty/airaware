"use client";

import OverlookedSlope from "@/components/home/OverlookedSlope";
import PovertyScatter from "@/components/global/PovertyScatter";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Slope from "@/components/charts/Slope";
import Legend from "@/components/Legend";
import WorldMap, { stepColor } from "@/components/WorldMap";
import CountrySearch from "@/components/CountrySearch";
import { Caveat, ErrorState, EvidenceTag, Loading, PageHeader, Section, downloadCsv } from "@/components/ui";
import { api } from "@/lib/api";
import { isNum, people, pct, score, valueWithUnit } from "@/lib/format";
import { COOL_RAMP, EMBER_RAMP, PILLAR_LABEL, STRATEGY_COLOR, STRATEGY_LABEL, STRATEGY_ORDER } from "@/lib/palette";
import { useAppState } from "@/lib/state";
import type { ConfigIn, Sensitivity, StrategyId, Vulnerability } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const DIM_LAYER: Record<string, string> = {
  high_deficit: "deficit_total", high_poverty: "poverty_300", high_rurality: "rural_pct",
  low_health_access: "uhc_index", high_child_mortality: "u5_mortality", slow_progress: "gap_closed_10y",
};

function Flag({ v }: { v: boolean | null }) {
  if (v === null) return <span title="unknown — data missing" className="inline-flex h-3.5 w-3.5 items-center justify-center text-[10px] text-ink-3">?<span className="sr-only">unknown</span></span>;
  return v
    ? <span title="yes" className="inline-block h-3 w-3 rounded-full bg-ember"><span className="sr-only">yes</span></span>
    : <span title="no" className="inline-block h-3 w-3 rounded-full border border-hair"><span className="sr-only">no</span></span>;
}

export default function EquityView() {
  const slope = useAsync(() => api.compareStrategies({ year: 2024, strategy: "equity", scope: { type: "all", values: [] }, min_deficit: 10, missing_rule: "renormalize" }, 15), []);
  const sp = useSearchParams();
  const { year, scope, focus, setFocus } = useAppState();
  const [k, setK] = useState(15);
  const [a, setA] = useState<StrategyId>("feasibility");
  const [b, setB] = useState<StrategyId>("equity");
  const [dim, setDim] = useState("high_poverty");
  const [th, setTh] = useState<Record<string, number>>({});
  const [thDebounced, setThD] = useState<Record<string, number>>({});
  const [explainIso, setExplainIso] = useState<string | null>(sp.get("focus") ?? focus);
  useEffect(() => { const t = setTimeout(() => setThD(th), 300); return () => clearTimeout(t); }, [th]);

  const cfg: ConfigIn = useMemo(() => ({ year, strategy: "equity", scope, min_deficit: 10, missing_rule: "renormalize" }), [year, scope]);
  const cmp = useAsync(() => api.compareStrategies(cfg, k), [cfg, k]);
  const vul = useAsync<Vulnerability>(() => api.vulnerability(year, Object.keys(thDebounced).length ? thDebounced : undefined), [year, thDebounced]);
  const dimLayer = useAsync(() => api.layer(DIM_LAYER[dim], year), [dim, year]);
  const prio = useAsync(() => api.priorities(cfg), [cfg]);
  const sens = useAsync<Sensitivity>(() => api.sensitivity(cfg, k), [cfg, k]);

  const dimColors = useMemo(() => {
    if (!dimLayer.data) return {};
    const ramp = dimLayer.data.meta.higher_is === "better" ? COOL_RAMP : EMBER_RAMP;
    const f = stepColor(dimLayer.data.breaks, ramp);
    return Object.fromEntries(dimLayer.data.values.map((v) => [v.iso3, f(v.value)]));
  }, [dimLayer.data]);

  const slopeRows = useMemo(() => {
    if (!cmp.data) return [];
    const over = new Set(cmp.data.overlooked.map((o) => o.iso3));
    return cmp.data.table.filter((t) => (isNum(t.ranks[a]) && t.ranks[a]! <= k) || (isNum(t.ranks[b]) && t.ranks[b]! <= k))
      .map((t) => ({ iso3: t.iso3, name: t.name, a: t.ranks[a], b: t.ranks[b], flag: b === "equity" ? over.has(t.iso3) : !(isNum(t.ranks[a]) && t.ranks[a]! <= k) }));
  }, [cmp.data, a, b, k]);
  const gains = slopeRows.filter((r) => isNum(r.b) && r.b! <= k && !(isNum(r.a) && r.a! <= k));
  const losses = slopeRows.filter((r) => isNum(r.a) && r.a! <= k && !(isNum(r.b) && r.b! <= k));
  const pick = prio.data?.rows.find((r) => r.iso3 === explainIso) ?? null;
  const sensW = sens.data?.weights.countries?.find((c) => c.iso3 === explainIso);
  const sensD = sens.data?.data.countries.find((c) => c.iso3 === explainIso);
  const oat = (sens.data?.oat.changes ?? []).filter((c) => c.iso3 === explainIso);

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <PageHeader kicker="Equity & vulnerability analysis" title={<>who could be<br />overlooked?</>}>
        Conventional allocation tends to favour places where delivery is easiest or populations are largest. This page shows where exposure, poverty, weak health
        systems, rurality and slow progress overlap — using transparent thresholds, not a hidden score — and which countries each strategy would pass over.
      </PageHeader>

      {slope.data && <div className="-mx-5 sm:-mx-10"><OverlookedSlope cmp={slope.data} /></div>}

      <Section id="map" kicker="A · Vulnerability mapping" title="one dimension at a time">
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Dimension">
          {(vul.data?.dimensions ?? []).map((d) => (
            <button key={d.id} type="button" aria-pressed={dim === d.id} onClick={() => setDim(d.id)} className="aa-btn px-3 py-1.5 text-[13px]">{d.label}</button>
          ))}
        </div>
        <div className="relative h-[55vh] min-h-[380px]">
          <WorldMap className="absolute inset-0" colors={dimColors} selected={explainIso} onSelect={(iso) => { setExplainIso(iso); setFocus(iso); }}
            ariaLabel={`Map of ${dimLayer.data?.meta.label ?? dim}, ${year}`} initialView={{ center: [25, 5], zoom: 1.9 }} />
        </div>
        {dimLayer.data && <div className="mt-4"><Legend breaks={dimLayer.data.breaks} ramp={dimLayer.data.meta.higher_is === "better" ? COOL_RAMP : EMBER_RAMP} format={(v) => valueWithUnit(v, dimLayer.data!.meta.unit)} title={dimLayer.data.meta.label} unit={dimLayer.data.meta.unit} evidence={<EvidenceTag e={dimLayer.data.meta.evidence} />} note={`${dimLayer.data.available} of ${dimLayer.data.total} geographies have data. Click a country to explain its ranking below.`} /></div>}
      </Section>

      <Section id="overlap" kicker="B · Overlapping disadvantage" title="where the dimensions intersect">
        {vul.loading && !vul.data && <Loading />}
        {vul.error && <ErrorState error={vul.error} />}
        {vul.data && (
          <div className="grid gap-12 lg:grid-cols-[1fr_1.25fr]">
            <div>
              <p className="mb-4 text-sm text-ink-2">Thresholds (illustrative, adjustable). Each country is flagged yes / no / unknown per dimension.</p>
              <ul className="space-y-4">
                {vul.data.dimensions.map((d) => {
                  const val = th[d.id] ?? d.threshold;
                  const max = d.unit === "per 1,000" ? 150 : 100;
                  return (
                    <li key={d.id}>
                      <label htmlFor={`th-${d.id}`} className="flex items-baseline justify-between text-[13px] text-ink-2">
                        <span>{d.label} <span className="text-ink-3">{d.op === ">=" ? "≥" : "<"}</span> <span className="tnum text-ink">{val}{d.unit === "%" ? "%" : ` ${d.unit}`}</span></span>
                        <span className="tnum text-ink-3">{d.yes} yes · {d.unknown} unknown</span>
                      </label>
                      <input id={`th-${d.id}`} type="range" className="aa-range" min={0} max={max} step={1} value={val} onChange={(e) => setTh({ ...th, [d.id]: Number(e.target.value) })} />
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="aa-btn mt-3 px-3 py-1.5 text-[13px]" onClick={() => setTh({})}>Reset to defaults</button>
              <Caveat className="mt-5">{vul.data.note}</Caveat>
              <div className="mt-8">
                <p className="mb-3 text-sm text-ink-2">Countries by number of overlapping disadvantages</p>
                <div className="flex items-end gap-1.5" role="img" aria-label="Distribution of countries by number of overlapping disadvantages">
                  {Object.entries(vul.data.distribution).map(([n, c]) => {
                    const mx = Math.max(...Object.values(vul.data!.distribution));
                    return (
                      <div key={n} className="flex flex-1 flex-col items-center gap-1">
                        <span className="tnum text-[11px] text-ink-2">{c}</span>
                        <span className="w-full rounded-t-[4px]" style={{ height: `${(c / mx) * 90 + 2}px`, background: Number(n) >= 3 ? "var(--ember)" : "var(--ember-lo)" }} />
                        <span className="tnum text-[11px] text-ink-3">{n}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div>
              <p className="mb-3 text-sm text-ink-2">Pairwise intersections · countries meeting both</p>
              <div className="overflow-x-auto">
                <table className="text-[12px]">
                  <caption className="sr-only">Number of countries meeting both thresholds for each pair of dimensions</caption>
                  <thead><tr><th />{vul.data.dimensions.slice(1).map((d) => <th key={d.id} scope="col" className="px-1 pb-2 align-bottom font-normal text-ink-3"><span className="block max-w-[5.5rem] leading-tight">{d.label}</span></th>)}</tr></thead>
                  <tbody>
                    {vul.data.dimensions.slice(0, -1).map((r, i) => (
                      <tr key={r.id}>
                        <th scope="row" className="pr-3 text-right font-normal text-ink-3">{r.label}</th>
                        {vul.data!.dimensions.slice(1).map((c, j) => {
                          if (j < i) return <td key={c.id} />;
                          const pr = vul.data!.pairs.find((x) => x.a === r.id && x.b === c.id);
                          if (!pr) return <td key={c.id} />;
                          const mx = Math.max(...vul.data!.pairs.map((x) => x.count), 1);
                          return (
                            <td key={c.id} className="p-0.5">
                              <span title={`${pr.count} countries: ${pr.countries.join(", ")}${pr.unknown ? ` · ${pr.unknown} unknown` : ""}`}
                                className="tnum flex h-12 w-[5.5rem] flex-col items-center justify-center" style={{ background: `rgba(242,154,69,${0.06 + (pr.count / mx) * 0.55})` }}>
                                <span className="text-sm text-ink">{pr.count}</span>
                                <span className="text-[10px] text-ink-2">{people(pr.people_without, { short: true })}</span>
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-ink-3">Cell: countries meeting both thresholds, and their people without clean cooking. Hover for names and unknowns.</p>
              <div className="mt-8 max-h-[460px] overflow-y-auto scrollbar-thin">
                <table className="w-full text-[12.5px]">
                  <caption className="mb-2 text-left text-sm text-ink-2">Countries with the most overlapping disadvantages</caption>
                  <thead className="sticky top-0 bg-bg text-ink-3"><tr><th className="py-1 text-left font-normal">Country</th>{vul.data.dimensions.map((d) => <th key={d.id} className="px-1 py-1 font-normal" title={d.label}><span className="sr-only">{d.label}</span><span aria-hidden="true">{d.label.split(" ").slice(-1)[0].slice(0, 5)}</span></th>)}<th className="py-1 text-right font-normal">n</th></tr></thead>
                  <tbody>
                    {vul.data.countries.slice(0, 30).map((c) => (
                      <tr key={c.iso3} className="rule">
                        <td className="py-1.5"><button className="text-left text-ink-2 hover:text-ink" onClick={() => { setExplainIso(c.iso3); setFocus(c.iso3); document.getElementById("explain")?.scrollIntoView({ behavior: "smooth" }); }}>{c.name}</button></td>
                        {vul.data!.dimensions.map((d) => <td key={d.id} className="px-1 text-center"><Flag v={c.flags[d.id]} /></td>)}
                        <td className="tnum py-1.5 text-right text-ink">{c.count}{c.unknown > 0 && <span className="text-ink-3"> +{c.unknown}?</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Section>

      <Section id="overlooked" kicker="C · Overlooked countries" title="high equity priority, passed over by convention"
        aside={<label className="flex items-center gap-3 text-[13px] text-ink-2">Top <input aria-label="Number of countries selected per strategy" type="number" min={5} max={40} value={k} onChange={(e) => setK(Math.max(5, Math.min(40, Number(e.target.value) || 15)))} className="aa-input tnum w-14 text-center" /> per strategy</label>}>
        {cmp.loading && !cmp.data && <Loading />}
        {cmp.error && <ErrorState error={cmp.error} />}
        {cmp.data && (
          <>
            <p className="mb-8 max-w-3xl text-ink-2">In the equity-first top {k}, but in neither the feasibility-first nor the population-first top {k}: <span className="text-ink">{cmp.data.overlooked.length} countries</span>, holding {people(cmp.data.overlooked.reduce((s, o) => s + (o.people_without ?? 0), 0))} people without clean cooking.</p>
            <ol className="divide-y divide-[var(--hair-2)]">
              {cmp.data.overlooked.map((o) => (
                <li key={o.iso3} className="grid gap-4 py-6 md:grid-cols-[14rem_1fr_17rem]">
                  <div>
                    <Link href={`/country/${o.iso3}`} className="font-display text-xl font-light hover:text-ember-hi">{o.name}</Link>
                    <p className="tnum mt-1 text-[13px] text-ink-3">{pct(o.deficit_total)} without · {people(o.people_without, { short: true })}</p>
                  </div>
                  <p className="text-[14px] leading-relaxed text-ink-2">{o.explanation.text}</p>
                  <ul className="grid grid-cols-5 gap-1 text-center text-[11px]" aria-label={`Ranks of ${o.name} under each strategy`}>
                    {STRATEGY_ORDER.map((sid) => (
                      <li key={sid}><span className="block text-ink-3" title={STRATEGY_LABEL[sid]}>{STRATEGY_LABEL[sid].split("-")[0].slice(0, 5)}</span><span className="tnum font-display mt-1 block text-lg" style={{ color: STRATEGY_COLOR[sid] }}>{o.ranks[sid] ?? "—"}</span></li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
            <button className="aa-btn mt-6 text-[13px]" onClick={() => downloadCsv(`airaware_overlooked_${year}.csv`, cmp.data!.overlooked.map((o) => ({ iso3: o.iso3, name: o.name, deficit_pct: o.deficit_total, people_without: o.people_without, ...Object.fromEntries(STRATEGY_ORDER.map((s) => [`rank_${s}`, o.ranks[s]])), explanation: o.explanation.text })))}>Export overlooked list (CSV)</button>
          </>
        )}
      </Section>

      <Section id="compare" kicker="D · Equity comparison" title="who gains and loses priority">
        <div className="mb-6 flex flex-wrap items-center gap-4 text-[13px] text-ink-2">
          <label className="flex items-center gap-2">From <select className="aa-select" value={a} onChange={(e) => setA(e.target.value as StrategyId)}>{STRATEGY_ORDER.map((s) => <option key={s} value={s}>{STRATEGY_LABEL[s]}</option>)}</select></label>
          <label className="flex items-center gap-2">to <select className="aa-select" value={b} onChange={(e) => setB(e.target.value as StrategyId)}>{STRATEGY_ORDER.map((s) => <option key={s} value={s}>{STRATEGY_LABEL[s]}</option>)}</select></label>
          {cmp.data && <span className="text-ink-3">{cmp.data.overlap[a][b]} of {k} countries shared</span>}
        </div>
        {cmp.data && (
          <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
            <Slope rows={slopeRows} k={k} aLabel={STRATEGY_LABEL[a]} bLabel={STRATEGY_LABEL[b]} aColor={STRATEGY_COLOR[a]} bColor={STRATEGY_COLOR[b]} ariaLabel={`Ranks under ${STRATEGY_LABEL[a]} versus ${STRATEGY_LABEL[b]}`} />
            <div className="space-y-8">
              <div>
                <p className="text-sm text-ink">Gain priority under {STRATEGY_LABEL[b]} <span className="text-ink-3">({gains.length})</span></p>
                <ul className="mt-2 space-y-1 text-[13px]">{gains.map((g) => <li key={g.iso3} className="flex justify-between text-ink-2"><Link href={`/country/${g.iso3}`} className="hover:text-ink">{g.name}</Link><span className="tnum text-ink-3">{g.a ?? "unranked"} → <span className="text-ink">{g.b}</span></span></li>)}</ul>
              </div>
              <div>
                <p className="text-sm text-ink">Lose priority <span className="text-ink-3">({losses.length})</span></p>
                <ul className="mt-2 space-y-1 text-[13px]">{losses.map((g) => <li key={g.iso3} className="flex justify-between text-ink-2"><Link href={`/country/${g.iso3}`} className="hover:text-ink">{g.name}</Link><span className="tnum text-ink-3"><span className="text-ink">{g.a}</span> → {g.b ?? "unranked"}</span></li>)}</ul>
              </div>
              <Caveat>“Unranked” means the country is not eligible or lacks the data that strategy needs (e.g. no population estimate), never that it has no need.</Caveat>
            </div>
          </div>
        )}
      </Section>

      <Section id="explain" kicker="E · Explainability" title="why a country ranks where it does">
        <div className="mb-6 max-w-md"><CountrySearch size="sm" onPick={(c) => { setExplainIso(c.iso3); setFocus(c.iso3); }} label="Explain a country" placeholder="Explain a country…" /></div>
        {!explainIso && <p className="text-ink-3">Pick a country above, or click one on the map or in the table.</p>}
        {explainIso && prio.data && !pick && <p className="text-ink-3">No data for this country.</p>}
        {pick && (
          <div className="grid gap-12 lg:grid-cols-[1fr_1fr]">
            <div>
              <h3 className="font-display text-3xl font-light">{pick.name}</h3>
              <p className="mt-2 text-[13px] text-ink-3">Equity-first · {pick.eligible ? `rank ${pick.rank} of ${prio.data!.eligible}` : pick.reason}</p>
              {pick.explanation ? <p className="mt-4 leading-relaxed text-ink-2">{pick.explanation.text}</p> : <ExplainFallback iso={pick.iso3} cfg={cfg} />}
              <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3 text-[13px]">
                {Object.entries(pick.pillars).map(([pid, v]) => (
                  <div key={pid} className="rule-b pb-2"><dt className="text-ink-3">{PILLAR_LABEL[pid as keyof typeof PILLAR_LABEL]}</dt><dd className="tnum text-ink">{score(v)}{isNum(pick.coverage[pid as keyof typeof pick.coverage]) && pick.coverage[pid as keyof typeof pick.coverage]! < 1 && <span className="text-ink-3"> · partial data</span>}</dd></div>
                ))}
              </dl>
              {isNum(pick.score_low) && pick.score_low !== pick.score_high && <Caveat className="mt-4">Missing data: the score could lie anywhere in {score(pick.score_low)}–{score(pick.score_high)} depending on the missing pillars.</Caveat>}
            </div>
            <div>
              <p className="text-sm text-ink">How sensitive is this rank?</p>
              {sens.loading && !sens.data && <Loading label="Running 400 weight perturbations…" />}
              {sensW && (
                <div className="mt-4">
                  <p className="text-[13px] text-ink-2">Weight perturbation ({sens.data!.weights.samples} Dirichlet draws, seed {sens.data!.weights.seed})</p>
                  <RankRange best={sensW.p05} mid={sensW.p50} worst={sensW.p95} n={prio.data!.eligible} />
                  <p className="text-[13px] text-ink-3">90% of draws: rank {sensW.p05}–{sensW.p95}. Stays in the top {sens.data!.weights.top_k} in {Math.round(sensW.p_top_k * 100)}% of draws.</p>
                </div>
              )}
              {sensD && (
                <div className="mt-6">
                  <p className="text-[13px] text-ink-2">WHO data uncertainty (deficit at interval bounds)</p>
                  <RankRange best={sensD.best} mid={sensD.rank} worst={sensD.worst} n={prio.data!.eligible} />
                  <p className="text-[13px] text-ink-3">Rank {sensD.rank_at_low_deficit ?? "—"} at the low bound, {sensD.rank_at_high_deficit ?? "—"} at the high bound.</p>
                </div>
              )}
              {oat.length > 0 && (
                <div className="mt-6">
                  <p className="mb-2 text-[13px] text-ink-2">One weight at a time (×0.5 / ×1.5)</p>
                  <ul className="space-y-1.5 text-[13px]">
                    {Array.from(new Set(oat.map((o) => o.pillar))).map((pid) => {
                      const lo = oat.find((o) => o.pillar === pid && o.factor === 0.5)!, hi = oat.find((o) => o.pillar === pid && o.factor === 1.5)!;
                      return <li key={pid} className="flex justify-between text-ink-2"><span>{PILLAR_LABEL[pid]}</span><span className="tnum">halved → <span className="text-ink">{lo?.new_rank}</span> · +50% → <span className="text-ink">{hi?.new_rank}</span> <span className="text-ink-3">(now {lo?.rank})</span></span></li>;
                    })}
                  </ul>
                </div>
              )}
              {sens.data && !sensW && pick.eligible && <p className="mt-4 text-[13px] text-ink-3">Not in the analysed set for sensitivity.</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`/country/${pick.iso3}`} className="aa-btn text-[13px]">Regional profile →</Link>
                <Link href={`/allocate?focus=${pick.iso3}`} className="aa-btn text-[13px]">Allocation engine →</Link>
              </div>
            </div>
          </div>
        )}
      </Section>

      <div className="-mx-5 sm:-mx-10"><PovertyScatter /></div>
    </div>
  );
}

function RankRange({ best, mid, worst, n }: { best: number; mid: number; worst: number; n: number }) {
  const x = (r: number) => `${((r - 1) / Math.max(1, n - 1)) * 100}%`;
  return (
    <div className="relative my-3 h-5" role="img" aria-label={`Rank range ${best} to ${worst}, central ${mid}, of ${n}`}>
      <span className="absolute inset-x-0 top-1/2 h-px bg-hair" />
      <span className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-ember/40" style={{ left: x(best), width: `calc(${x(worst)} - ${x(best)} + 2px)` }} />
      <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ember ring-2 ring-[var(--bg)]" style={{ left: x(mid) }} />
      <span className="absolute -bottom-3 left-0 text-[10px] text-ink-3">1</span><span className="absolute -bottom-3 right-0 text-[10px] text-ink-3">{n}</span>
    </div>
  );
}

function ExplainFallback({ iso, cfg }: { iso: string; cfg: ConfigIn }) {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/explain/${iso}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) })
      .then((r) => r.json()).then((j) => setT(j.text ?? null), () => setT(null));
  }, [iso, cfg]);
  return <p className="mt-4 leading-relaxed text-ink-2">{t ?? "…"}</p>;
}

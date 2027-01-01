"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { BarList, IntervalTrack, SegmentBar } from "@/components/charts/Bars";
import LineChart from "@/components/charts/LineChart";
import { BigNumber, Caveat, ErrorState, EvidenceTag, Loading, Section, Toggle } from "@/components/ui";
import { api } from "@/lib/api";
import { interval, isNum, num, people, peopleParts, pct, score, valueWithUnit } from "@/lib/format";
import { FUEL_COLOR, FUEL_SHORT, PILLAR_LABEL, PILLAR_ORDER, STRATEGY_COLOR, STRATEGY_LABEL, STRATEGY_ORDER } from "@/lib/palette";
import { useAppState } from "@/lib/state";
import type { Profile, StrategyId } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

export default function CountryView({ params }: { params: Promise<{ iso3: string }> }) {
  const { iso3: raw } = use(params);
  const iso3 = raw.toUpperCase();
  const { year, setYear, setFocus } = useAppState();
  const prof = useAsync<Profile>(() => api.country(iso3, year), [iso3, year]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setFocus(iso3), [iso3]);
  const name = prof.data?.name;
  useEffect(() => { if (name) document.title = `${name} — AirAware`; }, [name]);
  if (prof.loading && !prof.data) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading label="Building the regional profile…" /></div>;
  if (prof.error) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><ErrorState error={prof.error.startsWith("no country") ? `No country with code ${iso3}.` : prof.error} /><Link href="/country" className="aa-btn mt-4">Choose another country</Link></div>;
  const p = prof.data!;
  return <ProfileBody p={p} year={year} setYear={setYear} />;
}

function ProfileBody({ p, year, setYear }: { p: Profile; year: number; setYear: (y: number) => void }) {
  const v = p.values;
  const [strategy, setStrategy] = useState<StrategyId>("equity");
  const [fuelArea, setFuelArea] = useState<"total" | "rural" | "urban">("total");
  const [pw, pu] = peopleParts(v.people_without.value);
  const ex = p.explanations[strategy];
  const fuels = fuelArea === "total" ? p.fuel_mix : fuelArea === "rural" ? p.fuel_mix_rural : p.fuel_mix_urban;
  const peers = useMemo(() => {
    const base = p.neighbors.length >= 3 ? p.neighbors : p.region_peers.slice(0, 12);
    const all = base.some((x) => x.iso3 === p.iso3) ? base : [...base, { iso3: p.iso3, name: p.name, deficit_total: v.deficit_total.value, deficit_total__low: v.deficit_total.low, deficit_total__high: v.deficit_total.high, people_without: v.people_without.value, vulnerability: p.pillars.vulnerability.value, equity_rank: p.ranks.equity }];
    return all.filter((x) => isNum(x.deficit_total)).sort((a, b) => (b.deficit_total ?? 0) - (a.deficit_total ?? 0));
  }, [p, v]);
  const peerLabel = p.neighbors.length >= 3 ? "land neighbours" : `${p.identification.who_region ?? "regional"} peers`;
  const fuelYear = p.fuel_mix.find((f) => isNum(f.year))?.year;

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <header className="pt-24 pb-12 sm:pt-28">
        <p className="kicker">Regional intelligence · {[p.identification.who_region, p.identification.income_level].filter(Boolean).join(" · ")}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <h1 className="font-display text-5xl font-light leading-[0.95] sm:text-7xl lg:text-8xl">{p.name}</h1>
          <label className="flex items-center gap-3 text-sm text-ink-2">Year
            <select className="aa-select tnum" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: 25 }, (_, i) => 2024 - i).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 text-[14px] text-ink-2">Clean-cooking profile: exposure, vulnerability, data gaps and priority under five allocation strategies.</p>
        <p className="mt-1 text-[13px] text-ink-3">Resolution: {p.identification.resolution} · ISO {p.iso3}{p.identification.wb_region ? ` · World Bank region: ${p.identification.wb_region}` : ""}</p>
        <div className="mt-8 max-w-3xl space-y-2 text-lg leading-relaxed text-ink-2">
          {p.summary.map((s, i) => <p key={i}>{s}</p>)}
        </div>
        <div className="mt-3 flex items-center gap-3"><EvidenceTag e="derived" /><span className="text-[12px] text-ink-3">Generated from the data below; every sentence is conditional on the values shown.</span></div>
      </header>

      <section aria-label="Headline indicators" className="rule grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <BigNumber value={pct(v.deficit_total.value)} label="without clean cooking" sub={interval(v.deficit_total.low, v.deficit_total.high) ? `WHO uncertainty interval ${interval(v.deficit_total.low, v.deficit_total.high)}` : "no interval published"} evidence="derived" />
          <div className="mt-4"><IntervalTrack value={v.deficit_total.value} low={v.deficit_total.low} high={v.deficit_total.high} label="Clean-cooking deficit" /></div>
        </div>
        <BigNumber value={pw} unit={pu} label="people without clean cooking" sub={isNum(v.people_without.low) ? `range ${people(v.people_without.low, { short: true })}–${people(v.people_without.high, { short: true })}` : undefined} evidence="derived" />
        <div>
          <p className="font-display tnum text-5xl font-light leading-none">{pct(v.clean_share_rural.value)}<span className="mx-2 text-2xl text-ink-3">/</span>{pct(v.clean_share_urban.value)}</p>
          <p className="mt-3 text-sm text-ink-2">rural / urban clean-cooking access</p>
          <p className="mt-1 text-[13px] text-ink-3">gap {isNum(v.urban_rural_gap.value) ? `${Math.round(v.urban_rural_gap.value)} points` : "—"}</p>
          <EvidenceTag e="modeled" className="mt-2" />
        </div>
        <BigNumber value={isNum(v.gap_closed_10y.value) ? `${Math.round(v.gap_closed_10y.value)}%` : "—"} label={`of the ${year - 10} deficit closed by ${year}`} sub={isNum(v.gap_closed_10y.value) ? "pace of progress (WHO modeled series)" : "undefined: earlier deficit below 5% or no data"} evidence="derived" />
      </section>

      <Section id="trends" kicker="Temporal trends" title="clean-cooking access since 2000">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <LineChart ariaLabel={`Clean cooking access in ${p.name}, total, urban and rural`} yMin={0} yMax={100} yFormat={(x) => `${Math.round(x)}%`}
              series={[
                { id: "u", label: "urban", color: "#4a96e0", points: p.trends.clean_urban },
                { id: "t", label: "total", color: "#f0e8de", points: p.trends.clean_total },
                { id: "r", label: "rural", color: "#d9722a", points: p.trends.clean_rural },
              ]} />
            <Caveat className="mt-2">Shaded bands are WHO&rsquo;s published uncertainty intervals. Annual values are model outputs; they interpolate between household surveys.</Caveat>
          </div>
          <div>
            <p className="mb-3 text-sm text-ink-2">People without clean cooking</p>
            <LineChart ariaLabel={`People without clean cooking in ${p.name}`} height={220} yMin={0} yFormat={(x) => people(x, { short: true })}
              series={[{ id: "pw", label: "people", color: "var(--ember)", points: p.trends.people_without }]} />
            <p className="mt-2 text-[12px] text-ink-3">Deficit share × UN population estimate. <EvidenceTag e="derived" /></p>
          </div>
        </div>
      </Section>

      <Section id="fuels" kicker="Reliance on polluting fuels" title="what households cook with" aside={<Toggle label="Area" value={fuelArea} onChange={setFuelArea} options={[{ id: "total", label: "Total" }, { id: "rural", label: "Rural" }, { id: "urban", label: "Urban" }]} />}>
        <div className="max-w-4xl">
          <SegmentBar ariaLabel={`Primary cooking fuel mix in ${p.name}, ${fuelArea}`} parts={fuels.map((f) => ({ id: f.fuel, label: FUEL_SHORT[f.fuel] ?? f.label, value: f.value, color: FUEL_COLOR[f.fuel] }))} />
          <div className="mt-3 flex flex-wrap items-center gap-3"><EvidenceTag e="modeled" /><span className="text-[12px] text-ink-3">{fuelYear ? `WHO fuel-type estimates, ${fuelYear}.` : "No fuel-type breakdown published for this country."}</span></div>
          <Caveat className="mt-3">{p.fuel_note}</Caveat>
          <p className="mt-4 text-[13px]"><Link href="/breathing" className="text-ink underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember">What these fuels emit, and what it does to the body →</Link> <span className="text-ink-3">(descriptive; not part of any score)</span></p>
        </div>
      </Section>

      <Section id="vulnerability" kicker="Population, socioeconomic & health context" title="vulnerability">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
          <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {["poverty_300", "u5_mortality", "uhc_index", "pop_0_14_pct", "rural_pct", "electricity_access", "electricity_access_rural", "gdp_pc_ppp", "population", "hap_death_rate"].map((k) => {
              const r = v[k];
              return (
                <div key={k} className="rule-b py-3">
                  <dt className="text-[13px] text-ink-2">{r.label}</dt>
                  <dd className="mt-1 flex items-baseline justify-between gap-3">
                    <span className="font-display tnum text-2xl font-light">{isNum(r.value) ? valueWithUnit(r.value, r.unit) : <span className="text-base text-ink-3">no data</span>}</span>
                    <span className="text-right text-[11px] text-ink-3">{r.year ?? ""}{r.year && r.year !== year ? " (latest)" : ""}<br /><EvidenceTag e={r.evidence} /></span>
                  </dd>
                  {isNum(r.low) && isNum(r.high) && <p className="text-[11px] text-ink-3">interval {num(r.low, r.unit.startsWith("per") ? 0 : 0)}–{num(r.high)}</p>}
                  {k === "hap_death_rate" && <p className="text-[11px] text-ink-3">Context only — modeled from fuel use, so not used in priority scores.</p>}
                </div>
              );
            })}
          </dl>
          <div>
            <p className="mb-4 text-sm text-ink-2">Pillar scores (0 = least concern, 1 = most; readiness: 1 = most ready)</p>
            <ul className="space-y-4">
              {PILLAR_ORDER.map((pid) => {
                const x = p.pillars[pid];
                return (
                  <li key={pid}>
                    <div className="flex justify-between text-[13px]"><span className="text-ink-2">{PILLAR_LABEL[pid]}</span><span className="tnum text-ink">{score(x.value)}{isNum(x.coverage) && x.coverage < 1 && <span className="text-ink-3"> · {Math.round(x.coverage * 100)}% of indicators</span>}</span></div>
                    <div className="relative mt-1.5 h-1.5 bg-hair-2">{isNum(x.value) && <span className="absolute inset-y-0 left-0 rounded-r-[3px]" style={{ width: `${x.value * 100}%`, background: pid === "feasibility" ? "var(--cool)" : "var(--ember)" }} />}</div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-[12px] text-ink-3">Normalised against all countries with data in {year}. <Link href="/evidence#methodology" className="underline underline-offset-4">How pillars are built</Link>.</p>
          </div>
        </div>
      </Section>

      <Section id="priority" kicker="Equity-priority assessment" title="how each strategy sees it">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div>
            <ul className="space-y-3" aria-label="Rank under each strategy">
              {STRATEGY_ORDER.map((sid) => {
                const r = p.ranks[sid], n = p.eligible_count[sid];
                return (
                  <li key={sid}>
                    <button type="button" onClick={() => setStrategy(sid)} aria-pressed={strategy === sid} className={`grid w-full grid-cols-[9rem_1fr_4.5rem] items-center gap-3 text-left ${strategy === sid ? "text-ink" : "text-ink-2"}`}>
                      <span className="flex items-center gap-2 text-[13px]"><span className="h-2 w-2 rounded-full" style={{ background: STRATEGY_COLOR[sid] }} />{STRATEGY_LABEL[sid]}</span>
                      <span className="relative h-3">
                        <span className="absolute inset-x-0 top-1/2 h-px bg-hair" />
                        {isNum(r) && <span className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${((r - 1) / Math.max(1, n - 1)) * 100}%`, background: STRATEGY_COLOR[sid] }} />}
                      </span>
                      <span className="tnum text-right text-[13px]">{isNum(r) ? `${r} / ${n}` : "not ranked"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 flex justify-between pl-[9.75rem] pr-[5.25rem] text-[11px] text-ink-3"><span>top priority</span><span>lowest</span></p>
            {p.rank_uncertainty && (
              <p className="mt-6 text-[13px] text-ink-2">Equity-first rank across WHO&rsquo;s uncertainty interval: <span className="tnum text-ink">{p.rank_uncertainty.best}–{p.rank_uncertainty.worst}</span> (current {p.rank_uncertainty.rank}).</p>
            )}
            <Caveat className="mt-4">Ranks are decision-support indicators under illustrative weights — not predictions of health benefit or measures of suffering.</Caveat>
          </div>
          <div>
            <p className="kicker" style={{ color: STRATEGY_COLOR[strategy] }}>{STRATEGY_LABEL[strategy]}</p>
            <p className="mt-3 text-lg leading-relaxed text-ink-2">{ex.text}</p>
            {ex.contributions.length > 1 && (
              <div className="mt-6">
                <p className="mb-3 text-[13px] text-ink-3">Contribution to score {score(ex.score)}{isNum(ex.score_low) && ex.score_low !== ex.score_high ? ` (missing-data range ${score(ex.score_low)}–${score(ex.score_high)})` : ""}</p>
                <div className="flex h-3 w-full gap-[2px]" role="img" aria-label="Score contributions by pillar">
                  {ex.contributions.filter((c) => isNum(c.contribution) && c.contribution! > 0).map((c) => (
                    <span key={c.pillar} title={`${PILLAR_LABEL[c.pillar]}: ${score(c.contribution)}`} className="h-full first:rounded-l-[4px] last:rounded-r-[4px]" style={{ width: `${(c.contribution! / (ex.score || 1)) * 100}%`, background: { exposure: "#d9722a", reach: "#5f8fe0", vulnerability: "#c8579a", access: "#b49a3a", feasibility: "#6aa86a" }[c.pillar] }} />
                  ))}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-[12.5px] sm:grid-cols-3">
                  {ex.contributions.map((c) => (
                    <li key={c.pillar} className="flex justify-between gap-2 text-ink-2"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px]" style={{ background: { exposure: "#d9722a", reach: "#5f8fe0", vulnerability: "#c8579a", access: "#b49a3a", feasibility: "#6aa86a" }[c.pillar] }} />{PILLAR_LABEL[c.pillar]} <span className="text-ink-3">w {Math.round(c.weight * 100)}%</span></span><span className="tnum text-ink">{isNum(c.contribution) ? score(c.contribution) : "missing"}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {ex.missing_indicators.length > 0 && <p className="mt-4 text-[13px] text-ink-3">Missing indicators: {ex.missing_indicators.map((m) => m.label).join(", ")}.</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={`/equity?focus=${p.iso3}`} className="aa-btn">Compare in equity analysis →</Link>
              <Link href={`/allocate?focus=${p.iso3}`} className="aa-btn">Simulate an allocation →</Link>
              <Link href={`/atlas?focus=${p.iso3}`} className="aa-btn">View on the atlas</Link>
            </div>
          </div>
        </div>
      </Section>

      <Section id="peers" kicker="Geographic comparison" title={`against ${peerLabel}`}>
        <BarList ariaLabel={`Clean-cooking deficit of ${p.name} and its ${peerLabel}`}
          rows={peers.map((x) => ({ id: x.iso3, label: x.name, value: x.deficit_total, low: x.deficit_total__low, high: x.deficit_total__high, display: pct(x.deficit_total), sub: isNum(x.people_without) ? people(x.people_without, { short: true }) : undefined, href: x.iso3 === p.iso3 ? undefined : `/country/${x.iso3}`, highlight: x.iso3 === p.iso3, color: x.iso3 === p.iso3 ? "var(--ember-hi)" : "var(--ember-lo)" }))} max={100} />
        <p className="mt-3 text-[12px] text-ink-3">Clean-cooking deficit, {year}, with WHO uncertainty intervals. {p.identification.neighbors.length ? `Land neighbours from boundary geometry: ${p.identification.neighbors.map((n) => n.name).join(", ")}.` : "No land neighbours (island or enclave); WHO region peers shown."}</p>
      </Section>

      <Section id="limitations" kicker="Data coverage & reliability" title="limitations">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <caption className="sr-only">Indicators used for {p.name}, with availability and observation year</caption>
              <thead className="text-left text-ink-3"><tr><th className="py-2 font-normal">Indicator</th><th className="py-2 font-normal">Year used</th><th className="py-2 font-normal">Class</th><th className="py-2 font-normal">Interval</th><th className="py-2 font-normal">Source</th></tr></thead>
              <tbody>
                {p.quality.map((q) => (
                  <tr key={q.indicator} className="rule">
                    <td className={`py-2 ${q.available ? "text-ink-2" : "text-ink-3 line-through decoration-hair"}`}>{q.label}</td>
                    <td className="tnum py-2 text-ink">{q.available ? <>{q.year}{q.stale && <span className="text-ember"> ·  older</span>}</> : <span className="text-severe">missing</span>}</td>
                    <td className="py-2"><EvidenceTag e={q.evidence} /></td>
                    <td className="py-2 text-ink-3">{q.interval ? "WHO uncertainty interval" : "none published"}</td>
                    <td className="py-2 text-ink-3">{q.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3">
            <Caveat>Geographic resolution is national. WHO and WDI series here do not describe variation between regions, districts or households within {p.name}.</Caveat>
            <Caveat>Sample sizes are not published with these modeled series; WHO&rsquo;s intervals are the available measure of uncertainty. Poverty headcounts come from a single household survey year.</Caveat>
            <Caveat>Fuel-type shares and clean-fuel shares are separate WHO model vintages and may not reconcile exactly.</Caveat>
            {p.missing.length > 0 && <Caveat>Missing for this year: {p.missing.join("; ")}. Missing values are never treated as zero.</Caveat>}
            <Link href="/evidence" className="inline-block text-[13px] text-ember-hi underline underline-offset-4">Full dataset registry →</Link>
          </div>
        </div>
      </Section>
    </div>
  );
}

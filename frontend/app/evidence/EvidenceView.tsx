"use client";

import { Caveat, ErrorState, EvidenceTag, Loading, PageHeader, Section } from "@/components/ui";
import { api } from "@/lib/api";
import { isNum } from "@/lib/format";
import { PILLAR_LABEL, PILLAR_ORDER, STRATEGY_COLOR, STRATEGY_LABEL, STRATEGY_ORDER } from "@/lib/palette";
import type { Evidence, PillarId, StrategyId } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const CLASSES: { e: Evidence; title: string; body: string; example: string }[] = [
  { e: "observed", title: "Observed", body: "Values reported by a source from a census, survey or registry, used as published.", example: "UN population; World Bank poverty headcount from a household survey year." },
  { e: "modeled", title: "Modeled", body: "Estimates produced by the source’s statistical model, usually interpolating between surveys, with published uncertainty where available.", example: "WHO clean-fuel shares and their 95% intervals; fuel-type mix." },
  { e: "derived", title: "Derived", body: "Computed by AirAware from the above with a stated formula; inherits the inputs’ uncertainty.", example: "Deficit = 100 − clean share; people without = deficit × population; pillar indices." },
  { e: "hypothetical", title: "Hypothetical", body: "Outputs of user-chosen assumptions — weights, budgets, rules. They describe consequences of a choice, not the world.", example: "Allocation of resource units; scenario metrics; people-per-unit reach." },
];

const LANDSCAPE: { name: string; who: string; what: string; differs: string }[] = [
  { name: "OnStove", who: "KTH Division of Energy Systems (open source, Python)", what: "Geospatial cost–benefit model of cooking-fuel transitions at fine spatial resolution; estimates net benefits (health, time, emissions, cost) per stove option and identifies the locally optimal technology.", differs: "OnStove answers ‘which stove where, at what net benefit’ with detailed cost and health parameters. AirAware has no cost model and works at country level; it focuses on transparent prioritisation and on who conventional rules overlook." },
  { name: "Energy Access Explorer", who: "World Resources Institute (open platform)", what: "Interactive geospatial platform combining supply and demand layers for energy planning in selected countries, with demand and supply indices.", differs: "Country deployments with subnational layers; AirAware is global and national, cooking-specific, and exposes strategy trade-offs and missing-data effects explicitly." },
  { name: "WHO Household Energy Database & GHO", who: "World Health Organization", what: "The canonical modeled estimates of primary cooking fuel by country, urban/rural, and associated burden.", differs: "AirAware’s main data source; AirAware adds normalisation, prioritisation, allocation and comparison on top, and never alters WHO estimates." },
  { name: "Tracking SDG7 / ESMAP MTF", who: "IEA, IRENA, UNSD, World Bank, WHO; ESMAP", what: "Annual SDG7 progress reporting; Multi-Tier Framework surveys measuring access quality in surveyed countries.", differs: "Monitoring and survey frameworks rather than decision-support tools; MTF microdata could later add tiered cooking access where surveyed." },
];

export default function EvidenceView() {
  const meta = useAsync(() => api.meta(), []);
  const q = useAsync(() => api.quality(), []);
  if (meta.loading && !meta.data) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading /></div>;
  if (meta.error) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><ErrorState error={meta.error} /></div>;
  const m = meta.data!;
  const corr = q.data?.missingness_diagnostic.pillar_correlation;

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <PageHeader kicker="Evidence & methodology" title={<>how every number<br />is made</>}>
        Datasets, transformations, formulas, assumptions and limitations behind AirAware — including what is not available. Data retrieved {m.retrieved_earliest.slice(0, 10)}
        {m.retrieved_latest.slice(0, 10) !== m.retrieved_earliest.slice(0, 10) ? `–${m.retrieved_latest.slice(0, 10)}` : ""}; build {m.built_at.slice(0, 16).replace("T", " ")} UTC.
      </PageHeader>

      <nav aria-label="On this page" className="rule flex flex-wrap gap-x-6 gap-y-2 py-4 text-[13px] text-ink-2">
        {[["classes", "Evidence classes"], ["datasets", "Datasets"], ["methodology", "Methodology"], ["quality", "Coverage & quality"], ["missingness", "Missing-data diagnostic"], ["unavailable", "Not available"], ["landscape", "Related tools"], ["validation", "Validation status"]].map(([id, l]) => <a key={id} href={`#${id}`} className="hover:text-ink">{l}</a>)}
      </nav>

      <Section id="classes" kicker="Every number is labelled" title="four evidence classes">
        <dl className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {CLASSES.map((c) => (
            <div key={c.e}>
              <dt><EvidenceTag e={c.e} /><span className="font-display mt-2 block text-2xl font-light">{c.title.toLowerCase()}</span></dt>
              <dd className="mt-2 text-[14px] leading-relaxed text-ink-2">{c.body}<span className="mt-2 block text-[12.5px] text-ink-3">e.g. {c.example}</span></dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="datasets" kicker="Dataset registry" title="sources">
        <div className="divide-y divide-[var(--hair-2)]">
          {m.sources.map((s) => (
            <article key={s.id} className="grid gap-6 py-8 lg:grid-cols-[18rem_1fr]">
              <div>
                <h3 className="font-display text-xl font-light">{s.name}</h3>
                <p className="mt-1 text-[13px] text-ink-3">{s.publisher}</p>
                <p className="mt-3 text-[12.5px] text-ink-2">{s.coverage}<br />{s.temporal}</p>
                <p className="mt-2 text-[12px] text-ink-3">Licence: {s.license}</p>
                <p className="mt-1 break-all text-[12px] text-ink-3">{s.url}</p>
              </div>
              <div className="text-[14px] leading-relaxed text-ink-2">
                <p>{s.methodology}</p>
                <ul className="mt-3 space-y-1.5">{s.limitations.map((l) => <li key={l} className="flex gap-2"><span aria-hidden="true" className="text-ember">·</span><span>{l}</span></li>)}</ul>
                <p className="mt-3 text-[12px] text-ink-3">Cite: {s.citation}</p>
              </div>
            </article>
          ))}
        </div>
        <details className="mt-6 text-[13px]">
          <summary className="cursor-pointer text-ink-2 hover:text-ink">Raw files, retrieval times and checksums ({Object.keys(m.raw_files).length})</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-[12px]">
              <thead className="text-left text-ink-3"><tr><th className="py-1 font-normal">File</th><th className="py-1 font-normal">Retrieved</th><th className="py-1 font-normal">SHA-256</th><th className="py-1 text-right font-normal">Bytes</th></tr></thead>
              <tbody>{Object.entries(m.raw_files).map(([f, r]) => <tr key={f} className="rule"><td className="py-1 text-ink-2">{f}</td><td className="py-1 text-ink-3">{r.retrieved_at.slice(0, 16)}</td><td className="py-1 font-mono text-ink-3">{r.sha256.slice(0, 16)}…</td><td className="tnum py-1 text-right text-ink-3">{r.bytes.toLocaleString()}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
        <details className="mt-3 text-[13px]">
          <summary className="cursor-pointer text-ink-2 hover:text-ink">Transformations applied ({m.transformations.length}) and boundary notes</summary>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink-2">{m.transformations.map((t) => <li key={t}>{t}</li>)}</ol>
          <ul className="mt-3 space-y-1 text-ink-3">{m.boundary_notes.map((b) => <li key={b.unit}>{b.unit}: {b.rule}</li>)}</ul>
        </details>
      </Section>

      <Section id="methodology" kicker="From indicators to priorities" title="methodology">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <h3 className="text-lg text-ink">1 · Pillars</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Indicators are normalised to 0–1 (1 = more concern; for readiness, 1 = more ready) and averaged within a pillar so that correlated indicators do not count twice. Bounds are either fixed (for percentages) or the 2nd–98th percentile of all countries with data that year, clipped.</p>
            <ul className="mt-5 space-y-5">
              {m.pillars.map((p) => (
                <li key={p.id}>
                  <p className="text-ink">{p.label} <span className="text-[12px] text-ink-3">— {p.question}</span></p>
                  <p className="mt-1 text-[13px] text-ink-2">{p.rationale}</p>
                  <ul className="mt-1.5 space-y-0.5 font-mono text-[11.5px] text-ink-3">
                    {p.indicators.map((i) => <li key={i.column}>{i.direction < 0 ? "1 − " : ""}norm({i.transform ? `${i.transform}(${i.column})` : i.column}; {i.method}{isNum(i.lo) ? ` ${+i.lo.toPrecision(3)}–${+i.hi!.toPrecision(3)}` : ""})</li>)}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-8">
            <div>
              <h3 className="text-lg text-ink">2 · Strategies</h3>
              <ul className="mt-3 space-y-3">
                {m.strategies.map((s) => (
                  <li key={s.id} className="grid grid-cols-[1rem_1fr] gap-2 text-[14px]">
                    <span className="mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: STRATEGY_COLOR[s.id] }} />
                    <span><span className="text-ink">{s.label}</span> <span className="text-ink-2">— {s.summary}</span>
                      <span className="block font-mono text-[11.5px] text-ink-3">{s.rank_column ? `rank by ${s.rank_column}` : Object.entries(s.weights).map(([k, v]) => `${v}·${k}`).join(" + ")}</span></span>
                  </li>
                ))}
              </ul>
              <Caveat className="mt-3">{m.weights_note}</Caveat>
            </div>
            <div>
              <h3 className="text-lg text-ink">3 · Composite & missing data</h3>
              <p className="mt-2 font-mono text-[12px] text-ink-2">score = Σ wᵢ·pillarᵢ / Σ wᵢ  over pillars with data</p>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Missing values are never zero. Under “renormalize”, weights are rescaled over available pillars and the country is flagged incomplete with a score range (missing pillars at 0 and at 1). Under “exclude”, incomplete countries are not ranked. Eligibility requires a WHO estimate and a deficit at or above the chosen floor (default 10%).</p>
            </div>
            <div>
              <h3 className="text-lg text-ink">4 · Allocation</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">The top <em>K</em> eligible countries receive abstract units: equally, in proportion to people without clean cooking, or to need × score. With a people-per-unit assumption each country is capped at its need and the surplus redistributed (water-filling); anything left is reported as unallocated. Rules: {m.allocation_rules.join(", ")}.</p>
            </div>
            <div>
              <h3 className="text-lg text-ink">5 · Sensitivity</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Weights are perturbed with seeded Dirichlet draws centred on the chosen weights; data uncertainty re-ranks with the deficit at WHO’s interval bounds; one-at-a-time halves or raises each weight by 50%. Results are reproducible from the seed.</p>
            </div>
            <div>
              <h3 className="text-lg text-ink">6 · Alerts</h3>
              <ul className="mt-2 space-y-1.5 text-[13.5px] text-ink-2">{Object.entries(m.alert_rules).map(([k, v]) => <li key={k}><span className="font-mono text-[11.5px] text-ink-3">{k}</span> — {v}</li>)}</ul>
            </div>
          </div>
        </div>
      </Section>

      <Section id="quality" kicker="Coverage & recency" title="data quality">
        {q.loading && !q.data && <Loading />}
        {q.error && <ErrorState error={q.error} />}
        {q.data && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[12.5px]">
              <caption className="sr-only">Coverage and recency by indicator</caption>
              <thead className="text-left text-ink-3"><tr><th className="py-2 font-normal">Indicator</th><th className="py-2 font-normal">Class</th><th className="py-2 font-normal">Coverage of {q.data.geographies} geographies</th><th className="py-2 font-normal">Years</th><th className="py-2 font-normal">Median latest</th><th className="py-2 font-normal">With interval</th><th className="py-2 font-normal">Source</th></tr></thead>
              <tbody>
                {q.data.indicators.map((r) => (
                  <tr key={r.indicator} className="rule">
                    <td className="py-1.5 pr-3 text-ink-2">{r.label ?? r.indicator}</td>
                    <td className="py-1.5">{r.evidence && <EvidenceTag e={r.evidence} />}</td>
                    <td className="py-1.5 pr-3"><span className="flex items-center gap-2"><span className="relative h-1.5 w-24 bg-hair-2"><span className="absolute inset-y-0 left-0 bg-cool" style={{ width: `${r.coverage_pct}%` }} /></span><span className="tnum text-ink">{Math.round(r.coverage_pct)}%</span></span></td>
                    <td className="tnum py-1.5 text-ink-3">{r.first_year}–{r.last_year}</td>
                    <td className="tnum py-1.5 text-ink">{r.median_latest_year ?? "—"}</td>
                    <td className="tnum py-1.5 text-ink-3">{isNum(r.share_with_interval) && r.share_with_interval > 0 ? `${Math.round(r.share_with_interval * 100)}%` : "none"}</td>
                    <td className="py-1.5 text-ink-3">{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[12.5px] text-ink-3">Look-back windows used when a year has no value (years): {Object.entries(m.lookback).map(([k, v]) => `${k} ${v ?? "nearest"}`).join(" · ")}. Profiles and tooltips show the year actually used.</p>
      </Section>

      <Section id="missingness" kicker="Does missing data move rankings?" title="missing-data diagnostic">
        {q.data && (
          <div className="grid gap-12 lg:grid-cols-[1fr_1fr]">
            <div>
              <table className="w-full text-[13px]">
                <caption className="mb-3 text-left text-sm text-ink-2">Incomplete-data countries by strategy and their mean rank percentile (100 = top of the ranking, 50 = middle)</caption>
                <thead className="text-left text-ink-3"><tr><th className="py-1 font-normal">Strategy</th><th className="py-1 font-normal">Eligible</th><th className="py-1 font-normal">Incomplete</th><th className="py-1 font-normal">Mean pct · complete</th><th className="py-1 font-normal">· incomplete</th></tr></thead>
                <tbody>
                  {STRATEGY_ORDER.filter((s) => q.data!.missingness_diagnostic.by_strategy[s]).map((s) => {
                    const r = q.data!.missingness_diagnostic.by_strategy[s];
                    return (
                      <tr key={s} className="rule">
                        <td className="py-1.5"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: STRATEGY_COLOR[s as StrategyId] }} />{STRATEGY_LABEL[s as StrategyId]}</td>
                        <td className="tnum py-1.5">{r.eligible}</td><td className="tnum py-1.5">{r.incomplete}</td>
                        <td className="tnum py-1.5">{isNum(r.mean_rank_pct_complete) ? Math.round(r.mean_rank_pct_complete * 100) : "—"}</td>
                        <td className="tnum py-1.5">{isNum(r.mean_rank_pct_incomplete) ? Math.round(r.mean_rank_pct_incomplete * 100) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Caveat className="mt-4">{q.data.missingness_diagnostic.note}</Caveat>
            </div>
            {corr && (
              <div>
                <p className="mb-3 text-sm text-ink-2">Pillar correlation (Pearson, eligible countries, n = {q.data.missingness_diagnostic.correlation_universe})</p>
                <table className="text-[12px]">
                  <caption className="sr-only">Pairwise correlation between pillars</caption>
                  <thead><tr><th />{PILLAR_ORDER.map((p) => <th key={p} scope="col" className="px-1 pb-2 align-bottom font-normal text-ink-3"><span className="block w-16 leading-tight">{PILLAR_LABEL[p]}</span></th>)}</tr></thead>
                  <tbody>
                    {PILLAR_ORDER.map((r) => (
                      <tr key={r}>
                        <th scope="row" className="pr-3 text-right font-normal text-ink-3">{PILLAR_LABEL[r]}</th>
                        {PILLAR_ORDER.map((c) => {
                          const v = corr[r as PillarId]?.[c as PillarId];
                          const bg = !isNum(v) ? "transparent" : v >= 0 ? `rgba(242,154,69,${Math.abs(v) * 0.6})` : `rgba(134,201,214,${Math.abs(v) * 0.6})`;
                          return <td key={c} className="p-0.5"><span className="tnum flex h-10 w-16 items-center justify-center text-ink" style={{ background: bg }}>{isNum(v) ? v.toFixed(2) : "—"}</span></td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-[12px] text-ink-3">Amber: positive, blue: negative. Strong correlation between pillars means a strategy weighting both partly double-counts the same underlying condition; readiness is expected to correlate negatively with need.</p>
              </div>
            )}
          </div>
        )}
      </Section>

      <Section id="unavailable" kicker="Shown explicitly, never substituted" title="not available">
        <ul className="grid gap-8 md:grid-cols-2">
          {m.unavailable.map((u) => (
            <li key={u.id}><p className="text-ink">{u.label} <span className="ml-2 text-[11px] uppercase tracking-wider text-severe">unavailable</span></p><p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{u.reason}</p></li>
          ))}
          <li><p className="text-ink">Subnational estimates <span className="ml-2 text-[11px] uppercase tracking-wider text-ember">not integrated</span></p><p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">DHS and MICS surveys publish cooking-fuel indicators for subnational regions in some countries. They are not yet integrated, so every map and profile is national; within-country inequality is invisible here.</p></li>
        </ul>
      </Section>

      <Section id="landscape" kicker="Related tools" title="where airaware fits">
        <ul className="divide-y divide-[var(--hair-2)]">
          {LANDSCAPE.map((t) => (
            <li key={t.name} className="grid gap-4 py-6 md:grid-cols-[14rem_1fr_1fr]">
              <div><p className="font-display text-lg font-light">{t.name}</p><p className="text-[12px] text-ink-3">{t.who}</p></div>
              <p className="text-[13.5px] leading-relaxed text-ink-2">{t.what}</p>
              <p className="text-[13.5px] leading-relaxed text-ink-2"><span className="text-ink-3">How AirAware differs: </span>{t.differs}</p>
            </li>
          ))}
        </ul>
        <Caveat className="mt-4">Descriptions are summaries written from general knowledge of these projects and were not re-verified against their current documentation during this build. Check each project&rsquo;s own site before citing.</Caveat>
      </Section>

      <Section id="validation" kicker="What has and has not been checked" title="validation status">
        <div className="grid gap-10 md:grid-cols-2">
          <div className="space-y-3 text-[14px] leading-relaxed text-ink-2">
            <p><span className="text-ink">Software tests</span> check that the code does what it claims: normalisation bounds, weight renormalisation, contributions summing to scores, missing data never becoming zero, allocations conserving units, deterministic sensitivity runs, API contracts.</p>
            <p><span className="text-ink">Passing tests is not scientific validation.</span> No external review has assessed whether the pillar design, thresholds or weights are appropriate for any real allocation decision. The rankings have not been compared against expert prioritisations or programme outcomes.</p>
          </div>
          <div className="space-y-3">
            <Caveat>Use AirAware to explore trade-offs and question assumptions, not to make funding decisions on its own.</Caveat>
            <Caveat>Health-burden estimates (HAP death rate) are shown as context only; they are modeled largely from the same fuel-use data and would double-count exposure if scored.</Caveat>
            <Caveat>WHO clean-fuel and fuel-type series are different model vintages; AirAware uses the clean-fuel series for all scoring and the fuel-type series only descriptively.</Caveat>
          </div>
        </div>
      </Section>
    </div>
  );
}

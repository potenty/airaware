"use client";

import { Caveat, ErrorState, EvidenceTag, Loading, PageHeader, Section } from "@/components/ui";
import { api } from "@/lib/api";
import { isNum } from "@/lib/format";
import { PILLAR_LABEL, PILLAR_ORDER, STRATEGY_COLOR, STRATEGY_LABEL, STRATEGY_ORDER } from "@/lib/palette";
import type { Evidence, PillarId, StrategyId } from "@/lib/types";
import { useAsync } from "@/lib/useApi";
import { JudgementCalls, KitchenMethod, LanguageChoice, OffTrackMethod, Roadmap, Scope, VintageStrip } from "./EvidenceSections";

const CLASSES: { e: Evidence; title: string; body: string; example: string }[] = [
  { e: "observed", title: "Observed", body: "Values reported by a source from a census, survey or registry, used as published.", example: "UN population; World Bank poverty headcount from a household survey year." },
  { e: "modeled", title: "Modeled", body: "Estimates produced by the source’s statistical model, usually interpolating between surveys, with published uncertainty where available.", example: "WHO clean-fuel shares and their WHO uncertainty intervals; fuel-type mix." },
  { e: "derived", title: "Derived", body: "Computed by AirAware from the above with a stated formula; inherits the inputs’ uncertainty.", example: "Deficit = 100 − clean share; people without = deficit × population; pillar indices." },
  { e: "hypothetical", title: "Hypothetical", body: "Outputs of user-chosen assumptions — weights, budgets, rules. They describe consequences of a choice, not the world.", example: "Allocation of resource units; scenario metrics; people-per-unit reach." },
];

// Checked 2026-12-28 against each project's own pages (linked in `sources`).
// Claims that could not be confirmed on those pages were removed rather than kept.
const LANDSCAPE: { name: string; who: string; what: string; differs: string; sources: { label: string; url: string }[] }[] = [
  {
    name: "OnStove",
    who: "KTH Division of Energy Systems with partners incl. Clean Cooking Alliance and WRI · open source (MIT), Python",
    what: "Raster-based geospatial cost–benefit tool for clean cooking. In each grid cell it picks the stove with the highest net benefit: reduced illness and death, time saved and emissions, minus capital, fuel and operation and maintenance costs. Its documentation calls the results an upper bound on net benefits. Applied to sub-Saharan Africa (Khavari et al., Nature Sustainability, 2023); any study area can be configured.",
    differs: "OnStove answers ‘which stove, where, at what net benefit’ inside a study area. AirAware answers the step before: which countries to start with, across every country WHO estimates, ranked by need and by whether each country’s own trend is moving at all. The two fit together; cost data from models like OnStove is on the roadmap.",
    sources: [
      { label: "OnStove documentation", url: "https://onstove-documentation.readthedocs.io/en/latest/onstove_model.html" },
      { label: "GitHub repository", url: "https://github.com/Open-Source-Spatial-Clean-Cooking-Tool/OnStove" },
      { label: "Khavari et al. 2023, doi:10.1038/s41893-022-01039-8", url: "https://doi.org/10.1038/s41893-022-01039-8" },
    ],
  },
  {
    name: "Energy Access Explorer",
    who: "World Resources Institute with partners · open source",
    what: "Online geospatial platform that combines more than 50 datasets per geography on energy demand, supply and infrastructure, using multi-criteria analysis to support energy planning in selected countries in Africa and Asia, including county- and state-level plans. Its datasets are mostly electricity-related; clean cooking is a stated use case.",
    differs: "EAE plans within a chosen country, mostly around electricity. AirAware compares countries on cooking alone, so a funder choosing between countries sees the trade-offs between strategies, and the effect of missing data, side by side.",
    sources: [
      { label: "EAE · About", url: "https://www.energyaccessexplorer.org/about" },
      { label: "WRI initiative page", url: "https://www.wri.org/initiatives/energy-access-explorer" },
    ],
  },
  {
    name: "WHO Household Energy Database & GHO",
    who: "World Health Organization",
    what: "The Household Energy Database compiles nationally representative surveys and censuses on cooking, heating and lighting fuels (available on request). It is the input to WHO’s Global Household Energy Model (a Bayesian hierarchical model, Stoner et al.), whose country estimates of primary reliance on clean fuels, with urban/rural splits and uncertainty intervals, are published in the GHO for SDG indicator 7.1.2. The GHO also publishes deaths and DALYs attributed to household air pollution.",
    differs: "AirAware’s main data source. AirAware uses the modeled GHO estimates, not the survey database, adds normalisation, prioritisation, allocation and comparison, and never alters WHO estimates.",
    sources: [
      { label: "WHO Household Energy Database", url: "https://www.who.int/data/gho/data/themes/air-pollution/who-household-energy-db" },
      { label: "GHO indicator 7.1.2", url: "https://www.who.int/data/gho/data/themes/air-pollution/household-air-pollution" },
      { label: "Stoner et al., arXiv:1901.02791", url: "https://arxiv.org/abs/1901.02791" },
    ],
  },
  {
    name: "Tracking SDG7 / ESMAP MTF",
    who: "SDG 7 custodian agencies (IEA, IRENA, UNSD, World Bank, WHO); MTF by ESMAP, World Bank",
    what: "Tracking SDG 7: The Energy Progress Report reports progress on SDG 7 (2024 edition checked). The Multi-Tier Framework uses household surveys in a growing number of countries to measure access beyond binary measures (‘connected or not’, ‘solid versus nonsolid fuels’), including access to modern cooking services.",
    differs: "Tracking SDG7 reports progress against 2030 from the custodian agencies’ data. AirAware takes the same WHO series down to each country’s own 2000–2024 trajectory and names which countries are not on a path, with the projection method fixed in advance and its spread reported. MTF survey data, where countries were surveyed, is on the roadmap.",
    sources: [
      { label: "Tracking SDG7 2024 (WHO)", url: "https://www.who.int/publications/m/item/tracking-sdg7--the-energy-progress-report-2024" },
      { label: "ESMAP MTF · About", url: "https://mtfenergyaccess.esmap.org/about/" },
    ],
  },
];

export default function EvidenceView() {
  const meta = useAsync(() => api.meta(), []);
  const q = useAsync(() => api.quality(), []);
  const ot = useAsync(() => api.offTrack(), []);
  const langs = useAsync(() => api.languages(), []);
  const kitchen = useAsync(() => api.kitchen({ emission: 1.75, vented: false, volume: 30, aer: 15, burn: 4 }), []);
  if (meta.loading && !meta.data) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading /></div>;
  if (meta.error) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><ErrorState error={meta.error} /></div>;
  const m = meta.data!;
  const corr = q.data?.missingness_diagnostic.pillar_correlation;

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <PageHeader kicker="Evidence & methodology" title={<>how every number<br />is made</>}>
        Every source with its vintage, every judgement call with its reason, and the method behind each number on this site. Data retrieved {m.retrieved_earliest.slice(0, 10)}
        {m.retrieved_latest.slice(0, 10) !== m.retrieved_earliest.slice(0, 10) ? `–${m.retrieved_latest.slice(0, 10)}` : ""}; build {m.built_at.slice(0, 16).replace("T", " ")} UTC.
      </PageHeader>

      <nav aria-label="On this page" className="rule flex flex-wrap gap-x-6 gap-y-2 py-4 text-[13px] text-ink-2">
        {[["datasets", "Sources & vintage"], ["scope", "Scope"], ["classes", "Evidence classes"], ["uncertainty", "Uncertainty intervals"], ["off-track", "Off-track method"], ["calls", "Judgement calls"], ["methodology", "Methodology"], ["dots", "Dot map"], ["kitchen", "Kitchen simulator"], ["quality", "Coverage & quality"], ["missingness", "Missing-data diagnostic"], ["unavailable", "Not available"], ["landscape", "Related tools"], ["languages", "Languages"], ["roadmap", "Roadmap"], ["validation", "Validation status"]].map(([id, l]) => <a key={id} href={`#${id}`} className="hover:text-ink">{l}</a>)}
      </nav>

      <Section id="datasets" kicker="Every source, with its vintage" title="sources">
        <VintageStrip v={m.vintage} />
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

      <Scope />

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

      <Section id="uncertainty" kicker="What the ranges mean" title="who uncertainty intervals">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-4 text-[14px] leading-relaxed text-ink-2">
            <p>Every range on clean-cooking access is WHO&rsquo;s own published low and high value, kept unchanged. AirAware labels them <span className="text-ink">&ldquo;WHO uncertainty interval&rdquo;</span> and does not state a confidence level, because the sources for the series in use do not state one.</p>
            <ul className="space-y-3">
              <li><span className="text-ink">The model paper.</span> Stoner et al. report 95% intervals for the model&rsquo;s own output (e.g. figure captions: &ldquo;median and 95% prediction intervals&rdquo;). That paper covers 1990–2017; the WHO series AirAware uses (2000–2024) is a later release, so its intervals cannot be assumed to follow the same definition.</li>
              <li><span className="text-ink">WHO&rsquo;s API.</span> Each GHO record carries <span className="font-mono text-[12.5px]">Low</span> and <span className="font-mono text-[12.5px]">High</span> values (e.g. <span className="font-mono text-[12.5px]">&quot;83 [72-91]&quot;</span>); the indicator&rsquo;s metadata gives only its code and name, with no interval definition.</li>
              <li><span className="text-ink">WHO&rsquo;s indicator page.</span> Writes these ranges as &ldquo;[UI 70-77]&rdquo; without a level. &ldquo;Uncertainty interval&rdquo; is therefore WHO&rsquo;s own term, not a hedge introduced here.</li>
            </ul>
          </div>
          <ul className="space-y-1.5 self-end text-[12.5px]">
            {[
              ["Stoner et al., Global Household Energy Model (arXiv:1901.02791)", "https://arxiv.org/abs/1901.02791"],
              ["WHO GHO OData API · PHE_HHAIR_PROP_POP_CLEAN_FUELS", "https://ghoapi.azureedge.net/api/PHE_HHAIR_PROP_POP_CLEAN_FUELS"],
              ["WHO GHO · SDG indicator 7.1.2", "https://www.who.int/data/gho/data/themes/air-pollution/household-air-pollution"],
            ].map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" className="text-ink-3 underline decoration-[var(--hair)] underline-offset-2 hover:text-ink">{l} ↗</a></li>)}
            <li className="pt-2 text-ink-3">Checked 28 December 2026.</li>
          </ul>
        </div>
      </Section>

      <OffTrackMethod d={ot.data} />

      <Section id="dots" kicker="Every dot is real" title="how the dot map is made">
        <div className="grid gap-10 lg:grid-cols-2 text-[14px] leading-relaxed text-ink-2">
          <div className="space-y-3">
            <p><span className="text-ink">Count.</span> For each country, people without clean cooking = (100 − WHO clean-fuel share) × UN population, for the selected year. One dot is drawn per 100,000 such people, rounded to the nearest whole dot; a country with fewer than 50,000 people without access gets no dot, and its number is still shown on search. <EvidenceTag e="derived" /></p>
            <p><span className="text-ink">Colour.</span> Each country&rsquo;s dots are split by WHO&rsquo;s fuel-type estimates for its polluting fuels (wood &amp; other biomass, charcoal, coal, kerosene), rescaled to 100%. WHO publishes wood, dung and crop residue as one biomass category, so the map cannot separate them. That series is an older WHO release and disagrees with the clean-fuel series by up to 33 points, so colour is descriptive and never feeds a score. Where no fuel-type estimate exists, dots are grey (&ldquo;type not reported&rdquo;). Whole dots are apportioned between fuels by largest remainder.</p>
          </div>
          <div className="space-y-3">
            <p><span className="text-ink">Position.</span> Dots are placed uniformly at random by area inside national borders (Natural Earth 1:50m), with a fixed seed so they never move between visits. They are a visual unit, each standing for 100,000 people. <span className="text-ink">They are not at real household locations</span>, and their spread inside a country carries no information — deserts get dots as readily as cities.</p>
            <Caveat>Dots are placed within national borders because the estimates are national. Where inside a country people lack clean cooking is the question the survey microdata on the roadmap answer.</Caveat>
          </div>
        </div>
      </Section>

      <KitchenMethod d={kitchen.data ?? null} />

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

      <JudgementCalls />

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
          <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <div className="overflow-x-auto"><table className="w-full text-[13px]">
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
              </table></div>
              <Caveat className="mt-4">{q.data.missingness_diagnostic.note}</Caveat>
            </div>
            {corr && (
              <div>
                <p className="mb-3 text-sm text-ink-2">Pillar correlation (Pearson, eligible countries, n = {q.data.missingness_diagnostic.correlation_universe})</p>
                <div className="overflow-x-auto"><table className="text-[12px]">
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
                </table></div>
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
        </ul>
      </Section>

      <Section id="landscape" kicker="Related tools" title="what airaware adds">
        <div className="mb-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-3 text-[15px] leading-relaxed text-ink-2">
            <p className="text-ink">Household air pollution is a specific cause with a specific fix, and only a specific population has it.</p>
            <p>The cause is burning solid fuel and kerosene to cook. The fix is clean cooking: LPG, electricity, biogas and other clean fuels. WHO already publishes who lacks it, country by country. When the fix is known, the useful question is not who is affected but who is not on a path to getting it, and where the next stove or fuel subsidy should go.</p>
          </div>
          <ul className="space-y-2 self-end text-[14px] leading-relaxed text-ink-2">
            <li><span className="text-ink">Trajectories, not snapshots:</span> each country&rsquo;s own 25-year trend, projected by a method fixed before the results, with countries that are not moving at all named (<a href="/off-track" className="underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember">off track</a>).</li>
            <li><span className="text-ink">Every country, on cooking alone,</span> with WHO&rsquo;s uncertainty intervals carried into every ranking and sensitivity run.</li>
            <li><span className="text-ink">The choice made visible:</span> five prioritisation strategies side by side, the countries each one overlooks, and how missing data moves the result.</li>
          </ul>
        </div>
        <ul className="divide-y divide-[var(--hair-2)]">
          {LANDSCAPE.map((t) => (
            <li key={t.name} className="grid gap-4 py-6 md:grid-cols-[14rem_1fr_1fr]">
              <div><p className="font-display text-lg font-light">{t.name}</p><p className="text-[12px] text-ink-3">{t.who}</p></div>
              <p className="text-[13.5px] leading-relaxed text-ink-2">{t.what}</p>
              <div><p className="text-[13.5px] leading-relaxed text-ink-2"><span className="text-ink-3">How AirAware differs: </span>{t.differs}</p>
                <ul className="mt-3 space-y-1 text-[12px]">{t.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-ink-3 underline decoration-[var(--hair)] underline-offset-2 hover:text-ink">{s.label} ↗</a></li>)}</ul></div>
            </li>
          ))}
        </ul>
        <Caveat className="mt-4">Descriptions were checked on 28 December 2026 against each project&rsquo;s own pages, linked under each entry; points those pages did not confirm were removed. Projects change, so check the linked sources before citing.</Caveat>
      </Section>

      <LanguageChoice d={langs.data} />

      <Roadmap />

      <Section id="validation" kicker="What has and has not been checked" title="validation status">
        <div className="grid gap-10 md:grid-cols-2">
          <div className="space-y-3 text-[14px] leading-relaxed text-ink-2">
            <p><span className="text-ink">Software tests</span> check that the code does what it claims: normalisation bounds, weight renormalisation, contributions summing to scores, missing data never becoming zero, allocations conserving units, deterministic sensitivity runs, API contracts.</p>
            <p><span className="text-ink">Passing tests is not scientific validation.</span> The pillar design, thresholds and weights have not yet been reviewed externally, and the rankings have not been compared against expert prioritisations or programme outcomes. That review is on the roadmap.</p>
            <p><span className="text-ink">The kitchen simulator</span> reproduces the published results of Johnson et al. 2011 and WHO 2014 within the gaps shown in its section above. That shows the code matches its sources, not that the model predicts any real kitchen.</p>
          </div>
          <div className="space-y-3">
            <Caveat>AirAware is built to inform an allocation decision and make its trade-offs visible; the decision stays with the people accountable for it.</Caveat>
            <Caveat>Health-burden estimates (HAP death rate) are shown as context only; they are modeled largely from the same fuel-use data and would double-count exposure if scored.</Caveat>
            <Caveat>WHO clean-fuel and fuel-type series are different model vintages; AirAware uses the clean-fuel series for all scoring and the fuel-type series only descriptively.</Caveat>
          </div>
        </div>
      </Section>
    </div>
  );
}

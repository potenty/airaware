"use client";

import { EvidenceTag, Section } from "@/components/ui";
import { people } from "@/lib/format";
import type { Kitchen, Languages, OffTrack, Vintage } from "@/lib/types";

const REPO = "https://github.com/potenty/airaware/blob/main";
const lk = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={lk}>{children}</a>;
}

/** The data vintage, stated before anything else on the sources section. */
export function VintageStrip({ v }: { v?: Vintage | null }) {
  if (!v) return null;
  const pub = v.who_published ? new Date(v.who_published + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : null;
  return (
    <div className="mb-8 grid gap-6 border-y border-[var(--hair-2)] py-6 sm:grid-cols-3">
      <div><p className="kicker">Latest WHO estimate</p><p className="font-display mt-2 text-4xl font-light tnum">{v.latest_year}</p><p className="text-[13px] text-ink-3">clean-fuel series {v.first_year}–{v.latest_year}</p></div>
      <div><p className="kicker">Published by WHO</p><p className="font-display mt-2 text-4xl font-light">{pub ?? "—"}</p><p className="text-[13px] text-ink-3">{v.lag_months_after_year_end} months after {v.latest_year} ended</p></div>
      <div><p className="kicker">Why the lag</p><p className="mt-2 text-[14px] leading-relaxed text-ink-2">{v.note} WHO releases the series annually; every figure on this site is from the {v.latest_year} release unless it says otherwise.</p></div>
    </div>
  );
}

const SCOPE: { title: string; body: React.ReactNode }[] = [
  {
    title: "Country level",
    body: <>Country level is where clean-cooking policy is set: national targets, LPG and electric-cooking subsidies, and the SDG 7.1.2 reporting itself. That is why AirAware works there. Subnational resolution needs household-survey microdata (DHS, MICS) or WHO&rsquo;s <Ext href="https://www.who.int/data/gho/data/themes/air-pollution/who-household-energy-db">Household Energy Database</Ext>, which WHO shares on request rather than as open data. Both are on the roadmap below.</>,
  },
  {
    title: "Modelled estimates, with WHO's intervals kept",
    body: <>WHO publishes country estimates from its Global Household Energy Model, which fills the years between surveys. AirAware presents them as modelled estimates, never as measurements, and keeps WHO&rsquo;s uncertainty interval beside every value rather than collapsing it to a single number.</>,
  },
  {
    title: "Household air, not ambient air",
    body: <>Household and ambient air pollution are distinct categories with different causes, exposures and remedies, and WHO reports them separately (<Ext href="https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health">household</Ext>, <Ext href="https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health">ambient</Ext>). AirAware covers household air: the smoke from what is burned for cooking. For current US outdoor air quality, see <Ext href="https://www.airnow.gov/">AirNow</Ext>.</>,
  },
  {
    title: "Where the coverage is",
    body: <>The countries with large clean-cooking deficits are low- and middle-income countries. That concentration is the problem&rsquo;s definition, not a gap in the data: WHO estimates every country it can, and high-income countries sit at or near universal access.</>,
  },
  {
    title: "Counted by primary reliance",
    body: <>SDG 7.1.2 measures <span className="text-ink">primary reliance</span> on clean fuels: the main fuel a household cooks with, not exclusive use. Households that adopt LPG or electricity often keep cooking some meals on wood or charcoal, because of fuel cost, cooking needs or unreliable supply. This is stove stacking. A review of eleven clean-cooking programmes in low- and middle-income countries found stacking with traditional stoves in every case, from 28% to 100% of households, and notes that national surveys focusing on the primary stove miss it (<Ext href="https://doi.org/10.1016/j.enpol.2020.111468">Shankar et al., <em>Energy Policy</em> 2020</Ext>). In Peru&rsquo;s national LPG programme, more than 95% of surveyed households reported stacking (<Ext href="https://doi.org/10.1016/j.esd.2018.06.001">Pollard et al., <em>Energy Sustain Dev</em> 2018</Ext>). Health benefits depend on near-exclusive use, so a household counted as relying on clean fuels can still be substantially exposed. The figures here therefore understate the exposed population, by an amount no global dataset yet measures. This is a property of the best global indicator available, which AirAware uses as defined.</>,
  },
  {
    title: "Fuel as the exposure measure",
    body: <>Fuel reliance is the exposure measure that exists for every country. Household PM2.5 is measured in individual studies, not published as an open country series, so AirAware does not estimate concentrations.</>,
  },
];

export function Scope() {
  return (
    <Section id="scope" kicker="What AirAware covers, and why" title="scope">
      <dl className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        {SCOPE.map((s) => (
          <div key={s.title}>
            <dt className="text-ink">{s.title}</dt>
            <dd className="mt-2 text-[14px] leading-relaxed text-ink-2">{s.body}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

const METHOD_LABEL: Record<string, string> = { logistic: "Logistic (pre-specified)", linear: "Linear", log_deficit: "Log-linear deficit" };

export function OffTrackMethod({ d }: { d: OffTrack | null }) {
  if (!d) return null;
  const c = d.century, o = d.off_2030;
  return (
    <Section id="off-track" kicker="How the trajectories were projected" title="the off-track analysis">
      <div className="grid gap-12 lg:grid-cols-2">
        <div className="space-y-4 text-[14px] leading-relaxed text-ink-2">
          <p><span className="text-ink">Pre-specified before any result.</span> The method, threshold, exclusions and headline definitions were written down and committed (<Ext href={`${REPO}/backend/analysis/off_track/PRESPECIFICATION.md`}>PRESPECIFICATION.md</Ext>) before the script that computes them existed. The full results are in the same folder (<Ext href={`${REPO}/backend/analysis/off_track/RESULTS.md`}>RESULTS.md</Ext>). <EvidenceTag e="derived" /></p>
          <p><span className="text-ink">Data.</span> WHO&rsquo;s modelled share of each country&rsquo;s population relying mainly on clean cooking, 2000–2024, 25 points per country, all {d.countries_total} countries. The {d.already_95} countries already at 95% or above are excluded from projection and from every denominator, so they cannot pad an on-track count; {d.countries_projected} are projected.</p>
          <p><span className="text-ink">Three methods, one threshold.</span> Each country&rsquo;s own series is fitted three ways by least squares: logistic (logit-linear, ceiling 100%, chosen in advance because it is the form built for a share bounded at both ends), linear in percentage points, and log-linear in the deficit. The SDG target is universal access, 100%; a logistic curve never reaches 100, so all three methods must cross the same finite line, 95%. A flat or falling fit gives &ldquo;no projected date at current rate&rdquo;, never a large invented year.</p>
          <p><span className="text-ink">A trajectory, not a forecast.</span> Each projection holds the country&rsquo;s 2000–2024 pace constant. A country that changes course changes its answer; that is what makes the result a test of whether current effort is enough.</p>
        </div>
        <div>
          <div className="overflow-x-auto"><table className="w-full text-[13px]">
            <caption className="mb-3 text-left text-sm text-ink-2">Countries, of {d.countries_projected} projected, by method</caption>
            <thead className="text-left text-ink-3"><tr><th className="py-1 font-normal">Method</th><th className="py-1 text-right font-normal">Miss 2030</th><th className="py-1 text-right font-normal">No path by 2100</th></tr></thead>
            <tbody>
              {Object.keys(METHOD_LABEL).map((m) => (
                <tr key={m} className="rule"><td className="py-1.5 text-ink-2">{METHOD_LABEL[m]}</td><td className="tnum py-1.5 text-right text-ink">{o.by_method[m]}</td><td className="tnum py-1.5 text-right text-ink">{c.by_method[m]}</td></tr>
              ))}
              <tr className="rule"><td className="py-1.5 text-ink-3">Spread</td><td className="tnum py-1.5 text-right text-ink-3">{o.spread[0]}–{o.spread[1]}</td><td className="tnum py-1.5 text-right text-ink-3">{c.spread[0]}–{c.spread[1]}</td></tr>
            </tbody>
          </table></div>
          <ul className="mt-6 space-y-1.5 text-[13px] text-ink-2">
            <li>No path by 2100 under all three methods: <span className="tnum text-ink">{c.core_all_methods}</span> countries ({people(c.core_people_without_2024)} people)</li>
            <li>No projected date at current rate (flat or falling): <span className="tnum text-ink">{d.no_date.count}</span> countries</li>
            <li>Fitted to WHO&rsquo;s upper and lower bound paths: <span className="tnum text-ink">{c.bound_paths[0]}–{c.bound_paths[1]}</span> countries with no path by 2100; {o.bound_paths[0]}–{o.bound_paths[1]} miss 2030</li>
            <li>Fitted to 2015–2024 only: <span className="tnum text-ink">{c.window_2015_2024}</span> with no path by 2100</li>
            <li>Threshold 99% instead of 95%: <span className="tnum text-ink">{c.threshold_99}</span> with no path by 2100</li>
          </ul>
        </div>
      </div>
      <div className="mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-4 text-[14px] leading-relaxed text-ink-2">
        <div><p className="text-ink">Why the methods disagree</p><p className="mt-2">The logistic curve accelerates once a country leaves the floor, so it is the most optimistic about countries starting near zero; a constant-percentage cut in the deficit slows as the deficit shrinks, so it is the most pessimistic. The pre-specified method gives the lowest century count of the three.</p></div>
        <div><p className="text-ink">Linear overshoots at the top</p><p className="mt-2">A straight line fitted to an S-shaped series passes 95% within a year for countries already near it, which is why the linear method finds the most countries on track for 2030.</p></div>
        <div><p className="text-ink">Whole percentages near zero</p><p className="mt-2">WHO publishes these shares as whole percentages. For a country at 1–2%, one extra point changes the fitted slope sharply and the fits are poor (R² as low as 0.04). Their status means &ldquo;a near-zero trend&rdquo;, not a dated forecast.</p></div>
        <div><p className="text-ink">Window-dependent cases</p><p className="mt-2">{c.window_flips} of {d.countries_projected} countries change their by-2100 status between the 2000–2024 and 2015–2024 fits, in both directions. Senegal fell and then recovered; Sudan and Afghanistan slowed recently. This is why the site reports groups of countries and never a projected year for any one country.</p></div>
      </div>
    </Section>
  );
}

const CALLS: { title: string; body: string }[] = [
  { title: "One canonical WHO series", body: "WHO’s clean-fuel share (2000–2024) drives every score. WHO’s fuel-type series is an older release that can differ from it by up to 33 points, so it colours the maps descriptively and never enters a score." },
  { title: "People counts from population, not WHO’s count series", body: "People without clean cooking = (100 − clean share) × World Bank population (UN estimates), because WHO’s own population-count series is an older release." },
  { title: "Eligibility floor at a 10% deficit", body: "At 5%, the feasibility strategy selected countries already near universal access; at 20%, China drops out. 10% keeps 89 countries and about 98% of people without clean cooking. The floor is adjustable in the interface." },
  { title: "Five pillars, illustrative weights", body: "Exposure, reach, vulnerability, access disadvantage and readiness, each the mean of its normalised indicators so correlated indicators do not count twice. Weights are labelled illustrative everywhere, and the sensitivity tools show how far rankings move when they change." },
  { title: "Health burden as context", body: "WHO’s household-air-pollution death rate is modelled largely from the same fuel data, so scoring it alongside fuel reliance would count exposure twice. It is shown, not scored." },
  { title: "Abstract units, not dollars", body: "No globally comparable intervention cost data exists, so allocation moves abstract units, with an optional people-per-unit cap that limits each country to its need." },
  { title: "Missing is never zero", body: "A missing pillar is renormalised out and the country is flagged incomplete with a score range (missing pillar at 0 and at 1); a country with no WHO estimate is shown as missing, never as zero." },
  { title: "Intervals as shares at the ceiling", body: "For countries WHO estimates at 100% clean, the interval reflects sparse survey coverage, so it is shown as a share and never converted into a number of people." },
  { title: "Pre-specified projections", body: "The off-track method was committed before it was run, all three methods are reported, and the headline is the pre-specified one, which gave the lowest century count." },
];

export function JudgementCalls() {
  return (
    <Section id="calls" kicker={<>Each recorded in <Ext href={`${REPO}/docs/DECISIONS.md`}>DECISIONS.md</Ext></>} title="judgement calls">
      <ol className="grid gap-x-12 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
        {CALLS.map((c, i) => (
          <li key={c.title} className="text-[14px] leading-relaxed">
            <p className="text-ink"><span className="tnum mr-2 text-ink-3">{String(i + 1).padStart(2, "0")}</span>{c.title}</p>
            <p className="mt-1.5 text-ink-2">{c.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-[13px] text-ink-3">The data audit behind these choices is in <Ext href={`${REPO}/docs/AUDIT.md`}>AUDIT.md</Ext>.</p>
    </Section>
  );
}

const ROADMAP: { title: string; adds: string; href?: string }[] = [
  { title: "DHS survey microdata", adds: "Cooking fuel by household, with wealth and region: subnational deficits, and a direct measure of stove stacking where a survey asks about more than one fuel.", href: "https://dhsprogram.com/" },
  { title: "UNICEF MICS microdata", adds: "The same household-level cooking questions for countries DHS does not cover, extending subnational coverage.", href: "https://mics.unicef.org/" },
  { title: "WHO Household Energy Database", adds: "WHO’s compiled survey inputs behind the national estimates, shared on request: the route to survey-level detail across every country at once.", href: "https://www.who.int/data/gho/data/themes/air-pollution/who-household-energy-db" },
  { title: "ESMAP Multi-Tier Framework surveys", adds: "Access to modern cooking services measured in tiers, beyond the binary of solid versus non-solid fuel, in the countries surveyed.", href: "https://mtfenergyaccess.esmap.org/about/" },
  { title: "Cost data", adds: "Linking to cost–benefit models such as OnStove would turn abstract allocation units into money for the countries those models cover." },
  { title: "Expert review", adds: "Review of the pillars, thresholds and illustrative weights by people who run clean-cooking programmes." },
];

export function Roadmap() {
  return (
    <Section id="roadmap" kicker="What comes next" title="roadmap">
      <ol className="grid gap-x-12 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
        {ROADMAP.map((r) => (
          <li key={r.title} className="text-[14px] leading-relaxed">
            <p className="text-ink">{r.href ? <Ext href={r.href}>{r.title}</Ext> : r.title}</p>
            <p className="mt-1.5 text-ink-2">{r.adds}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function LanguageChoice({ d }: { d: Languages | null }) {
  if (!d) return null;
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  return (
    <Section id="languages" kicker="Chosen from the data" title="languages">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-3 text-[14px] leading-relaxed text-ink-2">
          <p>The people who allocate clean-cooking funding work in their government&rsquo;s working language, so the languages AirAware publishes in were chosen by ranking governments&rsquo; working languages by the people without clean cooking behind them. <EvidenceTag e="derived" /></p>
          <p>{d.rule} The language table is recorded in the code and in <Ext href={`${REPO}/docs/DECISIONS.md`}>DECISIONS.md</Ext>.</p>
          <p><span className="text-ink">Live:</span> {d.published.join(", ")} ({pct(d.share_published)} of people without clean cooking). <span className="text-ink">Prepared and held for native-speaker review:</span> {d.prepared.join(", ")}; with it, {pct(d.share_published_and_prepared)}. Technical terms follow the UN and WHO official French where it exists; terms WHO publishes no French for stay in English with a gloss. <span className="text-ink">Next by the data:</span> {d.ranking.find((r) => !d.published.includes(r.language) && !d.prepared.includes(r.language))?.language}.</p>
          <p className="text-ink-3">The remaining {pct(d.other.share)} sit behind governments working in other languages, led by {d.other.largest.slice(0, 4).map((c) => c.name).join(", ")}.</p>
        </div>
        <table className="w-full self-start text-[13px]">
          <caption className="sr-only">People without clean cooking by government working language, {d.year}</caption>
          <thead className="text-left text-ink-3"><tr><th className="py-1 font-normal">Language</th><th className="py-1 text-right font-normal">People</th><th className="py-1 text-right font-normal">Share</th><th className="py-1 pl-4 font-normal">Largest</th></tr></thead>
          <tbody>
            {d.ranking.map((r) => (
              <tr key={r.language} className="rule align-top">
                <td className="py-1.5 text-ink">{r.language}</td>
                <td className="tnum py-1.5 text-right text-ink-2">{people(r.people_without)}</td>
                <td className="tnum py-1.5 text-right text-ink-2">{pct(r.share)}</td>
                <td className="py-1.5 pl-4 text-[12px] text-ink-3">{r.largest.slice(0, 4).map((c) => c.name).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

/** The /at-home kitchen simulator: method, sources, and its reproduction of the published results (numbers come from the API). */
export function KitchenMethod({ d }: { d: Kitchen | null }) {
  const th = "py-1.5 font-normal";
  return (
    <Section id="kitchen" kicker="One kitchen, simulated" title="the kitchen simulator">
      <div className="grid gap-10 text-[14px] leading-relaxed text-ink-2 lg:grid-cols-2">
        <div className="space-y-3">
          <p><span className="text-ink">Model.</span> The simulator on <a href="/at-home" className={lk}>What a household can do</a> is the single-zone box model WHO used to set its 2014 stove emission targets. Smoke enters a room, mixes evenly and leaves at the fresh-air rate, following the equation in WHO&rsquo;s {d ? <Ext href={d.sources.homes}>HOMES documentation</Ext> : "HOMES documentation"}. Kitchen size, fresh air, burn time and the share a chimney lets back in take WHO&rsquo;s ranges from the {d ? <Ext href={d.sources.who2014}>2014 guidelines</Ext> : "2014 guidelines"} (Table R1.1, Annex 5). Outdoor air is set to zero so that only the stove counts. <EvidenceTag e="hypothetical" /></p>
          <p><span className="text-ink">Stoves.</span> The four stove buttons use the measured stoves in {d ? <Ext href={d.sources.johnson2011}>Johnson et al. 2011</Ext> : "Johnson et al. 2011"} (Atmospheric Environment, Table 1): a wood chulha and a rocket stove in Indian homes, and the rocket stove and LPG in the laboratory. Smoke rate and daily cooking time come from the paper&rsquo;s equations 2 and 3. <EvidenceTag e="derived" /> The 5,000-kitchen shares and the stove spread draw kitchens from WHO&rsquo;s ranges, and the spread also draws the stove from the paper&rsquo;s ranges. <EvidenceTag e="modeled" /></p>
          <p><span className="text-ink">Known error.</span> The paper checked the model against real kitchens. It overestimated carbon monoxide 8-fold for charcoal and 3-fold for kerosene in Kenya, and underestimated it by about half for wood stoves in India. WHO notes that clean-fuel kitchens often measure higher than the model, because of other stoves, lamps and outdoor smoke. Our simulated wood-chulha median is about twice the 972 µg/m³ measured on average in solid-fuel kitchens, which fits that warning. The simulator shows what changes the smoke, not what any home breathes. Charcoal, kerosene and open fires outside India are not offered, because no readable source gives their rates.</p>
        </div>
        <div className="space-y-5">
          <p><span className="text-ink">Reproduction.</span> Before being shown, the code is run on each source&rsquo;s own inputs and compared with its published results. Backend tests hold these within stated tolerances.</p>
          {d ? (
            <>
              <table className="tnum w-full text-left text-[13px]">
                <caption className="pb-1 text-left text-ink-3">Johnson et al. 2011, Table 2: 24-hour kitchen PM2.5 (µg/m³)</caption>
                <thead><tr className="text-ink-2"><th className={th}>Stove</th><th className={th}>Median: ours / paper</th><th className={th}>≤ 35: ours / paper</th></tr></thead>
                <tbody>{d.reproduction.johnson.map((r) => <tr key={r.id} className="border-t border-[var(--hair-2)]"><td className="py-1.5 pr-3">{r.label}</td><td>{r.ours_median} / {r.paper_median}</td><td>{r.ours_35}% / {r.paper_35}%</td></tr>)}</tbody>
              </table>
              <table className="tnum w-full text-left text-[13px]">
                <caption className="pb-1 text-left text-ink-3">WHO 2014: share of kitchens meeting each level at WHO&rsquo;s targets</caption>
                <thead><tr className="text-ink-2"><th className={th}>Target</th><th className={th}>≤ 10: ours / WHO</th><th className={th}>≤ 35: ours / WHO</th></tr></thead>
                <tbody>{d.reproduction.who.map((r) => <tr key={r.id} className="border-t border-[var(--hair-2)]"><td className="py-1.5 pr-3">{r.label}</td><td>{r.ours_10}% / {r.who_10}%</td><td>{r.ours_35}% / {r.who_35}%</td></tr>)}</tbody>
              </table>
              <p className="text-[13px] text-ink-3">The wood stoves in homes run about 13% above the paper, and the lab stoves match. Against WHO, ours is a few points lower at the targets and up to 14 points lower at the intermediate targets. WHO&rsquo;s full method was not readable, so how it shaped its distributions is unknown. Matching published numbers is a software check, not scientific validation.</p>
            </>
          ) : <p className="text-ink-3">The reproduction tables load from the data service.</p>}
        </div>
      </div>
    </Section>
  );
}

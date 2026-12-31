"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import ExposureDots from "@/components/home/ExposureDots";
import VintageNote from "@/components/home/Vintage";
import LineChart from "@/components/charts/LineChart";
import { BarList, Dumbbell, IntervalTrack } from "@/components/charts/Bars";
import WorldMap, { stepColor } from "@/components/WorldMap";
import Legend from "@/components/Legend";
import { BigNumber, ErrorState, EvidenceTag, Loading, Reveal } from "@/components/ui";
import { api } from "@/lib/api";
import { interval, people, peopleParts, pct } from "@/lib/format";
import { EMBER_RAMP } from "@/lib/palette";
import { useAppState } from "@/lib/state";
import { useAsync } from "@/lib/useApi";

const REGION_COLOR: Record<string, string> = {
  AFR: "#d9722a", SEAR: "#5f8fe0", EMR: "#b49a3a", WPR: "#c8579a", AMR: "#6aa86a", EUR: "#a77be0", GLOBAL: "#f0e8de",
};

/** The global picture: moved from the home page so the home page carries one argument. Same content, same data. */
export default function GlobalPicture() {
  const { year, setFocus } = useAppState();
  const router = useRouter();
  const ov = useAsync(() => api.overview(year), [year]);
  const ov23 = useAsync(() => api.overview(2023), []);
  const layer = useAsync(() => api.layer("deficit_total", year), [year]);
  const [hover, setHover] = useState<{ name: string; x: number; y: number; iso3: string | null } | null>(null);
  const colors = useMemo(() => {
    if (!layer.data) return {};
    const f = stepColor(layer.data.breaks, EMBER_RAMP);
    return Object.fromEntries(layer.data.values.map((v) => [v.iso3, f(v.value)]));
  }, [layer.data]);
  const byIso = useMemo(() => Object.fromEntries((layer.data?.values ?? []).map((v) => [v.iso3, v])), [layer.data]);
  const k = ov.data?.kpis;
  const [pv, pu] = peopleParts(k?.people_without);
  const gapRows = useMemo(() => (ov.data?.urban_rural ?? []).slice().sort((a, b) => b.urban - b.rural - (a.urban - a.rural)).slice(0, 12), [ov.data]);

  return (
    <div id="global" className="scroll-mt-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-10">
        <p className="kicker pt-16">The global picture</p>
        {ov.error && <ErrorState error={ov.error} />}
        {k && (
          <section aria-labelledby="num-h" className="rule grid gap-12 py-20 lg:grid-cols-[1.2fr_1fr]">
            <Reveal>
              <p className="kicker" id="num-h">Global intelligence · {year}</p>
              <p className="font-display tnum mt-6 text-[clamp(4rem,11vw,9.5rem)] font-extralight leading-[0.85] text-ink">
                {pv}<span className="ml-3 align-top text-[0.3em] text-ink-2">{pu}</span>
              </p>
              <p className="mt-5 max-w-xl text-lg text-ink-2">people without primary reliance on clean cooking in {year} — the sum of WHO country estimates across {k.people_without_countries} countries, multiplied by UN population estimates.</p>
              <div className="mt-3 flex flex-wrap items-center gap-4"><EvidenceTag e="derived" /><span className="text-[13px] text-ink-3">Country uncertainty intervals cannot be summed, so no global interval is shown for this total.</span></div>
              <VintageNote v={ov.data?.vintage} year={year} className="mt-3 max-w-xl" />
              <p className="mt-8 text-ink-2">The ten largest countries hold <span className="tnum text-ink">{pct((k.top10_share ?? 0) * 100)}</span> of them.</p>
            </Reveal>
            <Reveal delay={150} className="space-y-10 self-end">
              {k.global_clean_share && (
                <div>
                  <div className="flex items-baseline justify-between"><span className="text-sm text-ink-2">Clean cooking access, world</span><span className="font-display tnum text-3xl font-light">{pct(k.global_clean_share.value)}</span></div>
                  <IntervalTrack value={k.global_clean_share.value} low={k.global_clean_share.low} high={k.global_clean_share.high} color="var(--cool)" label="Global clean cooking access" />
                  <p className="mt-1 flex justify-between text-[12px] text-ink-3"><span>WHO published aggregate · WHO uncertainty interval {interval(k.global_clean_share.low, k.global_clean_share.high)}</span><EvidenceTag e="modeled" /></p>
                </div>
              )}
              {k.global_clean_share_urban && k.global_clean_share_rural && (
                <div className="grid grid-cols-2 gap-6">
                  <BigNumber value={pct(k.global_clean_share_urban.value)} label="urban" sub={`interval ${interval(k.global_clean_share_urban.low, k.global_clean_share_urban.high)}`} />
                  <BigNumber value={pct(k.global_clean_share_rural.value)} label="rural" sub={`interval ${interval(k.global_clean_share_rural.low, k.global_clean_share_rural.high)}`} />
                </div>
              )}
              <dl className="grid grid-cols-3 gap-4 text-sm">
                <div><dt className="text-ink-3">WHO estimates</dt><dd className="font-display tnum mt-1 text-2xl font-light">{k.countries_with_estimate}<span className="text-sm text-ink-3"> / {k.geographies_total}</span></dd></div>
                <div><dt className="text-ink-3">deficit ≥ 10%</dt><dd className="font-display tnum mt-1 text-2xl font-light">{k.eligible_countries}</dd></div>
                <div><dt className="text-ink-3">of them, no recent poverty survey</dt><dd className="font-display tnum mt-1 text-2xl font-light">{k.eligible_missing_poverty}</dd></div>
              </dl>
            </Reveal>
          </section>
        )}

      </div>
      <section aria-labelledby="map-h" className="rule relative">
        <div className="mx-auto max-w-7xl px-5 pt-20 sm:px-10">
          <p className="kicker">Where</p>
          <h2 id="map-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">without clean cooking, by country</h2>
        </div>
        <div className="relative h-[70vh] min-h-[420px]">
          <WorldMap className="absolute inset-0" colors={colors} ariaLabel={`Map of the clean-cooking deficit by country, ${year}`} onHover={setHover}
            onSelect={(iso) => { setFocus(iso); router.push(`/country/${iso}`); }} />
          {hover && (
            <div className="pointer-events-none absolute z-10 bg-raise/95 px-3 py-2 text-[12px]" style={{ left: hover.x + 14, top: hover.y + 14, boxShadow: "0 0 0 1px var(--hair)" }}>
              <p className="text-ink">{hover.name}</p>
              <p className="text-ink-2">{hover.iso3 && byIso[hover.iso3]?.value != null ? <>{pct(byIso[hover.iso3].value)} without clean cooking {interval(byIso[hover.iso3].low, byIso[hover.iso3].high) && <span className="text-ink-3">({interval(byIso[hover.iso3].low, byIso[hover.iso3].high)})</span>}</> : hover.iso3 ? "No WHO estimate" : "Not separately reported"}</p>
            </div>
          )}
        </div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-5 pb-16 sm:px-10">
          {layer.data && <Legend breaks={layer.data.breaks} ramp={EMBER_RAMP} format={(v) => `${v}%`} title="Clean-cooking deficit" unit="% of population" evidence={<EvidenceTag e="derived" />} note="100 − WHO modeled clean-fuel share. Country level only: no subnational variation is shown." />}
          <Link href="/atlas" className="aa-btn">Open the full atlas →</Link>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 sm:px-10">
        {ov.data && (
          <>
            <section aria-labelledby="conc-h" className="rule grid gap-12 py-20 lg:grid-cols-2">
              <Reveal>
                <p className="kicker">Concentration</p>
                <h2 id="conc-h" className="font-display mt-3 text-3xl font-light lowercase">where the people are</h2>
                <p className="mt-4 mb-8 text-ink-2">People without clean cooking, {year}. Whiskers: range implied by WHO&rsquo;s uncertainty interval for the share.</p>
                <BarList ariaLabel="Countries with the most people without clean cooking"
                  rows={ov.data.concentration.map((c) => ({ id: c.iso3, label: c.name, value: c.people_without, low: c.low, high: c.high, display: people(c.people_without, { short: true }), sub: `${pct(c.deficit_total)} of pop.`, href: `/country/${c.iso3}` }))} />
              </Reveal>
              <Reveal delay={120}>
                <p className="kicker">The rural gap</p>
                <h2 className="font-display mt-3 text-3xl font-light lowercase">rural access trails urban</h2>
                <p className="mt-4 mb-8 text-ink-2">Largest urban–rural gaps in clean-cooking access, {year} (WHO modeled).</p>
                <Dumbbell ariaLabel="Urban versus rural clean cooking access" rows={gapRows.map((r) => ({ id: r.iso3, label: r.name, urban: r.urban, rural: r.rural, href: `/country/${r.iso3}` }))} />
              </Reveal>
            </section>

            <section aria-labelledby="reg-h" className="rule py-20">
              <Reveal>
                <p className="kicker">Regions</p>
                <h2 id="reg-h" className="font-display mt-3 text-3xl font-light lowercase">uneven progress since 2000</h2>
                <p className="mt-4 mb-8 max-w-2xl text-ink-2">Clean cooking access by WHO region, with WHO&rsquo;s published uncertainty intervals.</p>
              </Reveal>
              <LineChart ariaLabel="Clean cooking access by WHO region, 2000–2024" yMin={0} yMax={100} yFormat={(v) => `${Math.round(v)}%`} height={300}
                series={ov.data.regions.map((r) => ({ id: r.code, label: r.name, color: REGION_COLOR[r.code], dashed: r.code === "GLOBAL", points: r.series }))} />
            </section>

            <section aria-labelledby="sig-h" className="rule py-20">
              <p className="kicker">Signals</p>
              <h2 id="sig-h" className="font-display mt-3 mb-10 text-3xl font-light lowercase">computed from the data, not written by hand</h2>
              <ol className="divide-y divide-[var(--hair-2)]">
                {ov.data.alerts.map((a) => (
                  <Reveal as="li" key={a.id} className="grid gap-3 py-7 md:grid-cols-[3rem_1fr_1.2fr]">
                    <span aria-hidden="true" className={`font-display text-2xl ${a.severity === "concern" ? "text-ember" : "text-ink-3"}`}>{a.severity === "concern" ? "●" : "○"}</span>
                    <div>
                      <h3 className="text-lg text-ink">{a.title}</h3>
                      <p className="mt-1 text-[12px] text-ink-3"><span className="sr-only">{a.severity}. </span>Rule: {a.rule}</p>
                    </div>
                    <div>
                      <p className="text-ink-2">{a.body}</p>
                      <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                        {a.countries.slice(0, 8).map((c) => <Link key={c.iso3} href={`/country/${c.iso3}`} className="text-ink underline decoration-hair underline-offset-4 hover:decoration-ember">{c.name}</Link>)}
                        {a.count > 8 && <span className="text-ink-3">+{a.count - 8} more</span>}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
      {ov23.data ? <ExposureDots ov={ov23.data} /> : <div className="h-[40vh]"><Loading /></div>}
    </div>
  );
}

"use client";

import Link from "next/link";
import { ErrorState, EvidenceTag, Loading, Reveal } from "@/components/ui";
import { api } from "@/lib/api";
import { people } from "@/lib/format";
import type { OffTrack, OffTrackCountry } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const W = 220, H = 76, PAD = 4;

/** 2000–2024 clean-cooking share on a fixed 0–100 scale, with WHO's uncertainty interval as a band. */
function Spark({ c }: { c: OffTrackCountry }) {
  const s = c.series;
  if (!s.length) return null;
  const x = (yr: number) => PAD + ((yr - 2000) / 24) * (W - 2 * PAD);
  const y = (v: number) => PAD + (1 - v / 100) * (H - 2 * PAD);
  const line = s.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const band = s.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.high).toFixed(1)}`).join("")
    + [...s].reverse().map((p) => `L${x(p.year).toFixed(1)},${y(p.low).toFixed(1)}`).join("") + "Z";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[76px] w-full" role="img"
      aria-label={`${c.name}: ${c.clean_2000}% clean cooking in 2000, ${c.clean_2024}% in 2024`}>
      <line x1={PAD} x2={W - PAD} y1={y(100)} y2={y(100)} stroke="var(--hair)" strokeDasharray="2 3" />
      <line x1={PAD} x2={W - PAD} y1={y(0)} y2={y(0)} stroke="var(--hair)" />
      <path d={band} fill="var(--ember)" opacity={0.14} />
      <path d={line} fill="none" stroke="var(--ember-hi)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Card({ c }: { c: OffTrackCountry }) {
  const rising = c.name === "Senegal"; // the one U-shaped series; said plainly rather than left for the reader to spot
  return (
    <li className="flex flex-col bg-[var(--bg)] p-5">
      <div className="flex items-baseline justify-between gap-2">
        <Link href={`/country/${c.iso3}`} className="text-[15px] text-ink hover:text-ember-hi">{c.name}</Link>
        <span className="text-[11px] uppercase tracking-[0.14em] text-ink-3">{c.direction === "negative" ? "falling" : "flat"}</span>
      </div>
      <Spark c={c} />
      <p className="tnum text-[13px] text-ink-2">
        {c.clean_2000}% → {c.clean_2024}% clean, 2000→2024
        <span className="text-ink-3"> · {c.slope_pp_per_yr > 0 ? "+" : ""}{c.slope_pp_per_yr.toFixed(2)} pts/yr</span>
      </p>
      <p className="tnum mt-1 text-[13px] text-ink-3">{people(c.people_without_2024, { short: true })} without clean cooking</p>
      {rising && <p className="mt-2 text-[12px] leading-relaxed text-ink-3">Rising again since 2018 after a long fall; the 2000–2024 trend is still negative.</p>}
    </li>
  );
}

export default function OffTrackView() {
  const q = useAsync(() => api.offTrack(), []);
  const d: OffTrack | null = q.data;
  if (q.loading && !d) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading label="Loading trajectories…" /></div>;
  if (q.error || !d) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><ErrorState error={q.error ?? "No data"} /></div>;
  const nd = d.no_date, c = d.century, o = d.off_2030;
  const falling = nd.countries.filter((x) => x.direction === "negative");
  const flat = nd.countries.filter((x) => x.direction === "flat");
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <header className="pt-24 pb-10 sm:pt-28">
        <p className="kicker">Off track · each country&rsquo;s own 2000–2024 trajectory</p>
        <h1 className="font-display mt-3 max-w-5xl text-4xl font-light lowercase leading-[0.95] sm:text-6xl lg:text-7xl">
          {nd.count} countries are not moving toward clean cooking
        </h1>
        <div className="mt-6 max-w-3xl space-y-4 text-base leading-relaxed text-ink-2 sm:text-lg">
          <p>
            WHO publishes who lacks clean cooking. The question that decides where stoves and fuel should go next is who is
            not on a path to getting it. In {nd.count} countries the 2000–2024 trend in the share of people who rely
            mainly on clean cooking is flat or falling, so at the current rate there is no projected date for universal access
            however far ahead one looks. Together they hold{" "}
            <span className="tnum text-ink">{people(nd.people_without_2024)}</span> people without clean cooking.{" "}
            <EvidenceTag e="derived" />
          </p>
        </div>
      </header>

      <section aria-labelledby="nd-h" className="rule py-12">
        <h2 id="nd-h" className="sr-only">Countries with no projected date at current rate</h2>
        {[["falling", falling], ["flat", flat]].map(([label, list]) => (
          <div key={label as string} className="mb-10">
            <p className="kicker mb-4">{label === "falling" ? `Falling: ${(list as OffTrackCountry[]).length} countries` : `Flat: ${(list as OffTrackCountry[]).length} countries`}</p>
            <ul className="grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-4" style={{ background: "var(--hair-2)" }}>
              {(list as OffTrackCountry[]).map((x) => <Card key={x.iso3} c={x} />)}
            </ul>
          </div>
        ))}
        <p className="max-w-3xl text-[13px] leading-relaxed text-ink-3">
          Lines: WHO&rsquo;s modelled share of the population relying mainly on clean cooking, on a fixed 0–100% scale; the
          band is WHO&rsquo;s uncertainty interval. Flat means a 2000–2024 linear trend within ±0.1 percentage points a year;
          at that pace closing even half the gap would take centuries.
        </p>
      </section>

      <section aria-labelledby="h2030" className="rule grid gap-10 py-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="kicker">The 2030 target</p>
          <p id="h2030" className="font-display mt-3 text-6xl font-light tnum sm:text-7xl">{o.primary} <span className="text-3xl text-ink-2">of {d.countries_projected}</span></p>
          <p className="mt-2 text-ink-2">countries miss 2030 at their current rate <EvidenceTag e="derived" /></p>
        </Reveal>
        <Reveal delay={80} className="space-y-3 text-ink-2">
          <p>
            Of the {d.countries_projected} countries not yet at 95% clean cooking, {o.primary} do not reach it by 2030 under the
            pre-specified method, and {o.spread[0]} to {o.spread[1]} across all three methods tested. This is a six-year
            projection with a narrow spread between methods. These countries hold{" "}
            <span className="tnum text-ink">{people(o.people_without_2024_primary)}</span> people without clean cooking.
          </p>
          <p className="text-[14px] text-ink-3">
            The {d.already_95} countries already at 95% or above are counted separately, not as on track; they are outside
            every denominator here.
          </p>
        </Reveal>
      </section>

      <section aria-labelledby="hcent" className="rule grid gap-10 py-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="kicker">This century</p>
          <p id="hcent" className="font-display mt-3 text-6xl font-light tnum sm:text-7xl">{c.primary}</p>
          <p className="mt-2 text-ink-2">countries with no path to 95% by 2100 <EvidenceTag e="derived" /></p>
          <p className="mt-4 text-[14px] text-ink-3">
            A {c.horizon_years}-year projection from {c.data_years} years of data: the longest-horizon claim on this site.
          </p>
        </Reveal>
        <Reveal delay={80} className="space-y-3 text-ink-2">
          <p>
            Under the pre-specified method, {c.primary} countries (<span className="tnum text-ink">{people(c.people_without_2024_primary)}</span> people
            without clean cooking) do not reach 95% this century at their current rate. {c.core_all_methods} of them
            (<span className="tnum text-ink">{people(c.core_people_without_2024)}</span>) fail under all three methods:
          </p>
          <p className="text-[14px] leading-relaxed text-ink">{c.core_countries.join(" · ")}</p>
          <p className="text-[14px] text-ink-3">
            Fitting WHO&rsquo;s upper and lower uncertainty bounds in place of the central estimate gives {c.bound_paths[0]} to{" "}
            {c.bound_paths[1]} countries. We report countries, not dates: an individual country&rsquo;s projected year moves
            with the fitting window, while these groups hold.
          </p>
        </Reveal>
      </section>

      <section aria-labelledby="h95" className="rule grid gap-10 py-12 lg:grid-cols-2">
        <div>
          <p className="kicker">Why 95%</p>
          <p id="h95" className="mt-3 text-ink-2">
            The SDG 7.1.2 target is universal access: 100%. A logistic curve approaches 100% without reaching it, so every
            method has to cross the same finite line, and we use 95%. Held to 99% instead, the pre-specified method finds{" "}
            <span className="tnum text-ink">{c.threshold_99}</span> countries with no path this century.
          </p>
        </div>
        <div>
          <p className="kicker">How this was done</p>
          <p className="mt-3 text-ink-2">
            Each projection extends a country&rsquo;s own observed trend. The logistic method was chosen and committed
            before any result was computed; a linear and a log-linear method are reported alongside it. For the century
            figure it turned out to give the lowest count of the three ({c.spread[0]}, against a range of {c.spread[0]}–{c.spread[1]}). A trajectory holds the 2000–2024 pace
            constant, so a country that changes course changes its answer; that is what makes it a test of whether
            current effort is enough. Method properties and every sensitivity are on the{" "}
            <Link className={a} href="/evidence#off-track">evidence page</Link>.
          </p>
        </div>
      </section>
      <div className="pb-20" />
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import CountrySearch from "../CountrySearch";
import { EvidenceTag } from "../ui";
import { api } from "@/lib/api";
import { peopleIn } from "@/lib/i18n";
import type { Lookup } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const QUICK: [string, string][] = [["NGA", "Nigeria"], ["IND", "India"], ["HTI", "Haiti"], ["GTM", "Guatemala"], ["MWI", "Malawi"], ["GBR", "United Kingdom"]];

const STATUS: Record<string, string> = {
  already: "Already at 95% or more: clean cooking is close to universal here.",
  by_2030: "On its own 2000–2024 trend, it reaches 95% by 2030.",
  after_2030: "On its own 2000–2024 trend, it misses the 2030 target but reaches 95% later this century.",
  after_2100: "On its own 2000–2024 trend, it does not reach 95% this century.",
  no_date: "Its 2000–2024 trend is flat or falling: at the current rate, universal access never arrives.",
};

function Trend({ s }: { s: Lookup["series"] }) {
  if (s.length < 2) return null;
  const W = 320, H = 110, P = 6;
  const x = (yr: number) => P + ((yr - s[0].year) / (s[s.length - 1].year - s[0].year)) * (W - 2 * P);
  const y = (v: number) => P + (1 - v / 100) * (H - 2 * P);
  const line = s.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const band = s.every((p) => p.low != null && p.high != null)
    ? s.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.high!).toFixed(1)}`).join("") + [...s].reverse().map((p) => `L${x(p.year).toFixed(1)},${y(p.low!).toFixed(1)}`).join("") + "Z"
    : null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[120px] w-full" role="img" aria-label={`Clean cooking from ${s[0].value}% in ${s[0].year} to ${s[s.length - 1].value}% in ${s[s.length - 1].year}`}>
      <line x1={P} x2={W - P} y1={y(100)} y2={y(100)} stroke="var(--hair)" strokeDasharray="2 3" />
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="var(--hair)" />
      {band && <path d={band} fill="var(--cool)" opacity={0.15} />}
      <path d={line} fill="none" stroke="var(--cool)" strokeWidth={2.2} strokeLinejoin="round" />
      <text x={W - P} y={y(100) - 1} textAnchor="end" fontSize={10} className="fill-ink-3">100%</text>
    </svg>
  );
}

/** Public, interactive: pick a country, read its situation in plain words. WHO values as published; groups, never years. */
export default function CountryLookup() {
  const [iso, setIso] = useState<string | null>(null);
  const q = useAsync(() => (iso ? api.lookup(iso) : Promise.resolve(null)), [iso]);
  const d = q.data;
  const [copied, setCopied] = useState(false);
  const share = () => {
    if (!d) return;
    const url = `${window.location.origin}/country/${d.iso3}`;
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }, () => {});
  };
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  const without = d?.clean.value != null ? Math.round(100 - d.clean.value) : null;
  const first = d?.series[0], last = d?.series[d.series.length - 1];

  return (
    <section id="lookup" aria-labelledby="lookup-h" className="rule scroll-mt-16">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <p className="kicker">Try it</p>
        <h2 id="lookup-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">look up a country</h2>
        <p className="mt-4 max-w-2xl text-ink-2">Pick any country to see, in plain words, how many people there cook over smoke, how that has changed since 2000, and whether it is on a path to clean cooking.</p>

        <div className="mt-8 grid gap-10 lg:grid-cols-[22rem_1fr]">
          <div>
            <CountrySearch size="md" label="Look up a country" placeholder="Type a country" onPick={(c) => setIso(c.iso3)} />
            <p className="mt-4 text-[13px] text-ink-3">or try</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK.map(([i, n]) => (
                <button key={i} type="button" aria-pressed={iso === i} onClick={() => setIso(i)}
                  className={`rounded-full px-3 py-1.5 text-[13px] ${iso === i ? "bg-ember text-bg" : "text-ink-2 ring-1 ring-[var(--hair)] hover:text-ink"}`}>{n}</button>
              ))}
            </div>
          </div>

          <div aria-live="polite" className="min-h-[16rem]">
            {!iso && <p className="text-ink-3">Nothing picked yet.</p>}
            {iso && q.loading && <p className="text-ink-3">Loading…</p>}
            {q.error && <p className="text-ink-3">We couldn&rsquo;t load that country. The data service may be starting up; try again in a moment.</p>}
            {d && (
              <div className="space-y-5">
                <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-light leading-tight text-ink">
                  {without == null ? <>WHO publishes no estimate for {d.name}.</> : <>In {d.name}, about <span className="text-ember-hi">{without} in 100</span> people cook mainly with polluting fuels.</>}
                </p>
                {d.clean.value != null && (
                  <p className="text-ink-2">
                    {d.people_without.value != null && d.people_without.value > 0 && <>That is about <span className="text-ink">{peopleIn(d.people_without.value, "en")}</span> people. </>}
                    WHO&rsquo;s range for the share with clean cooking is {d.clean.low}–{d.clean.high}% ({d.year}). <EvidenceTag e="modeled" />
                  </p>
                )}
                {d.top_polluting_fuel && d.top_polluting_fuel.value >= 1 && (
                  <p className="text-ink-2">Most common polluting fuel: <span className="text-ink">{d.top_polluting_fuel.label.replace(/ \(total\)$/, "")}</span>, {d.top_polluting_fuel.value}% of people ({d.top_polluting_fuel.year}).</p>
                )}
                {first && last && (
                  <div className="max-w-md">
                    <Trend s={d.series} />
                    <p className="text-[13px] text-ink-3">Share with clean cooking: {first.value}% in {first.year}, {last.value}% in {last.year}. Band: WHO&rsquo;s range.</p>
                  </div>
                )}
                {d.status && (
                  <p className="text-ink">
                    {STATUS[d.status.group]} <EvidenceTag e="derived" />
                    {d.status.window_sensitive && <span className="block text-[13px] text-ink-3">This result changes if only the 2015–2024 trend is used.</span>}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[14px]">
                  <Link className="aa-btn" href={`/country/${d.iso3}`}>Full profile →</Link>
                  <button type="button" onClick={share} className={a}>{copied ? "Link copied" : "Copy a link to share"}</button>
                </div>
                <p className="text-[12px] text-ink-3">
                  National estimates from WHO, not measurements of any home. The path to 95% extends the country&rsquo;s own trend; it is a test of whether
                  current progress is enough, not a forecast. <Link className={a} href="/off-track">How this is worked out</Link>.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

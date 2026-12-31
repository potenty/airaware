"use client";

import Link from "next/link";
import { useState } from "react";
import { EvidenceTag } from "../ui";
import { api } from "@/lib/api";
import { peopleIn } from "@/lib/i18n";
import type { Lookup } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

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
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[90px] w-full" role="img" aria-label={`Clean cooking from ${s[0].value}% in ${s[0].year} to ${s[s.length - 1].value}% in ${s[s.length - 1].year}`}>
      <line x1={P} x2={W - P} y1={y(100)} y2={y(100)} stroke="var(--hair)" strokeDasharray="2 3" />
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="var(--hair)" />
      {band && <path d={band} fill="var(--cool)" opacity={0.15} />}
      <path d={line} fill="none" stroke="var(--cool)" strokeWidth={2.2} strokeLinejoin="round" />
      <text x={W - P} y={y(100) - 1} textAnchor="end" fontSize={10} className="fill-ink-3">100%</text>
    </svg>
  );
}

/** Plain-language answers for one country: WHO values as published; off-track groups, never years. Shown in the hero. */
export default function LookupResult({ iso, onClose }: { iso: string; onClose: () => void }) {
  const q = useAsync(() => api.lookup(iso), [iso]);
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
    <div aria-live="polite" className="relative rounded-lg bg-raise/90 p-6 ring-1 ring-[var(--hair)] backdrop-blur-sm">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 px-2 text-ink-3 hover:text-ink">×</button>
      {q.loading && !d && <p className="text-ink-3">Loading…</p>}
      {q.error && <p className="text-ink-3">We couldn&rsquo;t load that country. The data service may be starting up; try again in a moment.</p>}
      {d && (
        <div className="space-y-4">
          <p className="font-display pr-6 text-[clamp(1.4rem,2.2vw,1.9rem)] font-light leading-tight text-ink">
            {without == null ? <>WHO publishes no estimate for {d.name}.</> : <>In {d.name}, about <span className="text-ember-hi">{without} in 100</span> people cook mainly with polluting fuels.</>}
          </p>
          {d.clean.value != null && (
            <p className="text-[15px] text-ink-2">
              {d.people_without.value != null && d.people_without.value > 0 && <>That is about <span className="text-ink">{peopleIn(d.people_without.value, "en")}</span> people. </>}
              WHO&rsquo;s range for the share with clean cooking is {d.clean.low}–{d.clean.high}% ({d.year}). <EvidenceTag e="modeled" />
            </p>
          )}
          {d.top_polluting_fuel && d.top_polluting_fuel.value >= 1 && (
            <p className="text-[15px] text-ink-2">Most common polluting fuel: <span className="text-ink">{d.top_polluting_fuel.label.replace(/ \(total\)$/, "")}</span>, {d.top_polluting_fuel.value}% of people ({d.top_polluting_fuel.year}).</p>
          )}
          {first && last && (
            <div>
              <Trend s={d.series} />
              <p className="text-[12.5px] text-ink-3">Share with clean cooking: {first.value}% in {first.year}, {last.value}% in {last.year}. Band: WHO&rsquo;s range.</p>
            </div>
          )}
          {d.status && (
            <p className="text-[15px] text-ink">
              {STATUS[d.status.group]} <EvidenceTag e="derived" />
              {d.status.window_sensitive && <span className="block text-[12.5px] text-ink-3">This result changes if only the 2015–2024 trend is used.</span>}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[14px]">
            <Link className="aa-btn" href={`/country/${d.iso3}`}>Full country profile →</Link>
            <button type="button" onClick={share} className={a}>{copied ? "Link copied" : "Copy a link to share"}</button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-ink-3">
            National WHO estimates, not measurements of any home. The path to 95% extends the country&rsquo;s own trend: a test of whether current
            progress is enough, not a forecast. <Link className={a} href="/off-track">How this is worked out</Link>.
          </p>
        </div>
      )}
    </div>
  );
}

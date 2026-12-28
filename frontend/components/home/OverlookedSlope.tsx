"use client";

import Link from "next/link";
import { STRATEGY_COLOR } from "@/lib/palette";
import { people, pct } from "@/lib/format";
import type { StrategyComparison } from "@/lib/types";
import Slope from "../charts/Slope";
import { Pinned, stageOf, useScrolly } from "../Scrolly";
import { Caveat, EvidenceTag } from "../ui";

export default function OverlookedSlope({ cmp }: { cmp: StrategyComparison }) {
  const sc = useScrolly();
  const k = cmp.k;
  const over = new Set(cmp.overlooked.map((o) => o.iso3));
  const rows = cmp.table
    .filter((t) => (t.ranks.feasibility != null && t.ranks.feasibility <= k) || (t.ranks.equity != null && t.ranks.equity <= k))
    .map((t) => ({ iso3: t.iso3, name: t.name, a: t.ranks.feasibility, b: t.ranks.equity, flag: over.has(t.iso3) }));
  const shared = cmp.overlap.feasibility.equity;
  const overPeople = cmp.overlooked.reduce((a, o) => a + (o.people_without ?? 0), 0);
  const stage = sc.pinned ? stageOf(sc.progress, 3) : 2;
  const texts = [
    <>
      <p className="kicker">Allocation lens 1 · feasibility-first</p>
      <p className="font-display mt-4 text-3xl font-light lowercase leading-tight">start where it is easiest.</p>
      <p className="mt-4 text-ink-2">Ranking the {cmp.eligible} countries where at least 10% lack clean cooking by readiness proxies — grid access, urban clean-fuel markets, income — favours places that already have infrastructure.</p>
    </>,
    <>
      <p className="kicker">Allocation lens 2 · equity-first</p>
      <p className="font-display mt-4 text-3xl font-light lowercase leading-tight">start where disadvantage overlaps.</p>
      <p className="mt-4 text-ink-2">Weighting exposure, vulnerability and access disadvantage instead produces a different list. Only <span className="tnum text-ink">{shared}</span> of {k} countries appear in both.</p>
    </>,
    <>
      <p className="kicker">The overlooked</p>
      <p className="font-display mt-4 text-3xl font-light lowercase leading-tight">
        <span className="tnum text-ember-hi">{cmp.overlooked.length}</span> countries neither the easiest-first nor the largest-first list would choose.
      </p>
      <p className="mt-4 text-ink-2">Marked ◆. Together they hold about {people(overPeople)} people without clean cooking.</p>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
        {cmp.overlooked.map((o) => (
          <li key={o.iso3}><Link className="text-ink underline decoration-hair underline-offset-4 hover:decoration-ember" href={`/country/${o.iso3}`}>{o.name}</Link> <span className="tnum text-ink-3">{pct(o.deficit_total)}</span></li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-4"><EvidenceTag e="derived" /><Link href="/equity" className="text-[13px] text-ember-hi underline underline-offset-4">Open the equity analysis →</Link></div>
      <Caveat className="mt-3">Illustrative default weights; rankings are decision-support indicators, not predictions of health benefit.</Caveat>
    </>,
  ];
  const chart = (p: number) => (
    <Slope rows={rows} k={k} aLabel="Feasibility-first" bLabel="Equity-first" aColor={STRATEGY_COLOR.feasibility} bColor={STRATEGY_COLOR.equity} progress={p}
      ariaLabel={`Rank of countries under feasibility-first versus equity-first allocation, top ${k}`} />
  );
  if (!sc.pinned) {
    return (
      <Pinned scrolly={sc} label="Who gets overlooked">
        <div className="mx-auto max-w-6xl space-y-10 px-5 py-16 sm:px-10">
          {texts.map((t, i) => <div key={i}>{t}</div>)}
          {chart(1)}
        </div>
      </Pinned>
    );
  }
  return (
    <Pinned scrolly={sc} label="Who gets overlooked">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] items-center gap-12 px-10">
        <div className="relative min-h-[24rem]" aria-live="polite">
          {texts.map((t, i) => (
            <div key={i} className="absolute inset-0 transition-all duration-700" style={{ opacity: stage === i ? 1 : 0, transform: `translate3d(0, ${(i - stage) * 18}px, 0)`, visibility: stage === i ? "visible" : "hidden" }}>{t}</div>
          ))}
        </div>
        <div className="max-h-[88vh]">{chart(stage / 2)}</div>
      </div>
    </Pinned>
  );
}

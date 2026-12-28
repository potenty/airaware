"use client";

import { useMemo } from "react";
import { FUEL_COLOR, FUEL_SHORT } from "@/lib/palette";
import { people, pct } from "@/lib/format";
import type { Overview } from "@/lib/types";
import { Pinned, stageOf, useScrolly } from "../Scrolly";
import { Caveat, EvidenceTag } from "../ui";

const N = 1000, COLS = 40, ROWS = 25, GAP = 20, VBW = 47 * GAP;
const GRID_X = (VBW - COLS * GAP) / 2;

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Largest-remainder rounding of shares to exactly N dots. */
function allocateDots(shares: { fuel: string; value: number; clean: boolean | null }[]) {
  const total = shares.reduce((a, s) => a + s.value, 0);
  const raw = shares.map((s) => ({ ...s, exact: (s.value / total) * N }));
  const out = raw.map((r) => ({ ...r, n: Math.floor(r.exact) }));
  let left = N - out.reduce((a, r) => a + r.n, 0);
  [...out].sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).forEach((r) => { if (left > 0) { r.n++; left--; } });
  return out;
}

interface Dot { fuel: string; clean: boolean | null; g: [number, number]; s: [number, number] }

function layout(alloc: ReturnType<typeof allocateDots>): { dots: Dot[]; starts: number[]; counts: number[] } {
  const list: { fuel: string; clean: boolean | null }[] = [];
  alloc.forEach((a) => { for (let i = 0; i < a.n; i++) list.push({ fuel: a.fuel, clean: a.clean }); });
  // grid positions: a seeded shuffle, so stage 1 reads as a mixed population
  const rnd = mulberry(7);
  const pos = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pos[i], pos[j]] = [pos[j], pos[i]]; }
  // stage 2 groups: clean | polluting | no estimate, each filled column by column
  const groups: (boolean | null)[] = [true, false, null];
  const counts = groups.map((g) => list.filter((d) => d.clean === g).length);
  const cols = counts.map((c) => Math.ceil(c / ROWS));
  const width = (cols.reduce((a, b) => a + b, 0) + 2 * (cols.filter((c) => c > 0).length - 1)) * GAP;
  const starts: number[] = [];
  let x = (VBW - width) / 2;
  cols.forEach((c) => { starts.push(x); x += c > 0 ? (c + 2) * GAP : 0; });
  const idx = [0, 0, 0];
  const dots = list.map((d, i) => {
    const p = pos[i];
    const g: [number, number] = [GRID_X + (p % COLS) * GAP + GAP / 2, Math.floor(p / COLS) * GAP + GAP / 2];
    const gi = groups.indexOf(d.clean);
    const k = idx[gi]++;
    const s: [number, number] = [starts[gi] + Math.floor(k / ROWS) * GAP + GAP / 2, (k % ROWS) * GAP + GAP / 2];
    return { ...d, g, s };
  });
  return { dots, starts, counts };
}

function Grid({ dots, stage, label, starts, counts }: { dots: Dot[]; stage: number; label: string; starts: number[]; counts: number[] }) {
  const names = ["clean fuels", "polluting fuels", "no estimate"];
  return (
    <>
    <svg viewBox={`0 0 ${VBW} ${ROWS * GAP + 30}`} className="block h-auto w-full" role="img" aria-label={label}>
      {stage >= 2 && counts.map((c, i) => {
        if (c <= 0) return null;
        const last = i === counts.length - 1 || counts.slice(i + 1).every((x) => x <= 0);
        // the last group can be a single column: anchor its label to the right edge so it stays inside
        return <text key={i} className="hidden md:block" x={last ? VBW - 4 : starts[i] + 4} textAnchor={last ? "end" : "start"} y={ROWS * GAP + 22} fontSize="13" fill="var(--ink-2)">{names[i]} · {c}</text>;
      })}
      {dots.map((d, i) => {
        const [x, y] = stage >= 2 ? d.s : d.g;
        const lit = stage >= 1;
        return (
          <circle key={i} r={lit ? 5.6 : 4.4} cx={0} cy={0}
            fill={lit ? FUEL_COLOR[d.fuel] : "#5d534b"}
            stroke={lit && d.fuel === "no_estimate" ? "#8f857b" : "none"}
            opacity={lit ? (stage >= 2 && d.clean ? 0.6 : 0.95) : 0.55}
            style={{ transform: `translate(${x}px, ${y}px)`, transition: `transform 1100ms cubic-bezier(.3,.7,.2,1) ${(i % 40) * 9}ms, fill 600ms ${(i % 37) * 6}ms, opacity 600ms` }} />
        );
      })}
    </svg>
    {stage >= 2 && (
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2 md:hidden" aria-hidden="true">
        {counts.map((c, i) => c > 0 && <li key={i}>{names[i]} · <span className="tnum text-ink">{c}</span></li>)}
      </ul>
    )}
    </>
  );
}

export default function ExposureDots({ ov }: { ov: Overview }) {
  const sc = useScrolly();
  const cats = ov.dots.categories;
  const alloc = useMemo(() => allocateDots(cats.filter((c) => c.people > 0).map((c) => ({ fuel: c.fuel, clean: c.clean, value: c.people }))), [cats]);
  const { dots, starts, counts } = useMemo(() => layout(alloc), [alloc]);
  const pop = ov.dots.population;
  const perDot = pop / N;
  const pollutingDots = alloc.filter((a) => a.clean === false).reduce((a, r) => a + r.n, 0);
  const pollutingShare = (ov.dots.polluting_people / pop) * 100;
  const yr = ov.dots.year;
  const stage = sc.pinned ? stageOf(sc.progress, 3) : 2;

  const texts = [
    <div key="0">
      <p className="kicker">Scale of exposure · {yr}</p>
      <p className="font-display mt-4 text-3xl font-light lowercase leading-tight sm:text-4xl">1,000 dots: everyone alive.</p>
      <p className="mt-4 text-ink-2">Each dot stands for about <span className="tnum text-ink">{people(perDot)}</span> people — the {people(pop)} living in the {ov.kpis.geographies_total} economies in the data (UN estimates).</p>
      <EvidenceTag e="modeled" className="mt-3" />
    </div>,
    <div key="1">
      <p className="font-display text-3xl font-light lowercase leading-tight sm:text-4xl">lit by the fuel each household cooks with.</p>
      <ul className="mt-5 space-y-1.5 text-[14px]">
        {alloc.map((a) => (
          <li key={a.fuel} className="flex items-center justify-between gap-6 text-ink-2">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: FUEL_COLOR[a.fuel], boxShadow: a.fuel === "no_estimate" ? "0 0 0 1px #8f857b" : undefined }} />{FUEL_SHORT[a.fuel]}</span>
            <span className="tnum text-ink">{a.n} dots · {people(a.value, { short: true })}</span>
          </li>
        ))}
      </ul>
    </div>,
    <div key="2">
      <p className="font-display text-3xl font-light lowercase leading-tight sm:text-4xl">
        <span className="tnum text-ember-hi">{pollutingDots}</span> of every 1,000 people cook mainly with polluting fuels.
      </p>
      <p className="mt-4 text-ink-2">Wood and other biomass, charcoal, coal and kerosene: about {people(ov.dots.polluting_people)} people, {pct(pollutingShare)} of humanity in {yr}.</p>
      <EvidenceTag e="derived" className="mt-3" />
      <Caveat className="mt-4">
        {ov.dots.note} Primary fuel is a proxy for exposure, not a measurement of the air.
      </Caveat>
    </div>,
  ];

  if (!sc.pinned) {
    return (
      <Pinned scrolly={sc} label="Scale of exposure">
        <div className="mx-auto max-w-6xl space-y-12 px-5 py-16 sm:px-10">
          {[0, 1, 2].map((s) => (
            <div key={s} className="grid gap-6 md:grid-cols-[1fr_1.4fr]">
              {texts[s]}
              {s > 0 && <Grid dots={dots} starts={starts} counts={counts} stage={s} label={s === 1 ? "Dots coloured by primary cooking fuel" : "Dots grouped into clean and polluting fuels"} />}
            </div>
          ))}
        </div>
      </Pinned>
    );
  }
  return (
    <Pinned scrolly={sc} label="Scale of exposure">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-14 px-10">
        <div className="relative min-h-[22rem]" aria-live="polite">
          {texts.map((t, i) => (
            <div key={i} className="absolute inset-0 transition-all duration-700" style={{ opacity: stage === i ? 1 : 0, transform: `translate3d(0, ${(i - stage) * 18}px, 0)`, visibility: stage === i ? "visible" : "hidden" }}>
              {t}
            </div>
          ))}
        </div>
        <Grid dots={dots} starts={starts} counts={counts} stage={stage} label={`${N} dots representing world population; ${pollutingDots} use polluting fuels`} />
      </div>
    </Pinned>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Pinned, stageOf, useScrolly } from "../Scrolly";

/**
 * "How it works" — one schematic shown in three beats, with the same six objects throughout.
 * The countries and numbers are INVENTED for illustration; nothing here is data.
 */

type Sig = "exposure" | "vulnerability" | "access";
const SIGS: { id: Sig; label: string; color: string }[] = [
  { id: "exposure", label: "smoke exposure", color: "#d9722a" },
  { id: "vulnerability", label: "vulnerability", color: "#c8579a" },
  { id: "access", label: "hard to reach", color: "#5f8fe0" },
];
const NODES: { id: string; v: Record<Sig, number>; cloud: [number, number] }[] = [
  { id: "A", v: { exposure: 0.95, vulnerability: 0.3, access: 0.45 }, cloud: [190, 150] },
  { id: "B", v: { exposure: 0.45, vulnerability: 0.9, access: 0.8 }, cloud: [430, 105] },
  { id: "C", v: { exposure: 0.8, vulnerability: 0.6, access: 0.5 }, cloud: [720, 165] },
  { id: "D", v: { exposure: 0.3, vulnerability: 0.8, access: 0.85 }, cloud: [270, 385] },
  { id: "E", v: { exposure: 0.7, vulnerability: 0.25, access: 0.35 }, cloud: [560, 330] },
  { id: "F", v: { exposure: 0.55, vulnerability: 0.45, access: 0.65 }, cloud: [810, 400] },
];
const OBJECTIVES = {
  equal: { label: "equal weights", w: { exposure: 1 / 3, vulnerability: 1 / 3, access: 1 / 3 } },
  exposed: { label: "most exposed first", w: { exposure: 0.6, vulnerability: 0.2, access: 0.2 } },
} as const;
type Obj = keyof typeof OBJECTIVES;
const UNITS = [4, 3, 3, 2]; // budget units given to ranks 1–4; ranks 5–6 get none
const ROW0 = 78, ROWH = 70, NODE_X = 150, BAR_X = 205, BAR_W = 430, UNIT_X = 700;

function rank(obj: Obj) {
  const w = OBJECTIVES[obj].w;
  const scored = NODES.map((n) => ({ id: n.id, score: SIGS.reduce((a, s) => a + w[s.id] * n.v[s.id], 0) }));
  scored.sort((a, b) => b.score - a.score);
  return Object.fromEntries(scored.map((s, i) => [s.id, { rank: i, score: s.score }])) as Record<string, { rank: number; score: number }>;
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
}
const SECTOR: Record<Sig, number> = { exposure: -90, vulnerability: 30, access: 150 };
const SPAN = 100;

const CAPTIONS = [
  { k: "1", t: "Each country carries separate signals: how much smoke people breathe, how vulnerable they are, and how hard clean cooking is to reach." },
  { k: "2", t: "Weigh the signals and they add up to one score. The scattered countries resolve into a single priority order." },
  { k: "3", t: "A budget flows down that order: the top gets most, the bottom may get nothing." },
  { k: "3", t: "Now optimise for something else — the most exposed first. Same countries, same budget, a different answer." },
];

function Scene({ stage, obj }: { stage: number; obj: Obj }) {
  const eq = useMemo(() => rank("equal"), []);
  const r = useMemo(() => rank(obj), [obj]);
  const w = OBJECTIVES[obj].w;
  const listed = stage >= 1;
  const funded = stage >= 2;
  const switched = obj !== "equal";
  const rowY = (k: number) => ROW0 + k * ROWH;

  // budget units: pile (stage ≤1) → rows by rank
  const units: { key: string; x: number; y: number }[] = [];
  let u = 0;
  UNITS.forEach((n, rk) => {
    for (let j = 0; j < n; j++, u++) {
      const pile: [number, number] = [UNIT_X + 40 + (u % 4) * 26, 150 + Math.floor(u / 4) * 26];
      units.push({ key: `u${u}`, x: funded ? UNIT_X + j * 26 : pile[0], y: funded ? rowY(rk) - 9 : pile[1] });
    }
  });

  return (
    <svg viewBox="0 0 960 520" className="h-auto w-full" aria-hidden="true">
      {/* budget label */}
      <g style={{ opacity: listed ? 1 : 0, transition: "opacity 500ms" }}>
        <text x={UNIT_X} y={funded ? 40 : 130} className="fill-ink-3 text-[13px]" style={{ transition: "all 700ms" }}>budget · 12 units</text>
      </g>
      {units.map((p) => (
        <rect key={p.key} width={18} height={18} rx={4} className="fill-ember-hi"
          style={{ transform: `translate(${p.x}px, ${p.y}px)`, opacity: listed ? 0.95 : 0, transition: "transform 900ms cubic-bezier(.6,0,.2,1), opacity 500ms" }} />
      ))}
      {NODES.map((n) => {
        const k = r[n.id].rank;
        const [x, y] = listed ? [NODE_X, rowY(k)] : n.cloud;
        const delta = eq[n.id].rank - k; // + = rose
        let off = 0;
        return (
          <g key={n.id} style={{ transform: `translate(${x}px, ${y}px)`, transition: "transform 900ms cubic-bezier(.6,0,.2,1)" }}>
            {/* signals as arcs around the node (stage 0) */}
            {SIGS.map((s) => {
              const c = SECTOR[s.id];
              return (
                <g key={s.id} style={{ opacity: listed ? 0 : 1, transition: "opacity 500ms" }}>
                  <path d={arc(0, 0, 40, c - SPAN / 2, c + SPAN / 2)} fill="none" stroke="var(--hair)" strokeWidth={6} strokeLinecap="round" />
                  <path d={arc(0, 0, 40, c - SPAN / 2, c - SPAN / 2 + Math.max(4, n.v[s.id] * SPAN))} fill="none" stroke={s.color} strokeWidth={6} strokeLinecap="round" />
                </g>
              );
            })}
            <circle r={24} className="fill-raise" stroke="var(--ink-3)" strokeWidth={1.2} />
            <text textAnchor="middle" dy="0.36em" className="fill-ink font-display text-[20px]">{n.id}</text>
            {/* rank number */}
            <text x={-58} dy="0.36em" textAnchor="end" className="fill-ink-3 tnum text-[14px]" style={{ opacity: listed ? 1 : 0, transition: "opacity 500ms" }}>{k + 1}</text>
            {/* combined score: stacked contributions, same hues as the arcs */}
            <g transform={`translate(${BAR_X - NODE_X}, -7)`} style={{ opacity: listed ? 1 : 0, transition: "opacity 600ms 200ms" }}>
              {SIGS.map((s) => {
                const len = Math.max(0, w[s.id] * n.v[s.id] * BAR_W - 2);
                const el = <rect key={s.id} height={14} rx={3} fill={s.color} style={{ transform: `translateX(${off}px)`, width: len, transition: "width 900ms, transform 900ms" }} />;
                off += len + 2;
                return el;
              })}
            </g>
            {/* rose / fell after the objective switch */}
            {switched && delta !== 0 && (
              <text x={-92} dy="0.36em" textAnchor="end" className={`tnum text-[13px] ${delta > 0 ? "fill-cool" : "fill-severe"}`}>
                {delta > 0 ? `▲${delta}` : `▼${-delta}`}
              </text>
            )}
            {funded && k >= UNITS.length && (
              <text x={UNIT_X - NODE_X} dy="0.36em" className="fill-ink-3 text-[13px]">no units</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Legend({ obj }: { obj: Obj }) {
  const w = OBJECTIVES[obj].w;
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-ink-2">
      {SIGS.map((s) => (
        <li key={s.id} className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-5 rounded-full" style={{ background: s.color }} />{s.label}
          <span className="tnum text-ink-3">×{w[s.id].toFixed(2)}</span>
        </li>
      ))}
    </ul>
  );
}

function ObjToggle({ obj, setObj }: { obj: Obj; setObj: (o: Obj) => void }) {
  return (
    <div role="group" aria-label="What to optimise for" className="flex flex-wrap items-center gap-2 text-[13px]">
      <span className="text-ink-3">optimise for</span>
      {(Object.keys(OBJECTIVES) as Obj[]).map((o) => (
        <button key={o} type="button" aria-pressed={obj === o} onClick={() => setObj(o)}
          className={`rounded-full px-3 py-1 transition-colors ${obj === o ? "bg-ember text-bg" : "text-ink-2 ring-1 ring-[var(--hair)] hover:text-ink"}`}>
          {OBJECTIVES[o].label}
        </button>
      ))}
    </div>
  );
}

const Tag = () => (
  <span className="rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider text-ink-2 ring-1 ring-[var(--hair)]">illustrative · invented countries</span>
);

function DataTable() {
  return (
    <div className="sr-only"><table>
      <caption>Illustrative example with invented countries A–F (not data)</caption>
      <thead><tr><th>Country</th>{SIGS.map((s) => <th key={s.id}>{s.label} (0–1)</th>)}<th>Rank, equal weights</th><th>Rank, most exposed first</th></tr></thead>
      <tbody>
        {NODES.map((n) => <tr key={n.id}><td>{n.id}</td>{SIGS.map((s) => <td key={s.id}>{n.v[s.id]}</td>)}<td>{rank("equal")[n.id].rank + 1}</td><td>{rank("exposed")[n.id].rank + 1}</td></tr>)}
      </tbody>
    </table></div>
  );
}

export default function HowItWorks() {
  const scrolly = useScrolly();
  const stage = scrolly.pinned ? stageOf(scrolly.progress, 4) : -1;
  // a manual choice holds only for the stage it was made in
  const [manual, setManual] = useState<{ stage: number; obj: Obj } | null>(null);
  const autoObj: Obj = stage >= 3 ? "exposed" : "equal";
  const obj = manual && manual.stage === stage ? manual.obj : autoObj;

  const head = (
    <div className="max-w-xl">
      <p className="kicker">How it works</p>
      <h2 className="font-display mt-3 text-[clamp(1.9rem,3vw,2.7rem)] font-light lowercase leading-[1.04]">signals, a ranking, a budget — and a choice</h2>
      <div className="mt-4"><Tag /></div>
    </div>
  );

  if (!scrolly.pinned) {
    // small screens / reduced motion: the same visual three times, stacked in final state
    return (
      <Pinned scrolly={scrolly} label="How AirAware works, in three steps">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
          {head}
          <ol className="mt-10 space-y-14">
            {[0, 1, 2].map((s) => (
              <li key={s}>
                <p className="font-display text-ink-3 text-sm">{s + 1} / 3</p>
                <p className="mt-1 max-w-xl text-ink">{CAPTIONS[s].t}</p>
                {s === 2 && <p className="mt-1 max-w-xl text-ink-2">{CAPTIONS[3].t}</p>}
                <div className="mt-4"><Scene stage={s} obj={s === 2 ? (manual?.stage === -1 ? manual.obj : "exposed") : "equal"} /></div>
                {s === 0 && <Legend obj="equal" />}
                {s === 2 && <div className="mt-3 space-y-3"><ObjToggle obj={manual?.stage === -1 ? manual.obj : "exposed"} setObj={(o) => setManual({ stage: -1, obj: o })} /><Legend obj={manual?.stage === -1 ? manual.obj : "exposed"} /></div>}
              </li>
            ))}
          </ol>
          <DataTable />
        </div>
      </Pinned>
    );
  }

  const cap = CAPTIONS[stage];
  return (
    <Pinned scrolly={scrolly} label="How AirAware works, in three steps" length={400}>
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-10 lg:grid-cols-[25rem_1fr]">
        <div>
          {head}
          <ol className="mt-8 space-y-4" aria-live="polite">
            {CAPTIONS.slice(0, 3).map((c, i) => {
              const active = Math.min(stage, 2) === i;
              return (
                <li key={i} className={`grid grid-cols-[2rem_1fr] transition-opacity duration-500 ${active ? "opacity-100" : "opacity-35"}`}>
                  <span className="font-display tnum text-ink-3">{c.k}</span>
                  <span className="text-[15px] leading-relaxed text-ink">{i === 2 && stage === 3 ? cap.t : c.t}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-8 space-y-3">
            {stage >= 2 && <ObjToggle obj={obj} setObj={(o) => setManual({ stage, obj: o })} />}
            <Legend obj={obj} />
          </div>
        </div>
        <div className="relative">
          <Scene stage={stage} obj={obj} />
          <p className="mt-2 text-[12px] text-ink-3">Schematic with invented countries A–F and invented values. Real rankings use five pillars and stated weights — see Allocate and Evidence.</p>
        </div>
        <DataTable />
      </div>
    </Pinned>
  );
}

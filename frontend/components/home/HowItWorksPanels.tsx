"use client";

import { useEffect, useMemo, useState } from "react";
import { EvidenceTag, useInView } from "../ui";
import { api } from "@/lib/api";
import type { HowItWorks } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

/**
 * "How it works": one small drawing shown three times, side by side, with the same six
 * real countries in each, so the reader sees what moved. Signal values and ranks come from
 * /api/how-it-works (real pillar scores, two of the five real strategies). Only the
 * twelve-unit budget is illustrative.
 */

type Sig = "exposure" | "vulnerability" | "access";
const SIGS: { id: Sig; label: string; color: string }[] = [
  { id: "exposure", label: "smoke exposure", color: "#d9722a" },
  { id: "vulnerability", label: "vulnerability", color: "#c8579a" },
  { id: "access", label: "hard to reach", color: "#5f8fe0" },
];
const CLOUD: [number, number][] = [[72, 70], [200, 56], [326, 84], [104, 214], [236, 182], [334, 238]];
type Obj = "equity" | "exposure";
const OBJS: Obj[] = ["equity", "exposure"];
type Node = { id: string; name: string; v: Record<Sig, number>; cloud: [number, number] };
const UNITS = [4, 3, 3, 2]; // 12 budget units to ranks 1–4; ranks 5–6 get none

// compact drawing: 400 × 300 units, so 15-unit text is ~13px at phone width
const VB_W = 400, VB_H = 300, ROW0 = 28, ROWH = 48, NODE_X = 62, BAR_X = 92, BAR_W = 210, UNIT_X = 314, U = 15, UG = 4;


function arc(r: number, a0: number, a1: number) {
  const p = (a: number) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
}
const SECTOR: Record<Sig, number> = { exposure: -90, vulnerability: 30, access: 150 };
const SPAN = 100;
const EASE = "cubic-bezier(.6,0,.2,1)";

/** stage 0 = signals, 1 = ranked, 2 = funded */
function Scene({ stage, obj, label, d, nodes }: { stage: 0 | 1 | 2; obj: Obj; label: string; d: HowItWorks; nodes: Node[] }) {
  const r = d.strategies[obj].rank;
  const w = d.strategies[obj].weights;
  const listed = stage >= 1, funded = stage === 2;
  const rowY = (k: number) => ROW0 + k * ROWH;
  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="h-auto w-full" role="img" aria-label={label}>
      {nodes.map((n) => {
        const k = r[n.id];
        const [x, y] = listed ? [NODE_X, rowY(k)] : n.cloud;
        const delta = d.strategies.equity.rank[n.id] - k; // + = rose after the switch
        const units = funded ? UNITS[k] ?? 0 : 0;
        let off = 0;
        return (
          <g key={n.id} style={{ transform: `translate(${x}px, ${y}px)`, transition: `transform 900ms ${EASE}` }}>
            {!listed && SIGS.map((s) => {
              const c = SECTOR[s.id];
              return (
                <g key={s.id}>
                  <path d={arc(30, c - SPAN / 2, c + SPAN / 2)} fill="none" stroke="var(--hair)" strokeWidth={6} strokeLinecap="round" />
                  <path d={arc(30, c - SPAN / 2, c - SPAN / 2 + Math.max(6, n.v[s.id] * SPAN))} fill="none" stroke={s.color} strokeWidth={6} strokeLinecap="round" />
                </g>
              );
            })}
            <circle r={18} className="fill-raise" stroke="var(--ink-2)" strokeWidth={1.4} />
            <text textAnchor="middle" dy="0.36em" className="fill-ink font-display" fontSize={11}>{n.id}</text>
            {listed && (
              <g transform={`translate(${BAR_X - NODE_X}, -6)`}>
                {SIGS.map((s) => {
                  const len = Math.max(0, w[s.id] * n.v[s.id] * BAR_W - 2);
                  const el = <rect key={s.id} height={12} rx={3} fill={s.color} style={{ transform: `translateX(${off}px)`, width: len, transition: `width 900ms ${EASE}, transform 900ms ${EASE}` }} />;
                  off += len + 2;
                  return el;
                })}
              </g>
            )}
            {funded && Array.from({ length: 4 }, (_, j) => (
              <rect key={j} x={UNIT_X - NODE_X + j * (U + UG)} y={-U / 2} width={U} height={U} rx={3}
                className={j < units ? "fill-ember-hi" : "fill-none"} stroke={j < units ? "none" : "var(--hair)"} strokeDasharray={j < units ? undefined : "3 3"}
                style={{ transition: "fill 500ms, stroke 500ms" }} />
            ))}
            {funded && obj !== "equity" && delta !== 0 && (
              <text x={-28} dy="0.36em" textAnchor="end" fontSize={14} className={`tnum ${delta > 0 ? "fill-cool" : "fill-severe"}`}>
                {delta > 0 ? `▲${delta}` : `▼${-delta}`}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2" aria-label="The three signals">
      {SIGS.map((s) => <li key={s.id} className="flex items-center gap-2"><span className="inline-block h-2.5 w-5 rounded-full" style={{ background: s.color }} />{s.label}</li>)}
      <li className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-[3px] bg-ember-hi" />one budget unit</li>
    </ul>
  );
}

function DataTable({ d, nodes }: { d: HowItWorks; nodes: Node[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>Six real countries, {d.strategies.equity.label} and {d.strategies.exposure.label} ranks among these six (pillar scores 0–1)</caption>
        <thead><tr><th>Country</th>{SIGS.map((s) => <th key={s.id}>{s.label} (0–1)</th>)}<th>Rank, {d.strategies.equity.label}</th><th>Rank, {d.strategies.exposure.label}</th></tr></thead>
        <tbody>{nodes.map((n) => <tr key={n.id}><td>{n.name}</td>{SIGS.map((s) => <td key={s.id}>{n.v[s.id].toFixed(2)}</td>)}<td>{d.strategies.equity.rank[n.id] + 1}</td><td>{d.strategies.exposure.rank[n.id] + 1}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export default function HowItWorksPanels() {
  const [ref, inView] = useInView<HTMLElement>({ threshold: 0.35 });
  const [obj, setObj] = useState<Obj>("equity");
  const [touched, setTouched] = useState(false);
  const d = useAsync(() => api.howItWorks(), []).data;
  // once in view, switch the strategy by itself (unless the reader already chose)
  useEffect(() => {
    if (!inView || touched || !d) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setObj("exposure"), reduced ? 0 : 1800);
    return () => window.clearTimeout(t);
  }, [inView, touched, d]);
  const choose = (o: Obj) => { setTouched(true); setObj(o); };

  const nodes: Node[] = useMemo(() => (d ? d.countries.map((c, i) => ({ id: c.iso3, name: c.name, v: c.v, cloud: CLOUD[i] })) : []), [d]);
  const nm = (id: string) => nodes.find((n) => n.id === id)?.name ?? id;
  const moved = d ? nodes.map((n) => ({ id: n.id, d: d.strategies.equity.rank[n.id] - d.strategies.exposure.rank[n.id] })).filter((m) => m.d !== 0) : [];
  const up = moved.filter((m) => m.d > 0).sort((a, b) => b.d - a.d)[0];
  const down = moved.filter((m) => m.d < 0).sort((a, b) => a.d - b.d)[0];
  const L = (o: Obj) => d?.strategies[o].label ?? o;

  const panels = [
    { h: "Each country carries signals", t: "How many people cook with polluting fuels, how vulnerable they are, how hard clean cooking is to reach. Longer arc, stronger signal. These are the real 2024 scores." },
    { h: "They combine into one order", t: `Weigh the signals and add them up. The scattered countries line up, most urgent at the top. Here the weights are ${L("equity")}'s.` },
    {
      h: "A budget follows the order",
      t: obj === "equity"
        ? "Twelve units of an illustrative budget go down the list: four to the top, fewer below, none to the last two."
        : `Same budget, now under ${L("exposure")}. ${up ? `${nm(up.id)} rises ${up.d} place${up.d > 1 ? "s" : ""}` : ""}${down ? `, ${nm(down.id)} falls ${-down.d}` : ""}. The answer depends on what you optimise for.`,
    },
  ];

  return (
    <section ref={ref} aria-labelledby="how-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="kicker">How it works</p>
            <h2 id="how-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">signals, a ranking, a budget — and a choice</h2>
            <p className="mt-4 flex items-center gap-3"><span className="rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider text-ink-2 ring-1 ring-[var(--hair)]">six real countries · 2024</span><EvidenceTag e="derived" /></p>
          </div>
          <Legend />
        </div>
        {d ? (
          <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
            {panels.map((p, i) => (
              <li key={i} className="flex flex-col">
                <Scene d={d} nodes={nodes} stage={i as 0 | 1 | 2} obj={i === 2 ? obj : "equity"}
                  label={i === 0 ? "Six countries, each with three signal arcs" : i === 1 ? `The same countries ranked by combined score, ${L("equity")}` : `The same countries with budget units, ranked by ${L(obj)}`} />
                <p className="font-display mt-5 text-ink-3 text-sm tnum">{i + 1}</p>
                <h3 className="mt-1 text-lg text-ink">{p.h}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2" aria-live={i === 2 ? "polite" : undefined}>{p.t}</p>
                {i === 2 && (
                  <div role="group" aria-label="Strategy" className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="text-ink-3">strategy</span>
                    {OBJS.map((o) => (
                      <button key={o} type="button" aria-pressed={obj === o} onClick={() => choose(o)}
                        className={`rounded-full px-3 py-1.5 transition-colors ${obj === o ? "bg-ember text-bg" : "text-ink-2 ring-1 ring-[var(--hair)] hover:text-ink"}`}>
                        {L(o)}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        ) : <div className="mt-12 h-[320px]" aria-hidden />}
        <p className="mt-10 max-w-4xl text-[13px] text-ink-3">
          {nodes.length ? <>{nodes.map((n) => `${n.id} ${n.name}`).join(" · ")}. </> : null}
          Real 2024 pillar scores; ranks are among these six only, not the global ranking. {L("equity")} and {L("exposure")} are two of AirAware&rsquo;s five
          strategies; the full ranking uses five pillars, and the budget here is illustrative. <a className="underline decoration-[var(--hair)] underline-offset-4" href="/allocate">Try all five</a>.
        </p>
        {d && <DataTable d={d} nodes={nodes} />}
      </div>
    </section>
  );
}

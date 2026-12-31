"use client";

import { useEffect, useMemo, useState } from "react";
import { EvidenceTag } from "./ui";
import { api } from "@/lib/api";
import type { Kitchen } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

type P = { emission: number; vented: boolean; volume: number; aer: number; burn: number };
const DEFAULTS: P = { emission: 1.75, vented: false, volume: 30, aer: 15, burn: 4 };
const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";

// Emission slider on a log scale, 0.1 to 200 mg/min.
const E_MIN = Math.log10(0.1), E_MAX = Math.log10(200);
const toE = (t: number) => Number((10 ** (E_MIN + (t / 1000) * (E_MAX - E_MIN))).toPrecision(2));
const fromE = (e: number) => Math.round(((Math.log10(e) - E_MIN) / (E_MAX - E_MIN)) * 1000);

function useDebounced<T>(v: T, ms = 180): T {
  const [d, setD] = useState(v);
  useEffect(() => { const t = window.setTimeout(() => setD(v), ms); return () => window.clearTimeout(t); }, [v, ms]);
  return d;
}

function Slider({ label, value, min, max, step, onChange, format, note }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string; note?: string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-[14px]"><span className="text-ink">{label}</span><span className="tnum text-ink-2">{format(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-[var(--ember)]" />
      {note && <span className="block text-[12px] text-ink-3">{note}</span>}
    </label>
  );
}

const clock = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** 24 hours of kitchen PM2.5, current settings as a solid line and a pinned comparison as a dashed one. */
function Curve({ now, pinned }: { now: Kitchen; pinned: Kitchen | null }) {
  const W = 720, H = 240, L = 48, R = 12, T = 12, B = 28;
  const step = now.step_min;
  const ymax = useMemo(() => {
    const m = Math.max(now.peak, pinned?.peak ?? 0, 1);
    const mag = 10 ** Math.floor(Math.log10(m));
    return Math.ceil(m / mag) * mag;
  }, [now.peak, pinned?.peak]);
  const x = (i: number) => L + (i / (now.curve.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / ymax) * (H - T - B);
  const path = (c: number[]) => c.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const [hover, setHover] = useState<number | null>(null);
  const ticks = [0, ymax / 2, ymax];
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label={`Simulated kitchen fine-particle level over 24 hours: peak ${now.peak} micrograms per cubic metre, 24-hour average ${now.mean24}.`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - L) / (W - L - R)) * (now.curve.length - 1));
          setHover(i >= 0 && i < now.curve.length ? i : null);
        }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--hair-2)" />
            <text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize={10} className="tnum fill-ink-3">{Math.round(t)}</text>
          </g>
        ))}
        {[0, 6, 12, 18, 24].map((h) => (
          <text key={h} x={x((h * 60) / step)} y={H - 8} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"} fontSize={10} className="tnum fill-ink-3">{String(h).padStart(2, "0")}:00</text>
        ))}
        {pinned && <path d={path(pinned.curve)} fill="none" stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="4 4" />}
        <path d={path(now.curve)} fill="none" stroke="var(--ember)" strokeWidth={2} strokeLinejoin="round" />
        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--ink-3)" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(now.curve[hover])} r={4} fill="var(--ember)" stroke="var(--bg)" strokeWidth={2} />
          </>
        )}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute top-2 rounded bg-raise/95 px-3 py-2 text-[12px] ring-1 ring-[var(--hair)]"
          style={{ left: `${Math.min(70, (x(hover) / W) * 100)}%` }}>
          <p className="tnum text-ink">{clock(hover * step)}</p>
          <p className="tnum text-ink-2">now: {Math.round(now.curve[hover])} µg/m³</p>
          {pinned && <p className="tnum text-ink-3">pinned: {Math.round(pinned.curve[hover])} µg/m³</p>}
        </div>
      )}
      <p className="mt-1 text-[12px] text-ink-3">Fine particles (PM2.5) in the kitchen air, µg/m³, hour by hour. Fires at 07:00, 12:00 and 18:00, sharing the hours you set.</p>
    </div>
  );
}

const SHORT: Record<string, string> = { chulha: "Wood chulha", g3300_field: "Rocket, in homes", g3300_lab: "Rocket, lab", lpg: "LPG" };

// Log scale 1 to 10,000 ug/m3, as a CSS percentage.
const logX = (v: number) => `${(Math.log10(Math.max(1, Math.min(10000, v))) / 4) * 100}%`;

function RangeBar({ r, cls }: { r: { p10: number; median: number; p90: number }; cls: string }) {
  return (
    <div className="relative h-3">
      <div className={`absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full ${cls}`} style={{ left: logX(r.p10), width: `calc(${logX(r.p90)} - ${logX(r.p10)})` }} />
      <div className="absolute top-0 h-3 w-0.5 bg-ink" style={{ left: logX(r.median) }} />
    </div>
  );
}

/** The stove's 10th-90th percentile range on a log scale, with WHO's levels and the measured solid-fuel mean marked. */
function Spread({ s, pinned }: { s: NonNullable<Kitchen["stove_spread"]>; pinned: Kitchen["stove_spread"] }) {
  const marks: [number, string][] = [[10, "10"], [35, "35"], [972, "972 measured (solid fuel)"]];
  return (
    <figure className="mt-4" aria-label={`Middle 80% of kitchens from ${s.p10} to ${s.p90} micrograms per cubic metre, median ${s.median}.`}>
      <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-[11.5px]">
        {pinned && pinned.stove !== s.stove && (<><span className="truncate text-ink-3" title={pinned.label}>Pinned: {SHORT[pinned.stove] ?? pinned.label}</span><RangeBar r={pinned} cls="bg-[var(--ink-3)] opacity-70" /></>)}
        <span className="truncate text-ink-2" title={s.label}>{SHORT[s.stove] ?? s.label}</span><RangeBar r={s} cls="bg-ember" />
        <span />
        <div className="relative h-8">
          {marks.map(([v, t]) => (
            <span key={v} className={`absolute top-0 whitespace-nowrap border-l border-dashed border-[var(--ink-3)] pl-1 pt-1 text-[11px] text-ink-3`} style={{ left: logX(v) }}>{t}</span>
          ))}
        </div>
        <span />
        <p className="flex justify-between text-[11px] text-ink-3"><span>1</span><span>µg/m³, 24-hour kitchen average, log scale</span><span>10,000</span></p>
      </div>
    </figure>
  );
}

/**
 * One kitchen, simulated with WHO's single-zone model (backend: airaware/analytics/kitchen.py).
 * Hypothetical: a model kitchen, never a measurement of a real home. No stove is named, because
 * WHO's per-stove emission rates were not readable; WHO's own targets are marked instead.
 */
export default function KitchenSim() {
  const [p, setP] = useState<P>(DEFAULTS);
  const [pinned, setPinned] = useState<Kitchen | null>(null);
  const q = useDebounced(p);
  // Stove presets come back with every answer; remember them so a matching setting can ask for the stove's own spread.
  const [stoves, setStoves] = useState<Kitchen["stoves"]>([]);
  const stoveId = stoves.find((st) => st.pm25_mg_min === q.emission && st.burn_h === q.burn)?.id ?? null;
  const r = useAsync(() => api.kitchen({ ...q, stove: stoveId }), [q.emission, q.vented, q.volume, q.aer, q.burn, stoveId]);
  const d = r.data;
  // eslint-disable-next-line react-hooks/set-state-in-effect -- keep the preset list once it arrives
  useEffect(() => { if (d && !stoves.length) setStoves(d.stoves); }, [d, stoves.length]);
  const set = (patch: Partial<P>) => setP((s) => ({ ...s, ...patch }));
  const presets = d?.targets.filter((t) => t.vented === p.vented) ?? [];

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="space-y-7">
        {d && (
          <fieldset>
            <legend className="text-[14px] text-ink">Start from a measured stove</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {d.stoves.map((st) => {
                const on = p.emission === st.pm25_mg_min && p.burn === st.burn_h;
                return (
                  <button key={st.id} type="button" aria-pressed={on} onClick={() => set({ emission: st.pm25_mg_min, burn: st.burn_h, vented: false })}
                    className={`rounded-lg px-3 py-1.5 text-left text-[12.5px] leading-snug ring-1 ${on ? "bg-raise text-ink ring-ember" : "text-ink-2 ring-[var(--hair)] hover:text-ink"}`}>
                    {st.label}<span className="block text-[11px] text-ink-3">{st.basis}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
              Sets the smoke and hours from stoves measured in India (Johnson et al. 2011, Table 1 averages). <EvidenceTag e="derived" />
            </p>
          </fieldset>
        )}
        <div>
          <Slider label="Smoke from the stove" value={fromE(p.emission)} min={0} max={1000} step={1} onChange={(t) => set({ emission: toE(t) })}
            format={() => `${p.emission} mg/min`} note="Milligrams of fine particles the fire gives off each minute." />
          <div className="mt-2 flex flex-wrap gap-2">
            {presets.map((t) => (
              <button key={t.id} type="button" onClick={() => set({ emission: t.pm25_mg_min })}
                className={`rounded-full px-3 py-1 text-[12px] ring-1 ${p.emission === t.pm25_mg_min ? "text-ink ring-ember" : "text-ink-2 ring-[var(--hair)] hover:text-ink"}`}>
                {t.label.replace(", vented", "")} · {t.pm25_mg_min}
              </button>
            ))}
          </div>
        </div>
        <fieldset>
          <legend className="text-[14px] text-ink">Chimney or flue</legend>
          <div className="mt-2 flex gap-2">
            {[false, true].map((v) => (
              <button key={String(v)} type="button" aria-pressed={p.vented === v} onClick={() => set({ vented: v })}
                className={`rounded-full px-3.5 py-1.5 text-[13px] ring-1 ${p.vented === v ? "bg-raise text-ink ring-ember" : "text-ink-2 ring-[var(--hair)] hover:text-ink"}`}>
                {v ? "Yes" : "No"}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[12px] text-ink-3">With one, WHO&rsquo;s model assumes a quarter of the smoke still gets into the room on average.</p>
        </fieldset>
        <Slider label="Kitchen size" value={p.volume} min={5} max={100} step={1} onChange={(v) => set({ volume: v })} format={(v) => `${v} m³`} note="WHO's typical kitchen: 30 m³ (range 5–100)." />
        <Slider label="Fresh air" value={p.aer} min={5} max={45} step={1} onChange={(v) => set({ aer: v })} format={(v) => `${v} air changes / hour`}
          note="How many times an hour the room's air is replaced. Open doors, windows and eaves raise it. WHO's typical kitchen: 15 (range 5–45)." />
        <Slider label="Hours the fire burns each day" value={p.burn} min={0.75} max={8} step={0.25} onChange={(v) => set({ burn: v })} format={(v) => `${v} h`} note="WHO's typical: 4 hours (range 0.75–8)." />
        <div className="flex flex-wrap gap-3 text-[13px]">
          <button type="button" onClick={() => d && setPinned(d)} className="aa-btn" disabled={!d}>Pin for comparison</button>
          {pinned && <button type="button" onClick={() => setPinned(null)} className={`text-ink-2 ${a}`}>Clear pin</button>}
          <button type="button" onClick={() => { setP(DEFAULTS); setPinned(null); }} className={`text-ink-2 ${a}`}>Reset</button>
        </div>
      </div>

      <div className="min-w-0" aria-live="polite">
        {r.error && !d && <p className="text-ink-3">The simulation service didn&rsquo;t answer. It may be starting up; move a slider to try again.</p>}
        {!d && !r.error && <p className="text-ink-3">Simulating…</p>}
        {d && (
          <>
            <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
              <div>
                <p className="text-[13px] text-ink-3">24-hour average</p>
                <p className="font-display tnum text-5xl font-light text-ink">{Math.round(d.mean24)}<span className="ml-2 text-base text-ink-3">µg/m³</span></p>
                {pinned && <p className="tnum text-[13px] text-ink-3">pinned: {Math.round(pinned.mean24)} µg/m³</p>}
              </div>
              <div>
                <p className="text-[13px] text-ink-3">Peak while cooking</p>
                <p className="font-display tnum text-3xl font-light text-ink-2">{Math.round(d.peak)}<span className="ml-2 text-sm text-ink-3">µg/m³</span></p>
              </div>
              <EvidenceTag e="hypothetical" />
            </div>
            <p className="mt-3 max-w-2xl text-[14px] text-ink-2">
              WHO set its stove targets so that a kitchen&rsquo;s 24-hour average stays at or below {d.reference.guideline} µg/m³, with {d.reference.it1} as an interim step.
              For scale, kitchens measured in solid-fuel homes averaged about {d.reference.observed_solid_fuel.mean} µg/m³ <EvidenceTag e="observed" />.
            </p>
            <div className="mt-6"><Curve now={d} pinned={pinned} /></div>
            <div className="mt-6 rounded-lg bg-raise/70 p-5 ring-1 ring-[var(--hair)]">
              <p className="text-[15px] text-ink">
                With this much smoke{p.vented ? " and a chimney" : ""}, across {d.kitchens.n.toLocaleString("en")} kitchens with WHO&rsquo;s spread of sizes, fresh air and cooking times:{" "}
                <span className="tnum">{d.kitchens.share_meeting_10}%</span> stay at or below {d.reference.guideline} µg/m³ and <span className="tnum">{d.kitchens.share_meeting_35}%</span> at or below {d.reference.it1}.
              </p>
              <p className="mt-1 flex items-center gap-2 text-[12px] text-ink-3">That spread of kitchens is WHO&rsquo;s input data, measured in India. <EvidenceTag e="modeled" /></p>
              {d.stove_spread && (
                <div className="mt-4 border-t border-[var(--hair)] pt-4">
                  <p className="text-[15px] text-ink">
                    Letting the stove vary too, as it did when measured (its smoke, power, efficiency and how much cooking a day): for this stove ({d.stove_spread.label}{p.vented ? ", with a chimney" : ""}), the middle 80% of kitchens average between <span className="tnum">{d.stove_spread.p10.toLocaleString("en")}</span> and{" "}
                    <span className="tnum">{d.stove_spread.p90.toLocaleString("en")}</span> µg/m³ over a day, with half below <span className="tnum">{d.stove_spread.median.toLocaleString("en")}</span>.
                    {" "}<span className="tnum">{d.stove_spread.share_meeting_10}%</span> stay at or below {d.reference.guideline} and <span className="tnum">{d.stove_spread.share_meeting_35}%</span> at or below {d.reference.it1}.
                  </p>
                  <Spread s={d.stove_spread} pinned={pinned?.stove_spread ?? null} />
                  <p className="mt-1 flex items-center gap-2 text-[12px] text-ink-3">Stove spread from Johnson et al. 2011, Table 1; kitchens from WHO 2014. {d.stove_spread.n.toLocaleString("en")} runs. <EvidenceTag e="modeled" /></p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {d && (
        <details className="text-[13px] text-ink-3 lg:col-span-2">
          <summary className="cursor-pointer text-ink-2">How this works, and how closely it matches WHO</summary>
          <div className="mt-3 max-w-3xl space-y-3">
            <p>
              This is WHO&rsquo;s single-zone model: smoke enters the room, mixes evenly, and leaves at the fresh-air rate. The equation and settings come from WHO&rsquo;s{" "}
              <a className={a} href={d.sources.homes} target="_blank" rel="noreferrer">HOMES model documentation</a> and the{" "}
              <a className={a} href={d.sources.who2014} target="_blank" rel="noreferrer">2014 household fuel combustion guidelines</a> (Table R1.1, Recommendation 1, Annex 5).
              Outdoor air is set to zero so only the stove is counted.
            </p>
            <p>
              The four measured stoves come from the study the model is built on:{" "}
              <a className={a} href={d.sources.johnson2011} target="_blank" rel="noreferrer">Johnson et al. 2011</a>, Atmospheric Environment, Table 1. Each
              button uses the average smoke rate and daily cooking time worked out from that table&rsquo;s averages (the paper&rsquo;s equations 2 and 3).
              Other stoves, such as charcoal, kerosene or a three-stone fire outside India, are not offered because no readable source gives their rates.
            </p>
            <p>
              The paper is frank about error. Checked against real kitchens, the model overestimated carbon monoxide 8-fold for charcoal and 3-fold for kerosene
              in Kenya, and underestimated it by about half for wood stoves in India. The authors think the main cause is the assumption that smoke mixes evenly through the room.
            </p>
            <p>Running the paper&rsquo;s own inputs through our code, next to the paper&rsquo;s published results (24-hour kitchen PM2.5):</p>
            <table className="tnum w-full max-w-xl text-left">
              <thead><tr className="text-ink-2"><th className="py-1 font-normal">Stove</th><th className="font-normal">Median: ours / paper</th><th className="font-normal">≤ 35: ours / paper</th></tr></thead>
              <tbody>
                {d.reproduction.johnson.map((row) => (
                  <tr key={row.id} className="border-t border-[var(--hair-2)]"><td className="py-1">{row.label}</td><td>{row.ours_median} / {row.paper_median}</td><td>{row.ours_35}% / {row.paper_35}%</td></tr>
                ))}
              </tbody>
            </table>
            <p>And at WHO&rsquo;s 2014 targets, next to WHO&rsquo;s published results (share of kitchens meeting each level). WHO used kitchens with less fresh air than the paper (15 against 25 air changes an hour), and this simulator follows WHO:</p>
            <table className="tnum w-full max-w-xl text-left">
              <thead><tr className="text-ink-2"><th className="py-1 font-normal">Target</th><th className="font-normal">≤ 10: ours / WHO</th><th className="font-normal">≤ 35: ours / WHO</th></tr></thead>
              <tbody>
                {d.reproduction.who.map((row) => (
                  <tr key={row.id} className="border-t border-[var(--hair-2)]"><td className="py-1">{row.label}</td><td>{row.ours_10}% / {row.who_10}%</td><td>{row.ours_35}% / {row.who_35}%</td></tr>
                ))}
              </tbody>
            </table>
            <p>
              Against the paper, ours runs within about 13% for the wood stoves in homes and almost exactly for the lab rocket stove and LPG. Against WHO, ours comes out a few points
              lower at the targets and up to 14 points lower at the intermediate targets; WHO&rsquo;s full method was not readable, so exactly how it shaped its distributions is unknown.
              Matching published numbers is a software check, not scientific validation.
            </p>
            <p>WHO notes that kitchens with clean fuels often measure higher than this model predicts, because of other stoves still in use, lamps, and outdoor smoke.</p>
          </div>
        </details>
      )}
    </div>
  );
}

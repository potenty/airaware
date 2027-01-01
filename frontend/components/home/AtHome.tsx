"use client";

import Link from "next/link";
import { EvidenceTag } from "../ui";
import { Pinned, useScrolly } from "../Scrolly";
import { api } from "@/lib/api";
import type { Kitchen } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

/**
 * Home: one day in a model kitchen, drawn as you scroll. A wood chulha and an LPG stove (Johnson et al.
 * 2011, measured in India) in WHO's typical kitchen (30 m3, 15 air changes an hour), run through WHO's
 * single-zone model on the backend. Hypothetical: a model kitchen, not a measurement. Reduced motion
 * or narrow screens see the whole day at once.
 */
const KITCHEN = { vented: false, volume: 30, aer: 15 };

async function pair(): Promise<{ wood: Kitchen; gas: Kitchen } | null> {
  const base = await api.kitchen({ emission: 1.75, burn: 4, ...KITCHEN });
  const w = base.stoves.find((s) => s.id === "chulha"), g = base.stoves.find((s) => s.id === "lpg");
  if (!w || !g) return null;
  const [wood, gas] = await Promise.all([
    api.kitchen({ emission: w.pm25_mg_min, burn: w.burn_h, ...KITCHEN, stove: w.id }),
    api.kitchen({ emission: g.pm25_mg_min, burn: g.burn_h, ...KITCHEN, stove: g.id }),
  ]);
  return { wood, gas };
}

const clock = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;

function Day({ wood, gas, t }: { wood: Kitchen; gas: Kitchen; t: number }) {
  const W = 720, H = 260, L = 8, Rr = 8, T = 16, B = 26;
  const n = wood.curve.length, upto = Math.max(1, Math.round(t * (n - 1)));
  const ymax = Math.ceil(wood.peak / 1000) * 1000;
  const x = (i: number) => L + (i / (n - 1)) * (W - L - Rr);
  const y = (v: number) => T + (1 - v / ymax) * (H - T - B);
  const path = (c: number[]) => c.slice(0, upto + 1).map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const mins = upto * wood.step_min;
  const avg = (c: number[]) => Math.round(c.slice(0, upto + 1).reduce((a, b) => a + b, 0) / (upto + 1));
  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-end gap-x-8 gap-y-2">
        <p className="font-display tnum text-4xl font-light text-ink">{clock(Math.min(mins, 1439))}</p>
        <p className="text-[13px] text-ink-2"><span className="inline-block h-0.5 w-4 bg-ember align-middle" /> wood chulha: <span className="tnum text-ink">{Math.round(wood.curve[upto]).toLocaleString("en")}</span> µg/m³</p>
        <p className="text-[13px] text-ink-2"><span className="inline-block h-0.5 w-4 bg-cool align-middle" /> LPG: <span className="tnum text-ink">{Math.round(gas.curve[upto]).toLocaleString("en")}</span> µg/m³</p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label={`A day in a model kitchen. Wood chulha: 24-hour average ${Math.round(wood.mean24)} micrograms per cubic metre, peaks near ${Math.round(wood.peak)}. LPG: average ${Math.round(gas.mean24)}.`}>
        <line x1={L} x2={W - Rr} y1={y(0)} y2={y(0)} stroke="var(--hair)" />
        {[0, 6, 12, 18, 24].map((h) => (
          <text key={h} x={x((h * 60) / wood.step_min)} y={H - 6} fontSize={11} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"} className="tnum fill-ink-3">{String(h).padStart(2, "0")}:00</text>
        ))}
        <path d={path(wood.curve)} fill="none" stroke="var(--ember)" strokeWidth={2} strokeLinejoin="round" />
        <path d={path(gas.curve)} fill="none" stroke="var(--cool)" strokeWidth={2} strokeLinejoin="round" />
        <text x={W - Rr} y={T} textAnchor="end" fontSize={11} className="tnum fill-ink-3">{ymax.toLocaleString("en")} µg/m³</text>
      </svg>
      <figcaption className="mt-2 text-[13px] text-ink-2">
        Average so far: wood <span className="tnum text-ink">{avg(wood.curve).toLocaleString("en")}</span>, LPG <span className="tnum text-ink">{avg(gas.curve)}</span> µg/m³.
        WHO set its stove targets so a kitchen&rsquo;s day averages 10 or less.
      </figcaption>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
        A model kitchen (WHO&rsquo;s typical: 30 m³, 15 air changes an hour), stoves measured in India (Johnson et al. 2011). Not a measurement of any home. <EvidenceTag e="hypothetical" />
      </p>
    </figure>
  );
}

export default function AtHome() {
  const q = useAsync(pair, []);
  const scrolly = useScrolly();
  const d = q.data;
  const t = scrolly.pinned ? Math.min(1, scrolly.progress * 1.15) : 1;
  const steps: [string, string][] = [
    ["Check your fuels", "Pick what you cook, light and heat with, and see what WHO says about each."],
    ["One kitchen, simulated", "Change the smoke, add a chimney, open the room up."],
    ["Two countries, side by side", "Where you live next to where your family is from."],
    ["Pass it on", "A plain message for a family group, a community meeting or a local leader."],
  ];
  return (
    <div className="rule">
      <Pinned scrolly={scrolly} label="A day in a kitchen" length={d ? 240 : 100}>
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-16 sm:px-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <p className="kicker">At home</p>
            <h2 id="home-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">a day in a kitchen</h2>
            <p className="mt-5 max-w-xl text-ink-2">
              Three meals on a wood fire, and the same meals on gas. Scroll to run the day. Women and children, who spend the most time near the hearth, breathe the most of it.
            </p>
            <Link href="/at-home" className="aa-btn mt-6 inline-flex">What a household can do →</Link>
          </div>
          <div className="min-w-0">
            {d ? <Day wood={d.wood} gas={d.gas} t={t} /> : <p className="text-ink-3">{q.error ? "The kitchen model didn’t load." : "Loading the kitchen…"}</p>}
          </div>
        </div>
      </Pinned>
      <div className="mx-auto max-w-7xl px-5 pb-16 sm:px-10">
        <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([h, s], i) => (
            <li key={h} className="border-t border-[var(--hair)] pt-4">
              <p className="tnum text-[13px] text-ink-3">{i + 1}</p>
              <Link href="/at-home" className="mt-1 block text-[17px] text-ink hover:text-ember-hi">{h}</Link>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

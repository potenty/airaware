"use client";

import { useMemo, useRef, useState } from "react";
import { useInView } from "../ui";
import { Tip } from "./Tooltip";

export interface LineSeries {
  id: string;
  label: string;
  color: string;
  points: { year: number; value: number | null; low?: number | null; high?: number | null }[];
  dashed?: boolean;
}

/** Time series on one axis, optional uncertainty band, crosshair tooltip, direct end labels. */
export default function LineChart({
  series, height = 260, yMin, yMax, yFormat = (v) => String(Math.round(v)), yLabel, band = true, ariaLabel, xDomain,
}: {
  series: LineSeries[]; height?: number; yMin?: number; yMax?: number; yFormat?: (v: number) => string; yLabel?: string;
  band?: boolean; ariaLabel: string; xDomain?: [number, number];
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = height, m = { l: 44, r: 120, t: 12, b: 26 };
  const all = series.flatMap((s) => s.points.filter((p) => p.value !== null));
  const years = all.map((p) => p.year);
  const x0 = xDomain?.[0] ?? Math.min(...years), x1 = xDomain?.[1] ?? Math.max(...years);
  const vals = all.flatMap((p) => [p.value!, ...(band && p.low != null ? [p.low] : []), ...(band && p.high != null ? [p.high] : [])]);
  const y0 = yMin ?? Math.min(0, ...vals), y1 = yMax ?? Math.max(...vals) * 1.05;
  const sx = (x: number) => m.l + ((x - x0) / Math.max(1, x1 - x0)) * (W - m.l - m.r);
  const sy = (y: number) => H - m.b - ((y - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
  const ticks = useMemo(() => {
    const n = 4, step = (y1 - y0) / n;
    return Array.from({ length: n + 1 }, (_, i) => y0 + i * step);
  }, [y0, y1]);
  const xt = useMemo(() => {
    const span = x1 - x0, st = span > 15 ? 5 : span > 6 ? 2 : 1;
    const out = [];
    for (let y = Math.ceil(x0 / st) * st; y <= x1; y += st) out.push(y);
    return out;
  }, [x0, x1]);
  if (!all.length) return <p className="text-sm text-ink-3">No observations available for this series.</p>;

  const path = (pts: LineSeries["points"]) =>
    pts.filter((p) => p.value !== null).map((p, i) => `${i ? "L" : "M"}${sx(p.year).toFixed(1)},${sy(p.value!).toFixed(1)}`).join("");
  const area = (pts: LineSeries["points"]) => {
    const q = pts.filter((p) => p.low != null && p.high != null);
    if (q.length < 2) return null;
    return `M${q.map((p) => `${sx(p.year)},${sy(p.high!)}`).join("L")}L${q.slice().reverse().map((p) => `${sx(p.year)},${sy(p.low!)}`).join("L")}Z`;
  };
  // end labels, nudged apart so they never overlap
  const ends = series
    .map((s) => {
      const last = [...s.points].reverse().find((p) => p.value !== null);
      return last ? { s, y: sy(last.value!), v: last.value! } : null;
    })
    .filter(Boolean) as { s: LineSeries; y: number; v: number }[];
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;

  const onMove = (e: React.PointerEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const yr = Math.round(x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0));
    setHover(Math.max(x0, Math.min(x1, yr)));
  };
  const hx = hover !== null ? sx(hover) : 0;
  return (
    <div ref={ref} className="relative">
      <div ref={wrap} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label={ariaLabel} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--hair-2)" />
              <text x={m.l - 8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--ink-3)" className="tnum">{yFormat(t)}</text>
            </g>
          ))}
          {xt.map((t) => (
            <text key={t} x={sx(t)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--ink-3)" className="tnum">{t}</text>
          ))}
          {yLabel && <text x={m.l} y={m.t - 2} fontSize="11" fill="var(--ink-3)">{yLabel}</text>}
          {band && series.map((s) => { const a = area(s.points); return a ? <path key={`b${s.id}`} d={a} fill={s.color} opacity={0.12} /> : null; })}
          {series.map((s) => (
            <path key={s.id} d={path(s.points)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "4 4" : undefined}
              pathLength={1} style={{ strokeDasharray: s.dashed ? undefined : 1, strokeDashoffset: inView || s.dashed ? 0 : 1, transition: "stroke-dashoffset 1400ms cubic-bezier(.2,.7,.2,1)" }} />
          ))}
          {ends.map(({ s, y }) => (
            <g key={`e${s.id}`}>
              <circle cx={sx([...s.points].reverse().find((p) => p.value !== null)!.year)} cy={sy([...s.points].reverse().find((p) => p.value !== null)!.value!)} r={3} fill={s.color} />
              <text x={W - m.r + 8} y={y} dy="0.32em" fontSize="11.5" fill="var(--ink-2)">{s.label}</text>
            </g>
          ))}
          {hover !== null && <line x1={hx} x2={hx} y1={m.t} y2={H - m.b} stroke="var(--ink-3)" strokeDasharray="2 3" />}
          <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="transparent" />
        </svg>
        {hover !== null && (
          <Tip x={(hx / W) * (wrap.current?.clientWidth ?? W)} y={12} w={240}>
            <p className="tnum mb-1 text-ink">{hover}</p>
            {series.map((s) => {
              const p = s.points.find((q) => q.year === hover);
              return (
                <p key={s.id} className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
                  <span className="tnum text-ink">
                    {p?.value != null ? yFormat(p.value) : "no data"}
                    {p?.low != null && p?.high != null && <span className="text-ink-3"> [{yFormat(p.low)}–{yFormat(p.high)}]</span>}
                  </span>
                </p>
              );
            })}
          </Tip>
        )}
      </div>
    </div>
  );
}

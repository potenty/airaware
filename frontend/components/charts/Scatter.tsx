"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWidth } from "../ui";
import { Tip } from "./Tooltip";

export interface Pt { id: string; label: string; x: number; y: number; r?: number; color?: string; note?: string }

export default function Scatter({ points, xLabel, yLabel, ariaLabel, xMax = 100, yMax = 100, height = 340, hrefBase }: {
  points: Pt[]; xLabel: string; yLabel: string; ariaLabel: string; xMax?: number; yMax?: number; height?: number; hrefBase?: string;
}) {
  const router = useRouter();
  const [wrap, wrapW] = useWidth<HTMLDivElement>(640);
  const [hover, setHover] = useState<Pt | null>(null);
  const W = 640, H = height, m = { l: 44, r: 16, t: 14, b: 40 };
  const sx = (x: number) => m.l + (x / xMax) * (W - m.l - m.r);
  const sy = (y: number) => H - m.b - (y / yMax) * (H - m.t - m.b);
  const ticks = [0, 25, 50, 75, 100];
  const scale = wrapW / W;
  return (
    <div ref={wrap} className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={W - m.r} y1={sy((t / 100) * yMax)} y2={sy((t / 100) * yMax)} stroke="var(--hair-2)" />
            <text x={m.l - 8} y={sy((t / 100) * yMax)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--ink-3)">{Math.round((t / 100) * yMax)}</text>
            <text x={sx((t / 100) * xMax)} y={H - m.b + 16} textAnchor="middle" fontSize="11" fill="var(--ink-3)">{Math.round((t / 100) * xMax)}</text>
          </g>
        ))}
        <text x={(W + m.l) / 2} y={H - 4} textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">{xLabel}</text>
        <text x={m.l} y={m.t - 4} fontSize="11.5" fill="var(--ink-2)">{yLabel}</text>
        {points.map((p) => (
          <circle key={p.id} cx={sx(p.x)} cy={sy(p.y)} r={p.r ?? 4.5} fill={p.color ?? "var(--ember)"} fillOpacity={hover && hover.id !== p.id ? 0.35 : 0.8}
            stroke="var(--bg)" strokeWidth={1.5} />
        ))}
        {/* larger invisible hit targets */}
        {points.map((p) => (
          <circle key={`h${p.id}`} cx={sx(p.x)} cy={sy(p.y)} r={Math.max(10, (p.r ?? 4.5) + 4)} fill="transparent"
            onPointerEnter={() => setHover(p)} onPointerLeave={() => setHover(null)}
            onClick={() => hrefBase && router.push(`${hrefBase}${p.id}`)} style={{ cursor: hrefBase ? "pointer" : undefined }}>
            <title>{`${p.label}: ${xLabel} ${p.x.toFixed(0)}, ${yLabel} ${p.y.toFixed(0)}`}</title>
          </circle>
        ))}
      </svg>
      {hover && (
        <Tip x={sx(hover.x) * scale} y={sy(hover.y) * scale}>
          <p className="text-ink">{hover.label}</p>
          <p>{xLabel}: <span className="tnum text-ink">{hover.x.toFixed(0)}</span></p>
          <p>{yLabel}: <span className="tnum text-ink">{hover.y.toFixed(0)}</span></p>
          {hover.note && <p className="text-ink-3">{hover.note}</p>}
        </Tip>
      )}
    </div>
  );
}

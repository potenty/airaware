"use client";

import Link from "next/link";
import { useState } from "react";

export interface SlopeRow { iso3: string; name: string; a: number | null; b: number | null; flag?: boolean }

/** Rank under strategy A (left) vs strategy B (right). Unranked/beyond the cut-off sits on a shelf below. */
export default function Slope({ rows, k, aLabel, bLabel, aColor, bColor, progress = 1, ariaLabel }: {
  rows: SlopeRow[]; k: number; aLabel: string; bLabel: string; aColor: string; bColor: string; progress?: number; ariaLabel: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const W = 560, rowH = 22, top = 30, H = top + (k + 2) * rowH + 10;
  const xa = 150, xb = W - 150;
  const y = (r: number | null) => (r == null || r > k ? top + (k + 1) * rowH : top + (r - 1) * rowH);
  const aIn = rows.filter((r) => r.a != null && r.a <= k).sort((p, q) => p.a! - q.a!);
  const bIn = rows.filter((r) => r.b != null && r.b <= k).sort((p, q) => p.b! - q.b!);
  const showLines = progress >= 0.66;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={ariaLabel}>
      <text x={xa} y={14} textAnchor="end" fontSize="12" fill="var(--ink-2)">{aLabel} · top {k}</text>
      <text x={xb} y={14} fontSize="12" fill="var(--ink-2)">{bLabel} · top {k}</text>
      <text x={xa} y={y(null) + 4} textAnchor="end" fontSize="11" fill="var(--ink-3)">not selected</text>
      <text x={xb} y={y(null) + 4} fontSize="11" fill="var(--ink-3)">not selected</text>
      {showLines && rows.map((r) => {
        const on = hover ? hover === r.iso3 : r.flag;
        return (
          <line key={`l${r.iso3}`} x1={xa + 8} x2={xb - 8} y1={y(r.a)} y2={y(r.b)} stroke={on ? bColor : "var(--ink-3)"} strokeWidth={on ? 2 : 1}
            opacity={hover && !on ? 0.12 : on ? 0.95 : 0.3} style={{ transition: "opacity 300ms" }} />
        );
      })}
      <g style={{ opacity: progress >= 0 ? 1 : 0, transition: "opacity 400ms" }}>
        {aIn.map((r) => (
          <g key={`a${r.iso3}`} onPointerEnter={() => setHover(r.iso3)} onPointerLeave={() => setHover(null)}>
            <circle cx={xa + 8} cy={y(r.a)} r={4} fill={aColor} />
            <Link href={`/country/${r.iso3}`}><text x={xa - 2} y={y(r.a)} dy="0.32em" textAnchor="end" fontSize="12" fill={hover === r.iso3 ? "var(--ink)" : "var(--ink-2)"}>{r.a}. {r.name}</text></Link>
          </g>
        ))}
      </g>
      <g style={{ opacity: progress >= 0.33 ? 1 : 0, transition: "opacity 500ms" }}>
        {bIn.map((r) => (
          <g key={`b${r.iso3}`} onPointerEnter={() => setHover(r.iso3)} onPointerLeave={() => setHover(null)}>
            <circle cx={xb - 8} cy={y(r.b)} r={4} fill={bColor} />
            <Link href={`/country/${r.iso3}`}><text x={xb + 2} y={y(r.b)} dy="0.32em" fontSize="12" fill={r.flag ? "var(--ink)" : hover === r.iso3 ? "var(--ink)" : "var(--ink-2)"} fontWeight={r.flag ? 500 : 400}>{r.b}. {r.name}{r.flag ? " ◆" : ""}</text></Link>
          </g>
        ))}
      </g>
    </svg>
  );
}

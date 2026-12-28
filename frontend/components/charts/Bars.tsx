"use client";

import Link from "next/link";
import { useState } from "react";
import { useInView } from "../ui";

export interface BarRow {
  id: string;
  label: string;
  value: number | null;
  low?: number | null;
  high?: number | null;
  display: string;
  sub?: string;
  href?: string;
  color?: string;
  highlight?: boolean;
}

/** Ranked horizontal bars that grow in; optional uncertainty whiskers; value as real text. */
export function BarList({ rows, max, ariaLabel, color = "var(--ember)", labelWidth = "11rem" }: { rows: BarRow[]; max?: number; ariaLabel: string; color?: string; labelWidth?: string }) {
  const [ref, inView] = useInView<HTMLUListElement>();
  const mx = max ?? Math.max(...rows.map((r) => Math.max(r.high ?? 0, r.value ?? 0)), 1e-9);
  return (
    <ul ref={ref} aria-label={ariaLabel} className="space-y-2.5">
      {rows.map((r, i) => {
        const w = r.value == null ? 0 : (r.value / mx) * 100;
        const inner = (
          <div className="grid items-center gap-x-4" style={{ gridTemplateColumns: `${labelWidth} 1fr auto` }}>
            <span className={`truncate text-sm ${r.highlight ? "text-ink" : "text-ink-2"}`} title={r.label}>{r.label}</span>
            <span className="relative block h-[10px]">
              <span className="absolute inset-y-0 left-0 rounded-r-[4px] grow-x" style={{ width: `${w}%`, background: r.color ?? color, opacity: r.highlight === false ? 0.45 : 1, transitionDelay: `${i * 40}ms`, transform: inView ? "scaleX(1)" : undefined }} />
              {r.low != null && r.high != null && (
                <span aria-hidden="true" className="absolute top-1/2 h-px bg-ink-2" style={{ left: `${(r.low / mx) * 100}%`, width: `${((r.high - r.low) / mx) * 100}%` }}>
                  <span className="absolute -top-[3px] left-0 h-[7px] w-px bg-ink-2" />
                  <span className="absolute -top-[3px] right-0 h-[7px] w-px bg-ink-2" />
                </span>
              )}
            </span>
            <span className="tnum min-w-[5.5rem] text-right text-sm text-ink">{r.display}{r.sub && <span className="block text-[11px] text-ink-3">{r.sub}</span>}</span>
          </div>
        );
        return <li key={r.id}>{r.href ? <Link href={r.href} className="block hover:bg-[var(--tint)]">{inner}</Link> : inner}</li>;
      })}
    </ul>
  );
}

/** A single proportion on a 0–100 track with its interval. */
export function IntervalTrack({ value, low, high, color = "var(--ember)", label }: { value: number | null; low?: number | null; high?: number | null; color?: string; label: string }) {
  if (value == null) return <p className="text-sm text-ink-3">{label}: no estimate</p>;
  return (
    <div aria-label={`${label}: ${Math.round(value)}%${low != null && high != null ? `, interval ${Math.round(low)} to ${Math.round(high)}%` : ""}`} role="img" className="relative h-4">
      <span className="absolute inset-x-0 top-1/2 h-px bg-hair" />
      {low != null && high != null && <span className="absolute top-1/2 h-[6px] -translate-y-1/2 rounded-full opacity-35" style={{ left: `${low}%`, width: `${high - low}%`, background: color }} />}
      <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--bg)]" style={{ left: `${value}%`, background: color }} />
    </div>
  );
}

/** Urban vs rural access per country. */
export function Dumbbell({ rows, ariaLabel }: { rows: { id: string; label: string; urban: number; rural: number; href?: string }[]; ariaLabel: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref}>
      <div className="mb-3 flex gap-5 text-[12px] text-ink-3">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-cool" />Urban clean-cooking access</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-ember" />Rural</span>
      </div>
      <ul aria-label={ariaLabel} className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="grid items-center gap-4" style={{ gridTemplateColumns: "10rem 1fr 6.5rem" }}>
            <span className="truncate text-sm text-ink-2">{r.href ? <Link href={r.href} className="hover:text-ink">{r.label}</Link> : r.label}</span>
            <span className="relative block h-4">
              <span className="absolute inset-x-0 top-1/2 h-px bg-hair-2" />
              <span className="absolute top-1/2 h-px bg-ink-3 transition-all duration-1000" style={{ left: `${inView ? r.rural : r.urban}%`, width: `${inView ? r.urban - r.rural : 0}%` }} />
              <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ember bg-bg transition-all duration-1000" style={{ left: `${inView ? r.rural : r.urban}%` }} />
              <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cool" style={{ left: `${r.urban}%` }} />
            </span>
            <span className="tnum text-right text-[13px] text-ink">{Math.round(r.rural)}% <span className="text-ink-3">vs</span> {Math.round(r.urban)}%</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 grid gap-4 text-[11px] text-ink-3" style={{ gridTemplateColumns: "10rem 1fr 6.5rem" }}>
        <span />
        <span className="tnum flex justify-between"><span>0%</span><span>50%</span><span>100%</span></span>
        <span />
      </div>
    </div>
  );
}

/** 100% segmented bar with direct labels (part-to-whole, ≤ 6 segments). */
export function SegmentBar({ parts, ariaLabel, height = 18 }: { parts: { id: string; label: string; value: number | null; color: string }[]; ariaLabel: string; height?: number }) {
  const [hover, setHover] = useState<string | null>(null);
  const known = parts.filter((p) => p.value != null && p.value > 0);
  const total = known.reduce((a, p) => a + (p.value ?? 0), 0);
  if (!known.length) return <p className="text-sm text-ink-3">No fuel-type breakdown published.</p>;
  return (
    <div>
      <div role="img" aria-label={ariaLabel} className="flex w-full gap-[2px]" style={{ height }}>
        {known.map((p) => (
          <span key={p.id} onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)} title={`${p.label}: ${p.value!.toFixed(1)}%`}
            className="block h-full first:rounded-l-[4px] last:rounded-r-[4px] transition-opacity" style={{ width: `${(p.value! / total) * 100}%`, background: p.color, opacity: hover && hover !== p.id ? 0.4 : 1 }} />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12.5px] sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 text-ink-2">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: p.color }} />{p.label}</span>
            <span className="tnum text-ink">{p.value == null ? "—" : p.value < 0.5 && p.value > 0 ? "<1%" : `${Math.round(p.value)}%`}</span>
          </li>
        ))}
      </ul>
      {Math.abs(total - 100) > 3 && <p className="mt-2 text-[12px] text-ink-3">Published categories sum to {Math.round(total)}%; the remainder is unclassified in the source.</p>}
    </div>
  );
}

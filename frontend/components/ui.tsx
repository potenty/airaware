"use client";

import { useEffect, useRef, useState } from "react";
import type { Evidence } from "@/lib/types";

const EV: Record<Evidence, { label: string; title: string; cls: string }> = {
  observed: { label: "observed", title: "Reported by the publisher from surveys, records or national accounts", cls: "text-cool" },
  modeled: { label: "modeled", title: "A publisher's model-based estimate (e.g. WHO, UN)", cls: "text-ink-2" },
  derived: { label: "derived", title: "Computed by AirAware from published data", cls: "text-ember-hi" },
  hypothetical: { label: "hypothetical", title: "Output of a user-configured scenario", cls: "text-severe" },
};

/** Evidence class marker shown next to every displayed result. */
export function EvidenceTag({ e, className = "" }: { e: Evidence; className?: string }) {
  const v = EV[e];
  return (
    <span title={v.title} className={`kicker inline-flex items-center gap-1.5 whitespace-nowrap ${v.cls} ${className}`}>
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {v.label}
      <span className="sr-only"> — {v.title}</span>
    </span>
  );
}

export function useInView<T extends Element>(opts: IntersectionObserverInit = { threshold: 0.2 }) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no observer: show final state
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting) {
        setInView(true);
        io.disconnect();
      }
    }, opts);
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [ref, inView] as const;
}

export function Reveal({ children, className = "", as: As = "div", delay = 0 }: { children: React.ReactNode; className?: string; as?: "div" | "section" | "li"; delay?: number }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <As ref={ref as never} className={`reveal ${inView ? "is-in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </As>
  );
}

export function Loading({ label = "Computing from the data…", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex items-center gap-3 py-10 text-sm text-ink-3 ${className}`}>
      <span aria-hidden="true" className="relative inline-flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ember opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-ember" />
      </span>
      {label}
    </div>
  );
}

export function ErrorState({ error, className = "" }: { error: string; className?: string }) {
  return (
    <div role="alert" className={`py-8 text-sm ${className}`}>
      <p className="text-severe">Could not load this analysis.</p>
      <p className="mt-1 text-ink-3">{error}</p>
    </div>
  );
}

export function PageHeader({ kicker, title, children }: { kicker: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="pt-24 pb-10 sm:pt-28">
      <p className="kicker">{kicker}</p>
      <h1 className="font-display mt-3 text-4xl font-light lowercase leading-[0.95] sm:text-6xl lg:text-7xl">{title}</h1>
      {children && <div className="mt-6 max-w-3xl text-base leading-relaxed text-ink-2 sm:text-lg">{children}</div>}
    </header>
  );
}

export function Section({ id, kicker, title, children, aside, className = "" }: { id?: string; kicker?: React.ReactNode; title?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`rule py-12 sm:py-16 ${className}`} aria-labelledby={id ? `${id}-h` : undefined}>
      {(kicker || title) && (
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            {kicker && <p className="kicker">{kicker}</p>}
            {title && <h2 id={id ? `${id}-h` : undefined} className="font-display mt-2 text-2xl font-light lowercase sm:text-3xl">{title}</h2>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** A caveat that must remain visible. */
export function Caveat({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`flex gap-2 text-[13px] leading-relaxed text-ink-3 ${className}`}>
      <span aria-hidden="true" className="mt-[3px] select-none text-ember">※</span>
      <span>{children}</span>
    </p>
  );
}

export function BigNumber({ value, unit, label, sub, evidence }: { value: string; unit?: string; label: string; sub?: React.ReactNode; evidence?: Evidence }) {
  return (
    <div>
      <p className="font-display tnum text-5xl font-light leading-none text-ink sm:text-6xl">
        {value}
        {unit && <span className="ml-2 text-xl text-ink-2 sm:text-2xl">{unit}</span>}
      </p>
      <p className="mt-3 text-sm text-ink-2">{label}</p>
      {sub && <div className="mt-1 text-[13px] text-ink-3">{sub}</div>}
      {evidence && <EvidenceTag e={evidence} className="mt-2" />}
    </div>
  );
}

export function Toggle<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className="aa-btn px-3 py-1.5 text-[13px]">
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Measured content width of an element (ResizeObserver), for mapping SVG coordinates to pixels without reading refs during render. */
export function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width || fallback));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fallback]);
  return [ref, w] as const;
}

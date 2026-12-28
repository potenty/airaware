"use client";

import { MISSING } from "@/lib/palette";

export default function Legend({ breaks, ramp, format, title, unit, note, evidence }: {
  breaks: number[]; ramp: string[]; format: (v: number) => string; title: string; unit?: string; note?: string; evidence?: React.ReactNode;
}) {
  const r = ramp.slice(ramp.length - breaks.length - 1);
  const labels = ["< " + format(breaks[0]), ...breaks.slice(0, -1).map((b, i) => `${format(b)}–${format(breaks[i + 1])}`), "≥ " + format(breaks[breaks.length - 1])];
  return (
    <figure aria-label={`Legend: ${title}`} className="text-[12px] text-ink-2">
      <figcaption className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-ink">{title}</span>
        {unit && <span className="text-ink-3">{unit}</span>}
        {evidence}
      </figcaption>
      <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
        {r.map((c, i) => (
          <li key={c} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 rounded-[2px]" style={{ background: c }} />
            <span className="tnum">{labels[i]}</span>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-[2px]" style={{ background: `repeating-linear-gradient(135deg, ${MISSING} 0 2px, #1b1512 2px 5px)` }} />
          No data
        </li>
      </ul>
      {note && <p className="mt-2 text-ink-3">{note}</p>}
    </figure>
  );
}

"use client";
export function Tip({ x, y, children, w = 220 }: { x: number; y: number; children: React.ReactNode; w?: number }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-30 bg-raise/95 px-3 py-2 text-[12px] leading-snug text-ink-2 backdrop-blur"
      style={{ left: x, top: y, width: w, transform: "translate(-50%, calc(-100% - 12px))", boxShadow: "0 0 0 1px var(--hair)" }}
    >
      {children}
    </div>
  );
}

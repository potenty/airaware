"use client";

import { useEffect, useState } from "react";

/**
 * Pinned scrollytelling. On ≥768px with motion allowed, the section sticks for
 * one extra viewport of scrolling while `progress` runs 0 → 1, then releases —
 * a fast scroll passes straight through. Otherwise `pinned` is false and the
 * caller renders every stage stacked in its final state.
 */
export function useScrolly() {
  // element held in state (callback ref) so render never reads a ref object
  const [el, attach] = useState<HTMLElement | null>(null);
  const [pinned, setPinned] = useState(false);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
    const upd = () => setPinned(mq.matches);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, []);
  useEffect(() => {
    if (!pinned || !el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const span = r.height - window.innerHeight;
        setProgress(Math.max(0, Math.min(1, -r.top / Math.max(1, span))));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pinned, el]);
  return { attach, pinned, progress };
}

export function stageOf(progress: number, n: number) {
  return Math.min(n - 1, Math.floor(progress * n * 0.999 + 0.0001));
}

export function Pinned({ scrolly, children, label, length = 200 }: { scrolly: ReturnType<typeof useScrolly>; children: React.ReactNode; label: string; /** total section height in vh while pinned */ length?: number }) {
  const { attach, pinned } = scrolly;
  if (!pinned) return <section aria-label={label} ref={attach}>{children}</section>;
  return (
    <section aria-label={label} ref={attach} style={{ height: `${length}vh` }} className="relative">
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">{children}</div>
    </section>
  );
}

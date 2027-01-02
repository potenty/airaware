"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FuelGlyph from "../FuelGlyph";
import { FUEL_COLOR, FUEL_SHORT } from "@/lib/palette";
import { people, pct } from "@/lib/format";
import type { Overview } from "@/lib/types";
import { Pinned, useScrolly } from "../Scrolly";
import { Caveat, EvidenceTag } from "../ui";

const N = 1000, COLS = 40, ROWS = 25, GAP = 20, VBW = 47 * GAP;
const GRID_X = (VBW - COLS * GAP) / 2;
const H_DOTS = ROWS * GAP;
// Stage 3: only the polluting-fuel dots, larger, in one block per fuel.
const GAP3 = 32, ROWS3 = Math.floor(H_DOTS / GAP3);
const STAGES = 4;

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Largest-remainder rounding of shares to exactly N dots. */
function allocateDots(shares: { fuel: string; value: number; clean: boolean | null }[]) {
  const total = shares.reduce((a, s) => a + s.value, 0);
  const raw = shares.map((s) => ({ ...s, exact: (s.value / total) * N }));
  const out = raw.map((r) => ({ ...r, n: Math.floor(r.exact) }));
  let left = N - out.reduce((a, r) => a + r.n, 0);
  [...out].sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).forEach((r) => { if (left > 0) { r.n++; left--; } });
  return out;
}

interface Dot { fuel: string; clean: boolean | null; g: [number, number]; s: [number, number]; z: [number, number] | null }
interface Block { fuel: string; x: number; w: number; n: number }

function layout(alloc: ReturnType<typeof allocateDots>) {
  const list: { fuel: string; clean: boolean | null }[] = [];
  alloc.forEach((a) => { for (let i = 0; i < a.n; i++) list.push({ fuel: a.fuel, clean: a.clean }); });
  // stage 0-1 grid: a seeded shuffle, so it reads as a mixed population
  const rnd = mulberry(7);
  const pos = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pos[i], pos[j]] = [pos[j], pos[i]]; }
  // stage 2 groups: clean | polluting | no estimate, each filled column by column
  const groups: (boolean | null)[] = [true, false, null];
  const counts = groups.map((g) => list.filter((d) => d.clean === g).length);
  const cols = counts.map((c) => Math.ceil(c / ROWS));
  const width = (cols.reduce((a, b) => a + b, 0) + 2 * (cols.filter((c) => c > 0).length - 1)) * GAP;
  const starts: number[] = [];
  let x = (VBW - width) / 2;
  cols.forEach((c) => { starts.push(x); x += c > 0 ? (c + 2) * GAP : 0; });
  // stage 3 blocks: polluting fuels only, largest first
  const pfuels = alloc.filter((a) => a.clean === false && a.n > 0).sort((a, b) => b.n - a.n);
  const pcols = pfuels.map((a) => Math.ceil(a.n / ROWS3));
  const pwidth = (pcols.reduce((a, b) => a + b, 0) + 1.5 * (pcols.length - 1)) * GAP3;
  const blocks: Block[] = [];
  let bx = (VBW - pwidth) / 2;
  pfuels.forEach((a, i) => { blocks.push({ fuel: a.fuel, x: bx, w: pcols[i] * GAP3, n: a.n }); bx += (pcols[i] + 1.5) * GAP3; });
  const yOff3 = (H_DOTS - ROWS3 * GAP3) / 2;
  const idx = [0, 0, 0];
  const bidx: Record<string, number> = {};
  const dots: Dot[] = list.map((d, i) => {
    const p = pos[i];
    const g: [number, number] = [GRID_X + (p % COLS) * GAP + GAP / 2, Math.floor(p / COLS) * GAP + GAP / 2];
    const gi = groups.indexOf(d.clean);
    const k = idx[gi]++;
    const s: [number, number] = [starts[gi] + Math.floor(k / ROWS) * GAP + GAP / 2, (k % ROWS) * GAP + GAP / 2];
    let z: [number, number] | null = null;
    const b = blocks.find((bb) => bb.fuel === d.fuel);
    if (b) {
      const j = (bidx[d.fuel] = (bidx[d.fuel] ?? -1) + 1);
      z = [b.x + Math.floor(j / ROWS3) * GAP3 + GAP3 / 2, yOff3 + (j % ROWS3) * GAP3 + GAP3 / 2];
    }
    return { ...d, g, s, z };
  });
  return { dots, starts, counts, blocks };
}

const UNLIT = "#5d534b", RING = "#8f857b";
const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface DotState { x: number; y: number; r: number; a: number; c: [number, number, number] }

/** Where and how each dot sits at an integer stage. */
function at(d: Dot, k: number): DotState {
  const col = hexRgb(FUEL_COLOR[d.fuel] ?? UNLIT);
  if (k <= 0) return { x: d.g[0], y: d.g[1], r: 4.4, a: 0.55, c: hexRgb(UNLIT) };
  if (k === 1) return { x: d.g[0], y: d.g[1], r: 5.6, a: 0.95, c: col };
  if (k === 2) return { x: d.s[0], y: d.s[1], r: 5.6, a: d.clean ? 0.6 : 0.95, c: col };
  return d.z ? { x: d.z[0], y: d.z[1], r: 10, a: 1, c: col } : { x: d.s[0], y: d.s[1], r: 4, a: 0, c: col };
}

/**
 * One canvas, drawn straight from the scroll position: `pos` runs 0 → 3 and every dot sits between
 * two stages, so the reader scrubs the motion rather than triggering it. Dots stagger by column so
 * the change sweeps across. No animation loop: it redraws only when the scroll moves.
 */
/** What hovering a dot reveals: its fuel, and how many dots and people share it. */
type FuelInfo = Record<string, { n: number; people: number }>;

function Grid({ dots, pos, label, starts, counts, blocks, info, perDot }: { dots: Dot[]; pos: number; label: string; starts: number[]; counts: number[]; blocks: Block[]; info?: FuelInfo; perDot?: number }) {
  const [hover, setHover] = useState<{ fuel: string; x: number; y: number; left: boolean } | null>(null);
  const drawn = useRef<Float32Array>(new Float32Array(0));
  const hoverable = !!info && pos >= 0.8;
  const names = ["clean fuels", "polluting fuels", "no estimate"];
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, dpr: 1 });
  const stops = useMemo(() => [0, 1, 2, 3].map((k) => dots.map((d) => at(d, k))), [dots]);

  const draw = useCallback(() => {
    const c = cv.current; if (!c) return;
    const g = c.getContext("2d"); if (!g) return;
    const k = (size.current.w / VBW) * size.current.dpr;
    const seg = Math.min(STAGES - 2, Math.floor(pos)), t = pos - seg;
    const A = stops[seg], B = stops[seg + 1];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    const glow = Math.max(0, pos - 2.3) / 0.7;
    if (drawn.current.length !== dots.length * 3) drawn.current = new Float32Array(dots.length * 3);
    const hf = hoverable ? hover?.fuel : undefined;
    for (let i = 0; i < dots.length; i++) {
      const delay = ((i % COLS) / COLS) * 0.35;
      const p = ease(Math.max(0, Math.min(1, (t - delay) / 0.65)));
      const a = A[i], b = B[i];
      const alpha = a.a + (b.a - a.a) * p;
      const r = a.r + (b.r - a.r) * p;
      const x = a.x + (b.x - a.x) * p, y = a.y + (b.y - a.y) * p;
      drawn.current[i * 3] = x; drawn.current[i * 3 + 1] = y; drawn.current[i * 3 + 2] = alpha;
      if (alpha < 0.01) continue;
      g.globalAlpha = hf && dots[i].fuel !== hf ? alpha * 0.18 : alpha;
      const rgb = `rgb(${(a.c[0] + (b.c[0] - a.c[0]) * p) | 0},${(a.c[1] + (b.c[1] - a.c[1]) * p) | 0},${(a.c[2] + (b.c[2] - a.c[2]) * p) | 0})`;
      g.fillStyle = rgb;
      if (glow > 0 && dots[i].z) { g.shadowColor = rgb; g.shadowBlur = 14 * glow; } else g.shadowBlur = 0;
      g.beginPath(); g.arc(x, y, hf && dots[i].fuel === hf ? r + 1 : r, 0, 6.2832); g.fill();
      if (pos >= 1 && dots[i].fuel === "no_estimate") { g.shadowBlur = 0; g.strokeStyle = RING; g.lineWidth = 1; g.stroke(); }
    }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
  }, [dots, pos, stops, hover, hoverable]);

  // nearest drawn dot under the pointer, in the canvas's own coordinates
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hoverable) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sc = VBW / rect.width;
    const mx = (e.clientX - rect.left) * sc, my = (e.clientY - rect.top) * sc;
    let best = -1, bd = 14 * 14;
    for (let i = 0; i < dots.length; i++) {
      if (drawn.current[i * 3 + 2] < 0.3) continue;
      const dx = drawn.current[i * 3] - mx, dy = drawn.current[i * 3 + 1] - my, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) { if (hover) setHover(null); return; }
    const fuel = dots[best].fuel;
    const x = drawn.current[best * 3] / sc, y = drawn.current[best * 3 + 1] / sc;
    if (!hover || hover.fuel !== fuel || Math.abs(hover.x - x) > 0.5 || Math.abs(hover.y - y) > 0.5) setHover({ fuel, x, y, left: x > rect.width * 0.6 });
  };
  const tip = hoverable && hover && info?.[hover.fuel];

  // size to container (canvas pixels = CSS px × DPR, capped at 2)
  useEffect(() => {
    const el = wrap.current, c = cv.current; if (!el || !c) return;
    const fit = () => {
      const w = el.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w, dpr };
      c.width = Math.round(w * dpr); c.height = Math.round(w * (H_DOTS / VBW) * dpr);
      c.style.height = `${w * (H_DOTS / VBW)}px`;
      draw();
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [draw]);

  useEffect(() => { draw(); }, [draw]);

  const show2 = pos > 1.75 && pos < 2.5, show3 = pos >= 2.7;
  return (
    <>
      <div ref={wrap} className="relative w-full">
        <canvas ref={cv} role="img" aria-label={label} className={`block w-full ${hoverable ? "cursor-crosshair" : ""}`}
          onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        {tip && hover && (
          <div className="pointer-events-none absolute z-10 w-max max-w-[15rem] rounded-md bg-[#1b1512]/95 px-3 py-2 text-[13px] shadow-lg ring-1 ring-[var(--hair)]"
            style={{ left: hover.x, top: hover.y, transform: `translate(${hover.left ? "calc(-100% - 12px)" : "12px"}, -50%)` }}>
            <p className="flex items-center gap-2 text-ink"><span className="h-2.5 w-2.5 rounded-full" style={{ background: FUEL_COLOR[hover.fuel] }} />{FUEL_SHORT[hover.fuel] ?? hover.fuel}</p>
            <p className="mt-1 text-ink-2">This dot is about <span className="tnum text-ink">{people(perDot ?? 0, { short: true })}</span> people.</p>
            <p className="text-ink-2"><span className="tnum text-ink">{tip.n}</span> of 1,000 dots · <span className="tnum text-ink">{people(tip.people, { short: true })}</span> people</p>
          </div>
        )}
        <div className="relative hidden h-9 md:block" aria-hidden="true">
          {show2 && counts.map((c, i) => {
            if (c <= 0) return null;
            const last = i === counts.length - 1 || counts.slice(i + 1).every((x) => x <= 0);
            const style = last ? { right: "0.25%" } : { left: `${((starts[i] + 4) / VBW) * 100}%` };
            return <span key={i} className="absolute top-1.5 whitespace-nowrap text-[13px] text-ink-2" style={style}>{names[i]} · <span className="tnum">{c}</span></span>;
          })}
          {show3 && blocks.map((b) => (
            <span key={b.fuel} className="absolute top-1 flex items-center gap-1.5 whitespace-nowrap text-[13px] text-ink-2" style={{ left: `${(b.x / VBW) * 100}%` }}>
              <FuelGlyph fuel={b.fuel} className="h-5 w-5" />{b.w > 3 * GAP3 ? FUEL_SHORT[b.fuel] : ""} <span className="tnum text-ink">{b.n}</span>
            </span>
          ))}
        </div>
      </div>
      {(show2 || show3) && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2 md:hidden" aria-hidden="true">
          {show2 && counts.map((c, i) => c > 0 && <li key={i}>{names[i]} · <span className="tnum text-ink">{c}</span></li>)}
          {show3 && blocks.map((b) => <li key={b.fuel} className="flex items-center gap-1"><FuelGlyph fuel={b.fuel} className="h-4 w-4" />{FUEL_SHORT[b.fuel]} · <span className="tnum text-ink">{b.n}</span></li>)}
        </ul>
      )}
    </>
  );
}

/**
 * `ov` is null while the data loads (a cold API can take a few seconds). The section still takes its
 * full height and shows stage 0 — the plain grey grid, which needs no data — so the page never says
 * "loading" and does not jump when the numbers arrive. Scrolling on resumes once they are in.
 */
export default function ExposureDots({ ov }: { ov: Overview | null }) {
  const sc = useScrolly();
  const alloc = useMemo(() => ov
    ? allocateDots(ov.dots.categories.filter((c) => c.people > 0).map((c) => ({ fuel: c.fuel, clean: c.clean, value: c.people })))
    : [{ fuel: "no_estimate", clean: null, value: 0, exact: N, n: N }], [ov]);
  const { dots, starts, counts, blocks } = useMemo(() => layout(alloc), [alloc]);
  if (!ov) return <Pending sc={sc} dots={dots} starts={starts} counts={counts} blocks={blocks} />;
  return <Loaded ov={ov} sc={sc} alloc={alloc} dots={dots} starts={starts} counts={counts} blocks={blocks} />;
}

type Laid = ReturnType<typeof layout>;
type Sc = ReturnType<typeof useScrolly>;

const INTRO = "1,000 dots: everyone alive.";

function Pending({ sc, dots, starts, counts, blocks }: { sc: Sc } & Laid) {
  const text = (
    <div>
      <p className="kicker">Scale of exposure</p>
      <p className="font-display mt-4 text-3xl font-light lowercase leading-tight sm:text-4xl">{INTRO}</p>
      <p className="mt-4 text-ink-2">Each dot stands for one in every thousand people on Earth.</p>
    </div>
  );
  const grid = <Grid dots={dots} starts={starts} counts={counts} blocks={blocks} pos={0} label={`${N} dots representing world population`} />;
  if (!sc.pinned) {
    return (
      <Pinned scrolly={sc} label="Scale of exposure">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 sm:px-10 md:grid-cols-[1fr_1.4fr]">{text}{grid}</div>
      </Pinned>
    );
  }
  return (
    <Pinned scrolly={sc} label="Scale of exposure" length={340}>
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-14 px-10">
        <div className="relative min-h-[24rem]">{text}</div>
        {grid}
      </div>
    </Pinned>
  );
}

function Loaded({ ov, sc, alloc, dots, starts, counts, blocks }: { ov: Overview; sc: Sc; alloc: ReturnType<typeof allocateDots> } & Laid) {
  const cats = ov.dots.categories;
  const pop = ov.dots.population;
  const perDot = pop / N;
  const pollutingDots = alloc.filter((a) => a.clean === false).reduce((a, r) => a + r.n, 0);
  const pollutingShare = (ov.dots.polluting_people / pop) * 100;
  const info: FuelInfo = Object.fromEntries(alloc.map((a) => [a.fuel, { n: a.n, people: a.value }]));
  const yr = ov.dots.year;
  // scroll position → 0..3, holding a little at the end
  const pos = sc.pinned ? Math.min(STAGES - 1, sc.progress * (STAGES - 1) * 1.12) : STAGES - 1;
  const stage = Math.min(STAGES - 1, Math.floor(pos + 0.35));
  const top = blocks[0];
  const topCat = cats.find((c) => c.fuel === top?.fuel);

  const texts = [
    <div key="0">
      <p className="kicker">Scale of exposure · {yr}</p>
      <p className="font-display mt-4 text-3xl font-light lowercase leading-tight sm:text-4xl">{INTRO}</p>
      <p className="mt-4 text-ink-2">Each dot stands for about <span className="tnum text-ink">{people(perDot)}</span> people — the {people(pop)} living in the {ov.kpis.geographies_total} economies in the data (UN estimates).</p>
      <EvidenceTag e="modeled" className="mt-3" />
    </div>,
    <div key="1">
      <p className="font-display text-3xl font-light lowercase leading-tight sm:text-4xl">lit by the fuel each household cooks with.</p>
      <p className="mt-2 text-[13px] text-ink-3">Point at any dot to see its fuel.</p>
      <ul className="mt-5 space-y-1.5 text-[14px]">
        {alloc.map((a) => (
          <li key={a.fuel} className="flex items-center justify-between gap-6 text-ink-2">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: FUEL_COLOR[a.fuel], boxShadow: a.fuel === "no_estimate" ? "0 0 0 1px #8f857b" : undefined }} />{FUEL_SHORT[a.fuel]}</span>
            <span className="tnum text-ink">{a.n} dots · {people(a.value, { short: true })}</span>
          </li>
        ))}
      </ul>
    </div>,
    <div key="2">
      <p className="font-display text-3xl font-light lowercase leading-tight sm:text-4xl">
        <span className="tnum text-ember-hi">{pollutingDots}</span> of every 1,000 people cook mainly with polluting fuels.
      </p>
      <p className="mt-4 text-ink-2">Wood and other biomass, charcoal, coal and kerosene: about {people(ov.dots.polluting_people)} people, {pct(pollutingShare)} of humanity in {yr}.</p>
      <EvidenceTag e="derived" className="mt-3" />
    </div>,
    <div key="3">
      <p className="font-display text-3xl font-light lowercase leading-tight sm:text-4xl">
        closer: the <span className="tnum text-ember-hi">{pollutingDots}</span>, by what they burn.
      </p>
      {top && topCat && (
        <p className="mt-4 text-ink-2">
          <span className="tnum text-ink">{top.n}</span> of them burn {FUEL_SHORT[top.fuel].toLowerCase()}: about {people(topCat.people)} people.{blocks.length > 1 && <> Then {blocks.slice(1).map((b) => FUEL_SHORT[b.fuel].toLowerCase()).join(", ")}.</>}
        </p>
      )}
      <EvidenceTag e="derived" className="mt-3" />
      <Caveat className="mt-4">
        {ov.dots.note} Primary fuel is a proxy for exposure, not a measurement of the air.
      </Caveat>
    </div>,
  ];

  if (!sc.pinned) {
    return (
      <Pinned scrolly={sc} label="Scale of exposure">
        <div className="mx-auto max-w-6xl space-y-12 px-5 py-16 sm:px-10">
          {[0, 1, 2, 3].map((s) => (
            <div key={s} className="grid gap-6 md:grid-cols-[1fr_1.4fr]">
              {texts[s]}
              {s > 0 && <Grid dots={dots} starts={starts} counts={counts} blocks={blocks} pos={s} info={info} perDot={perDot}
                label={s === 1 ? "Dots coloured by primary cooking fuel" : s === 2 ? "Dots grouped into clean and polluting fuels" : "The polluting-fuel dots, grouped by fuel"} />}
            </div>
          ))}
        </div>
      </Pinned>
    );
  }
  return (
    <Pinned scrolly={sc} label="Scale of exposure" length={340}>
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-14 px-10">
        <div className="relative min-h-[24rem]" aria-live="polite">
          {texts.map((t, i) => (
            <div key={i} className="absolute inset-0 transition-all duration-700" style={{ opacity: stage === i ? 1 : 0, transform: `translate3d(0, ${(i - stage) * 18}px, 0)`, visibility: stage === i ? "visible" : "hidden" }}>
              {t}
            </div>
          ))}
        </div>
        <Grid dots={dots} starts={starts} counts={counts} blocks={blocks} pos={pos} info={info} perDot={perDot} label={`${N} dots representing world population; ${pollutingDots} use polluting fuels`} />
      </div>
    </Pinned>
  );
}

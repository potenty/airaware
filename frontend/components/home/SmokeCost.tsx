"use client";

import { useCallback, useEffect, useRef } from "react";
import { EvidenceTag, Reveal } from "../ui";
import { Pinned, useScrolly } from "../Scrolly";

const SRC = {
  whoHap: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
  whoAmbient: "https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health",
  ef2024: "https://www.seforall.org/publications/energizing-finance-report-2024",
};

// WHO figures, as published. One square = 10,000 deaths, rounded to the nearest square.
const PER = 10_000;
const HOUSEHOLD = 2_900_000, CHILDREN = 309_000, OUTDOOR = 4_500_000;
const NH = Math.round(HOUSEHOLD / PER), NC = Math.round(CHILDREN / PER), NO = Math.round(OUTDOOR / PER); // 290, 31, 450

// canvas geometry (view-box units)
const COLS = 20, P = 15, S = 11; // columns per block, pitch, square size
const BW = COLS * P, GAP = 90, VBW = BW * 2 + GAP;
const ROWS = Math.ceil(NO / COLS), VBH = ROWS * P;
const X_H = 0, X_O = BW + GAP;

const EMBER = [242, 154, 69], HI = [255, 194, 122], GREY = [160, 146, 132];
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Squares fill bottom-up, left to right, like a bar being built. */
const cell = (i: number, x0: number): [number, number] => [x0 + (i % COLS) * P, VBH - (Math.floor(i / COLS) + 1) * P];

/** Drawn straight from `pos` (0 → 3): household builds, children light, outdoor rises. Redraws only when pos changes. */
function Squares({ pos, label }: { pos: number; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, dpr: 1 });

  const draw = useCallback(() => {
    const c = cv.current; if (!c) return;
    const g = c.getContext("2d"); if (!g) return;
    const k = (size.current.w / VBW) * size.current.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    const build = clamp(pos), kids = ease(clamp(pos - 1)), out = clamp(pos - 2);
    // household: children are the first NC squares (the bottom rows), so they read as one block
    for (let i = 0; i < NH; i++) {
      const shown = clamp(build * NH * 1.15 - i * 1.0);
      if (shown <= 0) continue;
      const child = i < NC;
      const col = child ? HI.map((v, j) => EMBER[j] + (v - EMBER[j]) * kids) : EMBER;
      const a = shown * (child ? 1 : 1 - 0.55 * kids + 0.35 * out * kids);
      g.globalAlpha = Math.min(1, a);
      g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
      if (child && kids > 0) { g.shadowColor = "rgba(255,194,122,0.9)"; g.shadowBlur = 10 * kids; } else g.shadowBlur = 0;
      const [x, y] = cell(i, X_H);
      g.beginPath(); g.roundRect(x, y, S, S, 2); g.fill();
    }
    g.shadowBlur = 0;
    // outdoor
    for (let i = 0; i < NO; i++) {
      const shown = clamp(out * NO * 1.15 - i * 1.0);
      if (shown <= 0) continue;
      g.globalAlpha = shown * 0.75;
      g.fillStyle = `rgb(${GREY[0]},${GREY[1]},${GREY[2]})`;
      const [x, y] = cell(i, X_O);
      g.beginPath(); g.roundRect(x, y, S, S, 2); g.fill();
    }
    g.globalAlpha = 1;
  }, [pos]);

  useEffect(() => {
    const el = wrap.current, c = cv.current; if (!el || !c) return;
    const fit = () => {
      const w = el.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w, dpr };
      c.width = Math.round(w * dpr); c.height = Math.round(w * (VBH / VBW) * dpr);
      c.style.height = `${w * (VBH / VBW)}px`;
      draw();
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [draw]);
  useEffect(() => { draw(); }, [draw]);

  const lab = "absolute top-2 text-[13px] leading-tight transition-opacity duration-500";
  return (
    <div ref={wrap} className="relative w-full">
      <canvas ref={cv} role="img" aria-label={label} className="block w-full" />
      <div className="relative h-14" aria-hidden="true">
        <p className={`${lab} text-ember-hi`} style={{ left: 0, opacity: pos > 0.15 ? 1 : 0 }}>
          household air · 2021<br /><span className="tnum font-display text-xl font-light">2.9 million</span>
        </p>
        <p className={`${lab} text-ink-2`} style={{ left: `${(X_O / VBW) * 100}%`, opacity: pos > 2.15 ? 1 : 0 }}>
          outdoor air · 2023<br /><span className="tnum font-display text-xl font-light">4.5 million</span>
        </p>
      </div>
      <p className="mt-1 flex items-center gap-2 text-[12px] text-ink-3">
        <span className="inline-block h-[9px] w-[9px] rounded-[2px] bg-ember" aria-hidden="true" /> one square = 10,000 deaths, rounded to the nearest square ·{" "}
        <span className="inline-block h-[9px] w-[9px] rounded-[2px]" style={{ background: "var(--ember-hi)", boxShadow: "0 0 6px rgba(255,194,122,.9)" }} aria-hidden="true" /> children under five
      </p>
    </div>
  );
}

/** The money, on one linear axis: two commitments against the annual need. Different measures, stated under the chart. */
function Money() {
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  const NEED = 8000; // USD million a year, IEA via SEforALL
  const rows: [string, number, string, string][] = [
    ["International public finance committed, 2020", 309, "USD 309 million", "bg-ember"],
    ["International public finance committed, 2022", 27, "USD 27 million", "bg-ember"],
    ["Investment needed each year (IEA estimate)", NEED, "USD 8 billion", ""],
  ];
  return (
    <Reveal>
      <p className="kicker">The money</p>
      <p className="font-display mt-3 max-w-3xl text-[clamp(1.6rem,3vw,2.4rem)] font-light lowercase leading-tight">
        funding fell <span className="tnum text-ember-hi">91%</span> in two years, to a sliver of what is needed
      </p>
      <div className="mt-8 space-y-5" role="img" aria-label="International public finance committed to clean cooking in 20 countries: USD 309 million in 2020, USD 27 million in 2022, against an estimated USD 8 billion a year needed.">
        {rows.map(([l, v, t, c]) => (
          <div key={l} className="grid items-center gap-x-6 gap-y-1 sm:grid-cols-[19rem_1fr]">
            <p className="text-[13px] text-ink-2">{l}</p>
            <div className="flex items-center gap-3">
              <div className="relative h-4 flex-1">
                <div className={`absolute inset-y-0 left-0 rounded-r-[4px] ${c}`} style={{ width: `max(3px, ${(v / NEED) * 100}%)`, ...(c ? {} : { border: "1px solid var(--ink-3)", borderLeft: 0 }) }} />
              </div>
              <span className="tnum w-32 shrink-0 text-right text-[14px] text-ink">{t}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-ink-3">
        Commitments cover the 20 countries SEforALL tracks; the need is total investment. They measure different things, so the chart shows
        the scale, not an exact gap (<a className={a} href={SRC.ef2024}>SEforALL, Energizing Finance 2024</a>). <EvidenceTag e="observed" />{" "}
        The 91% fall is worked out from the two commitment figures. <EvidenceTag e="derived" />
      </p>
    </Reveal>
  );
}

export default function SmokeCost() {
  const sc = useScrolly();
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  const pos = sc.pinned ? Math.min(3, sc.progress * 3.25) : 3;
  const stage = Math.min(2, Math.floor(pos));
  const texts = [
    <div key="0">
      <p className="kicker">What the smoke costs</p>
      <p className="font-display mt-4 text-[clamp(2.2rem,4vw,3.4rem)] font-light lowercase leading-[1.02]"><span className="tnum text-ember-hi">2.9 million</span> deaths in one year</p>
      <p className="mt-4 max-w-md text-ink-2">Household air pollution was associated with an estimated 2.9 million deaths in 2021 (<a className={a} href={SRC.whoHap}>WHO</a>). Every square is 10,000 people.</p>
      <EvidenceTag e="modeled" className="mt-3" />
    </div>,
    <div key="1">
      <p className="font-display text-[clamp(2.2rem,4vw,3.4rem)] font-light lowercase leading-[1.02]"><span className="tnum text-ember-hi">309,000</span> of them were children under five</p>
      <p className="mt-4 max-w-md text-ink-2">More than 309,000 children under five, by WHO&rsquo;s estimate (<a className={a} href={SRC.whoHap}>WHO</a>): the {NC} glowing squares.</p>
      <EvidenceTag e="modeled" className="mt-3" />
    </div>,
    <div key="2">
      <p className="font-display text-[clamp(2.2rem,4vw,3.4rem)] font-light lowercase leading-[1.02]">two for every three from outdoor air</p>
      <p className="mt-4 max-w-md text-ink-2">
        Outdoor air pollution: an estimated 4.5 million deaths in 2023 (<a className={a} href={SRC.whoAmbient}>WHO</a>). The years differ, but the
        scale does not. One is in the news; the other happens in kitchens.
      </p>
      <EvidenceTag e="modeled" className="mt-3" />
    </div>,
  ];
  const label = `Deaths associated with air pollution: household ${HOUSEHOLD.toLocaleString("en")} in 2021, of which ${CHILDREN.toLocaleString("en")} children under five; outdoor ${OUTDOOR.toLocaleString("en")} in 2023. One square is 10,000 deaths.`;

  return (
    <div className="rule">
      {sc.pinned ? (
        <Pinned scrolly={sc} label="What the smoke costs" length={280}>
          <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] items-center gap-14 px-10">
            <div className="relative min-h-[20rem]" aria-live="polite">
              {texts.map((t, i) => (
                <div key={i} className="absolute inset-0 transition-all duration-700"
                  style={{ opacity: stage === i ? 1 : 0, transform: `translate3d(0, ${(i - stage) * 18}px, 0)`, visibility: stage === i ? "visible" : "hidden" }}>
                  {t}
                </div>
              ))}
            </div>
            <Squares pos={pos} label={label} />
          </div>
        </Pinned>
      ) : (
        <Pinned scrolly={sc} label="What the smoke costs">
          <div className="mx-auto max-w-7xl space-y-8 px-5 py-16 sm:px-10">
            {texts}
            <Squares pos={3} label={label} />
          </div>
        </Pinned>
      )}
      <div className="mx-auto max-w-7xl px-5 pb-20 sm:px-10"><Money /></div>
    </div>
  );
}

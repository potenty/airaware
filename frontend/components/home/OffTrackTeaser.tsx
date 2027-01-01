"use client";

import Link from "next/link";
import { EvidenceTag } from "../ui";
import { Pinned, stageOf, useScrolly } from "../Scrolly";
import { api } from "@/lib/api";
import { countryName } from "@/lib/countryFr";
import { peopleIn, useLang } from "@/lib/i18n";
import { useAsync } from "@/lib/useApi";
import type { OffTrack } from "@/lib/types";

/**
 * Home: the off-track finding as a scroll. Every country is a dot (194). Scrolling regroups them:
 * already past 95% → not yet → of those, missing 2030 at their own rate → the few not moving at all.
 * Counts only: no per-country dates are shown (docs/DECISIONS.md). Reduced motion or narrow screens
 * get the final stage, unpinned.
 */
type Group = "reached" | "ontrack" | "miss" | "nodate";
const COLS = 22, GAP = 22, R = 6.5;

function groups(d: OffTrack) {
  const nodate = d.no_date.count;
  const miss = d.off_2030.primary - nodate;
  const ontrack = d.countries_projected - d.off_2030.primary;
  const reached = d.countries_total - d.countries_projected;
  const list: Group[] = [
    ...Array(reached).fill("reached"), ...Array(ontrack).fill("ontrack"), ...Array(miss).fill("miss"), ...Array(nodate).fill("nodate"),
  ];
  return { list, n: { reached, ontrack, miss, nodate } };
}

const STAGES = 4;
// Colour by stage: each stage lights one more distinction.
function fill(g: Group, stage: number) {
  if (stage === 0) return "var(--ink-3)";
  if (g === "reached") return "var(--hair)";
  if (stage === 1) return "var(--ink-2)";
  if (g === "ontrack") return "var(--cool)";
  if (stage === 2) return "var(--ember)";
  return g === "nodate" ? "var(--ember-hi)" : "var(--ember-lo)";
}

export default function OffTrackTeaser() {
  const { lang } = useLang();
  const fr = lang === "fr";
  const q = useAsync(() => api.offTrack(), []);
  const scrolly = useScrolly();
  const d = q.data;
  if (!d) return null; // the full page carries the error state
  const { list, n } = groups(d);
  const stage = scrolly.pinned ? stageOf(scrolly.progress, STAGES) : STAGES - 1;
  const nd = d.no_date;
  const names = (dir: string) => nd.countries.filter((c) => c.direction === dir).map((c) => countryName(c.name, lang)).join(", ");
  const rows = Math.ceil(list.length / COLS);
  const W = COLS * GAP, H = rows * GAP;

  const captions = [
    <>Every dot is a country: all {d.countries_total} in the analysis.</>,
    <><span className="text-ink">{n.reached}</span> already have clean cooking for 95% of people or more. The other <span className="text-ink">{d.countries_projected}</span> do not yet.</>,
    <>On their own 2000–2024 trend, <span className="text-ember-hi">{d.off_2030.primary}</span> of those {d.countries_projected} miss the 2030 target. <span className="text-cool">{n.ontrack}</span> are on course.
      <span className="mt-1 block text-[13px] text-ink-3">{d.off_2030.spread[0]}–{d.off_2030.spread[1]} across the three trend methods tested.</span></>,
    <><span className="text-ember-hi">{nd.count}</span> are not moving toward clean cooking at all: falling ({names("negative")}) or flat ({names("flat")}).
      They hold <span className="tnum text-ink">{peopleIn(nd.people_without_2024, "en")}</span> people without clean cooking.</>,
  ];

  return (
    <div className="rule">
      <Pinned scrolly={scrolly} label={fr ? "Qui n’est pas sur la bonne trajectoire" : "Who is not on a path"} length={260}>
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-16 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <p className="kicker">{fr ? "Qui n’est pas sur la bonne trajectoire" : "Who is not on a path"}</p>
            <h2 id="ot-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">
              {fr ? `${nd.count} pays n’avancent pas du tout vers une cuisson propre` : `${nd.count} countries are not moving toward clean cooking at all`}
            </h2>
            <div className="mt-6 min-h-[8.5rem] max-w-xl text-[17px] leading-relaxed text-ink-2" aria-live="polite">
              {scrolly.pinned ? captions[stage] : <div className="space-y-3">{captions.slice(1).map((c, i) => <p key={i}>{c}</p>)}</div>}
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-3 text-[12px] text-ink-3">
              Projections extend each country&rsquo;s own trend: a test of whether current progress is enough, not a forecast. <EvidenceTag e="derived" />
            </p>
            <Link href="/off-track" className="aa-btn mt-6 inline-flex">{fr ? "Voir toutes les trajectoires →" : "See every trajectory →"}</Link>
          </div>
          <figure>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
              aria-label={`${d.countries_total} countries: ${n.reached} at 95% or more; of the other ${d.countries_projected}, ${d.off_2030.primary} miss 2030 on their own trend, ${nd.count} of them not moving at all.`}>
              {list.map((g, i) => (
                <circle key={i} cx={(i % COLS) * GAP + GAP / 2} cy={Math.floor(i / COLS) * GAP + GAP / 2}
                  r={stage === STAGES - 1 && g === "nodate" ? R + 1.5 : R} fill={fill(g, stage)}
                  style={{ transition: "fill 500ms ease, r 500ms ease" }} />
              ))}
            </svg>
            <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-3">
              {stage >= 1 && <span><Dot c="var(--hair)" /> at 95% or more</span>}
              {stage >= 2 && <span><Dot c="var(--cool)" /> on course for 2030</span>}
              {stage === 2 && <span><Dot c="var(--ember)" /> misses 2030</span>}
              {stage >= 3 && <><span><Dot c="var(--ember-lo)" /> misses 2030, still moving</span><span><Dot c="var(--ember-hi)" /> not moving</span></>}
            </figcaption>
          </figure>
        </div>
      </Pinned>
    </div>
  );
}

function Dot({ c }: { c: string }) {
  return <svg aria-hidden viewBox="0 0 10 10" className="mr-1 inline h-2.5 w-2.5 align-[-1px]"><circle cx="5" cy="5" r="4.5" fill={c} /></svg>;
}

"use client";

import Link from "next/link";
import { EvidenceTag, Reveal } from "../ui";
import { api } from "@/lib/api";
import { people } from "@/lib/format";
import { useAsync } from "@/lib/useApi";

const SRC = {
  whoHap: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
  chest: "https://www.who.int/tools/clean-household-energy-solutions-toolkit",
  cca: "https://cleancooking.org/about/",
};

const ROLES: { who: string; decides: string }[] = [
  { who: "Ministries of energy", decides: "set national clean-cooking targets and decide which fuels, stoves and regions LPG and electric-cooking subsidies reach." },
  { who: "Ministries of health and environmental-health units", decides: "plan household-energy programmes with WHO\u2019s Clean Household Energy Solutions Toolkit, which WHO built for policy-makers and programme professionals." },
  { who: "NGO and programme officers", decides: "choose which countries and districts a stove or fuel programme enters next." },
  { who: "Development finance and energy-access lenders", decides: "decide which countries clean-cooking investment and results-based finance go to." },
];

/** Who the tool is for, how many people sit behind their decisions, and how it reaches them. */
export default function WhoFor({ peopleWithout, top10Share }: { peopleWithout: number | null; top10Share: number | null }) {
  const ot = useAsync(() => api.offTrack(), []).data;
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  return (
    <section aria-labelledby="who-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <Reveal>
          <p className="kicker">Who this is for</p>
          <h2 id="who-h" className="font-display mt-3 max-w-4xl text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">
            households need stoves and fuel, not a website
          </h2>
          <p className="mt-5 max-w-3xl text-lg text-ink-2">
            AirAware is built for the people who decide where the stoves and fuel go.
          </p>
        </Reveal>

        <ul className="mt-10 grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-4" style={{ background: "var(--hair-2)" }}>
          {ROLES.map((r, i) => (
            <Reveal as="li" key={r.who} delay={i * 60} className="bg-[var(--bg)] p-6">
              <p className="text-[15px] text-ink">{r.who}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{r.decides}</p>
            </Reveal>
          ))}
        </ul>

        <div className="mt-14 grid gap-10 lg:grid-cols-3">
          <Reveal>
            <p className="kicker">Behind those decisions</p>
            <p className="mt-3 text-ink-2">
              <span className="tnum text-ink">{people(peopleWithout)}</span> people cook mainly with polluting fuels.
              {top10Share != null && <> Ten national governments make the call for <span className="tnum text-ink">{Math.round(top10Share * 100)}%</span> of them.</>}{" "}
              <EvidenceTag e="derived" />
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-3">
              Exposure is highest for women and children, who spend the most time near the domestic hearth (<a className={a} href={SRC.whoHap}>WHO</a>).
            </p>
          </Reveal>
          <Reveal delay={80}>
            <p className="kicker">Where to look first</p>
            <p className="mt-3 text-ink-2">
              {ot ? <>
                The prioritisation signal is the trajectory, not the snapshot. {ot.off_2030.primary} of {ot.countries_projected} countries
                miss the 2030 target at their current rate, and in {ot.no_date.count} the trend is flat or falling, so no date
                arrives at all. <EvidenceTag e="derived" />
              </> : "The prioritisation signal is the trajectory, not the snapshot."}{" "}
              <Link className={a} href="/off-track">See who is off track</Link>.
            </p>
          </Reveal>
          <Reveal delay={160}>
            <p className="kicker">How it reaches them</p>
            <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-ink-2">
              <li>Every country has a stable link (<span className="font-mono text-[12.5px]">/country/NGA</span>) that drops into a briefing note, and every table exports to CSV. No login.</li>
              <li>The route in runs through the <a className={a} href={SRC.cca}>Clean Cooking Alliance</a>, which supports governments in designing clean-cooking policy, and through the community using WHO&rsquo;s <a className={a} href={SRC.chest}>CHEST toolkit</a>. CHEST helps a country plan a programme; AirAware adds the step before it, which countries to start with.</li>
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import Hero from "@/components/home/Hero";
import EveryDot from "@/components/home/EveryDot";
import OpeningFrame from "@/components/home/OpeningFrame";
import OffTrackTeaser from "@/components/home/OffTrackTeaser";
import RisingNumbers from "@/components/home/RisingNumbers";
import CountryLookup from "@/components/home/CountryLookup";
import WhoFor from "@/components/home/WhoFor";
import { api } from "@/lib/api";
import { useAppState } from "@/lib/state";
import { useAsync } from "@/lib/useApi";

/**
 * The home page is a spine: the claim, the two kinds of air, the dot map, a country look-up,
 * the off-track finding (with the rising-numbers finding under it), who it is for, and where to go next.
 * Everything that used to sit here lives on the page it belongs to (see docs/DECISIONS.md, item 51).
 */
export default function Home() {
  const { year } = useAppState();
  const ov = useAsync(() => api.overview(year), [year]);
  const k = ov.data?.kpis;

  return (
    <>
      <Hero peopleWithout={k?.people_without ?? null} year={year} vintage={ov.data?.vintage} />
      <OpeningFrame />
      <EveryDot year={year} vintage={ov.data?.vintage} />
      <CountryLookup />
      <OffTrackTeaser />
      <RisingNumbers />
      <WhoFor peopleWithout={k?.people_without ?? null} top10Share={k?.top10_share ?? null} />

      <div className="mx-auto max-w-7xl px-5 sm:px-10">
        <section aria-labelledby="next-h" className="rule grid gap-10 py-20 md:grid-cols-3 gap-y-14">
          <h2 id="next-h" className="sr-only">Continue</h2>
          {[
            { href: "/breathing", k: "What's in the smoke", t: "five things in the smoke", d: "The particles and gases that wood, dung, charcoal, coal and kerosene give off indoors, what each does to the body, and how the fuels differ." },
            { href: "/country#global", k: "Countries & regions", t: "the global picture", d: "Where the people are, the rural gap, regional progress, the signals computed from the data, and a profile for every country." },
            { href: "/atlas", k: "Atlas", t: "thirty layers on a globe", d: "Exposure, health, poverty and access, country by country, for any year from 2000 to 2024." },
            { href: "/equity", k: "Equity analysis", t: "who gets overlooked", d: "Which countries combine high exposure, poverty, weak health systems and slow progress, and which strategies would miss them." },
            { href: "/allocate", k: "Allocation engine", t: "simulate an allocation", d: "How the ranking works, then split hypothetical resource units across countries under five strategies and see who is selected, and why." },
            { href: "/evidence", k: "Evidence centre", t: "how every number is made", d: "Sources, retrieval dates, transformations, missing data, uncertainty and what AirAware cannot tell you." },
          ].map((c) => (
            <Link key={c.href} href={c.href} className="group block">
              <p className="kicker">{c.k}</p>
              <p className="font-display mt-3 text-2xl font-light lowercase text-ink group-hover:text-ember-hi">{c.t} →</p>
              <p className="mt-3 text-ink-2">{c.d}</p>
            </Link>
          ))}
        </section>

        <footer className="rule py-12 text-[13px] text-ink-3">
          <p className="max-w-3xl">
            AirAware is a decision-support tool built on modeled national estimates (WHO, UN, World Bank). It does not measure air pollution, predict individual health
            outcomes, or estimate deaths prevented. Priority scores depend on stated, adjustable assumptions. See the <Link href="/evidence" className="text-ink-2 underline underline-offset-4">Evidence centre</Link>.
          </p>
        </footer>
      </div>
    </>
  );
}

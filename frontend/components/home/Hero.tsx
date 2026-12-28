"use client";

import Link from "next/link";
import CountrySearch from "../CountrySearch";
import { people } from "@/lib/format";
import type { Vintage } from "@/lib/types";
import VintageNote from "./Vintage";

export default function Hero({ peopleWithout, year, vintage }: { peopleWithout: number | null; year: number; vintage?: Vintage }) {
  return (
    <section aria-labelledby="hero-h" className="relative flex min-h-[100svh] flex-col px-5 pb-8 pt-20 sm:px-10">
      <div className="flex-1 pt-[3vh]">
        <h1 id="hero-h" className="font-display halo font-extralight lowercase leading-[0.84] tracking-[-0.045em] text-ink" style={{ fontSize: "clamp(3.2rem, min(12.4vw, 17.5vh), 14.5rem)" }}>
          the smoke
          <br />
          you can&rsquo;t
          <br />
          <span className="text-ember-hi">see</span>
        </h1>
        <div className="mt-8 max-w-2xl sm:mt-10">
          <CountrySearch size="hero" label="Search a country to open its profile" />
          <p className="halo mt-3 text-[13px] text-ink-3">Opens the country&rsquo;s clean-cooking profile — exposure, vulnerability, data gaps and priority under five allocation strategies.</p>
        </div>
      </div>
      <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-md">
        <p className="halo text-[15px] leading-relaxed text-ink-2">
          {peopleWithout ? <>{people(peopleWithout)} people</> : <>Billions of people</>} cooked mainly with wood, charcoal, coal or kerosene
          in {year} (WHO estimates). Household smoke is almost never measured where it is breathed. AirAware maps where exposure, vulnerability and
          access gaps overlap — and tests who an allocation strategy would leave out.
        </p>
        <VintageNote v={vintage} short className="halo mt-3" />
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/atlas" className="aa-btn halo">Explore the atlas</Link>
          <Link href="/equity" className="aa-btn halo">Who gets overlooked?</Link>
        </div>
      </div>
    </section>
  );
}

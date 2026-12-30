"use client";

import Link from "next/link";
import CountrySearch from "../CountrySearch";
import { people } from "@/lib/format";
import type { Vintage } from "@/lib/types";
import VintageNote from "./Vintage";
import { peopleIn, useLang } from "@/lib/i18n";

export default function Hero({ peopleWithout, year, vintage }: { peopleWithout: number | null; year: number; vintage?: Vintage }) {
  const fr = useLang().lang === "fr";
  return (
    <section aria-labelledby="hero-h" className="relative flex min-h-[100svh] flex-col px-5 pb-8 pt-20 sm:px-10">
      <div className="flex-1 pt-[3vh]">
        <h1 id="hero-h" className="font-display halo font-extralight lowercase leading-[0.84] tracking-[-0.045em] text-ink" style={{ fontSize: "clamp(3.2rem, min(12.4vw, 17.5vh), 14.5rem)" }}>
          {fr ? <>la fumée
          <br />
          qu&rsquo;on ne
          <br />
          <span className="text-ember-hi">voit pas</span></> : <>the smoke
          <br />
          you can&rsquo;t
          <br />
          <span className="text-ember-hi">see</span></>}
        </h1>
        <div className="mt-8 max-w-2xl sm:mt-10">
          <CountrySearch size="hero" label={fr ? "Rechercher un pays pour ouvrir son profil" : "Search a country to open its profile"} />
          <p className="halo mt-3 text-[13px] text-ink-3">{fr ? "Ouvre le profil du pays (en anglais) : exposition, vulnérabilité, lacunes de données et priorité selon cinq stratégies d’allocation." : <>Opens the country&rsquo;s clean-cooking profile — exposure, vulnerability, data gaps and priority under five allocation strategies.</>}</p>
        </div>
      </div>
      <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-md">
        <p className="halo text-[15px] leading-relaxed text-ink-2">
          {fr ? <>
          {peopleWithout ? <>{peopleIn(peopleWithout, "fr")} de personnes</> : <>Des milliards de personnes</>} cuisinaient principalement au bois, au charbon de bois,
          au charbon ou au kérosène en {year} (estimations de l&rsquo;OMS). La fumée domestique n&rsquo;est presque jamais mesurée là où elle est respirée. AirAware montre où
          l&rsquo;exposition, la vulnérabilité et le manque d&rsquo;accès se superposent, et qui une stratégie d&rsquo;allocation laisserait de côté.
          </> : <>
          {peopleWithout ? <>{people(peopleWithout)} people</> : <>Billions of people</>} cooked mainly with wood, charcoal, coal or kerosene
          in {year} (WHO estimates). Household smoke is almost never measured where it is breathed. AirAware maps where exposure, vulnerability and
          access gaps overlap — and tests who an allocation strategy would leave out.
          </>}
        </p>
        <VintageNote v={vintage} short className="halo mt-3" />
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/off-track" className="aa-btn halo">{fr ? "Qui est hors trajectoire ?" : "Who is off track?"}</Link>
          <Link href="/atlas" className="aa-btn halo">{fr ? "Explorer l’atlas" : "Explore the atlas"}</Link>
          <Link href="/equity" className="aa-btn halo">{fr ? "Qui est oublié ?" : "Who gets overlooked?"}</Link>
        </div>
      </div>
    </section>
  );
}

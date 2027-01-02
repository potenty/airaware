"use client";

import Link from "next/link";
import { useState } from "react";
import LookupResult from "./LookupResult";
import CountrySearch from "../CountrySearch";
import type { Vintage } from "@/lib/types";
import VintageNote from "./Vintage";
import { EvidenceTag } from "../ui";
import { useLang } from "@/lib/i18n";

const WHO_HAP = "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health";

export default function Hero({ vintage }: { vintage?: Vintage }) {
  const fr = useLang().lang === "fr";
  const [iso, setIso] = useState<string | null>(null);
  const result = iso ? <LookupResult iso={iso} onClose={() => setIso(null)} /> : null;
  return (
    <section aria-labelledby="hero-h" className="relative mx-auto grid max-w-7xl gap-10 px-5 pb-10 pt-20 sm:px-10 min-[1400px]:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
      <div className="pt-[2vh]">
        <h1 id="hero-h" className="font-display halo font-extralight lowercase leading-[0.84] tracking-[-0.045em] text-ink" style={{ fontSize: "clamp(3rem, min(11vw, 14vh), 12.5rem)" }}>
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
        <p className="font-display halo mt-4 text-[clamp(1.3rem,2.4vw,2rem)] font-light lowercase text-ink-2 sm:mt-5">{fr ? "Tout commence dans la cuisine." : "It starts in the kitchen."}</p>
        <div className="mt-5 max-w-2xl">
          <CountrySearch size="hero" label={fr ? "Cherchez votre pays" : "Look up your country"} placeholder={fr ? "Cherchez votre pays" : "Look up your country"} onPick={(c) => setIso(c.iso3)} />
          <p className="halo mt-3 text-[14px] text-ink-2">{fr ? "Puis cherchez le pays d’origine de votre famille." : "Then look up where your family is from."}</p>
        </div>
        {result && <div className="mt-6 max-w-2xl min-[1400px]:hidden">{result}</div>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/at-home" className="aa-btn halo">{fr ? "Ce qu’un foyer peut faire" : "What can a household do?"}</Link>
          <Link href="/off-track" className="aa-btn halo">{fr ? "Qui est hors trajectoire ?" : "Who is off track?"}</Link>
          <Link href="/atlas" className="aa-btn halo">{fr ? "Explorer l’atlas" : "Explore the atlas"}</Link>
          <Link href="/equity" className="aa-btn halo">{fr ? "Qui est oublié ?" : "Who gets overlooked?"}</Link>
        </div>
      </div>
      <div className="mt-10 max-w-2xl">
        <p className="halo text-[15px] leading-relaxed text-ink-2">
          {fr ? <>
          Plus de 2 milliards de personnes, environ 2,1 milliards selon l&rsquo;<a className="underline decoration-ink-3 underline-offset-2 hover:text-ink" href={WHO_HAP}>OMS</a>, cuisinent principalement au bois, au charbon de bois,
          au charbon ou au kérosène <EvidenceTag e="modeled" />. La fumée domestique n&rsquo;est presque jamais mesurée là où elle est respirée. Hearth montre où
          l&rsquo;exposition, la vulnérabilité et le manque d&rsquo;accès se superposent, et qui une stratégie d&rsquo;allocation laisserait de côté.
          </> : <>
          Over 2 billion people, around 2.1 billion by <a className="underline decoration-ink-3 underline-offset-2 hover:text-ink" href={WHO_HAP}>WHO&rsquo;s</a> count, cook mainly with wood, charcoal, coal or kerosene <EvidenceTag e="modeled" />. Household smoke is almost never measured where it is breathed. Hearth maps where exposure, vulnerability and
          access gaps overlap — and tests who an allocation strategy would leave out.
          </>}
        </p>
        <VintageNote v={vintage} short className="halo mt-3" />
      </div>
      </div>
      <div className="relative z-10 hidden min-[1400px]:flex min-[1400px]:items-center">{result && <div className="w-full">{result}</div>}</div>
    </section>
  );
}

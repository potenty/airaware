"use client";

import { EvidenceTag, Reveal } from "../ui";
import { useLang } from "@/lib/i18n";

const SRC = {
  who2022: "https://www.who.int/news/item/04-04-2022-billions-of-people-still-breathe-unhealthy-air-new-who-data",
  epa: "https://www.epa.gov/air-trends/particulate-matter-pm25-trends",
  epaData: "https://www.epa.gov/system/files/documents/2026-06/pm25_national_trends_2025.xlsx",
  whoHap: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
  whoHapFr: "https://www.who.int/fr/news-room/fact-sheets/detail/household-air-pollution-and-health",
};

/** Context for the visitor, before the dot map: the air everyone breathes, then the air this project is about. */
export default function OpeningFrame() {
  const fr = useLang().lang === "fr";
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  return (
    <section aria-labelledby="frame-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <Reveal>
          <p className="kicker">{fr ? "Deux sortes d’air" : "Two kinds of air"}</p>
          <h2 id="frame-h" className="font-display mt-3 max-w-4xl text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">
            {fr ? "presque tout le monde respire un air au-dessus des limites de l’OMS" : <>almost everyone breathes air above WHO&rsquo;s limits</>}
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <Reveal>
            <p className="font-display text-6xl font-light tnum">99%</p>
            <p className="mt-2 max-w-md text-ink-2">
              {fr ? "de la population mondiale respire un air qui dépasse les limites des lignes directrices de l’OMS sur la qualité de l’air." : <>of the world&rsquo;s population breathes air that exceeds WHO&rsquo;s air quality guideline limits.</>}{" "}
              <a className={a} href={SRC.who2022}>{fr ? "OMS, 2022" : "WHO, 2022"}</a> <EvidenceTag e="modeled" />
            </p>
          </Reveal>
          <Reveal delay={80}>
            <p className="font-display text-6xl font-light tnum">7.4 <span className="text-2xl">µg/m³</span></p>
            <p className="mt-2 max-w-md text-ink-2">
              {fr ? "niveau annuel de particules fines (PM2.5) à la station de suivi médiane des États-Unis en 2025, pour une ligne directrice de l’OMS de 5." : "annual fine-particle (PM2.5) level at the median US long-term monitoring site in 2025, against a WHO guideline of 5."}{" "}
              <a className={a} href={SRC.epa}>US EPA, PM2.5 trends</a> (<a className={a} href={SRC.epaData}>{fr ? "données" : "data"}</a>) <EvidenceTag e="observed" />
            </p>
          </Reveal>
        </div>
        <Reveal delay={120}>
          <div className="mt-14 max-w-3xl space-y-4 text-lg leading-relaxed text-ink-2">
            {fr ? <>
            <p>C&rsquo;est l&rsquo;air que l&rsquo;on respire à cause de l&rsquo;endroit où l&rsquo;on vit.</p>
            <p className="text-ink">
              Il en existe un second : l&rsquo;air que l&rsquo;on respire à cause de ce qui brûle dans sa cuisine. Cuisiner au bois, au
              charbon de bois, aux excréments animaux, au charbon ou au kérosène dans un logement mal ventilé peut y porter les particules
              fines à des niveaux 100 fois supérieurs au niveau acceptable (<a className={a} href={SRC.whoHapFr}>OMS</a>).
            </p>
            <p>Ce projet porte sur le second.</p>
            </> : <>
            <p>That is the air you breathe because of where you live.</p>
            <p className="text-ink">
              There is a second kind: the air you breathe because of what is burning in your kitchen. Cooking over wood,
              charcoal, dung, coal or kerosene in a poorly ventilated home can fill it with fine particles at levels 100 times
              higher than acceptable (<a className={a} href={SRC.whoHap}>WHO</a>).
            </p>
            <p>This project is about the second.</p>
            </>}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

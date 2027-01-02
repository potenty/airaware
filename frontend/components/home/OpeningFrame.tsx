"use client";

import { EvidenceTag, Reveal } from "../ui";
import { useLang } from "@/lib/i18n";

const SRC = {
  whoAmbient: "https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health",
  epa: "https://www.epa.gov/air-trends/particulate-matter-pm25-trends",
  epaData: "https://www.epa.gov/system/files/documents/2026-06/pm25_national_trends_2025.xlsx",
  whoHap: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
  whoHapFr: "https://www.who.int/fr/news-room/fact-sheets/detail/household-air-pollution-and-health",
  whoAqg: "https://www.who.int/publications/i/item/9789240034228",
};

const MAX = 10; // µg/m³, scale end
const at = (v: number) => `${(v / MAX) * 100}%`;

/**
 * Outdoor PM2.5 on one annual-mean scale: WHO's annual guideline (5) against the median US
 * long-term monitoring site in 2025 (7.4). Annual means only. WHO's indoor "100 times" figure is
 * deliberately not on this axis: it is a kitchen concentration over cooking periods, not an annual
 * mean, so it stays in the text with its citation.
 */
function OutdoorScale() {
  const ticks = [0, 2, 4, 6, 8, 10];
  return (
    <figure className="w-full">
      <figcaption className="font-mono text-[11px] tracking-[0.14em] text-ink-3"><span className="uppercase">Outdoor PM2.5 · annual mean</span> · µg/m³</figcaption>
      <div className="relative mt-14 h-10" role="img"
        aria-label="Annual mean PM2.5: WHO guideline 5 micrograms per cubic metre; median US monitoring site in 2025, 7.4.">
        {/* track */}
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[var(--hair)]" />
        {/* US median: 0 to 5 within the guideline, 5 to 7.4 above it */}
        <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-l-[4px] bg-ink-3/40" style={{ left: 0, width: at(5) }} />
        <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-r-[4px] bg-ember" style={{ left: at(5), width: `calc(${at(7.4)} - ${at(5)})` }} />
        {/* WHO guideline marker + label above */}
        <div className="absolute -top-12 bottom-[-6px] w-px bg-ink" style={{ left: at(5) }} />
        <p className="absolute -top-14 -translate-x-full whitespace-nowrap pr-2 text-right text-[13px] leading-tight text-ink" style={{ left: at(5) }}>
          WHO annual guideline<br /><span className="tnum font-display text-xl font-light">5</span>
        </p>
        {/* US median label above the bar end */}
        <div className="absolute -top-12 h-12 w-px bg-ember/70" style={{ left: at(7.4) }} />
        <p className="absolute -top-14 right-0 whitespace-nowrap text-right text-[13px] leading-tight text-ember-hi sm:right-auto sm:left-[var(--x)] sm:pl-2 sm:text-left" style={{ ["--x" as string]: at(7.4) }}>
          US median site, 2025<br /><span className="tnum font-display text-xl font-light">7.4</span>
        </p>
      </div>
      {/* axis */}
      <div className="relative mt-2 h-5 text-[11px] text-ink-3">
        {ticks.map((t) => <span key={t} className="tnum absolute -translate-x-1/2" style={{ left: at(t) }}>{t}</span>)}
      </div>
    </figure>
  );
}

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
              {fr ? "de la population mondiale vivait en 2023 là où les niveaux des lignes directrices de l’OMS sur la qualité de l’air n’étaient pas respectés." : <>of the world&rsquo;s population lived, in 2023, where WHO&rsquo;s air quality guideline levels were not met.</>}{" "}
              <a className={a} href={SRC.whoAmbient}>{fr ? "OMS, 2026" : "WHO, 2026"}</a> <EvidenceTag e="modeled" />
            </p>
          </Reveal>
          <Reveal delay={80}>
            <OutdoorScale />
            <p className="mt-4 max-w-md text-[15px] text-ink-2">
              {fr ? "niveau annuel de particules fines (PM2.5) à la station de suivi médiane des États-Unis en 2025, pour une ligne directrice de l’OMS de 5." : <>annual fine-particle (PM2.5) level at the median US long-term monitoring site in 2025, against WHO&rsquo;s annual guideline of 5 (<a className={a} href={SRC.whoAqg}>WHO, 2021</a>).</>}{" "}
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
            <p className="text-[14px] text-ink-3">
              The kitchen figure is not drawn on the scale above. That scale is annual averages; WHO&rsquo;s comparison is about
              concentrations while fuel is burning, a much shorter period, and the two cannot share an axis.
            </p>
            </>}
          </div>
        </Reveal>

      </div>
    </section>
  );
}

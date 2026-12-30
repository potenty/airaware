"use client";

import Link from "next/link";
import { EvidenceTag, Reveal } from "../ui";
import { api } from "@/lib/api";
import { peopleIn, useLang } from "@/lib/i18n";
import { useAsync } from "@/lib/useApi";

const SRC = {
  whoHap: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
  whoHapFr: "https://www.who.int/fr/news-room/fact-sheets/detail/household-air-pollution-and-health",
  chest: "https://www.who.int/tools/clean-household-energy-solutions-toolkit",
  cca: "https://cleancooking.org/about/",
};

const ROLES: { who: [string, string]; decides: [string, string] }[] = [
  { who: ["Ministries of energy", "Ministères de l’énergie"],
    decides: ["set national clean-cooking targets and decide which fuels, stoves and regions LPG and electric-cooking subsidies reach.",
      "fixent les objectifs nationaux de cuisson propre et décident des combustibles, des foyers et des régions que touchent les subventions au GPL et à la cuisson électrique."] },
  { who: ["Ministries of health and environmental-health units", "Ministères de la santé et services de santé environnementale"],
    decides: ["plan household-energy programmes with WHO’s Clean Household Energy Solutions Toolkit, which WHO built for policy-makers and programme professionals.",
      "planifient les programmes d’énergie domestique avec la boîte à outils CHEST de l’OMS, conçue pour les décideurs et les professionnels des programmes."] },
  { who: ["NGO and programme officers", "Chargés de programme et ONG"],
    decides: ["choose which countries and districts a stove or fuel programme enters next.",
      "choisissent les pays et les districts où un programme de foyers ou de combustibles intervient ensuite."] },
  { who: ["Development finance and energy-access lenders", "Financement du développement et prêteurs pour l’accès à l’énergie"],
    decides: ["decide which countries clean-cooking investment and results-based finance go to.",
      "décident vers quels pays vont l’investissement dans la cuisson propre et le financement axé sur les résultats."] },
];

/** Who the tool is for, how many people sit behind their decisions, and how it reaches them. */
export default function WhoFor({ peopleWithout, top10Share }: { peopleWithout: number | null; top10Share: number | null }) {
  const { lang } = useLang();
  const fr = lang === "fr";
  const i = fr ? 1 : 0;
  const ot = useAsync(() => api.offTrack(), []).data;
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";
  return (
    <section aria-labelledby="who-h" className="rule">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10">
        <Reveal>
          <p className="kicker">{fr ? "À qui s’adresse AirAware" : "Who this is for"}</p>
          <h2 id="who-h" className="font-display mt-3 max-w-4xl text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1.02]">
            {fr ? "les ménages ont besoin de foyers et de combustibles, pas d’un site web" : "households need stoves and fuel, not a website"}
          </h2>
          <p className="mt-5 max-w-3xl text-lg text-ink-2">
            {fr ? "AirAware est conçu pour celles et ceux qui décident où vont les foyers et les combustibles." : "AirAware is built for the people who decide where the stoves and fuel go."}
          </p>
        </Reveal>

        <ul className="mt-10 grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-4" style={{ background: "var(--hair-2)" }}>
          {ROLES.map((r, k) => (
            <Reveal as="li" key={r.who[0]} delay={k * 60} className="bg-[var(--bg)] p-6">
              <p className="text-[15px] text-ink">{r.who[i]}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{r.decides[i]}</p>
            </Reveal>
          ))}
        </ul>

        <div className="mt-14 grid gap-10 lg:grid-cols-3">
          <Reveal>
            <p className="kicker">{fr ? "Derrière ces décisions" : "Behind those decisions"}</p>
            <p className="mt-3 text-ink-2">
              {fr ? <>
                <span className="tnum text-ink">{peopleIn(peopleWithout, "fr")}</span> de personnes n&rsquo;utilisent pas principalement des carburants et technologies propres pour cuisiner.
                {top10Share != null && <> Dix gouvernements nationaux décident pour <span className="tnum text-ink">{Math.round(top10Share * 100)} %</span> d&rsquo;entre elles.</>}
              </> : <>
                <span className="tnum text-ink">{peopleIn(peopleWithout, "en")}</span> people cook mainly with polluting fuels.
                {top10Share != null && <> Ten national governments make the call for <span className="tnum text-ink">{Math.round(top10Share * 100)}%</span> of them.</>}
              </>}{" "}
              <EvidenceTag e="derived" />
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-3">
              {fr ? <>Les femmes et les jeunes enfants, qui passent le plus de temps près de l&rsquo;âtre, sont particulièrement exposés (<a className={a} href={SRC.whoHapFr}>OMS</a>).</>
                : <>Exposure is highest for women and children, who spend the most time near the domestic hearth (<a className={a} href={SRC.whoHap}>WHO</a>).</>}
            </p>
          </Reveal>
          <Reveal delay={80}>
            <p className="kicker">{fr ? "Par où commencer" : "Where to look first"}</p>
            <p className="mt-3 text-ink-2">
              {ot ? (fr ? <>
                Le signal de priorité est la trajectoire, pas l&rsquo;instantané. {ot.off_2030.primary} pays sur {ot.countries_projected} manquent la cible
                de 2030 à leur rythme actuel, et dans {ot.no_date.count} la tendance stagne ou recule : aucune date n&rsquo;arrive. <EvidenceTag e="derived" />
              </> : <>
                The prioritisation signal is the trajectory, not the snapshot. {ot.off_2030.primary} of {ot.countries_projected} countries
                miss the 2030 target at their current rate, and in {ot.no_date.count} the trend is flat or falling, so no date
                arrives at all. <EvidenceTag e="derived" />
              </>) : (fr ? "Le signal de priorité est la trajectoire, pas l’instantané." : "The prioritisation signal is the trajectory, not the snapshot.")}{" "}
              <Link className={a} href="/off-track">{fr ? "Voir qui est hors trajectoire" : "See who is off track"}</Link>.
            </p>
          </Reveal>
          <Reveal delay={160}>
            <p className="kicker">{fr ? "Comment AirAware les atteint" : "How it reaches them"}</p>
            <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-ink-2">
              {fr ? <>
                <li>Chaque pays a un lien stable (<span className="font-mono text-[12.5px]">/country/NGA</span>) à coller dans une note de synthèse, et chaque tableau s&rsquo;exporte en CSV. Sans inscription.</li>
                <li>La voie d&rsquo;accès passe par la <a className={a} href={SRC.cca}>Clean Cooking Alliance</a>, qui aide les gouvernements à concevoir leurs politiques de cuisson propre, et par les utilisateurs de la <a className={a} href={SRC.chest}>boîte à outils CHEST</a> de l&rsquo;OMS. CHEST aide un pays à planifier un programme ; AirAware ajoute l&rsquo;étape d&rsquo;avant : par quels pays commencer.</li>
                <li>Disponible en anglais et en français, les langues de travail des ministères qui décident pour près des deux tiers des personnes concernées dans les données. Le français y est la deuxième langue après l&rsquo;anglais, de la RD Congo au Sénégal. En français : la navigation, les sections principales de l&rsquo;accueil et l&rsquo;analyse des trajectoires ; les cartes et les pages d&rsquo;analyse détaillée restent en anglais pour l&rsquo;instant.</li>
              </> : <>
                <li>Every country has a stable link (<span className="font-mono text-[12.5px]">/country/NGA</span>) that drops into a briefing note, and every table exports to CSV. No login.</li>
                <li>The route in runs through the <a className={a} href={SRC.cca}>Clean Cooking Alliance</a>, which supports governments in designing clean-cooking policy, and through the community using WHO&rsquo;s <a className={a} href={SRC.chest}>CHEST toolkit</a>. CHEST helps a country plan a programme; AirAware adds the step before it, which countries to start with.</li>
                <li>Available in English and French, the working languages of the ministries that decide for nearly two-thirds of the people in the data. French is second only to English, from DR Congo to Senegal. In French: navigation, the home page&rsquo;s main sections and the off-track analysis; the maps and detailed analytical pages stay in English for now.</li>
              </>}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

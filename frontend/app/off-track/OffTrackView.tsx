"use client";

import Link from "next/link";
import { ErrorState, EvidenceTag, Loading, Reveal } from "@/components/ui";
import { api } from "@/lib/api";
import { countryName } from "@/lib/countryFr";
import { peopleIn, useLang, type Lang } from "@/lib/i18n";
import type { OffTrack, OffTrackCountry } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const W = 220, PAD = 4;
const num = (x: number, lang: Lang, d = 2) => x.toLocaleString(lang === "fr" ? "fr-FR" : "en", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 2000–2024 clean-cooking share on a fixed 0–100 scale, with WHO's uncertainty interval as a band. */
function Spark({ c, label, big }: { c: OffTrackCountry; label: string; big?: boolean }) {
  const H = big ? 120 : 76;
  const s = c.series;
  if (!s.length) return null;
  const x = (yr: number) => PAD + ((yr - 2000) / 24) * (W - 2 * PAD);
  const y = (v: number) => PAD + (1 - v / 100) * (H - 2 * PAD);
  const line = s.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const band = s.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.high).toFixed(1)}`).join("")
    + [...s].reverse().map((p) => `L${x(p.year).toFixed(1)},${y(p.low).toFixed(1)}`).join("") + "Z";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={`${big ? "h-[200px]" : "h-[76px]"} w-full`} role="img" aria-label={label}>
      <line x1={PAD} x2={W - PAD} y1={y(100)} y2={y(100)} stroke="var(--hair)" strokeDasharray="2 3" />
      <line x1={PAD} x2={W - PAD} y1={y(0)} y2={y(0)} stroke="var(--hair)" />
      <path d={band} fill="var(--ember)" opacity={0.14} />
      <path d={line} fill="none" stroke="var(--ember-hi)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Card({ c, lang, big }: { c: OffTrackCountry; lang: Lang; big?: boolean }) {
  const fr = lang === "fr";
  const name = countryName(c.name, lang);
  const rising = c.name === "Senegal"; // the one U-shaped series; said plainly rather than left for the reader to spot
  return (
    <li className="flex flex-col bg-[var(--bg)] p-5">
      <div className="flex items-baseline justify-between gap-2">
        <Link href={`/country/${c.iso3}`} className="text-[15px] text-ink hover:text-ember-hi">{name}</Link>
        <span className="text-[11px] uppercase tracking-[0.14em] text-ink-3">{fr ? "tendance 2000–2024 : " : "2000–2024 trend: "}{c.direction === "negative" ? (fr ? "en baisse" : "falling") : (fr ? "stagnante" : "flat")}</span>
      </div>
      <Spark big={big} c={c} label={fr ? `${name} : ${c.clean_2000} % en 2000, ${c.clean_2024} % en 2024` : `${name}: ${c.clean_2000}% clean cooking in 2000, ${c.clean_2024}% in 2024`} />
      <p className="tnum text-[13px] text-ink-2">
        {fr ? `${c.clean_2000} % → ${c.clean_2024} %, 2000→2024` : `${c.clean_2000}% → ${c.clean_2024}% clean, 2000→2024`}
        <span className="text-ink-3"> · {c.slope_pp_per_yr > 0 ? "+" : ""}{num(c.slope_pp_per_yr, lang)} {fr ? "pt/an" : "pts/yr"}</span>
      </p>
      {rising && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{fr ? "En hausse depuis 2018 après une longue baisse ; la tendance 2000–2024 reste négative." : "Rising again since 2018 after a long fall; the 2000–2024 trend is still negative."}</p>}
      <p className="tnum mt-1 text-[13px] text-ink-3">{fr ? `${peopleIn(c.people_without_2024, "fr")} de personnes sans cuisson propre` : `${peopleIn(c.people_without_2024, "en")} without clean cooking`}</p>
    </li>
  );
}

export default function OffTrackView() {
  const { lang } = useLang();
  const fr = lang === "fr";
  const q = useAsync(() => api.offTrack(), []);
  const d: OffTrack | null = q.data;
  if (q.loading && !d) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading label={fr ? "Chargement des trajectoires…" : "Loading trajectories…"} /></div>;
  if (q.error || !d) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><ErrorState error={q.error ?? "No data"} /></div>;
  const nd = d.no_date, c = d.century, o = d.off_2030;
  const falling = nd.countries.filter((x) => x.direction === "negative");
  const flat = nd.countries.filter((x) => x.direction === "flat");
  const P = (x: number) => <span className="tnum text-ink">{peopleIn(x, lang)}</span>;
  const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <header className="pt-24 pb-10 sm:pt-28">
        <p className="kicker">{fr ? "Hors trajectoire · la trajectoire propre à chaque pays, 2000–2024" : <>Off track · each country&rsquo;s own 2000–2024 trajectory</>}</p>
        <h1 className="font-display mt-3 max-w-5xl text-4xl font-light lowercase leading-[0.95] sm:text-6xl lg:text-7xl">
          {fr ? `${nd.count} pays n’avancent pas vers une cuisson propre` : `${nd.count} countries are not moving toward clean cooking`}
        </h1>
        <div className="mt-6 max-w-3xl space-y-4 text-base leading-relaxed text-ink-2 sm:text-lg">
          <p>
            {fr ? <>
              L&rsquo;OMS publie qui n&rsquo;a pas accès à une cuisson propre. La question qui décide où doivent aller les prochains foyers et combustibles
              est autre : qui n&rsquo;est pas sur la voie d&rsquo;y accéder. Dans {nd.count} pays, la tendance 2000–2024 de la proportion de la population
              utilisant principalement des carburants et technologies propres stagne ou recule : au rythme actuel, aucune date d&rsquo;accès universel
              n&rsquo;est projetée, quel que soit l&rsquo;horizon. Ces pays comptent {P(nd.people_without_2024)} de personnes sans cuisson propre.
            </> : <>
              WHO publishes who lacks clean cooking. The question that decides where stoves and fuel should go next is who is
              not on a path to getting it. In {nd.count} countries the 2000–2024 trend in the share of people who rely
              mainly on clean cooking is flat or falling, so at the current rate there is no projected date for universal access
              however far ahead one looks. Together they hold {P(nd.people_without_2024)} people without clean cooking.
            </>}{" "}<EvidenceTag e="derived" />
          </p>
        </div>
      </header>

      <section aria-labelledby="nd-h" className="rule py-12">
        {(() => {
          const ven = nd.countries.find((x) => x.iso3 === "VEN"), mwi = nd.countries.find((x) => x.iso3 === "MWI");
          return ven && mwi ? (
            <p className="mb-8 max-w-3xl text-ink-2">
              {fr ? <>Deux situations différentes. <span className="text-ink">En baisse</span> signifie un recul : le Venezuela est passé de {ven.clean_2000} % à {ven.clean_2024} %. <span className="text-ink">Stagnant</span> signifie que l&rsquo;accès n&rsquo;a jamais démarré : le Malawi était à {mwi.clean_2000} % en 2000 et à {mwi.clean_2024} % en 2024.</>
                : <>Two different situations. <span className="text-ink">Falling</span> means backsliding: Venezuela went from {ven.clean_2000}% to {ven.clean_2024}% clean cooking. <span className="text-ink">Flat</span> means access never started: Malawi was at {mwi.clean_2000}% in 2000 and {mwi.clean_2024}% in 2024.</>}
            </p>
          ) : null;
        })()}
        <h2 id="nd-h" className="sr-only">{fr ? "Pays sans date projetée au rythme actuel" : "Countries with no projected date at current rate"}</h2>
        {([["falling", falling], ["flat", flat]] as const).map(([label, list]) => (
          <div key={label} className="mb-10">
            <p className="kicker mb-4">{label === "falling" ? (fr ? `En baisse : ${list.length} pays` : `Falling: ${list.length} countries`) : (fr ? `Stagnants : ${list.length} pays` : `Flat: ${list.length} countries`)}</p>
            <ul className={`grid gap-px overflow-hidden sm:grid-cols-2 ${label === "falling" ? "" : "lg:grid-cols-4"}`} style={{ background: "var(--hair-2)" }}>
              {list.map((x) => <Card key={x.iso3} c={x} lang={lang} big={label === "falling"} />)}
            </ul>
          </div>
        ))}
        <p className="max-w-3xl text-[13px] leading-relaxed text-ink-3">
          {fr ? <>
            Courbes : estimations de l&rsquo;OMS (<span lang="en">modelled estimates</span>, c&rsquo;est-à-dire produites par le modèle de l&rsquo;OMS entre les enquêtes)
            de la proportion de la population utilisant principalement des carburants et technologies propres, sur une échelle fixe de 0 à 100 %. La bande est
            l&rsquo;intervalle publié par l&rsquo;OMS (<span lang="en">WHO uncertainty interval</span> : bornes basse et haute). Stagnant signifie une tendance linéaire
            2000–2024 comprise entre −0,1 et +0,1 point par an ; à ce rythme, combler ne serait-ce que la moitié de l&rsquo;écart prendrait des siècles.
          </> : <>
            Lines: WHO&rsquo;s modelled share of the population relying mainly on clean cooking, on a fixed 0–100% scale; the
            band is WHO&rsquo;s uncertainty interval. Flat means a 2000–2024 linear trend within ±0.1 percentage points a year;
            at that pace closing even half the gap would take centuries.
          </>}
        </p>
      </section>

      <section aria-labelledby="h2030" className="rule grid gap-10 py-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="kicker">{fr ? "La cible de 2030" : "The 2030 target"}</p>
          <p id="h2030" className="font-display mt-3 text-6xl font-light tnum sm:text-7xl">{o.primary} <span className="text-3xl text-ink-2">{fr ? "sur" : "of"} {d.countries_projected}</span></p>
          <p className="mt-2 text-ink-2">{fr ? "pays manquent 2030 à leur rythme actuel" : "countries miss 2030 at their current rate"} <EvidenceTag e="derived" /></p>
        </Reveal>
        <Reveal delay={80} className="space-y-3 text-ink-2">
          <p>
            {fr ? <>
              Sur les {d.countries_projected} pays qui n&rsquo;atteignent pas encore 95 % de cuisson propre, {o.primary} ne l&rsquo;atteignent pas d&rsquo;ici 2030
              selon la méthode fixée à l&rsquo;avance, et {o.spread[0]} à {o.spread[1]} selon les trois méthodes testées. C&rsquo;est une projection à six ans,
              avec un faible écart entre méthodes. Ces pays comptent {P(o.people_without_2024_primary)} de personnes sans cuisson propre.
            </> : <>
              Of the {d.countries_projected} countries not yet at 95% clean cooking, {o.primary} do not reach it by 2030 under the
              pre-specified method, and {o.spread[0]} to {o.spread[1]} across all three methods tested. This is a six-year
              projection with a narrow spread between methods. These countries hold {P(o.people_without_2024_primary)} people without clean cooking.
            </>}
          </p>
          <p className="text-[14px] text-ink-3">
            {fr ? `Les ${d.already_95} pays déjà à 95 % ou plus sont comptés à part, pas comme « sur la bonne voie » ; ils ne figurent dans aucun dénominateur ici.`
              : `The ${d.already_95} countries already at 95% or above are counted separately, not as on track; they are outside every denominator here.`}
          </p>
        </Reveal>
      </section>

      <section aria-labelledby="hcent" className="rule grid gap-10 py-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="kicker">{fr ? "Ce siècle" : "This century"}</p>
          <p id="hcent" className="font-display mt-3 text-6xl font-light tnum sm:text-7xl">{c.primary}</p>
          <p className="mt-2 text-ink-2">{fr ? "pays sans trajectoire vers 95 % d’ici 2100" : "countries with no path to 95% by 2100"} <EvidenceTag e="derived" /></p>
          <p className="mt-4 text-[14px] text-ink-3">
            {fr ? `Une projection à ${c.horizon_years} ans à partir de ${c.data_years} ans de données : l’affirmation à plus long horizon de ce site.`
              : `A ${c.horizon_years}-year projection from ${c.data_years} years of data: the longest-horizon claim on this site.`}
          </p>
        </Reveal>
        <Reveal delay={80} className="space-y-3 text-ink-2">
          <p>
            {fr ? <>
              Selon la méthode fixée à l&rsquo;avance, {c.primary} pays ({P(c.people_without_2024_primary)} de personnes sans cuisson propre) n&rsquo;atteignent pas 95 %
              au cours de ce siècle à leur rythme actuel. {c.core_all_methods} d&rsquo;entre eux ({P(c.core_people_without_2024)}) ne l&rsquo;atteignent selon aucune des trois méthodes :
            </> : <>
              Under the pre-specified method, {c.primary} countries ({P(c.people_without_2024_primary)} people
              without clean cooking) do not reach 95% this century at their current rate. {c.core_all_methods} of them
              ({P(c.core_people_without_2024)}) fail under all three methods:
            </>}
          </p>
          <ol className="gap-x-8 text-[14px] sm:columns-2" aria-label={fr ? "Pays, par nombre de personnes sans cuisson propre en 2024" : "Countries, ordered by people without clean cooking in 2024"}>
            {c.core_detail.map((x) => (
              <li key={x.iso3} className="flex break-inside-avoid items-baseline justify-between gap-4 border-b border-[var(--hair-2)] py-1">
                <Link href={`/country/${x.iso3}`} className="text-ink hover:text-ember-hi">{countryName(x.name, lang)}</Link>
                <span className="tnum text-[13px] text-ink-3">{x.people_without_2024 == null ? (fr ? "population non publiée" : "population not published") : peopleIn(x.people_without_2024, lang)}</span>
              </li>
            ))}
          </ol>
          <p className="text-[12px] text-ink-3">{fr ? "Ordonnés par nombre de personnes sans cuisson propre en 2024." : "Ordered by people without clean cooking in 2024."} <EvidenceTag e="derived" /></p>
          <p className="text-[14px] text-ink-3">
            {fr ? <>
              En ajustant les bornes basse et haute publiées par l&rsquo;OMS (<span lang="en">WHO uncertainty interval</span>) au lieu de l&rsquo;estimation centrale, on obtient
              {" "}{c.bound_paths[0]} à {c.bound_paths[1]} pays. Nous donnons des pays, pas des dates : l&rsquo;année projetée d&rsquo;un pays donné varie avec la période
              d&rsquo;ajustement, alors que ces groupes restent stables.
            </> : <>
              Fitting WHO&rsquo;s upper and lower uncertainty bounds in place of the central estimate gives {c.bound_paths[0]} to{" "}
              {c.bound_paths[1]} countries. We report countries, not dates: an individual country&rsquo;s projected year moves
              with the fitting window, while these groups hold.
            </>}
          </p>
        </Reveal>
      </section>

      <section aria-labelledby="h95" className="rule grid gap-10 py-12 lg:grid-cols-2">
        <div>
          <p className="kicker">{fr ? "Pourquoi 95 %" : "Why 95%"}</p>
          <p id="h95" className="mt-3 text-ink-2">
            {fr ? <>
              La cible de l&rsquo;indicateur 7.1.2 des ODD est l&rsquo;accès universel : 100 %. Une courbe logistique s&rsquo;approche de 100 % sans l&rsquo;atteindre ;
              toutes les méthodes doivent donc franchir le même seuil fini, et nous retenons 95 %. Avec un seuil de 99 %, la méthode fixée à l&rsquo;avance trouve{" "}
              <span className="tnum text-ink">{c.threshold_99}</span> pays sans trajectoire au cours de ce siècle.
            </> : <>
              The SDG 7.1.2 target is universal access: 100%. A logistic curve approaches 100% without reaching it, so every
              method has to cross the same finite line, and we use 95%. Held to 99% instead, the pre-specified method finds{" "}
              <span className="tnum text-ink">{c.threshold_99}</span> countries with no path this century.
            </>}
          </p>
        </div>
        <div>
          <p className="kicker">{fr ? "Méthode" : "How this was done"}</p>
          <p className="mt-3 text-ink-2">
            {fr ? <>
              Chaque projection prolonge la tendance observée du pays lui-même. La méthode logistique a été choisie et enregistrée avant tout calcul ;
              une méthode linéaire et une méthode log-linéaire sont présentées à côté. Pour l&rsquo;horizon du siècle, elle donne le plus petit nombre des trois
              ({c.spread[0]}, pour une fourchette de {c.spread[0]} à {c.spread[1]}). Une trajectoire maintient constant le rythme 2000–2024 : un pays qui change
              de cap change sa réponse. C&rsquo;est ce qui en fait un test : l&rsquo;effort actuel suffit-il ? Propriétés de la méthode et analyses de sensibilité
              (en anglais) sur la <Link className={a} href="/evidence#off-track">page Méthodes</Link>.
            </> : <>
              Each projection extends a country&rsquo;s own observed trend. The logistic method was chosen and committed
              before any result was computed; a linear and a log-linear method are reported alongside it. For the century
              figure it turned out to give the lowest count of the three ({c.spread[0]}, against a range of {c.spread[0]}–{c.spread[1]}). A trajectory
              holds the 2000–2024 pace constant, so a country that changes course changes its answer; that is what makes it a test of whether
              current effort is enough. Method properties and every sensitivity are on the{" "}
              <Link className={a} href="/evidence#off-track">evidence page</Link>.
            </>}
          </p>
        </div>
      </section>
      <div className="pb-20" />
    </div>
  );
}

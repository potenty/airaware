"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CountrySearch from "@/components/CountrySearch";
import FuelGlyph from "@/components/FuelGlyph";
import LookupResult from "@/components/home/LookupResult";
import KitchenSim from "@/components/KitchenSim";
import { EvidenceTag } from "@/components/ui";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useApi";

const WHO_HAP = "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health";
const WHO_GL = "https://www.who.int/publications/i/item/9789241548885";
const a = "underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember";

/**
 * Every verdict below restates WHO's household air pollution fact sheet (Dec 2025) or the 2014
 * household fuel combustion guidelines. No scores, no risk numbers: WHO's classification only.
 * Fuels those sources do not classify get "not covered", never a guess.
 */
type Verdict = "clean" | "conditional" | "polluting" | "against" | "none" | "unknown";
type Fuel = { id: string; label: string; glyph?: string; verdict: Verdict; say: string };

const CLEAN_SAY = "WHO counts this as clean where it is used.";
const FUELS: Record<string, Fuel> = {
  electricity: { id: "electricity", label: "Electricity", verdict: "clean", say: CLEAN_SAY },
  lpg: { id: "lpg", label: "LPG (bottled gas)", verdict: "clean", say: CLEAN_SAY },
  gas: { id: "gas", label: "Natural (piped) gas", verdict: "clean", say: CLEAN_SAY },
  biogas: { id: "biogas", label: "Biogas", verdict: "clean", say: CLEAN_SAY },
  solar: { id: "solar", label: "Solar", verdict: "clean", say: CLEAN_SAY },
  alcohol: { id: "alcohol", label: "Ethanol or other alcohol fuel", verdict: "clean", say: CLEAN_SAY },
  improved: { id: "improved", label: "Wood or charcoal in an improved stove", glyph: "biomass", verdict: "conditional",
    say: "WHO counts a biomass stove as clean only if it meets the emission targets in its guidelines. The word “improved” on its own does not tell you whether it does." },
  wood: { id: "wood", label: "Wood, crop waste or dung", glyph: "biomass", verdict: "polluting",
    say: "WHO counts these as polluting when burned on an open fire or in an inefficient stove." },
  charcoal: { id: "charcoal", label: "Charcoal", glyph: "charcoal", verdict: "polluting",
    say: "WHO counts charcoal as polluting when burned on an open fire or in an inefficient stove." },
  coal: { id: "coal", label: "Coal", glyph: "coal", verdict: "against",
    say: "WHO recommends against burning unprocessed coal at home." },
  kerosene: { id: "kerosene", label: "Kerosene (paraffin)", glyph: "kerosene", verdict: "against",
    say: "WHO discourages kerosene in the home. Kerosene lamps give off very high levels of fine particles, and children swallowing kerosene by accident is the leading cause of childhood poisoning." },
  none: { id: "none", label: "We don’t use any", verdict: "none", say: "Nothing burned for this, so nothing to add." },
  other: { id: "other", label: "Something else", verdict: "unknown",
    say: "AirAware’s WHO sources don’t classify it, so this page doesn’t either." },
};

const USES: { id: "cook" | "light" | "heat"; q: string; options: string[] }[] = [
  { id: "cook", q: "What do you mostly cook with?", options: ["electricity", "lpg", "gas", "biogas", "solar", "alcohol", "improved", "wood", "charcoal", "coal", "kerosene", "other"] },
  { id: "light", q: "What do you light the home with at night?", options: ["electricity", "solar", "kerosene", "other"] },
  { id: "heat", q: "What do you heat the home with, if anything?", options: ["none", "electricity", "lpg", "gas", "wood", "charcoal", "coal", "kerosene", "other"] },
];

const BADGE: Record<Verdict, { text: string; cls: string }> = {
  clean: { text: "Clean, per WHO", cls: "text-cool ring-[var(--cool-lo)]" },
  conditional: { text: "Clean only if tested", cls: "text-ink ring-[var(--hair)]" },
  polluting: { text: "Polluting, per WHO", cls: "text-ember-hi ring-[var(--ember-lo)]" },
  against: { text: "WHO advises against", cls: "text-ember-hi ring-[var(--ember)]" },
  none: { text: "Not used", cls: "text-ink-3 ring-[var(--hair)]" },
  unknown: { text: "Not covered", cls: "text-ink-3 ring-[var(--hair)]" },
};

function Mark({ f }: { f: Fuel }) {
  if (f.glyph) return <FuelGlyph fuel={f.glyph} className="h-5 w-5 shrink-0" />;
  if (f.verdict === "clean") return <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0"><circle cx="12" cy="12" r="6" fill="none" stroke="var(--cool)" strokeWidth="1.5" /></svg>;
  return <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0"><circle cx="12" cy="12" r="2" fill="var(--ink-3)" /></svg>;
}

function YourHome() {
  const [pick, setPick] = useState<Record<string, string>>({});
  const chosen = USES.filter((u) => pick[u.id]).map((u) => ({ use: u, f: FUELS[pick[u.id]] }));
  const flagged = chosen.filter((c) => c.f.verdict === "polluting" || c.f.verdict === "against");
  const unsure = chosen.filter((c) => c.f.verdict === "conditional");
  const useName = { cook: "cooking", light: "lighting", heat: "heating" } as const;

  return (
    <section aria-labelledby="home-q" className="rule py-16">
      <p className="kicker">1 · Your home</p>
      <h2 id="home-q" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">what WHO says about your fuels</h2>
      <p className="mt-4 max-w-2xl text-ink-2">
        Smoke comes from cooking, lighting and heating, and WHO&rsquo;s advice covers all three. Pick what your household uses. Your answers stay in this tab: nothing is sent or saved.
      </p>
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-10">
          {USES.map((u) => (
            <fieldset key={u.id}>
              <legend className="text-[17px] text-ink">{u.q}</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {u.options.map((id) => {
                  const f = FUELS[id], on = pick[u.id] === id;
                  return (
                    <button key={id} type="button" aria-pressed={on} onClick={() => setPick((p) => ({ ...p, [u.id]: on ? "" : id }))}
                      className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[14px] ring-1 transition-colors ${on ? "bg-raise text-ink ring-ember" : "text-ink-2 ring-[var(--hair)] hover:text-ink hover:ring-ink-3"}`}>
                      <Mark f={f} />{f.label}
                    </button>
                  );
                })}
              </div>
              {pick[u.id] && (() => {
                const f = FUELS[pick[u.id]], b = BADGE[f.verdict];
                return (
                  <p aria-live="polite" className="mt-3 flex max-w-2xl flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px] text-ink-2">
                    <span className={`rounded px-2 py-0.5 text-[12px] ring-1 ${b.cls}`}>{b.text}</span>{f.say}
                  </p>
                );
              })()}
            </fieldset>
          ))}
        </div>
        <aside aria-live="polite" className="self-start rounded-lg bg-raise/80 p-6 ring-1 ring-[var(--hair)] lg:sticky lg:top-24">
          <p className="kicker">Your household</p>
          {chosen.length === 0 ? (
            <p className="mt-3 text-ink-3">Pick a fuel for each use to see a summary here.</p>
          ) : (
            <>
              <ul className="mt-4 space-y-3">
                {USES.map((u) => {
                  const f = pick[u.id] ? FUELS[pick[u.id]] : null;
                  return (
                    <li key={u.id} className="flex items-center justify-between gap-3 text-[14px]">
                      <span className="text-ink-3 capitalize">{useName[u.id]}</span>
                      {f ? <span className={`rounded px-2 py-0.5 text-[12px] ring-1 ${BADGE[f.verdict].cls}`}>{BADGE[f.verdict].text}</span> : <span className="text-ink-3">not picked</span>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 text-[15px] leading-relaxed text-ink">
                {flagged.length > 0
                  ? <>WHO&rsquo;s advice points at your {flagged.map((c) => useName[c.use.id]).join(" and ")}: that is where the switch to a clean fuel would matter.</>
                  : unsure.length > 0
                    ? <>Whether your stove counts as clean depends on whether it meets WHO&rsquo;s emission targets.</>
                    : chosen.every((c) => c.f.verdict === "unknown" || c.f.verdict === "none")
                      ? <>Nothing here that WHO&rsquo;s classification covers.</>
                      : <>Everything you picked is on fuels WHO counts as clean.</>}
              </p>
              <p className="mt-4 text-[12.5px] leading-relaxed text-ink-3">
                Women and children breathe the most of this smoke, because they spend the most time near the hearth. This is WHO&rsquo;s classification of fuels,
                not a measurement of your home or medical advice.
              </p>
              <button type="button" onClick={() => setPick({})} className={`mt-4 text-[13px] text-ink-2 ${a}`}>Start again</button>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

function Slot({ label, iso, setIso }: { label: string; iso: string | null; setIso: (v: string | null) => void }) {
  return (
    <div className="min-w-0">
      <p className="text-[17px] text-ink">{label}</p>
      <div className="mt-3"><CountrySearch size="md" label={label} placeholder="Type a country" onPick={(c) => setIso(c.iso3)} /></div>
      {iso && <div className="mt-5"><LookupResult iso={iso} onClose={() => setIso(null)} /></div>}
    </div>
  );
}

function PassItOn({ iso }: { iso: string | null }) {
  const q = useAsync(() => (iso ? api.lookup(iso) : Promise.resolve(null)), [iso]);
  const d = q.data;
  const [copied, setCopied] = useState(false);
  // Browser-only values, read after mount so server and client markup match.
  const [env, setEnv] = useState({ origin: "", canShare: false });
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser capabilities
  useEffect(() => setEnv({ origin: window.location.origin, canShare: "share" in navigator }), []);
  const { origin, canShare } = env;
  const without = d?.clean.value != null ? Math.round(100 - d.clean.value) : null;
  const msg = d && without != null
    ? `In ${d.name}, about ${without} in 100 people cook mainly with polluting fuels such as wood, charcoal, coal or kerosene (WHO estimate, ${d.year}). The smoke is breathed most by women and children. WHO counts electricity, LPG, natural gas, biogas, solar and ethanol as clean. See the country: ${origin}/country/${d.iso3}`
    : `Billions of people cook with wood, charcoal, coal or kerosene, and the smoke is breathed most by women and children. WHO counts electricity, LPG, natural gas, biogas, solar and ethanol as clean. Look up your country: ${origin}/at-home`;
  const copy = () => navigator.clipboard?.writeText(msg).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }, () => {});

  return (
    <section aria-labelledby="pass-h" className="rule py-16">
      <p className="kicker">4 · Pass it on</p>
      <h2 id="pass-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">a message for your group chat</h2>
      <p className="mt-4 max-w-2xl text-ink-2">
        A few plain lines for a family group, a community meeting or a local leader. {iso ? "It uses the first country you looked up above." : "Look up a country above and it fills in that country's figure."}
      </p>
      <div className="mt-8 max-w-2xl rounded-lg bg-raise/80 p-6 ring-1 ring-[var(--hair)]">
        <p className="text-[16px] leading-relaxed text-ink">{msg}</p>
        {d && without != null && <p className="mt-3 flex items-center gap-2 text-[12px] text-ink-3">Country share: <EvidenceTag e="modeled" /></p>}
        <div className="mt-5 flex flex-wrap items-center gap-3 text-[14px]">
          <button type="button" onClick={copy} className="aa-btn">{copied ? "Copied" : "Copy the message"}</button>
          {canShare && <button type="button" onClick={() => navigator.share({ text: msg }).catch(() => {})} className="aa-btn">Share…</button>}
          <a className="aa-btn" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
        </div>
      </div>
    </section>
  );
}

export default function AtHomeView() {
  const [mine, setMine] = useState<string | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const points: [string, React.ReactNode][] = [
    ["The fuel matters most", <>WHO counts as clean: solar, electricity, biogas, LPG, natural gas and alcohol fuels, and biomass stoves that meet its emission targets. Wood, crop waste, charcoal, dung and coal on open fires or in inefficient stoves are not.</>],
    ["Not kerosene, not raw coal", <>WHO recommends against unprocessed coal in the home and discourages kerosene, for cooking, heating and lighting alike.</>],
    ["Who sits closest to the fire", <>Women and children breathe the most smoke, because they spend the most time near the hearth. They also carry much of the work of gathering fuel.</>],
    ["Ventilation is part of it", <>Smoke builds up most in poorly ventilated homes. WHO lists better ventilation and housing design among its strategies, alongside financial support and campaigns for clean fuels; its guidance centres on the switch to clean fuels.</>],
  ];

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 pt-28 sm:px-10">
      <p className="kicker">At home</p>
      <h1 className="font-display mt-3 text-[clamp(2.6rem,6vw,5rem)] font-extralight lowercase leading-[0.95] text-ink">what a household can do</h1>
      <p className="mt-6 max-w-2xl text-lg text-ink-2">
        WHO&rsquo;s advice to families is mostly about what is burned, not how it is burned. Check your own fuels, see what changes the smoke in a kitchen, look up your country and where your family is from, and pass it on.
      </p>

      <YourHome />

      <section aria-labelledby="sim-h" className="rule py-16">
        <p className="kicker">2 · One kitchen, simulated</p>
        <h2 id="sim-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">what changes the smoke in the room</h2>
        <p className="mt-4 max-w-2xl text-ink-2">
          The model WHO used to set its stove targets. Change the stove&rsquo;s smoke, add a chimney, open the room up, and see the air over a day.
          A model kitchen, not a measurement of yours.
        </p>
        <KitchenSim />
      </section>

      <section aria-labelledby="ctry-h" className="rule py-16">
        <p className="kicker">3 · Your country, and your family&rsquo;s</p>
        <h2 id="ctry-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">side by side</h2>
        <p className="mt-4 max-w-2xl text-ink-2">WHO&rsquo;s national estimates, one country next to another. Country level only: no town or village figures exist in these data.</p>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <Slot label="Where you live" iso={mine} setIso={setMine} />
          <Slot label="Where your family is from" iso={family} setIso={setFamily} />
        </div>
      </section>

      <PassItOn iso={mine ?? family} />

      <section aria-labelledby="who-h" className="rule py-16">
        <p className="kicker">What WHO says</p>
        <h2 id="who-h" className="font-display mt-3 text-3xl font-light lowercase sm:text-4xl">the points behind this page</h2>
        <ul className="mt-10 grid gap-8 sm:grid-cols-2">
          {points.map(([h, body]) => (
            <li key={h} className="border-t border-[var(--hair)] pt-4">
              <p className="text-[17px] text-ink">{h}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-3xl text-[13px] text-ink-3">
          Sources: WHO, <a className={a} href={WHO_HAP} target="_blank" rel="noreferrer">Household air pollution fact sheet</a> (December 2025), and WHO,{" "}
          <a className={a} href={WHO_GL} target="_blank" rel="noreferrer">Guidelines for indoor air quality: household fuel combustion</a> (2014). Tips such as cooking
          outdoors or drying wood are not listed because these sources do not make them, and AirAware repeats only what its sources say. For what the smoke contains, see{" "}
          <Link className={a} href="/breathing">what&rsquo;s in the smoke</Link>.
        </p>
      </section>
    </div>
  );
}

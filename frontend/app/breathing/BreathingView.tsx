"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Flame, Molecule } from "@/components/Molecules";
import { Caveat, ErrorState, EvidenceTag, Loading, Section } from "@/components/ui";
import { api } from "@/lib/api";
import type { ChemBody, ChemLevel, ChemRef, Chemistry } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

const FUEL_HUE: Record<string, string> = { biomass: "#d9722a", charcoal: "#a77be0", coal: "#b49a3a", kerosene: "#c8579a" };

function Cite({ refs, order }: { refs: ChemRef[]; order: Record<string, number> }) {
  const uniq = [...new Map(refs.map((r) => [r.source, r])).values()];
  return (
    <span className="ml-1 whitespace-nowrap align-super text-[10.5px]">
      {uniq.map((r) => (
        <a key={r.source} href={`#src-${r.source}`} title={r.where} className="mr-0.5 text-ink-3 hover:text-ember-hi">[{order[r.source]}]</a>
      ))}
    </span>
  );
}

function Level({ l, label }: { l: ChemLevel; label: string }) {
  const title = l === "specific" ? "A cited source names this fuel and this pollutant" : l === "general" ? "Covered only by the general statement for combustion pollutants" : "No source verified for this pair";
  return (
    <span title={title} className="grid place-items-center">
      <span className="sr-only">{label}: {l}</span>
      {l === "specific" && <span aria-hidden className="h-4 w-4 rounded-full bg-ember shadow-[0_0_14px_rgba(242,154,69,0.55)]" />}
      {l === "general" && <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-ink-3/70" />}
      {l === "unverified" && <span aria-hidden className="grid h-4 w-4 place-items-center rounded-full border border-dashed border-ink-3 text-[9px] text-ink-3">?</span>}
    </span>
  );
}

export default function BreathingView() {
  const q = useAsync(() => api.chemistry(), []);
  const [col, setCol] = useState<string | null>(null);
  const d = q.data;
  const order = useMemo(() => Object.fromEntries(Object.keys(d?.sources ?? {}).map((k, i) => [k, i + 1])), [d]);
  if (q.loading && !d) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><Loading label="Loading sources…" /></div>;
  if (q.error || !d) return <div className="mx-auto max-w-7xl px-5 pt-28 sm:px-10"><ErrorState error={q.error ?? "No data"} /></div>;
  const k = d.kerosene;
  const rows = [...d.fuels, { id: k.id, name: "Kerosene", group: "kerosene", who_code: "kerosene", summary: "", distinct: [], matrix: k.matrix, claims: [] }];

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      {/* hero: kept short so the five compounds are on the first screen */}
      <header className="pt-24 pb-2">
        <div className="halo">
          <p className="kicker">What you&rsquo;re actually breathing</p>
          <h1 className="font-display mt-3 text-[clamp(2rem,4.2vw,3.4rem)] font-extralight lowercase leading-[0.95]">&ldquo;polluting&rdquo; is not one thing</h1>
          <p className="mt-3 max-w-3xl text-[15px] text-ink-2">
            Burning fuel badly makes a mixture of particles and gases, and which mixture depends on what is burned. Here are the five main compounds, what the smoke does to the body, then how each fuel differs.
          </p>
        </div>
      </header>

      {/* species */}
      <Section id="species" kicker="Five things in the smoke" title="the principal species">
        <ol className="grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-5" style={{ background: "var(--hair-2)" }}>
          {d.species.map((s) => (
            <li key={s.id} onMouseEnter={() => setCol(s.id)} onMouseLeave={() => setCol(null)}
              className={`flex flex-col bg-[var(--bg)] p-5 transition-colors ${col === s.id ? "bg-[rgba(255,220,180,0.05)]" : ""}`}>
              <Molecule id={s.id} className={`h-20 w-full transition-colors ${col === s.id ? "text-ember-hi" : "text-ink-2"}`} />
              <p className="mt-3 font-mono text-[12px] text-ember">{s.formula}</p>
              <h3 className="mt-1 text-[15px] leading-snug text-ink">{s.name}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{s.what}</p>
              <p className="mt-3 text-[13px] leading-relaxed text-ink"><span className="block text-[11px] uppercase tracking-wider text-ink-3">health</span>{s.endpoint}<Cite refs={s.claims} order={order} /></p>
              <p className="mt-auto pt-4 text-[12px] leading-relaxed text-ink-3"><span className="block text-[11px] uppercase tracking-wider">WHO guideline</span><span className="text-ink-2">{s.guideline}</span></p>
            </li>
          ))}
        </ol>
      </Section>

      <div className="-mt-6 mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
        <Caveat><span className="text-ink">Descriptive, not scored.</span> {d.not_scored}</Caveat>
        <p className="text-[12px] text-ink-3">Sources read {d.checked}. <EvidenceTag e="observed" className="ml-1" /> statements as published; nothing here is modelled by Hearth. Every statement is tied to a published source.</p>
      </div>

      {d.body && <Body b={d.body} order={order} />}

      {/* matrix */}
      <Section id="fuels" kicker="Fuel by fuel" title="the same word, different smoke"
        aside={
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-ink-2" aria-label="Legend">
            <li className="flex items-center gap-2"><Level l="specific" label="legend" />fuel-specific source</li>
            <li className="flex items-center gap-2"><Level l="general" label="legend" />general to combustion<Cite refs={[d.general_basis]} order={order} /></li>
            <li className="flex items-center gap-2"><Level l="unverified" label="legend" />not verified</li>
          </ul>
        }>
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <caption className="sr-only">Which pollutants each fuel is documented to emit, by strength of source</caption>
            <thead>
              <tr className="text-[12px] text-ink-3">
                <th scope="col" className="w-44 py-3 font-normal">fuel</th>
                {d.species.map((s) => (
                  <th key={s.id} scope="col" onMouseEnter={() => setCol(s.id)} onMouseLeave={() => setCol(null)}
                    className={`w-16 py-3 text-center font-mono font-normal transition-colors ${col === s.id ? "text-ember-hi" : ""}`}>{s.formula}</th>
                ))}
                <th scope="col" className="py-3 pl-6 font-normal">what sets it apart</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.id} className="border-t border-[var(--hair-2)] align-top">
                  <th scope="row" className="py-5 pr-4 font-normal">
                    <span className="flex items-center gap-2.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: FUEL_HUE[f.group] }} /><span className="font-display text-lg font-light">{f.name.toLowerCase()}</span></span>
                    {f.group === "biomass" && <span className="mt-1 block pl-5 text-[11px] text-ink-3">WHO&rsquo;s fuel data: &ldquo;biomass&rdquo;</span>}
                  </th>
                  {d.species.map((s) => (
                    <td key={s.id} className={`py-6 transition-colors ${col === s.id ? "bg-[rgba(255,220,180,0.04)]" : ""}`}><Level l={f.matrix[s.id]} label={`${f.name}, ${s.name}`} /></td>
                  ))}
                  <td className="max-w-md py-5 pl-6 text-[13px] leading-relaxed text-ink-2">
                    {f.id === "kerosene" ? <a href="#kerosene" className="text-ink underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember">Its own story, below ↓</a> : (
                      <>
                        <p className="text-ink">{f.summary}<Cite refs={f.claims} order={order} /></p>
                        {f.distinct.length > 0 && (
                          <ul className="mt-2 space-y-1.5">
                            {f.distinct.map((x, i) => <li key={i} className="grid grid-cols-[0.9rem_1fr]"><span aria-hidden className="text-ember">·</span><span>{x.text}<Cite refs={[x]} order={order} /></span></li>)}
                          </ul>
                        )}
                        {"recommendation" in f && f.recommendation && (
                          <p className="mt-3 text-ink"><span className="mr-2 rounded-full px-2 py-0.5 text-[10.5px] uppercase tracking-wider text-severe ring-1 ring-[var(--severe)]">WHO · {f.recommendation.strength}</span>&ldquo;{f.recommendation.text}&rdquo;<Cite refs={[f.recommendation]} order={order} /></p>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Caveat className="mt-5">A grey dot means only the general statement applies (these are combustion-derived pollutants), not that a measurement shows this fuel emits less. Emissions vary with stove and burning conditions as much as with fuel.</Caveat>
      </Section>

      {/* kerosene */}
      <section id="kerosene" aria-labelledby="kerosene-h" className="rule grid gap-12 py-16 lg:grid-cols-[14rem_1fr_1fr]">
        <Flame className="mx-auto h-56 w-auto lg:mx-0" />
        <div>
          <p className="kicker">Kerosene</p>
          <h2 id="kerosene-h" className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-light lowercase leading-[1]">liquid, modern-looking, and still polluting</h2>
          <p className="mt-6 text-[13px] uppercase tracking-wider text-ink-3">how it is seen</p>
          <p className="font-display mt-2 text-xl font-light text-ink-2">&ldquo;{k.perception.text}&rdquo;<Cite refs={[k.perception]} order={order} /></p>
          <p className="mt-6 text-[13px] uppercase tracking-wider text-ink-3">how WHO classifies it</p>
          <p className="mt-2 text-ink">{k.classification.text}<Cite refs={[k.classification]} order={order} /></p>
        </div>
        <div className="space-y-6">
          <div>
            <p className="text-[13px] uppercase tracking-wider text-ink-3">what it emits</p>
            <p className="mt-2 text-ink">{k.emits.text}<Cite refs={[k.emits]} order={order} /></p>
          </div>
          <div className="tint p-5">
            <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-severe"><span className="rounded-full px-2 py-0.5 ring-1 ring-[var(--severe)]">WHO recommendation · {k.recommendation.strength}</span></p>
            <p className="font-display mt-3 text-lg font-light text-ink">&ldquo;{k.recommendation.text}&rdquo;<Cite refs={[k.recommendation]} order={order} /></p>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-2">{k.why_conditional.text}<Cite refs={[k.why_conditional]} order={order} /></p>
          </div>
          <div>
            <p className="text-[13px] uppercase tracking-wider text-ink-3">beyond the smoke</p>
            <ul className="mt-2 space-y-1.5 text-ink-2">{k.safety.map((x, i) => <li key={i}>{x.text}<Cite refs={[x]} order={order} /></li>)}</ul>
          </div>
        </div>
      </section>

      {/* ERT benchmark */}
      <Section id="targets" kicker="The benchmark" title="how clean is clean enough: who emission rate targets">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="space-y-4">
            <p className="font-display text-xl font-light text-ink">&ldquo;{d.ert.recommendation}&rdquo;<Cite refs={[d.ert]} order={order} /></p>
            <p><span className="rounded-full px-2 py-0.5 text-[10.5px] uppercase tracking-wider text-ember-hi ring-1 ring-[var(--ember)]">WHO · {d.ert.strength}</span></p>
            <p className="text-[13px] leading-relaxed text-ink-2">{d.ert.remark}</p>
          </div>
          <ErtChart d={d} />
        </div>
      </Section>

      {/* sources */}
      <Section id="sources" kicker="Every statement, traced" title="sources">
        <ol className="grid gap-x-12 gap-y-5 md:grid-cols-2">
          {Object.entries(d.sources).map(([id, s]) => (
            <li key={id} id={`src-${id}`} className="grid grid-cols-[2rem_1fr] text-[13px] leading-relaxed scroll-mt-24">
              <span className="tnum text-ink-3">[{order[id]}]</span>
              <span><span className="text-ink">{s.citation}</span> <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-ink-3 underline decoration-[var(--hair)] underline-offset-2 hover:text-ink">link ↗</a><span className="block text-[12px] text-ink-3">Read from: {s.read_from}</span></span>
            </li>
          ))}
        </ol>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-ink">Could not be verified, so not stated</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
              <li>Charcoal-specific formaldehyde and benzene measurements (only the general statement for combustion applies).</li>
              <li>Fuel-specific emissions for crop residue.</li>
              <li>Benzene from kerosene combustion.</li>
              <li>Specific cancer sites for formaldehyde (only its IARC Group 1 status is shown).</li>
              <li>IARC&rsquo;s per-agent evaluation chapters (Group 1 status is cited to the Monograph volumes that review Group 1 agents) and the 2010 WHO selected-pollutants guideline itself (values are taken from its reproduction in WHO 2014).</li>
            </ul>
          </div>
          <Caveat>Fuel use (who burns what) comes from WHO&rsquo;s fuel-type series, which merges wood, dung and crop residue into &ldquo;biomass&rdquo;. Hearth therefore cannot say how many people use dung or crop residue specifically. <Link href="/evidence#dots" className="underline underline-offset-2">See the derivation</Link>.</Caveat>
        </div>
      </Section>
    </div>
  );
}

/** Intermediate vs final emission rate targets, log scale, one track per pollutant × venting. */
function ErtChart({ d }: { d: Chemistry }) {
  const groups = ["PM2.5", "CO"].map((p) => d.ert.rows.filter((r) => r.pollutant === p));
  return (
    <div className="space-y-10">
      {groups.map((rows) => {
        const unit = rows[0].unit;
        const lo = Math.min(...rows.map((r) => r.final)) / 1.6, hi = Math.max(...rows.map((r) => r.intermediate)) * 1.6;
        const x = (v: number) => ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100;
        return (
          <figure key={rows[0].pollutant}>
            <figcaption className="flex items-baseline justify-between"><span className="font-mono text-[13px] text-ember">{rows[0].pollutant}</span><span className="text-[12px] text-ink-3">emission rate, {unit} · log scale · lower is cleaner</span></figcaption>
            <ul className="mt-3 space-y-6">
              {rows.map((r) => (
                <li key={r.venting}>
                  <p className="text-[12.5px] text-ink-2">{r.venting} stove</p>
                  <div className="relative mt-6 h-3" role="img" aria-label={`${r.pollutant}, ${r.venting}: final target ${r.final} ${unit}, intermediate target ${r.intermediate} ${unit}`}>
                    <div className="absolute inset-x-0 top-1/2 h-px" style={{ background: "var(--hair)" }} />
                    <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ left: `${x(r.final)}%`, width: `${x(r.intermediate) - x(r.final)}%`, background: "linear-gradient(90deg, var(--cool), var(--ember))", opacity: 0.55 }} />
                    {[{ v: r.final, k: "final", c: "var(--cool)" }, { v: r.intermediate, k: "intermediate", c: "var(--ember)" }].map((m) => (
                      <div key={m.k} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x(m.v)}%` }}>
                        <span className="block h-3.5 w-3.5 rounded-full ring-2 ring-[var(--bg)]" style={{ background: m.c }} />
                        <span className="tnum absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[12px] text-ink">{m.v}</span>
                      </div>
                    ))}
                  </div>
                  <dl className="mt-3 grid gap-x-6 gap-y-0.5 text-[12px] sm:grid-cols-2">
                    <div><dt className="inline text-cool">final · </dt><dd className="inline text-ink-2">{r.final_meets}</dd></div>
                    <div><dt className="inline text-ember">intermediate · </dt><dd className="inline text-ink-2">{r.intermediate_meets}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          </figure>
        );
      })}
    </div>
  );
}

function Body({ b, order }: { b: ChemBody; order: Record<string, number> }) {
  return (
    <Section id="body" kicker="What it does to the body" title="where the 2.9 million deaths come from">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[14px] text-ink-2">
            Share of the {(b.deaths / 1e6).toFixed(1)} million deaths from household air pollution in {b.year}, by cause
            <Cite refs={[b.split_ref]} order={order} /> <EvidenceTag e={b.evidence} className="ml-1" />
          </p>
          <ol className="mt-6 space-y-5">
            {b.split.map((r) => (
              <li key={r.cause}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[15px] text-ink">{r.cause}</span>
                  <span className="tnum font-display text-2xl font-light text-ink">{r.share}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-[var(--hair-2)]" aria-hidden>
                  <div className="h-2 rounded-full bg-ember" style={{ width: `${r.share}%` }} />
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{r.note}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-[12px] text-ink-3">{b.rounding} The notes give WHO&rsquo;s share of each disease&rsquo;s total deaths, a different measure from the bars.</p>
        </div>
        <div>
          <p className="kicker">Who breathes it most</p>
          <ul className="mt-4 space-y-4">
            {b.people.map((p) => (
              <li key={p.text} className="border-l-2 border-ember/60 pl-4 text-[15px] leading-relaxed text-ink">
                {p.text}<Cite refs={[p]} order={order} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}

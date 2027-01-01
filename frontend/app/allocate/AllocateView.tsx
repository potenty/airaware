"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ScenarioControls, { RULE_LABEL, defaultScenario } from "@/components/ScenarioControls";
import WorldMap from "@/components/WorldMap";
import HowItWorks from "@/components/home/HowItWorks";
import { Caveat, ErrorState, EvidenceTag, Loading, PageHeader, Section, downloadCsv } from "@/components/ui";
import { api } from "@/lib/api";
import { isNum, num, people, pct, score } from "@/lib/format";
import { PILLAR_LABEL, STRATEGY_COLOR, STRATEGY_LABEL, STRATEGY_ORDER } from "@/lib/palette";
import { useAppState } from "@/lib/state";
import type { ScenarioIn, ScenarioResult } from "@/lib/types";

const PILLAR_COLOR: Record<string, string> = { exposure: "#d9722a", reach: "#5f8fe0", vulnerability: "#c8579a", access: "#b49a3a", feasibility: "#6aa86a" };

function useDebounced<T>(v: T, ms = 350) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

export default function AllocateView() {
  const sp = useSearchParams();
  const { year, scope, setFocus } = useAppState();
  const [sc, setSc] = useState<ScenarioIn>(() => defaultScenario("Scenario", "equity", year, scope));
  const deb = useDebounced(sc);
  const [res, setRes] = useState<ScenarioResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(sp.get("focus"));

  useEffect(() => {
    if (deb.config.strategy === "balanced" && deb.config.weights && Object.values(deb.config.weights).every((x) => !x)) return;
    if (deb.config.scope.type !== "all" && !deb.config.scope.values.length) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busy flag for the request this effect starts
    setBusy(true);
    api.allocate(deb).then((r) => { if (live) { setRes(r); setErr(null); } }, (e) => { if (live) setErr(String(e.message ?? e)); }).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [deb]);

  const colors = useMemo(() => {
    if (!res) return {};
    const mx = Math.max(...res.allocations.map((a) => a.units), 1);
    return Object.fromEntries(res.allocations.map((a) => {
      const t = a.units / mx;
      const steps = ["#5a3018", "#8a4a1f", "#b8622a", "#e08a3c", "#ffc27a"];
      return [a.iso3, steps[Math.min(4, Math.floor(t * 4.999))]];
    }));
  }, [res]);

  const focusIso = sp.get("focus");
  const focusInResult = res?.allocations.find((a) => a.iso3 === focusIso);
  const focusExcluded = res?.excluded_next.find((a) => a.iso3 === focusIso);
  const s = res?.summary;

  const exportCsv = () => {
    if (!res) return;
    downloadCsv(`airaware_allocation_${res.strategy}_${res.year}.csv`, res.allocations.map((a) => ({
      rank: a.rank, iso3: a.iso3, name: a.name, units: a.need_missing ? "" : a.units, unit_share: a.need_missing ? "" : a.unit_share,
      units_note: a.need_missing ? "not sized: no count of people without clean cooking" : "", score: a.score, score_low: a.score_low, score_high: a.score_high,
      complete_data: a.complete, people_without: a.people_without, deficit_pct: a.deficit_total, vulnerability_quartile: a.vulnerability_quartile ?? "",
      potential_reach_assumption: a.potential_reach ?? "", strategy: res.strategy, weights: JSON.stringify(res.weights), year: res.year, scope: res.scope,
      rule: res.params.rule, evidence: "hypothetical", explanation: a.explanation?.text ?? "",
    })));
  };

  return (
    <>
    <div className="mx-auto max-w-7xl px-5 sm:px-10">
      <PageHeader kicker="Allocation engine" title={<>where would<br />units go?</>}>
        Choose a strategy, scope and rule, and AirAware distributes a hypothetical budget of resource units across the highest-priority countries.
        Units are abstract — no intervention cost data is integrated — so results describe <em>relative</em> priority, not money, households reached or lives saved.
        <a href="#how" className="mt-3 block text-[14px] text-ink-2 underline decoration-hair underline-offset-4 hover:decoration-ember">How the ranking works ↓</a>
      </PageHeader>

      <div className="grid gap-12 pb-16 lg:grid-cols-[360px_1fr]">
        <aside aria-label="Allocation settings" className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-2 scrollbar-thin">
          <ScenarioControls value={sc} onChange={setSc} compact />
          <p className="mt-6 text-[12px] text-ink-3" aria-live="polite">{busy ? "Recomputing…" : res ? `Computed for ${res.year} · ${res.scope}` : ""}</p>
        </aside>

        <div className="min-w-0">
          {err && <ErrorState error={err} />}
          {!res && !err && <Loading />}
          {res && s && (
            <>
              <section aria-label="Result summary" className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <p className="font-display tnum text-5xl font-light">{s.selected}<span className="text-2xl text-ink-3"> / {s.eligible}</span></p>
                  <p className="mt-2 text-sm text-ink-2">countries selected of eligible</p>
                </div>
                <div>
                  <p className="font-display tnum text-5xl font-light">{pct(isNum(s.share_of_scope_need) ? s.share_of_scope_need * 100 : null)}</p>
                  <p className="mt-2 text-sm text-ink-2">of people without clean cooking in scope live in selected countries</p>
                  <p className="text-[12px] text-ink-3">{people(s.people_without_selected, { short: true })} of {people(s.people_without_scope, { short: true })}</p>
                </div>
                <div>
                  <p className="font-display tnum text-5xl font-light">{pct(isNum(s.share_units_most_vulnerable) ? s.share_units_most_vulnerable * 100 : null)}</p>
                  <p className="mt-2 text-sm text-ink-2">of units go to the most-vulnerable quartile</p>
                  <p className="text-[12px] text-ink-3">quartiles of the vulnerability index among eligible countries</p>
                </div>
                <div>
                  <p className="font-display tnum text-5xl font-light">{num(s.units_allocated)}</p>
                  <p className="mt-2 text-sm text-ink-2">units allocated</p>
                  <p className="text-[12px] text-ink-3">{s.units_unallocated > 0 ? `${num(s.units_unallocated)} unallocated: every selected country reached its cap` : "all units allocated"}</p>
                </div>
              </section>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-[12px] text-ink-3">
                <EvidenceTag e="hypothetical" />
                <span>{STRATEGY_LABEL[res.strategy]} · {Object.entries(res.weights).filter(([, v]) => v > 0).map(([k, v]) => `${PILLAR_LABEL[k as keyof typeof PILLAR_LABEL]} ${Math.round(v * 100)}%`).join(" · ")} · {RULE_LABEL[res.params.rule].toLowerCase()}</span>
                {s.incomplete_data > 0 && <span className="text-ember">{s.incomplete_data} selected countries have incomplete data</span>}
              </div>

              {focusIso && (focusInResult || focusExcluded || res) && (
                <p className="mt-6 text-[14px] text-ink-2">
                  {focusInResult ? <>Focus country <span className="text-ink">{focusInResult.name}</span> is selected at rank {focusInResult.rank} with {num(focusInResult.units)} units.</>
                    : focusExcluded ? <>Focus country <span className="text-ink">{focusExcluded.name}</span> is just outside the selection (rank {focusExcluded.rank}).</>
                    : <>The focus country ({focusIso}) is not selected under these settings. <Link className="underline underline-offset-4" href={`/equity?focus=${focusIso}`}>See why in the equity analysis</Link>.</>}
                </p>
              )}

              <div className="relative mt-10 h-[46vh] min-h-[340px]">
                <WorldMap className="absolute inset-0" colors={colors} selected={open} onSelect={(iso) => { setOpen(iso); setFocus(iso); document.getElementById(`al-${iso}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
                  ariaLabel="Map of selected countries shaded by units allocated. The table below lists the same data." initialView={{ center: [25, 5], zoom: 2.1 }} unlistedColor="#2a211c" />
              </div>
              <p className="mt-2 text-[12px] text-ink-3">Shading: relative units allocated (brighter = more). Countries not selected (for any reason, including missing data) are dark. Country-level only.</p>

              <Section id="results" kicker="Ranked allocation" title="selected countries" aside={<button className="aa-btn text-[13px]" onClick={exportCsv}>Export CSV</button>}>
                {!!s?.not_sized?.length && (
                  <Caveat className="mb-4">
                    {s.not_sized.join(", ")} {s.not_sized.length === 1 ? "is" : "are"} selected but not sized: the data hold no count of people without clean cooking there, and this rule splits units by that count. Missing is not zero, so no share is invented and the units go to the other selected countries. The rule &ldquo;Equal units to each selected country&rdquo; includes {s.not_sized.length === 1 ? "it" : "them"}.
                  </Caveat>
                )}
                <ol className="divide-y divide-[var(--hair-2)]">
                  {res.allocations.map((a) => {
                    const isOpen = open === a.iso3;
                    return (
                      <li key={a.iso3} id={`al-${a.iso3}`} className={isOpen ? "tint" : ""}>
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : a.iso3)} className="grid w-full grid-cols-[2rem_1fr_auto] items-center gap-4 px-2 py-3 text-left sm:grid-cols-[2rem_12rem_1fr_6rem_6rem]">
                          <span className="tnum font-display text-lg text-ink-3">{a.rank}</span>
                          <span className="text-ink">{a.name}{!a.complete && <span className="ml-1 text-ember" title="incomplete data">◐<span className="sr-only"> incomplete data</span></span>}</span>
                          <span className="relative hidden h-2.5 sm:block" aria-hidden="true">
                            <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-ember" style={{ width: `${a.unit_share * 100 / Math.max(...res.allocations.map((x) => x.unit_share))}%` }} />
                          </span>
                          {a.need_missing
                            ? <span className="text-right text-[12px] text-ink-3" title="No count of people without clean cooking, so a need-based split cannot size this country">not sized</span>
                            : <span className="tnum text-right text-ink">{num(a.units)} <span className="text-ink-3">u</span></span>}
                          <span className="tnum hidden text-right text-[12px] text-ink-3 sm:block">{pct(a.deficit_total)} · {people(a.people_without, { short: true })}</span>
                        </button>
                        {isOpen && (
                          <div className="grid gap-8 px-2 pb-6 pt-1 md:grid-cols-[1.3fr_1fr]">
                            <div>
                              <p className="leading-relaxed text-ink-2">{a.explanation?.text}</p>
                              <p className="mt-3 text-[12px] text-ink-3">Score {score(a.score)}{a.score_low !== a.score_high && isNum(a.score_low) ? ` (missing-data range ${score(a.score_low)}–${score(a.score_high)})` : ""} · {a.need_missing ? "not sized: the data hold no count of people without clean cooking here, so this rule cannot size a share (equal units would include it)" : `${(a.unit_share * 100).toFixed(1)}% of units`}{isNum(a.potential_reach) ? ` · up to ${people(a.potential_reach, { short: true })} people under your per-unit assumption` : ""}</p>
                              <div className="mt-4 flex gap-3"><Link href={`/country/${a.iso3}`} className="aa-btn text-[13px]">Profile →</Link><Link href={`/equity?focus=${a.iso3}`} className="aa-btn text-[13px]">Sensitivity →</Link></div>
                            </div>
                            <div>
                              <p className="mb-2 text-[12px] text-ink-3">Contribution to score</p>
                              <ul className="space-y-1.5">
                                {(a.explanation?.contributions ?? []).map((c) => (
                                  <li key={c.pillar} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-[12.5px]">
                                    <span className="text-ink-2">{PILLAR_LABEL[c.pillar]}</span>
                                    <span className="relative h-2"><span className="absolute inset-y-0 left-0 rounded-r-[3px]" style={{ width: `${(c.contribution ?? 0) / Math.max(a.score ?? 1, 1e-9) * 100}%`, background: PILLAR_COLOR[c.pillar] }} /></span>
                                    <span className="tnum text-right text-ink">{isNum(c.contribution) ? score(c.contribution) : "—"}</span>
                                  </li>
                                ))}
                              </ul>
                              {a.ranks && (
                                <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-3">
                                  {STRATEGY_ORDER.map((sid) => <span key={sid}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: STRATEGY_COLOR[sid] }} />{STRATEGY_LABEL[sid]} {a.ranks![sid] ?? "—"}</span>)}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </Section>

              <Section id="excluded" kicker="Just outside" title="next in line">
                <ul className="grid gap-x-10 gap-y-2 text-[13px] sm:grid-cols-2">
                  {res.excluded_next.map((e) => (
                    <li key={e.iso3} className="rule-b flex justify-between gap-3 py-2"><Link href={`/country/${e.iso3}`} className="text-ink-2 hover:text-ink">{e.rank}. {e.name}</Link><span className="text-right text-ink-3">{e.reason}</span></li>
                  ))}
                </ul>
              </Section>

              <Section id="composition" kicker="Composition" title="who the selection covers">
                <div className="grid gap-12 md:grid-cols-2">
                  <div>
                    <p className="mb-3 text-sm text-ink-2">Units by WHO region</p>
                    <ul className="space-y-2">
                      {Object.entries(s.by_region).sort((x, y) => y[1].units - x[1].units).map(([r, v]) => (
                        <li key={r} className="grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-[13px]">
                          <span className="text-ink-2">{r}</span>
                          <span className="relative h-2.5"><span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-ember" style={{ width: `${(v.units / Math.max(s.units_allocated, 1)) * 100}%` }} /></span>
                          <span className="tnum text-right text-ink">{num(v.units)} <span className="text-ink-3">· {v.countries}</span></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="mb-3 text-sm text-ink-2">Selected countries by vulnerability quartile</p>
                    <div className="flex gap-1.5" role="img" aria-label={`Selected countries per vulnerability quartile: ${Object.entries(s.vulnerability_quartiles).map(([q, n]) => `${q === "unknown" ? "no data" : "Q" + q}: ${n}`).join(", ")}`}>
                      {Object.entries(s.vulnerability_quartiles).map(([q, n]) => (
                        <div key={q} className="flex-1 text-center">
                          <div className="flex h-24 items-end"><span className="w-full rounded-t-[4px]" style={{ height: `${(n / Math.max(s.selected, 1)) * 100}%`, minHeight: n ? 3 : 0, background: q === "4" ? "var(--ember)" : "var(--ember-lo)" }} /></div>
                          <p className="tnum mt-1 text-ink">{n}</p><p className="text-[11px] text-ink-3">{q === "4" ? "Q4 most" : q === "1" ? "Q1 least" : q === "unknown" ? "no data" : `Q${q}`}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-[12px] text-ink-3">Population-weighted deficit of the selection: {pct(s.popweighted_deficit)}.</p>
                  </div>
                </div>
                <Caveat className="mt-8">This is a decision-support exploration under illustrative weights. It does not estimate cost-effectiveness, delivery feasibility on the ground, health impact or what any programme would achieve.</Caveat>
                <div className="mt-6"><Link href="/scenarios" className="aa-btn">Compare against another scenario →</Link></div>
              </Section>
            </>
          )}
        </div>
      </div>
    </div>
    <div id="how" className="scroll-mt-16"><HowItWorks /></div>
    </>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import CountrySearch from "@/components/CountrySearch";
import Legend from "@/components/Legend";
import WorldMap, { stepColor } from "@/components/WorldMap";
import { Caveat, ErrorState, EvidenceTag, Toggle, downloadCsv } from "@/components/ui";
import { api } from "@/lib/api";
import { interval, isNum, valueWithUnit } from "@/lib/format";
import { ALL_LAYERS, LAYER_GROUPS, findLayer } from "@/lib/layers";
import { COOL_RAMP, EMBER_RAMP } from "@/lib/palette";
import { quantileBreaks } from "@/lib/scale";
import { useAppState } from "@/lib/state";
import type { Layer, LayerValue } from "@/lib/types";
import { useAsync } from "@/lib/useApi";

type ScaleMode = "fixed" | "quantile";

const wide = () => typeof window !== "undefined" && window.innerWidth >= 1024;
/** Map padding that keeps countries clear of the controls (left), title (top) and legend (bottom). */
const framePad = () => (!wide() ? { top: 12, bottom: 12, left: 12, right: 12 }
  : { top: 104, bottom: 16, left: 372, right: window.innerWidth >= 1280 ? 366 : 24 }); // xl: right column holds panel + legend

export default function AtlasView() {
  const sp = useSearchParams();
  const router = useRouter();
  const { year, setYear, setFocus } = useAppState();
  const initial = sp.get("layer");
  const [layerId, setLayerId] = useState(initial && findLayer(initial) && !findLayer(initial)?.unavailable ? initial : "deficit_total");
  const [scale, setScale] = useState<ScaleMode>("fixed");
  const [legend, setLegend] = useState(true);
  const [table, setTable] = useState(false);
  const [selected, setSelected] = useState<string | null>(sp.get("focus"));
  const [fly, setFly] = useState<{ lon: number; lat: number; key: string; iso3?: string } | null>(null);
  const [hover, setHover] = useState<{ name: string; x: number; y: number; iso3: string | null } | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const countries = useAsync(() => api.countries(), []);
  const layer = useAsync<Layer>(() => api.layer(layerId, year), [layerId, year]);

  const better = layer.data?.meta.higher_is === "better";
  const ramp = better ? COOL_RAMP : EMBER_RAMP;
  const breaks = useMemo(() => {
    if (!layer.data) return [];
    if (scale === "quantile") {
      const q = quantileBreaks(layer.data.values.map((v) => v.value).filter(isNum));
      if (q.length >= 3) return q;
    }
    return layer.data.breaks;
  }, [layer.data, scale]);
  const colors = useMemo(() => {
    if (!layer.data) return {};
    const f = stepColor(breaks, ramp);
    return Object.fromEntries(layer.data.values.map((v) => [v.iso3, f(v.value)]));
  }, [layer.data, breaks, ramp]);
  const byIso = useMemo(() => Object.fromEntries((layer.data?.values ?? []).map((v) => [v.iso3, v])), [layer.data]) as Record<string, LayerValue>;
  const unit = layer.data?.meta.unit ?? "";
  const fmt = (v: number) => valueWithUnit(v, unit);
  const fmtBreak = (v: number) => (unit.startsWith("%") ? `${v}%` : unit === "people" ? valueWithUnit(v, unit).replace(" million", "m").replace(" thousand", "k").replace(" billion", "bn") : valueWithUnit(v, unit));

  const select = (iso: string) => {
    setSelected(iso);
    setFocus(iso);
    setPanelOpen(true);
    const c = countries.data?.find((x) => x.iso3 === iso);
    if (c && isNum(c.lon) && isNum(c.lat)) setFly({ lon: c.lon, lat: c.lat, iso3: iso, key: `${iso}${Date.now()}` });
  };
  const sel = selected ? byIso[selected] : null;
  const selName = selected ? countries.data?.find((c) => c.iso3 === selected)?.name ?? selected : null;

  const exportCsv = () => {
    if (!layer.data) return;
    downloadCsv(`airaware_${layerId.replace(":", "-")}_${year}.csv`, layer.data.values.map((v) => ({
      iso3: v.iso3, name: v.name, indicator: layerId, year_requested: year, year_used: v.year ?? "", value: v.value ?? "",
      low: v.low ?? "", high: v.high ?? "", unit, evidence: layer.data!.meta.evidence, source: layer.data!.meta.source ?? "",
    })));
  };

  const sortedRows = useMemo(() => (layer.data?.values ?? []).slice().sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity)), [layer.data]);

  return (
    <div className="relative pt-14 lg:h-screen lg:overflow-hidden">
      <div className="atlas-map relative h-[min(52svh,80vw)] lg:absolute lg:inset-0 lg:top-14 lg:h-auto">
        <WorldMap className="absolute inset-0" scrollZoom projection="globe" ocean="#1a130f" initialView={{ center: [38, 12], zoom: 1.5 }} colors={colors} selected={selected} flyTo={fly} onSelect={select} onHover={setHover}
          globeFit={{ padding: framePad }} flyPadding={() => ({ ...framePad(), right: wide() ? 360 : 16 })}
          ariaLabel={`Atlas map: ${layer.data?.meta.label ?? layerId}, ${year}. Use the search or the table view to select a country by keyboard.`} />
        {hover && (
          <div className="pointer-events-none absolute z-10 bg-raise/95 px-3 py-2 text-[12px]" style={{ left: hover.x + 14, top: hover.y + 14, boxShadow: "0 0 0 1px var(--hair)" }}>
            <p className="text-ink">{hover.name}</p>
            <p className="tnum text-ink-2">
              {hover.iso3 && byIso[hover.iso3] && isNum(byIso[hover.iso3].value) ? fmt(byIso[hover.iso3].value!) : hover.iso3 ? "no data" : "not separately reported"}
              {hover.iso3 && interval(byIso[hover.iso3]?.low, byIso[hover.iso3]?.high, unit.startsWith("%") ? "%" : "") && unit.startsWith("%") && <span className="text-ink-3"> ({interval(byIso[hover.iso3]?.low, byIso[hover.iso3]?.high)})</span>}
              {hover.iso3 && isNum(byIso[hover.iso3]?.year) && byIso[hover.iso3]?.year !== year && <span className="text-ink-3"> · {byIso[hover.iso3]?.year} data</span>}
            </p>
          </div>
        )}
      </div>

      {/* what the map shows, in the clear space above it */}
      <div className="halo pointer-events-none relative z-10 hidden lg:absolute lg:left-[372px] lg:top-[4.75rem] lg:block">
        <p className="kicker">{year} · national estimates</p>
        <p className="font-display mt-1 text-[clamp(1.5rem,2.2vw,2.1rem)] font-light lowercase leading-tight text-ink">
          {layer.data?.meta.label ?? findLayer(layerId)?.label ?? ""}
          {layer.loading && <span className="ml-3 align-middle text-[12px] normal-case text-ink-3">loading…</span>}
        </p>
      </div>

      {/* controls */}
      <aside aria-label="Atlas controls" className="relative z-10 bg-bg/88 px-5 py-6 backdrop-blur-md lg:absolute lg:left-4 lg:top-[4.5rem] lg:bottom-4 lg:w-[340px] lg:overflow-y-auto lg:px-5 scrollbar-thin" style={{ boxShadow: "0 0 0 1px var(--hair-2)" }}>
        <h1 className="font-display text-2xl font-light lowercase">geographic atlas</h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">One indicator at a time, country by country. Click a country or search for it.</p>
        <div className="mt-4"><CountrySearch size="sm" onPick={(c) => select(c.iso3)} label="Find a country on the map" placeholder="Find a country" /></div>
        <div className="mt-5">
          <label htmlFor="atlas-year" className="flex items-baseline justify-between text-[13px] text-ink-2"><span>Year</span><span className="font-display tnum text-lg text-ink">{year}</span></label>
          <input id="atlas-year" type="range" min={2000} max={2024} step={1} value={year} onChange={(e) => setYear(Number(e.target.value))} className="aa-range" />
          <p className="text-[11px] text-ink-3">Some indicators use the latest value within a look-back window; hover shows the year used.</p>
        </div>
        <nav aria-label="Map layers" className="mt-5 space-y-4">
          {LAYER_GROUPS.map((g) => (
            <fieldset key={g.id}>
              <legend className="kicker mb-1.5">{g.label}</legend>
              <ul className="space-y-0.5">
                {g.layers.map((l) => (
                  <li key={l.id}>
                    <button type="button" disabled={!!l.unavailable} aria-pressed={layerId === l.id} title={l.unavailable}
                      onClick={() => { setLayerId(l.id); router.replace(`/atlas?layer=${encodeURIComponent(l.id)}`, { scroll: false }); }}
                      className={`-mx-2 w-[calc(100%+1rem)] border-l-2 px-2 py-1 text-left text-[13px] transition-colors ${layerId === l.id ? "border-ember bg-ember/10 text-ink" : l.unavailable ? "cursor-not-allowed border-transparent text-ink-3 line-through decoration-hair" : "border-transparent text-ink-2 hover:bg-raise hover:text-ink"}`}>
                      {l.label}{l.unavailable && <span className="sr-only"> (unavailable: {l.unavailable})</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
        </nav>
        <div className="mt-5 space-y-3">
          <div><p className="mb-1.5 text-[12px] text-ink-3">Colour classes</p>
            <Toggle label="Colour classes" value={scale} onChange={setScale} options={[{ id: "fixed", label: "Fixed" }, { id: "quantile", label: "Quantiles" }]} /></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="aa-btn px-3 py-1.5 text-[13px]" aria-pressed={legend} onClick={() => setLegend((v) => !v)}>Legend</button>
            <button type="button" className="aa-btn px-3 py-1.5 text-[13px]" aria-pressed={table} onClick={() => setTable((v) => !v)}>Table view</button>
            <button type="button" className="aa-btn px-3 py-1.5 text-[13px]" onClick={exportCsv} disabled={!layer.data}>Export CSV</button>
          </div>
        </div>
        <p className="mt-5 text-[11px] leading-relaxed text-ink-3">Unavailable layers are listed but disabled; hover them to see why. All layers are national estimates — no subnational precision is implied.</p>
      </aside>

      {/* legend + layer description */}
      {legend && layer.data && (
        <div className="relative z-10 bg-bg/88 px-5 py-4 backdrop-blur-md lg:absolute lg:bottom-4 lg:left-[372px] lg:max-w-[520px] xl:left-auto xl:right-4 xl:w-[330px]" style={{ boxShadow: "0 0 0 1px var(--hair-2)" }}>
          <Legend breaks={breaks} ramp={ramp} format={fmtBreak} title={layer.data.meta.label} unit={unit} evidence={<EvidenceTag e={layer.data.meta.evidence} />} />
          <p className="mt-2 text-[12px] text-ink-3">
            {layer.data.available} of {layer.data.total} geographies have a value for {year}. Source: {layer.data.meta.source}.
            {scale === "quantile" && " Quantile classes: each colour holds about the same number of countries."}
          </p>
          {(layer.data.meta.notes ?? []).map((n) => <Caveat key={n} className="mt-1">{n}</Caveat>)}
          <details className="group mt-2 text-[12px] text-ink-3">
            <summary className="cursor-pointer list-none text-ink-2 hover:text-ink"><span className="inline-block transition-transform group-open:rotate-90">›</span> About this layer</summary>
            <p className="mt-1 leading-relaxed">{layer.data.meta.description}</p>
          </details>
        </div>
      )}
      {layer.error && <div className="relative z-10 bg-bg/90 px-5 lg:absolute lg:bottom-4 lg:left-[372px]"><ErrorState error={layer.error} /></div>}

      {/* selection panel */}
      {selected && panelOpen && (
        <aside aria-label="Selected country" className="relative z-10 bg-bg/90 px-5 py-6 backdrop-blur-md lg:absolute lg:right-4 lg:top-[4.5rem] lg:w-[330px] xl:max-h-[calc(100vh-20rem)] xl:overflow-y-auto scrollbar-thin" style={{ boxShadow: "0 0 0 1px var(--hair-2)" }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="kicker">selected</p>
              <h2 className="font-display mt-1 text-2xl font-light">{selName}</h2>
            </div>
            <button type="button" onClick={() => setPanelOpen(false)} className="text-ink-3 hover:text-ink" aria-label="Close selection panel">✕</button>
          </div>
          <p className="mt-4 text-[13px] text-ink-2">{layer.data?.meta.label}</p>
          <p className="font-display tnum mt-1 text-4xl font-light">{sel && isNum(sel.value) ? fmt(sel.value) : "—"}</p>
          {sel && unit.startsWith("%") && interval(sel.low, sel.high) && <p className="text-[13px] text-ink-3">WHO uncertainty interval {interval(sel.low, sel.high)}</p>}
          {sel && isNum(sel.year) && <p className="text-[13px] text-ink-3">Observation year {sel.year}</p>}
          {sel && isNum(sel.rank) && <p className="text-[13px] text-ink-3">Rank {sel.rank} among eligible countries</p>}
          {sel && !isNum(sel.value) && <p className="mt-1 text-[13px] text-ink-3">No value for {year}. Missing data are never treated as zero.</p>}
          {layer.data && <EvidenceTag e={layer.data.meta.evidence} className="mt-2" />}
          <div className="mt-6 flex flex-col gap-2">
            <Link href={`/country/${selected}`} className="aa-btn aa-btn-primary justify-center">Open regional profile →</Link>
            <Link href={`/allocate?focus=${selected}`} className="aa-btn justify-center">Inspect in allocation engine</Link>
            <Link href={`/equity?focus=${selected}`} className="aa-btn justify-center">Compare across strategies</Link>
          </div>
        </aside>
      )}

      {table && layer.data && (
        <section aria-label="Layer values table" className="relative z-20 max-h-[70vh] overflow-auto bg-bg/95 px-5 py-4 backdrop-blur lg:absolute lg:bottom-4 lg:right-4 lg:w-[420px] scrollbar-thin" style={{ boxShadow: "0 0 0 1px var(--hair-2)" }}>
          <div className="mb-2 flex justify-between"><h2 className="text-sm text-ink">{layer.data.meta.label} · {year}</h2><button className="text-ink-3 hover:text-ink" onClick={() => setTable(false)} aria-label="Close table">✕</button></div>
          <table className="w-full text-[12.5px]">
            <thead className="text-left text-ink-3"><tr><th className="py-1 font-normal">Country</th><th className="py-1 text-right font-normal">Value</th><th className="py-1 text-right font-normal">Year</th></tr></thead>
            <tbody>
              {sortedRows.map((v) => (
                <tr key={v.iso3} className="rule">
                  <td className="py-1"><button className="text-left text-ink-2 hover:text-ink" onClick={() => select(v.iso3)}>{v.name}</button></td>
                  <td className="tnum py-1 text-right text-ink">{isNum(v.value) ? fmt(v.value) : <span className="text-ink-3">no data</span>}</td>
                  <td className="tnum py-1 text-right text-ink-3">{v.year ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <p className="sr-only" aria-live="polite">{layer.loading ? "Loading layer" : layer.data ? `${layer.data.meta.label}, ${year}, ${layer.data.available} countries with data` : ""}</p>
      {ALL_LAYERS.length === 0 && null}
    </div>
  );
}

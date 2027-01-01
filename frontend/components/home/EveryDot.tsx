"use client";

import type { Map as MLMap, GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pinned, useScrolly } from "../Scrolly";
import CountrySearch from "../CountrySearch";
import { Caveat, EvidenceTag } from "../ui";
import { api } from "@/lib/api";
import { interval, people, pct } from "@/lib/format";
import { FUEL_COLOR, FUEL_SHORT } from "@/lib/palette";
import FuelGlyph from "@/components/FuelGlyph";
import type { DotCountry, Dots, Vintage } from "@/lib/types";
import VintageNote from "./Vintage";

/**
 * Every dot is real: one WebGL circle per 100,000 people without clean cooking,
 * placed inside national borders (a visual unit, not household locations).
 * All dots are one GeoJSON source drawn by MapLibre's GPU circle layer — no DOM nodes.
 */

// Scroll intro (wide screens, motion allowed): the whole globe, then in to Africa, where the largest
// share of dots sits; after that the map is the reader's. Camera only: no data changes with scroll.
const START = { lon: 40, lat: 12, zoom: 1.35 };
const AFRICA = { lon: 19, lat: 2, zoom: 2.75 };
const AT_AFRICA = 0.38, INTRO_END = 0.72; // shares of the pinned scroll: globe → Africa, Africa → one country; the rest is free time
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function EveryDot({ year, vintage }: { year: number; vintage?: Vintage }) {
  const el = useRef<HTMLDivElement>(null);
  const pickRef = useRef<(iso3: string, name: string) => void>(() => {});
  const mapRef = useRef<MLMap | null>(null);
  const scrolly = useScrolly();
  const userMoved = useRef(false);
  const [yourTurn, setYourTurn] = useState(false);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<Dots | null>(null);
  const [sel, setSel] = useState<DotCountry | null>(null);
  const [missing, setMissing] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api.dots(year).then((d) => { if (live) setData(d); }, (e: Error) => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [year]);

  const fc = useMemo<GeoJSON.FeatureCollection | null>(() => {
    if (!data) return null;
    const codes = data.fuels.map((f) => f.code);
    return {
      type: "FeatureCollection",
      features: data.lon.map((x, i) => ({
        type: "Feature", geometry: { type: "Point", coordinates: [x, data.lat[i]] },
        properties: { f: codes[data.fuel[i]], k: data.country[i] },
      })),
    };
  }, [data]);

  useEffect(() => {
    let disposed = false;
    let map: MLMap | null = null;
    (async () => {
      try {
        const [ml, geo] = await Promise.all([import("maplibre-gl"), api.boundaries()]);
        if (disposed || !el.current) return;
        ml.setWorkerUrl("/maplibre-gl-worker.mjs");
        const small = window.innerWidth < 768;
        map = new ml.Map({
          container: el.current,
          style: {
            version: 8, sources: {},
            layers: [{ id: "bg", type: "background", paint: { "background-color": "#130e0b" } }],
            projection: { type: "globe" },
            // a warm rim of atmosphere so the dots sit on a sphere, not on a flat sheet
            sky: { "sky-color": "#2a160c", "horizon-color": "#8a4a22", "fog-color": "#1a0f09", "sky-horizon-blend": 0.7, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.9,
              "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.55, 4, 0.35, 6, 0] as never },
          },
          center: small ? [55, 10] : [START.lon, START.lat], zoom: small ? 1.05 : START.zoom, minZoom: 0.6, maxZoom: 7,
          attributionControl: { compact: true, customAttribution: "Boundaries: Natural Earth · Data: WHO, UN" },
          // the mouse wheel always scrolls the page (which drives the zoom-in); zoom by pinch, double-click or + / −
          renderWorldCopies: false, scrollZoom: false, dragRotate: false, pitchWithRotate: false,
          canvasContextAttributes: { antialias: true },
        });
        mapRef.current = map;
        // open close in on the band from West Africa to South-East Asia, where most dots are; the rest of
        // the world is a drag or zoom away. The headline sits over the Atlantic and Sahara (few dots).
        // globe sits right of the headline on wide screens; centred on phones
        if (!small) map.setPadding({ top: 40, bottom: 40, left: Math.min(620, window.innerWidth * 0.42), right: 0 });
        map.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
        map.on("load", () => {
          if (!map) return;
          map.addSource("land", { type: "geojson", data: geo, promoteId: "iso3" });
          map.addLayer({ id: "land", type: "fill", source: "land", paint: { "fill-color": "#211913", "fill-opacity": 1 } });
          map.addLayer({ id: "border", type: "line", source: "land", paint: { "line-color": "#3a2c22", "line-width": 0.5 } });
          map.addLayer({ id: "selb", type: "line", source: "land", filter: ["==", ["get", "iso3"], ""], paint: { "line-color": "#f0e8de", "line-width": 1.4 } });
          map.on("click", "land", (e) => {
            const f = e.features?.[0];
            const iso = f?.properties?.iso3 as string | undefined;
            if (iso) pickRef.current(iso, (f?.properties?.name as string) ?? iso);
          });
          map.on("mouseenter", "land", () => { map!.getCanvas().style.cursor = "pointer"; });
          map.on("mouseleave", "land", () => { map!.getCanvas().style.cursor = ""; });
          map.addSource("dots", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          // soft glow under each dot: smoke catching light
          map.addLayer({
            id: "dots-glow", type: "circle", source: "dots",
            paint: {
              "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 0.5, 2.2, 2, 3.4, 4, 6, 7, 10],
              "circle-color": ["match", ["get", "f"], ...Object.entries(FUEL_COLOR).flat(), "#6e5f54"] as never,
              "circle-opacity": 0.12, "circle-blur": 1,
            },
          });
          map.addLayer({
            id: "dots", type: "circle", source: "dots",
            paint: {
              "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 0.5, 0.9, 2, 1.45, 4, 2.8, 7, 4.8],
              "circle-color": ["match", ["get", "f"], ...Object.entries(FUEL_COLOR).flat(), "#6e5f54"] as never,
              "circle-opacity": 0.92, "circle-blur": 0.15,
              "circle-stroke-width": 0,
            },
          });
          // selected country drawn by a second, filtered layer: dimming the base layer is then a
          // constant paint change, not a per-dot expression re-evaluated over ~20k features
          map.addLayer({
            id: "dots-sel", type: "circle", source: "dots", filter: ["==", ["get", "k"], -1],
            paint: {
              "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 0.5, 0.7, 2, 1.25, 4, 2.6, 7, 4.5],
              "circle-color": ["match", ["get", "f"], ...Object.entries(FUEL_COLOR).flat(), "#6e5f54"] as never,
              "circle-opacity": 1,
            },
          });
          setReady(true);
          // the reader takes over at their first drag or zoom; scroll then stops driving the camera
          const takeOver = (e: { originalEvent?: unknown }) => { if (e.originalEvent) { userMoved.current = true; setYourTurn(true); } };
          map.on("dragstart", takeOver);
          map.on("zoomstart", takeOver);
        });
      } catch (e) { setErr((e as Error).message); }
    })();
    return () => { disposed = true; map?.remove(); mapRef.current = null; setReady(false); };
  }, []);

  // The African country with the most dots: the last stop of the scroll zoom (computed, not hand-picked).
  const focus = useMemo(() => {
    if (!data) return null;
    const inAfrica = (c: DotCountry) => c.lon != null && c.lat != null && c.lon > -20 && c.lon < 52 && c.lat > -36 && c.lat < 24 && c.bbox != null;
    const c = data.countries.filter(inAfrica).sort((a, b) => b.dots - a.dots)[0];
    if (!c || !c.bbox) return null;
    const [x0, y0, x1, y1] = c.bbox;
    const zoom = Math.max(3, Math.min(4.2, Math.log2(360 / Math.max(x1 - x0, (y1 - y0) * 1.4, 1)) - 0.9));
    return { c, lon: c.lon!, lat: c.lat!, zoom };
  }, [data]);

  // scroll drives the camera: whole globe → Africa → that country, until the reader moves the map themselves
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !scrolly.pinned || userMoved.current || sel) return;
    const p = scrolly.progress;
    const lerp = (a: { lon: number; lat: number; zoom: number }, b: { lon: number; lat: number; zoom: number }, t: number) => {
      const e = easeInOut(Math.max(0, Math.min(1, t)));
      return { center: [a.lon + (b.lon - a.lon) * e, a.lat + (b.lat - a.lat) * e] as [number, number], zoom: a.zoom + (b.zoom - a.zoom) * e };
    };
    map.jumpTo(p < AT_AFRICA || !focus ? lerp(START, AFRICA, p / AT_AFRICA) : lerp(AFRICA, focus, (p - AT_AFRICA) / (INTRO_END - AT_AFRICA)));
    setYourTurn(p >= INTRO_END);
  }, [scrolly.progress, scrolly.pinned, ready, sel, focus]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !fc) return;
    (map.getSource("dots") as GeoJSONSource).setData(fc);
  }, [ready, fc]);

  // selection: dim other countries' dots, outline the selected one, fly there
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !data) return;
    const k = sel ? data.countries.findIndex((c) => c.iso3 === sel.iso3) : -1;
    map.setPaintProperty("dots", "circle-opacity", k < 0 ? 0.92 : 0.16);
    map.setPaintProperty("dots-glow", "circle-opacity", k < 0 ? 0.12 : 0.03);
    map.setFilter("dots-sel", ["==", ["get", "k"], k]);
    map.setFilter("selb", ["==", ["get", "iso3"], sel?.iso3 ?? ""]);
    if (sel?.lon != null && sel.lat != null && sel.bbox) {
      const [x0, y0, x1, y1] = sel.bbox;
      const span = Math.max(x1 - x0 > 180 ? 60 : x1 - x0, (y1 - y0) * 1.4);
      const zoom = Math.max(1.6, Math.min(5.5, Math.log2(360 / Math.max(span, 1)) - 0.4));
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.innerWidth < 768;
      map.flyTo({ center: [sel.lon, sel.lat], zoom, duration: 1800, animate: !reduced,
        padding: small ? { top: 0, bottom: 280, left: 0, right: 0 } : { top: 110, bottom: 150, left: Math.min(560, window.innerWidth * 0.38), right: 420 } });
    }
  }, [sel, ready, data]);

  const pick = (iso3: string, name: string) => {
    userMoved.current = true;
    setYourTurn(true);
    const c = data?.countries.find((x) => x.iso3 === iso3) ?? null;
    setSel(c);
    setMissing(c ? null : name);
  };
  useEffect(() => { pickRef.current = pick; });

  const fuelTotals = useMemo(() => {
    if (!data) return [];
    const t: Record<string, number> = {};
    data.fuel.forEach((i) => { const f = data.fuels[i].code; t[f] = (t[f] ?? 0) + 1; });
    return data.fuels.map((f) => ({ ...f, n: t[f.code] ?? 0 })).filter((f) => f.n > 0);
  }, [data]);

  const bn = data ? (data.people_without / 1e9).toFixed(2) : null;

  return (
    <div className="rule relative">
    <Pinned scrolly={scrolly} label="Every dot is real" length={300}>
      <div className="relative w-full md:h-[100svh] md:min-h-[560px]">
        {/* headline + search */}
        <div className="pointer-events-none relative z-10 px-5 pt-16 pb-4 sm:px-10 md:absolute md:left-[max(0px,calc((100%-80rem)/2))] md:top-0 md:w-[min(46rem,60%)] md:pt-20">
          {/* text lets clicks through to the map; only the search takes them */}
          <div className="halo">
            <p className="kicker">Every dot is real · {year}</p>
            <h2 id="dots-h" className={`font-display mt-3 max-w-4xl text-[clamp(1.7rem,3.6vw,3.3rem)] font-extralight lowercase leading-[0.98] transition-opacity duration-700 ${sel || missing ? "md:opacity-25" : ""}`}>
              {bn ? <>{bn} billion people cook without clean fuel. <span className="text-ink-2">each dot is 100,000 of them.</span></> : "each dot is 100,000 people"}
            </h2>
            {data && <p className="mt-3 text-[13px] text-ink-2"><span className="tnum text-ink">{data.dots_total.toLocaleString("en")}</span> dots across <span className="tnum text-ink">{data.countries.filter((c) => c.dots > 0).length}</span> countries · <EvidenceTag e="derived" /></p>}
            <VintageNote v={vintage} short className="mt-1 max-w-[22rem]" />
            {focus && scrolly.pinned && !sel && (
              <p className="mt-4 max-w-md text-[15px] text-ink-2 transition-opacity duration-500" style={{ opacity: scrolly.progress > AT_AFRICA + 0.12 ? 1 : 0 }} aria-hidden={scrolly.progress <= AT_AFRICA + 0.12}>
                <span className="text-ink">{focus.c.name}</span> alone: <span className="tnum text-ember-hi">{focus.c.dots.toLocaleString("en")}</span> dots, about{" "}
                <span className="tnum text-ink">{people(focus.c.people_without, { short: true })}</span> people without clean cooking.
              </p>
            )}
            <div className="pointer-events-auto mt-5 max-w-sm"><CountrySearch size="sm" label="Find a country on the dot map" placeholder="Find a country" onPick={(c) => pick(c.iso3, c.name)} /></div>
            <p className="mt-2 flex items-center gap-2 text-[12px] text-ink-3">
              <span aria-hidden="true" className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-ember opacity-60 motion-safe:animate-ping" /><span className="relative inline-flex h-2 w-2 rounded-full bg-ember" /></span>
              {scrolly.pinned && !yourTurn ? "Keep scrolling to zoom in" : "Your turn: drag anywhere, pinch or use + / − to zoom, or click any country"}
            </p>
          </div>
        </div>

        <div className="relative h-[72svh] min-h-[420px] md:absolute md:inset-0 md:h-auto">
        <div ref={el} role="region" aria-label={`Dot map: one dot per 100,000 people without clean cooking, ${year}`} style={{ width: "100%", height: "100%" }} />
          {!ready && !err && <p className="absolute inset-0 grid place-items-center text-sm text-ink-3" role="status">Placing dots…</p>}
          {err && <p className="absolute inset-0 grid place-items-center text-sm text-severe" role="alert">Dot map unavailable: {err}</p>}

        {/* selected country panel */}
        {(sel || missing) && (
          <div className="absolute right-3 bottom-3 z-20 w-[min(22rem,calc(100%-1.5rem))] bg-raise/95 p-4 sm:p-5 md:bottom-auto md:right-[max(2.5rem,calc((100%-80rem)/2+2.5rem))] md:top-1/2 md:-translate-y-1/2" style={{ boxShadow: "0 0 0 1px var(--hair)" }}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-2xl font-light">{sel?.name ?? missing}</p>
              <button type="button" onClick={() => { setSel(null); setMissing(null); }} className="text-ink-3 hover:text-ink" aria-label="Clear selection">✕</button>
            </div>
            {sel && data ? (
              <>
                <p className="font-display tnum mt-4 text-4xl font-extralight">{sel.dots.toLocaleString("en")}<span className="ml-2 text-base text-ink-2">dots</span></p>
                <p className="text-[13px] text-ink-2"><span className="tnum text-ink">{pct((sel.dots / data.dots_total) * 100, 1)}</span> of all dots worldwide</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                  <div><dt className="text-ink-3">people without</dt><dd className="tnum text-ink">{people(sel.people_without, { short: true })}</dd></div>
                  <div><dt className="text-ink-3">share of population</dt><dd className="tnum text-ink">{pct(sel.deficit)}</dd></div>
                  {interval(sel.low, sel.high) && <div className="col-span-2"><dt className="text-ink-3">WHO uncertainty interval</dt><dd className="tnum text-ink-2">{interval(sel.low, sel.high)}</dd></div>}
                </dl>
                {sel.dots > 0 ? (
                  <div className="mt-4">
                    <p className="text-[12px] text-ink-3">dots by primary polluting fuel</p>
                    <div className="mt-2 flex h-2.5 gap-[2px] overflow-hidden rounded-full">
                      {Object.entries(sel.fuel_dots).map(([f, n]) => <span key={f} style={{ flexGrow: n, background: FUEL_COLOR[f] }} />)}
                    </div>
                    <ul className="mt-2 space-y-0.5 text-[12.5px]">
                      {Object.entries(sel.fuel_dots).sort((a, b) => b[1] - a[1]).map(([f, n]) => (
                        <li key={f} className="flex justify-between"><span className="flex items-center gap-1.5 text-ink-2"><FuelGlyph fuel={f} className="h-4 w-4" />{FUEL_SHORT[f]}</span><span className="tnum text-ink">{n.toLocaleString("en")}</span></li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2 text-[13px] leading-relaxed text-ink-2">
                    {sel.people_without === 0
                      ? <p>WHO&rsquo;s central estimate is that everyone here cooks mainly with clean fuels, so no dots are drawn.</p>
                      : <p>Fewer than 50,000 people without clean cooking: below one dot, so none is drawn.</p>}
                    {sel.high != null && sel.high > 0 && (
                      <p className="text-ink-3">
                        WHO uncertainty interval for the share without clean cooking:{" "}
                        <span className="tnum text-ink-2">{pct(sel.low ?? 0)}–{pct(sel.high)}</span>. Dots use the central estimate.
                        {sel.people_without === 0 && sel.income_level === "High income" &&
                          " The interval reflects sparse household-survey coverage in high-income countries, not a credible range of affected people."}
                      </p>
                    )}
                  </div>
                )}
                <Link href={`/country/${sel.iso3}`} className="mt-4 inline-block text-[13px] text-ink underline decoration-[var(--hair)] underline-offset-4 hover:decoration-ember">Full profile →</Link>
              </>
            ) : <p className="mt-3 text-[13px] text-ink-2">WHO publishes no clean-cooking estimate for {missing} in {year}, so there are no dots. This is missing data, not zero.</p>}
          </div>
        )}

        </div>
        {/* legend + derivation */}
        <div className="pointer-events-none relative z-10 pt-4 pb-10 md:absolute md:inset-x-0 md:bottom-0 md:bg-gradient-to-t md:from-[var(--bg)] md:via-[rgba(14,10,8,0.75)] md:to-transparent md:pt-20 md:pb-6">
          <div className="halo mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-5 px-5 sm:px-10">
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-ink-2" aria-label="Dot colours: primary polluting cooking fuel">
              {fuelTotals.map((f) => (
                <li key={f.code} className="flex items-center gap-2"><FuelGlyph fuel={f.code} className="h-6 w-6" />{FUEL_SHORT[f.code]} <span className="tnum text-ink-3">{f.n.toLocaleString("en")}</span></li>
              ))}
            </ul>
            <Caveat className="max-w-xl text-[12px]">
              One dot = 100,000 people without clean cooking (WHO clean-fuel share × UN population). Dots are placed at random inside national borders — a visual unit, <strong className="font-medium text-ink">not where households are</strong>. Colour comes from WHO&rsquo;s older fuel-type series: descriptive, never scored. <Link href="/evidence#dots" className="pointer-events-auto underline underline-offset-2">How it is made</Link>
            </Caveat>
          </div>
        </div>
      </div>
    </Pinned>
    </div>
  );
}

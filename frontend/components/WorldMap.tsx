"use client";

import type { Map as MLMap, GeoJSONSource, MapGeoJSONFeature } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

export interface MapValue {
  color: string | null; // null = missing data
}

/**
 * Choropleth on a globe. No basemap tiles or glyphs are fetched — only country
 * polygons from the AirAware API — so the particulate field shows through.
 *
 *  - missing data are hatched, never coloured as a low value
 *  - areas with no matching statistical unit (e.g. Somaliland) are hatched lighter
 */
export default function WorldMap({
  colors, selected, highlight, onSelect, onHover, projection = "globe", className = "", interactive = true,
  initialView, ariaLabel, flyTo, unlistedColor, scrollZoom = false, fit, flyPadding, globeFit, ocean,
}: {
  colors: Record<string, string | null>;
  selected?: string | null;
  highlight?: string[];
  onSelect?: (iso3: string, name: string) => void;
  onHover?: (h: { iso3: string | null; name: string; x: number; y: number } | null) => void;
  projection?: "globe" | "mercator";
  className?: string;
  interactive?: boolean;
  initialView?: { center: [number, number]; zoom: number };
  /** Fill for countries absent from `colors` when absence means "not selected", not missing data. */
  unlistedColor?: string;
  /** Wheel zoom. Off by default so embedded maps never capture page scrolling. */
  scrollZoom?: boolean;
  ariaLabel: string;
  flyTo?: { lon: number; lat: number; key: string; iso3?: string } | null;
  /** Frame these bounds on load (and on resize), leaving padding for overlaid panels. */
  fit?: { bounds: [[number, number], [number, number]]; padding: () => { top: number; bottom: number; left: number; right: number } };
  /** Fill the ocean so a globe reads as a sphere rather than floating land. */
  ocean?: string;
  /** Globe only: size the globe to fill the space left by this padding, and keep it filled on resize. */
  globeFit?: { padding: () => { top: number; bottom: number; left: number; right: number }; fill?: number };
  /** Padding applied when flying to a country, so it lands in clear space between panels. */
  flyPadding?: () => { top: number; bottom: number; left: number; right: number };
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const geoRef = useRef<GeoJSON.FeatureCollection | null>(null);
  const homeZoom = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cb = useRef({ onSelect, onHover, fit, flyPadding, globeFit });
  useEffect(() => { cb.current = { onSelect, onHover, fit, flyPadding, globeFit }; });

  /** Zoom the globe so its visible disc fills the free space. The disc is drawn in perspective, so its
   *  on-screen radius is measured (limb point 90° from centre) and the zoom corrected, not assumed. */
  const sizeGlobe = (map: MLMap) => {
    const g = cb.current.globeFit;
    if (!g) return;
    const p = g.padding();
    const c = map.getContainer();
    const target = (Math.min(c.clientWidth - p.left - p.right, c.clientHeight - p.top - p.bottom) / 2) * (g.fill ?? 0.96);
    map.setPadding(p);
    for (let i = 0; i < 3; i++) {
      const lng = map.getCenter().lng;
      const r = map.project([lng + 89.99, 0]).x - map.project([lng, 0]).x;
      if (!(r > 0)) break;
      map.setZoom(map.getZoom() + Math.log2(target / r));
    }
    homeZoom.current = map.getZoom();
  };

  useEffect(() => {
    let disposed = false;
    let map: MLMap | null = null;
    (async () => {
      try {
        const [ml, geo] = await Promise.all([import("maplibre-gl"), api.boundaries()]);
        if (disposed || !el.current) return;
        ml.setWorkerUrl("/maplibre-gl-worker.mjs");
        geoRef.current = geo;
        const small = window.innerWidth < 768;
        map = new ml.Map({
          container: el.current,
          style: {
            version: 8,
            sources: {},
            layers: [{ id: "bg", type: "background", paint: { "background-color": ocean ?? "rgba(0,0,0,0)" } }],
            projection: { type: projection },
            sky: { "sky-color": "#0e0a08", "horizon-color": "#1a120d", "fog-color": "#0e0a08", "atmosphere-blend": 0.25 },
          },
          center: initialView?.center ?? [20, 8],
          zoom: initialView?.zoom ?? (small ? 0.6 : 1.7),
          minZoom: 0.2,
          maxZoom: 6,
          attributionControl: { compact: true, customAttribution: "Boundaries: Natural Earth · Data: WHO, World Bank" },
          interactive,
          renderWorldCopies: false,
          canvasContextAttributes: { antialias: true },
          cooperativeGestures: small,
          scrollZoom,
          dragRotate: false,
          pitchWithRotate: false,
        });
        mapRef.current = map;
        if (process.env.NODE_ENV !== "production") (window as unknown as { __aaMap?: MLMap }).__aaMap = map;
        if (interactive) map.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
        map.on("load", () => {
          if (!map) return;
          // hatch for missing data
          const s = 8, c = document.createElement("canvas");
          c.width = c.height = s;
          const g = c.getContext("2d")!;
          g.strokeStyle = "rgba(196,183,168,0.55)";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(0, s); g.lineTo(s, 0); g.moveTo(-s / 2, s / 2); g.lineTo(s / 2, -s / 2); g.moveTo(s / 2, s * 1.5); g.lineTo(s * 1.5, s / 2);
          g.stroke();
          map.addImage("hatch", g.getImageData(0, 0, s, s), { pixelRatio: 1 });
          map.addSource("c", { type: "geojson", data: geo, promoteId: "iso3" });
          map.addLayer({ id: "fill", type: "fill", source: "c", filter: ["==", ["get", "m"], 0],
            paint: { "fill-color": ["get", "c"], "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 1, 0.92] } });
          map.addLayer({ id: "missing", type: "fill", source: "c", filter: ["!=", ["get", "m"], 0],
            paint: { "fill-color": "#1b1512", "fill-opacity": 0.9 } });
          map.addLayer({ id: "missing-hatch", type: "fill", source: "c", filter: ["!=", ["get", "m"], 0],
            paint: { "fill-pattern": "hatch", "fill-opacity": ["case", ["==", ["get", "m"], 2], 0.35, 0.8] } });
          map.addLayer({ id: "line", type: "line", source: "c", paint: { "line-color": "#0e0a08", "line-width": 0.6 } });
          map.addLayer({ id: "hl", type: "line", source: "c", filter: ["in", ["get", "iso3"], ["literal", []]],
            paint: { "line-color": "#93cfd9", "line-width": 1.4 } });
          map.addLayer({ id: "hover", type: "line", source: "c",
            paint: { "line-color": "#f0e8de", "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 1.2, 0] } });
          map.addLayer({ id: "sel", type: "line", source: "c", filter: ["==", ["get", "iso3"], ""],
            paint: { "line-color": "#ffc27a", "line-width": 2.2 } });
          let hovered: string | null = null;
          const setHover = (id: string | null) => {
            if (hovered) map!.setFeatureState({ source: "c", id: hovered }, { hover: false });
            hovered = id;
            if (id) map!.setFeatureState({ source: "c", id }, { hover: true });
          };
          const feat = (e: { point: { x: number; y: number } }): MapGeoJSONFeature | undefined =>
            map!.queryRenderedFeatures([e.point.x, e.point.y], { layers: ["fill", "missing"] })[0];
          map.on("mousemove", (e) => {
            const f = feat(e);
            const iso = (f?.properties?.iso3 as string) || null;
            setHover(iso);
            map!.getCanvas().style.cursor = iso ? "pointer" : "";
            cb.current.onHover?.(f ? { iso3: iso, name: String(f.properties?.name ?? ""), x: e.point.x, y: e.point.y } : null);
          });
          map.on("mouseout", () => {
            setHover(null);
            cb.current.onHover?.(null);
          });
          map.on("click", (e) => {
            const f = feat(e);
            const iso = f?.properties?.iso3 as string | undefined;
            if (iso) cb.current.onSelect?.(iso, String(f?.properties?.name ?? iso));
          });
          const f = cb.current.fit;
          if (f) map!.fitBounds(f.bounds, { padding: f.padding(), animate: false });
          sizeGlobe(map!);
          map!.on("resize", () => sizeGlobe(map!));
          setReady(true);
        });
      } catch (e) {
        setErr((e as Error).message);
      }
    })();
    return () => {
      disposed = true;
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projection, interactive]);

  // data → feature properties
  useEffect(() => {
    const map = mapRef.current, geo = geoRef.current;
    if (!ready || !map || !geo) return;
    const data: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: geo.features.map((f) => {
        const iso = f.properties?.iso3 as string | null;
        const c = iso ? colors[iso] : undefined;
        const cc = c ?? (iso && unlistedColor ? unlistedColor : undefined);
        return { ...f, properties: { ...f.properties, c: cc ?? "#000", m: !iso ? 2 : cc ? 0 : 1 } };
      }),
    };
    (map.getSource("c") as GeoJSONSource).setData(data);
  }, [colors, ready, unlistedColor]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setFilter("sel", ["==", ["get", "iso3"], selected ?? ""]);
  }, [selected, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !flyTo) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const padding = cb.current.flyPadding?.();
    const bb = flyTo.iso3 ? bboxOf(geoRef.current, flyTo.iso3) : null;
    // fitBounds can fail outright on a globe when the padding leaves too little room, so ask for the
    // camera first and fall back to flying to the centre at a moderate zoom
    let cam: { center?: unknown; zoom?: number } | undefined;
    if (bb) {
      try { cam = map.cameraForBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: padding ?? 40, maxZoom: 3.4 }); } catch { cam = undefined; }
    }
    const floor = homeZoom.current ?? 1.5; // never pull back past the framed whole-globe view
    const zoom = cam?.zoom != null && isFinite(cam.zoom) ? Math.max(cam.zoom, floor) : Math.max(map.getZoom(), 2.6);
    const center: [number, number] = bb ? [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2] : [flyTo.lon, flyTo.lat];
    map.flyTo({ center, zoom: Math.min(zoom, 3.4), padding, animate: !reduced, duration: 1600 });
  }, [flyTo, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setFilter("hl", ["in", ["get", "iso3"], ["literal", highlight ?? []]]);
  }, [highlight, ready]);

  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative"} ${className}`}>
      {/* MapLibre forces position:relative on its container, so size it by width/height, not insets */}
      <div ref={el} role="region" aria-label={ariaLabel} style={{ width: "100%", height: "100%" }} />
      {!ready && !err && <p className="absolute inset-0 grid place-items-center text-sm text-ink-3" role="status">Loading map…</p>}
      {err && <p className="absolute inset-0 grid place-items-center text-sm text-severe" role="alert">Map unavailable: {err}</p>}
    </div>
  );
}

type BBox = [number, number, number, number];
const bboxOfRings = (c: unknown): BBox => {
  let w = 180, so = 90, e = -180, n = -90;
  const walk = (x: unknown): void => {
    if (typeof (x as number[])[0] === "number") {
      const [lon, lat] = x as number[];
      w = Math.min(w, lon); e = Math.max(e, lon); so = Math.min(so, lat); n = Math.max(n, lat);
    } else (x as unknown[]).forEach(walk);
  };
  walk(c);
  return [w, so, e, n];
};

/** Bounding box of a country. When its parts straddle the antimeridian (Russia, Fiji, the USA
 *  with Alaska's Aleutians), frame its largest part instead of a box spanning the whole world. */
function bboxOf(geo: GeoJSON.FeatureCollection | null, iso3: string): BBox | null {
  const f = geo?.features.find((x) => x.properties?.iso3 === iso3);
  if (!f) return null;
  const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
  const all = bboxOfRings(g.coordinates);
  if (all[2] - all[0] <= 180 || g.type !== "MultiPolygon") return all;
  const area = (b: BBox) => (b[2] - b[0]) * (b[3] - b[1]);
  return g.coordinates.map((poly) => bboxOfRings(poly)).sort((a, b) => area(b) - area(a))[0];
}

export { stepColor } from "@/lib/scale";

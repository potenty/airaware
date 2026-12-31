/**
 * Small drawn glyphs for the four polluting fuels, used beside their colour in legends so the key
 * reads as objects. Stroke takes the fuel's own colour, so identity is shape + colour, never colour alone.
 * Decorative: the fuel name is always in text next to it.
 */
import { FUEL_COLOR } from "@/lib/palette";

const S = { fill: "none", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export default function FuelGlyph({ fuel, className = "h-5 w-5" }: { fuel: string; className?: string }) {
  const c = FUEL_COLOR[fuel] ?? "#6e5f54";
  let g: React.ReactNode;
  switch (fuel) {
    case "biomass": // a split log, end grain showing, with a twig
      g = <><path d="M3 15 L14 9.5" stroke={c} {...S} /><path d="M6 19 L17 13.5" stroke={c} {...S} /><ellipse cx={17.5} cy={11.6} rx={2.6} ry={3.2} transform="rotate(-27 17.5 11.6)" stroke={c} {...S} /><circle cx={17.5} cy={11.6} r={0.9} fill={c} /><path d="M9 12 L8 7.5 M8.6 9.4 L6.4 8" stroke={c} {...S} /></>;
      break;
    case "charcoal": // faceted lumps
      g = <><path d="M3.5 18 L5.5 12.5 L10 11 L12.5 14.5 L11 19 Z" stroke={c} {...S} fill={c} fillOpacity={0.2} /><path d="M11.5 12 L14 7.5 L18.5 7 L20.5 11 L18 15 L13 14.5" stroke={c} {...S} /><path d="M7 12 L8.5 15.5 L11 19" stroke={c} {...S} strokeOpacity={0.6} /></>;
      break;
    case "coal": // a heap of lumps
      g = <><path d="M3 19 H21" stroke={c} {...S} /><circle cx={7.5} cy={16} r={3} stroke={c} {...S} /><circle cx={13} cy={15.5} r={3.4} stroke={c} {...S} /><circle cx={17.8} cy={16.3} r={2.6} stroke={c} {...S} /><circle cx={10.4} cy={10.8} r={2.8} stroke={c} {...S} fill={c} fillOpacity={0.2} /><circle cx={15.4} cy={10.6} r={2.4} stroke={c} {...S} /></>;
      break;
    case "kerosene": // a wick lamp with a flame
      g = <><path d="M6.5 20.5 H17.5 L16 14.5 H8 Z" stroke={c} {...S} fill={c} fillOpacity={0.18} /><path d="M10 14.5 V12 H14 V14.5" stroke={c} {...S} /><path d="M12 11.2 C10.2 9 11 6.6 12 4.2 C13 6.6 13.8 9 12 11.2 Z" stroke={c} {...S} /></>;
      break;
    default: // type not reported: a plain dot
      g = <circle cx={12} cy={12} r={4} fill={c} />;
  }
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{g}</svg>;
}

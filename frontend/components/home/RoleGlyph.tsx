/** Small line glyphs for the "two audiences" section, in the site's 1.6px amber line style. Decorative. */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export default function RoleGlyph({ k, className = "" }: { k: number; className?: string }) {
  const g = [
    // ministry of energy: a building with columns and a bolt on the pediment
    <g key="e"><path d="M6 14 L20 6 L34 14 Z" {...S} /><path d="M9 32 V17 M16 32 V17 M24 32 V17 M31 32 V17 M5 34 H35" {...S} /><path d="M21 8.5 L18.5 12 H21.5 L19 15" {...S} strokeWidth={1.2} /></g>,
    // health: a cross inside a house outline (household energy, health)
    <g key="h"><path d="M5 18 L20 6 L35 18 M9 15 V34 H31 V15" {...S} /><path d="M20 19 V29 M15 24 H25" {...S} /></g>,
    // programme officer: a map pin over district lines
    <g key="p"><path d="M20 30 C13 22 11 18 11 14 A9 9 0 0 1 29 14 C29 18 27 22 20 30 Z" {...S} /><circle cx={20} cy={14} r={3} {...S} /><path d="M4 34 L14 31 L26 34 L36 31" {...S} /></g>,
    // finance: stacked coins with an arrow out
    <g key="f"><ellipse cx={15} cy={28} rx={9} ry={3.2} {...S} /><path d="M6 28 V22 M24 28 V22" {...S} /><ellipse cx={15} cy={22} rx={9} ry={3.2} {...S} /><path d="M6 22 V16 M24 22 V16" {...S} /><ellipse cx={15} cy={16} rx={9} ry={3.2} {...S} /><path d="M27 12 L35 4 M30 4 H35 V9" {...S} /></g>,
  ][k];
  return <svg viewBox="0 0 40 38" className={className} aria-hidden="true">{g}</svg>;
}

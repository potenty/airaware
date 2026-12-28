/** Drawn line forms for the species on /breathing. Decorative: aria-hidden; names are in text. */

const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function hex(cx: number, cy: number, r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
}

export function Molecule({ id, className = "" }: { id: string; className?: string }) {
  const common = { viewBox: "0 0 120 90", className, "aria-hidden": true as const };
  switch (id) {
    case "pm25": {
      // a soot aggregate: fused spherules, with a few free fine particles
      const core = [[52, 44, 9], [64, 38, 8], [72, 50, 9], [58, 56, 7], [44, 54, 6], [80, 40, 5], [66, 63, 5]];
      const fine = [[24, 22], [96, 20], [100, 68], [20, 66], [34, 36], [90, 56], [30, 78], [84, 80]];
      return (
        <svg {...common}>
          {core.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="currentColor" fillOpacity={0.18} stroke="currentColor" strokeWidth={1.2} />)}
          {fine.map(([x, y], i) => <circle key={`f${i}`} cx={x} cy={y} r={1.8} fill="currentColor" />)}
        </svg>
      );
    }
    case "co":
      return (
        <svg {...common}>
          <text x={34} y={53} textAnchor="middle" className="font-display" fontSize={18} fill="currentColor">C</text>
          <text x={86} y={53} textAnchor="middle" className="font-display" fontSize={18} fill="currentColor">O</text>
          {[-5, 0, 5].map((d) => <line key={d} x1={46} x2={74} y1={46 + d} y2={46 + d} {...S} />)}
        </svg>
      );
    case "formaldehyde":
      return (
        <svg {...common}>
          <text x={52} y={51} textAnchor="middle" className="font-display" fontSize={16} fill="currentColor">C</text>
          <text x={100} y={51} textAnchor="middle" className="font-display" fontSize={16} fill="currentColor">O</text>
          <text x={18} y={24} textAnchor="middle" className="font-display" fontSize={13} fill="currentColor">H</text>
          <text x={18} y={80} textAnchor="middle" className="font-display" fontSize={13} fill="currentColor">H</text>
          <line x1={62} x2={89} y1={42} y2={42} {...S} /><line x1={62} x2={89} y1={48} y2={48} {...S} />
          <line x1={44} x2={25} y1={38} y2={25} {...S} /><line x1={44} x2={25} y1={52} y2={70} {...S} />
        </svg>
      );
    case "benzene":
      return (
        <svg {...common}>
          <polygon points={hex(60, 45, 30)} {...S} />
          <circle cx={60} cy={45} r={18} {...S} strokeDasharray="0" />
        </svg>
      );
    case "pah": {
      // benzo[a]pyrene: five fused rings
      const r = 13, w = r * Math.sqrt(3);
      const rings: [number, number][] = [[30, 52], [30 + w, 52], [30 + w / 2, 52 - 1.5 * r], [30 + 1.5 * w, 52 - 1.5 * r], [30 + 2 * w, 52]];
      return (
        <svg {...common}>
          {rings.map(([x, y], i) => <polygon key={i} points={hex(x, y, r)} {...S} />)}
        </svg>
      );
    }
    default:
      return <svg {...common} />;
  }
}

/** A drawn wick-lamp flame, for the kerosene feature. */
export function Flame({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 200" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="fl-g" cx="50%" cy="60%" r="50%">
          <stop offset="0%" stopColor="#ffc27a" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffc27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={60} cy={92} r={58} fill="url(#fl-g)" className="aa-flicker" />
      <path d="M60 30 C 74 60, 84 78, 80 98 C 77 114, 68 122, 60 122 C 52 122, 43 114, 40 98 C 36 78, 46 60, 60 30 Z" fill="none" stroke="#ffc27a" strokeWidth={1.6} className="aa-flicker" />
      <path d="M60 70 C 66 84, 70 94, 68 104 C 66 112, 63 116, 60 116 C 57 116, 54 112, 52 104 C 50 94, 54 84, 60 70 Z" fill="#f29a45" fillOpacity={0.35} stroke="#f29a45" strokeWidth={1.2} />
      {/* soot wisps */}
      {[0, 1, 2].map((i) => <path key={i} d={`M${56 + i * 4} 28 C ${48 + i * 6} 14, ${66 + i * 3} 8, ${58 + i * 5} -4`} fill="none" stroke="#a09284" strokeWidth={1} strokeOpacity={0.5} className="aa-wisp" style={{ animationDelay: `${i * 0.9}s` }} />)}
      <line x1={60} y1={122} x2={60} y2={142} stroke="#c4b7a8" strokeWidth={2} />
      <path d="M26 142 H94 L86 186 H34 Z" fill="none" stroke="#c4b7a8" strokeWidth={1.4} />
      <path d="M36 168 H84" stroke="#a09284" strokeWidth={1} strokeDasharray="3 4" />
    </svg>
  );
}

/**
 * A three-stone cooking fire with a pot, drawn in the same line style as the /breathing species.
 * Decorative (aria-hidden). The element marked data-smoke-src is where the particle field's
 * smoke rises from (read by ParticleField each frame while the hero is on screen).
 * Flame flicker is CSS only and stops under prefers-reduced-motion; the static drawing is complete.
 */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export default function Hearth({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`pointer-events-none ${className}`} style={style} aria-hidden="true">
      {/* warm light on the ground under the fire */}
      <div className="absolute inset-x-[-30%] bottom-[-8%] h-[55%] rounded-[50%] opacity-70 hearth-glow"
        style={{ background: "radial-gradient(ellipse at center, rgba(255,150,70,0.10) 0%, rgba(255,120,50,0.035) 40%, transparent 70%)" }} />
      <svg viewBox="0 0 240 170" className="relative w-full text-ember-hi">
        {/* smoke source: just above the pot rim */}
        <circle data-smoke-src cx={120} cy={40} r={1} fill="none" />
        {/* pot: rounded body, rim, two lugs, a faint line of soot */}
        <path d="M70 58 Q70 50 78 50 L162 50 Q170 50 170 58" {...S} />
        <path d="M74 58 Q72 104 120 108 Q168 104 166 58 Z" {...S} fill="currentColor" fillOpacity={0.06} />
        <path d="M66 54 L174 54" {...S} />
        <path d="M74 66 q-12 2 -10 12" {...S} />
        <path d="M166 66 q12 2 10 12" {...S} />
        <path d="M82 92 Q120 100 158 92" {...S} strokeOpacity={0.35} />
        {/* steam/smoke wisp leaving the rim */}
        <path d="M112 44 q-6 -10 2 -18 q8 -8 0 -18" {...S} strokeOpacity={0.35} />
        <path d="M130 44 q6 -9 -1 -16" {...S} strokeOpacity={0.25} />
        {/* flames between the stones, under the pot */}
        <g className="hearth-flame" style={{ transformOrigin: "120px 140px" }}>
          <path d="M104 140 q-6 -14 4 -24 q2 10 8 12 q-2 -14 8 -22 q2 14 10 18 q6 -8 4 -16 q12 12 4 32 Z" {...S} fill="currentColor" fillOpacity={0.16} />
        </g>
        <g className="hearth-flame-2" style={{ transformOrigin: "120px 140px" }}>
          <path d="M112 140 q-2 -9 4 -14 q1 6 5 7 q0 -6 4 -10 q4 9 1 17 Z" {...S} strokeOpacity={0.8} />
        </g>
        {/* three stones */}
        <path d="M44 150 Q40 126 58 120 Q78 116 84 134 Q88 150 72 154 Q52 158 44 150 Z" {...S} fill="currentColor" fillOpacity={0.05} />
        <path d="M156 152 Q152 132 168 124 Q188 120 194 138 Q198 154 180 156 Q162 160 156 152 Z" {...S} fill="currentColor" fillOpacity={0.05} />
        <path d="M100 160 Q96 144 112 140 Q132 136 140 148 Q144 160 128 162 Q108 166 100 160 Z" {...S} fill="currentColor" fillOpacity={0.05} />
        {/* sticks feeding the fire */}
        <path d="M20 160 L104 138" {...S} />
        <path d="M30 166 L108 146" {...S} strokeOpacity={0.6} />
        <path d="M222 158 L138 140" {...S} />
        {/* embers */}
        {[[92, 146], [150, 145], [98, 139], [143, 137]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.6} fill="currentColor" className="hearth-ember" style={{ animationDelay: `${i * 0.7}s` }} />)}
        {/* ground */}
        <path d="M8 166 L232 166" {...S} strokeOpacity={0.3} />
      </svg>
    </div>
  );
}

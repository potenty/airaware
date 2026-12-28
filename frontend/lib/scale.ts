// Pure colour-scale helpers shared by maps and legends (no DOM, unit-tested).

/** Step colour function from breaks and a ramp (uses the top breaks.length + 1 ramp colours). Missing → null, never a colour. */
export function stepColor(breaks: number[], ramp: string[]) {
  const r = breaks.length + 1 <= ramp.length ? ramp.slice(ramp.length - breaks.length - 1) : ramp;
  return (v: number | null | undefined) => {
    if (v === null || v === undefined || !Number.isFinite(v)) return null;
    let i = 0;
    while (i < breaks.length && v >= breaks[i]) i++;
    return r[Math.min(i, r.length - 1)];
  };
}

/** Roughly equal-count class breaks (2 significant figures, strictly increasing). [] when too few values. */
export function quantileBreaks(values: number[], n = 6) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (v.length < n) return [];
  const out: number[] = [];
  for (let i = 1; i < n; i++) {
    const q = v[Math.floor((i / n) * (v.length - 1))];
    const r = Number(q.toPrecision(2));
    if (!out.length || r > out[out.length - 1]) out.push(r);
  }
  return out;
}

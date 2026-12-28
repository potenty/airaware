// Number formatting with deliberately limited precision: the underlying data are
// modeled national estimates, so more digits would imply false precision.

export const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function pct(x: number | null | undefined, digits = 0): string {
  if (!isNum(x)) return "—";
  if (x > 0 && x < 1 && digits === 0) return "<1%";
  if (x > 99 && x < 100 && digits === 0) return ">99%";
  return `${x.toFixed(digits)}%`;
}

export function people(x: number | null | undefined, opts: { short?: boolean } = {}): string {
  if (!isNum(x)) return "—";
  const s = opts.short;
  if (x >= 1e9) return `${(x / 1e9).toFixed(x >= 1e10 ? 0 : 2)}${s ? " bn" : " billion"}`;
  if (x >= 1e7) return `${Math.round(x / 1e6)}${s ? " m" : " million"}`;
  if (x >= 1e6) return `${(x / 1e6).toFixed(1)}${s ? " m" : " million"}`;
  if (x >= 1e3) return `${Math.round(x / 1e3)}${s ? " k" : " thousand"}`;
  return `${Math.round(x)}`;
}

/** Split a people count into a display number and a unit word, for big display type. */
export function peopleParts(x: number | null | undefined): [string, string] {
  if (!isNum(x)) return ["—", ""];
  if (x >= 1e9) return [(x / 1e9).toFixed(2), "billion"];
  if (x >= 1e7) return [String(Math.round(x / 1e6)), "million"];
  if (x >= 1e6) return [(x / 1e6).toFixed(1), "million"];
  if (x >= 1e3) return [String(Math.round(x / 1e3)), "thousand"];
  return [String(Math.round(x)), ""];
}

export function num(x: number | null | undefined, digits = 0): string {
  if (!isNum(x)) return "—";
  return x.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function sig(x: number | null | undefined, n = 2): string {
  if (!isNum(x)) return "—";
  if (x === 0) return "0";
  const v = Number(x.toPrecision(n));
  return Math.abs(v) >= 1000 ? v.toLocaleString("en-US") : String(v);
}

export function score(x: number | null | undefined): string {
  return isNum(x) ? x.toFixed(2) : "—";
}

export function interval(lo: number | null | undefined, hi: number | null | undefined, unit = "%"): string | null {
  if (!isNum(lo) || !isNum(hi)) return null;
  return `${Math.round(lo)}–${Math.round(hi)}${unit}`;
}

export function valueWithUnit(x: number | null | undefined, unit: string): string {
  if (!isNum(x)) return "—";
  if (unit.startsWith("%")) return pct(x);
  if (unit === "people") return people(x);
  if (unit.startsWith("million")) return people(x * 1e6);
  if (unit.startsWith("index (0–1)")) return score(x);
  if (unit.includes("international $")) return `$${sig(x, 2)}`;
  if (unit.startsWith("percentage points")) return `${Math.round(x)} pts`;
  return sig(x, 3);
}

export function ordinal(n: number | null | undefined): string {
  if (!isNum(n)) return "—";
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

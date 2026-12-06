/** Statistics helpers. All functions are pure and never mutate input. */

const nums = (values: readonly (number | null | undefined)[]) =>
  values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));

export function sum(values: readonly (number | null | undefined)[]): number {
  return nums(values).reduce((a, b) => a + b, 0);
}

export function mean(values: readonly (number | null | undefined)[]): number | null {
  const v = nums(values);
  return v.length ? sum(v) / v.length : null;
}

export function median(values: readonly (number | null | undefined)[]): number | null {
  const v = [...nums(values)].sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

export function mode(values: readonly (number | null | undefined)[]): number[] {
  const counts = new Map<number, number>();
  for (const x of nums(values)) counts.set(x, (counts.get(x) ?? 0) + 1);
  const max = Math.max(0, ...counts.values());
  if (max <= 1) return [];
  return [...counts.entries()].filter(([, c]) => c === max).map(([x]) => x).sort((a, b) => a - b);
}

export function range(values: readonly (number | null | undefined)[]): number | null {
  const v = nums(values);
  return v.length ? Math.max(...v) - Math.min(...v) : null;
}

/** Population standard deviation (what SAT problems mean by "spread" comparisons). */
export function stdDev(values: readonly (number | null | undefined)[]): number | null {
  const v = nums(values);
  const m = mean(v);
  if (m === null) return null;
  return Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / v.length);
}

export interface LinearFit {
  slope: number;
  intercept: number;
  r: number;
}

/** Least-squares line through (x, y) pairs. Returns null with < 2 distinct x values. */
export function linearRegression(points: readonly { x: number; y: number }[]): LinearFit | null {
  const n = points.length;
  if (n < 2) return null;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (const p of points) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r: syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy) };
}

export function percentChange(from: number, to: number): number | null {
  if (from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

export function percentOf(part: number, whole: number): number | null {
  return whole === 0 ? null : (part / whole) * 100;
}

export function ratio(a: number, b: number): number | null {
  return b === 0 ? null : a / b;
}

/** Simplify an integer ratio a:b → [a', b']. */
export function simplifyRatio(a: number, b: number): [number, number] {
  const g = gcd(Math.abs(Math.round(a)), Math.abs(Math.round(b))) || 1;
  return [Math.round(a) / g, Math.round(b) / g];
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export function round(value: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round((value + Number.EPSILON) * f) / f;
}

export interface Summary {
  count: number;
  sum: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  range: number | null;
  stdDev: number | null;
}

export function summarize(values: readonly (number | null | undefined)[]): Summary {
  const v = nums(values);
  return {
    count: v.length,
    sum: sum(v),
    mean: mean(v),
    median: median(v),
    min: v.length ? Math.min(...v) : null,
    max: v.length ? Math.max(...v) : null,
    range: range(v),
    stdDev: stdDev(v),
  };
}

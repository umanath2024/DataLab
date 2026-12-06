import type { Dataset, Visualization } from "@satdl/types";
import { linearRegression, type LinearFit } from "./stats";

/**
 * Platform-neutral chart geometry. Web renders this with <svg>, mobile with
 * react-native-svg, so both platforms draw identical, verified charts from one
 * implementation. All coordinates are in pixels inside `width × height`.
 */

export interface Tick {
  pos: number;
  value: number | string;
  label: string;
}

export interface SeriesInfo {
  key: string;
  label: string;
  colorIndex: number;
  hidden: boolean;
}

export interface BarMark {
  series: string;
  category: string;
  rowIndex: number;
  value: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PointMark {
  series: string;
  rowIndex: number;
  category: string;
  xValue: number | string;
  value: number;
  x: number;
  y: number;
  label?: string;
}

export interface ChartModel {
  kind: Visualization["kind"];
  width: number;
  height: number;
  plot: { left: number; top: number; right: number; bottom: number };
  xTicks: Tick[];
  yTicks: Tick[];
  xLabel: string;
  yLabel: string;
  series: SeriesInfo[];
  bars: BarMark[];
  lines: { series: string; points: PointMark[] }[];
  points: PointMark[];
  trend: { x1: number; y1: number; x2: number; y2: number; fit: LinearFit } | null;
}

/** "Nice" tick values (1, 2, 2.5, 5 × 10^k) covering [min, max]. */
export function niceTicks(min: number, max: number, target = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0];
  if (min === max) {
    const pad = Math.abs(min) || 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const start = Math.floor(min / step + 1e-9) * step;
  const end = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return ticks.map((t) => Number(t.toPrecision(12)));
}

export function formatTick(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 10_000) return `${+(v / 1000).toFixed(1)}k`;
  return Number.isInteger(v) ? v.toLocaleString("en-US") : String(+v.toFixed(2));
}

export interface ChartOptions {
  width: number;
  height: number;
  hiddenSeries?: ReadonlySet<string>;
  compact?: boolean;
}

export function buildChartModel(viz: Visualization, ds: Dataset, opts: ChartOptions): ChartModel {
  const { width, height } = opts;
  const hidden = opts.hiddenSeries ?? new Set<string>();
  const margin = opts.compact
    ? { left: 44, right: 12, top: 12, bottom: 40 }
    : { left: 60, right: 20, top: 16, bottom: 52 };
  const plot = { left: margin.left, top: margin.top, right: width - margin.right, bottom: height - margin.bottom };
  const pw = Math.max(1, plot.right - plot.left);
  const ph = Math.max(1, plot.bottom - plot.top);
  const col = (k: string) => ds.columns.find((c) => c.key === k);
  const series: SeriesInfo[] = viz.config.y.map((k, i) => ({
    key: k,
    label: col(k)?.label ?? k,
    colorIndex: i,
    hidden: hidden.has(k),
  }));
  const visible = series.filter((s) => !s.hidden);
  const xLabel = viz.config.xLabel ?? col(viz.config.x)?.label ?? viz.config.x;
  const yLabel = viz.config.yLabel ?? (series.length === 1 ? series[0]!.label : "");

  const base: ChartModel = {
    kind: viz.kind, width, height, plot, xTicks: [], yTicks: [], xLabel, yLabel,
    series, bars: [], lines: [], points: [], trend: null,
  };
  if (viz.kind === "table") return base;

  // y domain over VISIBLE series only (so toggling rescales sensibly) — but
  // always include 0 for bars so bar lengths stay honest.
  const yVals = ds.rows.flatMap((r) => visible.map((s) => r[s.key])).filter((v): v is number => typeof v === "number");
  let yMin = viz.config.yMin ?? Math.min(...(yVals.length ? yVals : [0]));
  let yMax = viz.config.yMax ?? Math.max(...(yVals.length ? yVals : [1]));
  if (viz.kind === "bar") {
    yMin = Math.min(0, yMin);
    yMax = Math.max(0, yMax);
  }
  const yt = niceTicks(yMin, yMax);
  const y0 = viz.config.yMin ?? yt[0]!;
  const y1 = viz.config.yMax ?? yt[yt.length - 1]!;
  const ys = (v: number) => plot.bottom - ((v - y0) / (y1 - y0 || 1)) * ph;
  base.yTicks = yt.filter((t) => t >= y0 - 1e-9 && t <= y1 + 1e-9).map((t) => ({ pos: ys(t), value: t, label: formatTick(t) }));

  if (viz.kind === "scatter") {
    const pts = ds.rows
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => typeof r[viz.config.x] === "number");
    const xVals = pts.map(({ r }) => r[viz.config.x] as number);
    const xt = niceTicks(Math.min(...xVals), Math.max(...xVals));
    const x0 = xt[0]!, x1 = xt[xt.length - 1]!;
    const xs = (v: number) => plot.left + ((v - x0) / (x1 - x0 || 1)) * pw;
    base.xTicks = xt.map((t) => ({ pos: xs(t), value: t, label: formatTick(t) }));
    for (const s of visible) {
      for (const { r, i } of pts) {
        const yv = r[s.key];
        if (typeof yv !== "number") continue;
        const xv = r[viz.config.x] as number;
        base.points.push({
          series: s.key, rowIndex: i, category: String(xv), xValue: xv, value: yv, x: xs(xv), y: ys(yv),
          label: viz.config.pointLabel ? String(r[viz.config.pointLabel] ?? "") : undefined,
        });
      }
    }
    if (viz.interactions.trendLine && visible[0]) {
      const fit = linearRegression(
        base.points.filter((p) => p.series === visible[0]!.key).map((p) => ({ x: p.xValue as number, y: p.value })),
      );
      if (fit) {
        base.trend = { x1: xs(x0), y1: ys(fit.intercept + fit.slope * x0), x2: xs(x1), y2: ys(fit.intercept + fit.slope * x1), fit };
      }
    }
    return base;
  }

  const cats = ds.rows.map((r) => String(r[viz.config.x] ?? ""));
  if (viz.kind === "bar") {
    const band = pw / Math.max(1, cats.length);
    const inner = band * 0.72;
    const bw = inner / Math.max(1, visible.length);
    base.xTicks = cats.map((c, i) => ({ pos: plot.left + band * (i + 0.5), value: c, label: c }));
    ds.rows.forEach((r, i) => {
      visible.forEach((s, si) => {
        const v = r[s.key];
        if (typeof v !== "number") return;
        const top = ys(Math.max(0, v)), bottom = ys(Math.min(0, v));
        base.bars.push({
          series: s.key, category: cats[i]!, rowIndex: i, value: v,
          x: plot.left + band * i + (band - inner) / 2 + bw * si, y: top, w: Math.max(1, bw - 2), h: Math.max(0, bottom - top),
        });
      });
    });
    return base;
  }

  // line: point scale over categories in row order
  const step = cats.length > 1 ? pw / (cats.length - 1) : 0;
  const xAt = (i: number) => (cats.length > 1 ? plot.left + step * i : plot.left + pw / 2);
  base.xTicks = cats.map((c, i) => ({ pos: xAt(i), value: c, label: c }));
  for (const s of visible) {
    const points: PointMark[] = [];
    ds.rows.forEach((r, i) => {
      const v = r[s.key];
      if (typeof v === "number") {
        points.push({ series: s.key, rowIndex: i, category: cats[i]!, xValue: r[viz.config.x] ?? cats[i]!, value: v, x: xAt(i), y: ys(v) });
      }
    });
    base.lines.push({ series: s.key, points });
    base.points.push(...points);
  }
  return base;
}

/** Thin x labels when there are too many categories for the width. */
export function visibleTickEvery(ticks: number, width: number, minSpacing = 44): number {
  if (ticks <= 1) return 1;
  return Math.max(1, Math.ceil((minSpacing * ticks) / Math.max(1, width)));
}

/** Nearest mark to a touch/pointer x (and y for scatter) — used for inspection. */
export function nearestPoint(points: readonly PointMark[], x: number, y?: number): PointMark | null {
  let best: PointMark | null = null;
  let bestD = Infinity;
  for (const p of points) {
    const d = y === undefined ? Math.abs(p.x - x) : Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

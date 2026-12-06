"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Dataset, Visualization } from "@satdl/types";
import { buildChartModel, nearestPoint, visibleTickEvery, formatCell, round, type PointMark, type BarMark } from "@satdl/question-engine";
import { seriesDash } from "@satdl/design-system";
import type { InteractionKind } from "./InteractiveTable";

const color = (i: number) => `var(--s${i % 6})`;
const MARKERS = ["circle", "square", "diamond", "triangle", "circle", "square"] as const;

interface Props {
  viz: Visualization;
  dataset: Dataset;
  simulated?: boolean;
  onInteract?: (k: InteractionKind) => void;
  resetSignal?: number;
  /** fixed height; width is responsive */
  height?: number;
}

/**
 * Bar, line and scatter charts rendered from the shared chart model
 * (@satdl/question-engine), so web and mobile draw identical geometry.
 * Supports series toggling, point/bar inspection (pointer, touch and
 * keyboard), bar highlighting and a read-only trend line.
 */
export function InteractiveChart({ viz, dataset, simulated, onInteract, resetSignal, height = 320 }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<PointMark | BarMark | null>(null);
  const [pinned, setPinned] = useState<Set<string>>(new Set());
  const [showTrend, setShowTrend] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [lastReset, setLastReset] = useState(resetSignal);
  const [focusIdx, setFocusIdx] = useState(-1);

  if (resetSignal !== lastReset) {
    setLastReset(resetSignal);
    setHidden(new Set()); setActive(null); setPinned(new Set()); setShowTrend(true); setFocusIdx(-1);
  }

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e!.contentRect.width))));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const compact = width < 480;
  const model = useMemo(
    () => buildChartModel({ ...viz, interactions: { ...viz.interactions, trendLine: viz.interactions.trendLine && showTrend } }, dataset, { width, height, hiddenSeries: hidden, compact }),
    [viz, dataset, width, height, hidden, compact, showTrend],
  );
  const every = visibleTickEvery(model.xTicks.length, model.plot.right - model.plot.left, compact ? 36 : 48);
  const col = (k: string) => dataset.columns.find((c) => c.key === k);
  const labelCol = dataset.columns.find((c) => c.type === "text");
  const marks: (PointMark | BarMark)[] = model.kind === "bar" ? model.bars : model.points;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!viz.interactions.inspect) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * width;
    const y = ((e.clientY - r.top) / r.height) * height;
    if (model.kind === "bar") {
      const hit = model.bars.find((b) => x >= b.x && x <= b.x + b.w && y >= Math.min(b.y, model.plot.bottom - 4) - 8 && y <= b.y + b.h + 2);
      setActive(hit ?? null);
    } else {
      const p = nearestPoint(model.points, x, model.kind === "scatter" ? y : undefined);
      const near = p && (model.kind !== "scatter" || Math.hypot(p.x - x, p.y - y) < 36);
      setActive(near ? p : null);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (!marks.length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = e.key === "ArrowRight" ? Math.min(marks.length - 1, focusIdx + 1) : Math.max(0, focusIdx - 1);
      setFocusIdx(n);
      setActive(marks[n]!);
      onInteract?.("inspect");
    } else if (e.key === "Escape") {
      setActive(null); setFocusIdx(-1);
    } else if ((e.key === "Enter" || e.key === " ") && active && viz.interactions.highlight) {
      e.preventDefault();
      togglePin(active);
    }
  };

  const key = (m: PointMark | BarMark) => `${m.series}:${m.rowIndex}`;
  const togglePin = (m: PointMark | BarMark) => {
    onInteract?.("highlight");
    setPinned((p) => {
      const n = new Set(p);
      const k = key(m);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };

  const tooltip = active ? (() => {
    const row = dataset.rows[active.rowIndex]!;
    const sc = col(active.series);
    const lines = [
      labelCol && labelCol.key !== viz.config.x ? String(row[labelCol.key]) : null,
      `${col(viz.config.x)?.label ?? viz.config.x}: ${formatCell(col(viz.config.x), row[viz.config.x])}`,
      `${sc?.label ?? active.series}: ${formatCell(sc, active.value)}`,
    ].filter(Boolean) as string[];
    return lines;
  })() : null;

  const summary = `${model.kind === "bar" ? "Bar chart" : model.kind === "line" ? "Line graph" : "Scatterplot"} of ${dataset.title}. ${model.series.filter((s) => !s.hidden).map((s) => s.label).join(", ")} by ${model.xLabel}.`;

  return (
    <div className={`rounded-xl border ${simulated ? "border-sim" : "border-line"} bg-surface`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-alt px-3 py-2">
        <span className="text-sm font-semibold">{viz.title ?? dataset.title}</span>
        {simulated ? <span className="chip border-sim bg-sim-bg text-sim">Simulated</span> : null}
        <span className="ml-auto" />
        {model.series.length > 1 || viz.interactions.toggleSeries ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Series">
            {model.series.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={!s.hidden}
                disabled={!viz.interactions.toggleSeries}
                onClick={() => {
                  onInteract?.("toggle");
                  setHidden((h) => {
                    const n = new Set(h);
                    if (n.has(s.key)) n.delete(s.key);
                    else if (model.series.length - n.size > 1) n.add(s.key);
                    return n;
                  });
                }}
                className={`chip min-h-9 ${s.hidden ? "opacity-50 line-through" : ""} ${viz.interactions.toggleSeries ? "cursor-pointer hover:border-primary" : "cursor-default"}`}
              >
                <svg width="18" height="10" aria-hidden><line x1="1" y1="5" x2="17" y2="5" stroke={color(s.colorIndex)} strokeWidth="3" strokeDasharray={seriesDash[s.colorIndex % 6]} /></svg>
                {s.label}
              </button>
            ))}
          </div>
        ) : null}
        {viz.interactions.trendLine ? (
          <label className="chip min-h-9 cursor-pointer">
            <input type="checkbox" checked={showTrend} onChange={(e) => { setShowTrend(e.target.checked); onInteract?.("toggle"); }} /> Line of best fit
          </label>
        ) : null}
      </div>

      <div ref={wrap} className="relative px-1 pt-2">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={summary}
          tabIndex={viz.interactions.inspect ? 0 : -1}
          onKeyDown={onKey}
          onPointerMove={onMove}
          onPointerDown={(e) => { onMove(e); onInteract?.("inspect"); }}
          onPointerLeave={() => setActive(null)}
          onClick={() => { if (active && viz.interactions.highlight) togglePin(active); }}
          className="block touch-pan-y select-none focus:outline-none"
          style={{ maxWidth: "100%" }}
        >
          {/* grid + y axis */}
          {model.yTicks.map((t) => (
            <g key={`y${t.label}`}>
              <line x1={model.plot.left} x2={model.plot.right} y1={t.pos} y2={t.pos} stroke="var(--border)" strokeDasharray={t.value === 0 ? "" : "3 4"} />
              <text x={model.plot.left - 8} y={t.pos} dy="0.32em" textAnchor="end" fontSize={compact ? 11 : 12} fill="var(--muted)">{t.label}</text>
            </g>
          ))}
          {model.kind === "scatter" ? model.xTicks.map((t) => (
            <line key={`xg${t.label}`} x1={t.pos} x2={t.pos} y1={model.plot.top} y2={model.plot.bottom} stroke="var(--border)" strokeDasharray="3 4" />
          )) : null}
          <line x1={model.plot.left} x2={model.plot.right} y1={model.plot.bottom} y2={model.plot.bottom} stroke="var(--muted)" />
          {model.xTicks.map((t, i) => (i % every === 0 ? (
            <text key={`x${i}`} x={t.pos} y={model.plot.bottom + 18} textAnchor="middle" fontSize={compact ? 11 : 12} fill="var(--muted)">{t.label}</text>
          ) : null))}
          <text x={(model.plot.left + model.plot.right) / 2} y={height - 6} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--text)">{model.xLabel}</text>
          {model.yLabel ? (
            <text transform={`translate(14 ${(model.plot.top + model.plot.bottom) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--text)">{model.yLabel}</text>
          ) : null}

          {/* bars */}
          {model.bars.map((b) => {
            const s = model.series.find((x) => x.key === b.series)!;
            const isActive = active && key(active) === key(b);
            const isPinned = pinned.has(key(b));
            return (
              <rect key={key(b)} x={b.x} y={b.y} width={b.w} height={Math.max(b.h, 0.5)} rx="3"
                fill={color(s.colorIndex)} opacity={pinned.size && !isPinned ? 0.35 : 1}
                stroke={isActive || isPinned ? "var(--highlight-border)" : "none"} strokeWidth={isActive || isPinned ? 3 : 0} />
            );
          })}

          {/* lines */}
          {model.lines.map((l) => {
            const s = model.series.find((x) => x.key === l.series)!;
            return (
              <polyline key={l.series} points={l.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none"
                stroke={color(s.colorIndex)} strokeWidth="2.5" strokeDasharray={seriesDash[s.colorIndex % 6]} strokeLinejoin="round" />
            );
          })}

          {/* trend */}
          {model.trend ? (
            <line x1={model.trend.x1} y1={model.trend.y1} x2={model.trend.x2} y2={model.trend.y2} stroke="var(--highlight-border)" strokeWidth="2" strokeDasharray="8 5" />
          ) : null}

          {/* points */}
          {model.points.map((p) => {
            const s = model.series.find((x) => x.key === p.series)!;
            const isActive = active && key(active) === key(p);
            const isPinned = pinned.has(key(p));
            const r = isActive || isPinned ? 7 : model.kind === "scatter" ? 5.5 : 4;
            return <Marker key={key(p)} shape={MARKERS[s.colorIndex % 6]!} x={p.x} y={p.y} r={r} fill={color(s.colorIndex)} ring={!!(isActive || isPinned)} />;
          })}

          {/* active guide */}
          {active && model.kind !== "bar" ? (
            <line x1={active.x} x2={active.x} y1={model.plot.top} y2={model.plot.bottom} stroke="var(--muted)" strokeDasharray="2 3" pointerEvents="none" />
          ) : null}
        </svg>

        {tooltip && active ? (
          <div
            className="pointer-events-none absolute z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-lg tabular"
            style={{ left: Math.min(Math.max(8, active.x - 70), width - 160), top: Math.max(4, ("h" in active ? active.y : active.y) - 64) }}
            role="status"
          >
            {tooltip.map((t, i) => <div key={i} className={i === tooltip.length - 1 ? "font-semibold" : ""}>{t}</div>)}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-3 py-2 text-xs text-muted">
        {model.trend ? (
          <span className="tabular">Best-fit line: y ≈ {round(model.trend.fit.slope, 3)}x {model.trend.fit.intercept >= 0 ? "+" : "−"} {Math.abs(round(model.trend.fit.intercept, 2))} · r = {round(model.trend.fit.r, 3)}</span>
        ) : null}
        {viz.interactions.inspect ? <span>{compact ? "Tap" : "Hover or use ← →"} to inspect{viz.interactions.highlight ? "; click to highlight" : ""}.</span> : null}
        <button type="button" className="ml-auto text-primary underline" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
          {showTable ? "Hide" : "View"} data as table
        </button>
      </div>
      {showTable ? (
        <div className="overflow-x-auto border-t border-line px-3 py-2">
          <table className="text-sm tabular">
            <thead><tr>{dataset.columns.map((c) => <th key={c.key} className="pr-4 text-left font-semibold">{c.label}</th>)}</tr></thead>
            <tbody>{dataset.rows.map((r, i) => <tr key={i}>{dataset.columns.map((c) => <td key={c.key} className="pr-4">{formatCell(c, r[c.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function Marker({ shape, x, y, r, fill, ring }: { shape: (typeof MARKERS)[number]; x: number; y: number; r: number; fill: string; ring: boolean }) {
  const stroke = ring ? "var(--highlight-border)" : "var(--surface)";
  const sw = ring ? 3 : 1.5;
  if (shape === "square") return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
  if (shape === "diamond") return <polygon points={`${x},${y - r * 1.2} ${x + r * 1.2},${y} ${x},${y + r * 1.2} ${x - r * 1.2},${y}`} fill={fill} stroke={stroke} strokeWidth={sw} />;
  if (shape === "triangle") return <polygon points={`${x},${y - r * 1.2} ${x + r * 1.1},${y + r * 0.8} ${x - r * 1.1},${y + r * 0.8}`} fill={fill} stroke={stroke} strokeWidth={sw} />;
  return <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={sw} />;
}

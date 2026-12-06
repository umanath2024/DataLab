"use client";
import { useMemo, useState } from "react";
import type { Dataset, InteractionConfig } from "@satdl/types";
import {
  indexRows, sortRows, filterRows, formatCell, summarize, compareValues, round, type SortDirection,
} from "@satdl/question-engine";

export type InteractionKind = "sort" | "filter" | "highlight" | "inspect" | "compare" | "toggle" | "simulate" | "reset" | "evidence";

interface Props {
  dataset: Dataset;
  interactions: InteractionConfig;
  simulated?: boolean;
  /** columns whose values differ from the original (what-if) */
  changedColumns?: string[];
  onInteract?: (k: InteractionKind) => void;
  resetSignal?: number;
}

/**
 * InteractiveTable — sorting, filtering, row highlighting, cell inspection,
 * two-row comparison and per-column statistical summaries. Works on indexed
 * COPIES of rows; the dataset prop is never mutated.
 */
export function InteractiveTable({ dataset, interactions, simulated, changedColumns = [], onInteract, resetSignal }: Props) {
  const [sort, setSort] = useState<{ col: string; dir: SortDirection } | null>(null);
  const [filterText, setFilterText] = useState("");
  const [highlighted, setHighlighted] = useState<Set<number>>(new Set());
  const [inspect, setInspect] = useState<{ row: number; col: string } | null>(null);
  const [statsCol, setStatsCol] = useState<string | null>(null);
  const [lastReset, setLastReset] = useState(resetSignal);

  if (resetSignal !== lastReset) {
    setLastReset(resetSignal);
    setSort(null); setFilterText(""); setHighlighted(new Set()); setInspect(null); setStatsCol(null);
  }

  const textCol = dataset.columns.find((c) => c.type === "text");
  const numericCols = dataset.columns.filter((c) => c.type !== "text");

  const view = useMemo(() => {
    let rows = indexRows(dataset);
    if (interactions.filter && filterText && textCol) rows = filterRows(rows, [{ column: textCol.key, text: filterText }]);
    if (sort) rows = sortRows(rows, sort.col, sort.dir);
    return rows;
  }, [dataset, sort, filterText, interactions.filter, textCol]);

  const toggleSort = (col: string) => {
    if (!interactions.sort) return;
    onInteract?.("sort");
    setSort((s) => (!s || s.col !== col ? { col, dir: "asc" } : s.dir === "asc" ? { col, dir: "desc" } : null));
  };

  const toggleRow = (i: number) => {
    if (!interactions.highlight) return;
    onInteract?.("highlight");
    setHighlighted((h) => {
      const n = new Set(h);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  };

  const highlightedRows = [...highlighted].sort((a, b) => a - b);
  const compare = highlightedRows.length === 2 ? highlightedRows : null;
  const statsSummary = statsCol ? summarize(dataset.rows.map((r) => r[statsCol] as number)) : null;
  const statsColumn = dataset.columns.find((c) => c.key === statsCol);

  return (
    <div className={`overflow-hidden rounded-xl border ${simulated ? "border-sim" : "border-line"}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-alt px-3 py-2">
        <span className="text-sm font-semibold">{dataset.title}</span>
        {simulated ? <span className="chip border-sim bg-sim-bg text-sim">Simulated — not the original data</span> : null}
        <span className="ml-auto" />
        {interactions.filter && textCol ? (
          <input
            className="input max-w-44 min-h-9"
            placeholder={`Filter ${textCol.label.toLowerCase()}…`}
            aria-label={`Filter by ${textCol.label}`}
            value={filterText}
            onChange={(e) => { setFilterText(e.target.value); onInteract?.("filter"); }}
          />
        ) : null}
        {numericCols.length > 0 ? (
          <select
            className="input max-w-48 min-h-9"
            aria-label="Show column statistics"
            value={statsCol ?? ""}
            onChange={(e) => { setStatsCol(e.target.value || null); if (e.target.value) onInteract?.("inspect"); }}
          >
            <option value="">Column stats…</option>
            {numericCols.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm tabular">
          {dataset.caption ? <caption className="px-3 pt-2 text-left text-xs text-muted">{dataset.caption}</caption> : null}
          <thead>
            <tr>
              {interactions.highlight ? <th className="w-10 px-2 py-2" aria-label="Highlight" /> : null}
              {dataset.columns.map((c) => {
                const active = sort?.col === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}
                    className={`whitespace-nowrap px-3 py-2 font-semibold ${c.type === "text" ? "text-left" : "text-right"} ${changedColumns.includes(c.key) ? "text-sim" : ""}`}
                  >
                    {interactions.sort ? (
                      <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex min-h-9 items-center gap-1 rounded hover:text-primary">
                        {c.label}{c.unit && c.type !== "percent" ? <span className="font-normal text-muted"> ({c.unit})</span> : null}
                        <span aria-hidden className="text-xs text-muted">{active ? (sort!.dir === "asc" ? "▲" : "▼") : "↕"}</span>
                      </button>
                    ) : (
                      <>{c.label}{c.unit && c.type !== "percent" ? <span className="font-normal text-muted"> ({c.unit})</span> : null}</>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {view.map(({ index, row }) => {
              const hl = highlighted.has(index);
              return (
                <tr key={index} className={`border-t border-line ${hl ? "bg-hl" : "hover:bg-surface-alt/60"}`}>
                  {interactions.highlight ? (
                    <td className="px-2 text-center">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[var(--highlight-border)]"
                        checked={hl}
                        onChange={() => toggleRow(index)}
                        aria-label={`Highlight row ${textCol ? String(row[textCol.key]) : index + 1}`}
                      />
                    </td>
                  ) : null}
                  {dataset.columns.map((c) => {
                    const isInspected = inspect?.row === index && inspect.col === c.key;
                    const content = formatCell(c, row[c.key]);
                    return (
                      <td key={c.key} className={`px-3 py-2 ${c.type === "text" ? "text-left font-medium" : "text-right"} ${changedColumns.includes(c.key) ? "text-sim font-semibold" : ""}`}>
                        {interactions.inspect && c.type !== "text" ? (
                          <button
                            type="button"
                            className={`min-h-9 rounded px-1 ${isInspected ? "bg-primary text-on-primary" : "hover:bg-surface-alt"}`}
                            onClick={() => { setInspect(isInspected ? null : { row: index, col: c.key }); onInteract?.("inspect"); }}
                          >
                            {content}
                          </button>
                        ) : content}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {view.length === 0 ? (
              <tr><td colSpan={dataset.columns.length + 1} className="px-3 py-6 text-center text-muted">No rows match the filter.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {inspect ? <CellInspector dataset={dataset} row={inspect.row} col={inspect.col} onClose={() => setInspect(null)} /> : null}
      {statsSummary && statsColumn ? <StatisticalSummary label={statsColumn.label} s={statsSummary} /> : null}
      {compare ? <DataComparison dataset={dataset} a={compare[0]!} b={compare[1]!} labelCol={textCol?.key} /> : null}
      {interactions.highlight && highlighted.size === 1 ? (
        <p className="border-t border-line px-3 py-2 text-xs text-muted">Tip: highlight a second row to compare them.</p>
      ) : null}
    </div>
  );
}

function CellInspector({ dataset, row, col, onClose }: { dataset: Dataset; row: number; col: string; onClose: () => void }) {
  const c = dataset.columns.find((x) => x.key === col)!;
  const value = dataset.rows[row]![col];
  const values = dataset.rows.map((r) => r[col]).filter((v): v is number => typeof v === "number");
  const total = values.reduce((a, b) => a + b, 0);
  const rank = typeof value === "number" ? values.filter((v) => v > value).length + 1 : null;
  const label = dataset.columns.find((x) => x.type === "text");
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line bg-surface px-3 py-2 text-sm" role="status">
      <strong>{label ? String(dataset.rows[row]![label.key]) : `Row ${row + 1}`} · {c.label}: {formatCell(c, value)}</strong>
      {rank ? <span className="text-muted">Rank {rank} of {values.length} (largest = 1)</span> : null}
      {typeof value === "number" && total && c.type !== "percent" ? <span className="text-muted">{round((value / total) * 100, 1)}% of column total</span> : null}
      <button type="button" className="ml-auto text-xs text-primary underline" onClick={onClose}>Close</button>
    </div>
  );
}

export function StatisticalSummary({ label, s }: { label: string; s: ReturnType<typeof summarize> }) {
  const f = (v: number | null) => (v === null ? "—" : round(v, 3).toLocaleString("en-US"));
  const items: [string, string][] = [
    ["Count", String(s.count)], ["Sum", f(s.sum)], ["Mean", f(s.mean)], ["Median", f(s.median)],
    ["Min", f(s.min)], ["Max", f(s.max)], ["Range", f(s.range)], ["Std dev", f(s.stdDev)],
  ];
  return (
    <div className="border-t border-line bg-surface px-3 py-2">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Summary · {label}</div>
      <dl className="grid grid-cols-4 gap-x-4 gap-y-1 text-sm tabular sm:grid-cols-8">
        {items.map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
        ))}
      </dl>
    </div>
  );
}

export function DataComparison({ dataset, a, b, labelCol }: { dataset: Dataset; a: number; b: number; labelCol?: string }) {
  const ra = dataset.rows[a]!, rb = dataset.rows[b]!;
  const name = (r: typeof ra, i: number) => (labelCol ? String(r[labelCol]) : `Row ${i + 1}`);
  const cols = dataset.columns.filter((c) => c.type !== "text" && typeof ra[c.key] === "number" && typeof rb[c.key] === "number");
  return (
    <div className="border-t border-line bg-surface px-3 py-2 text-sm">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Compare {name(ra, a)} vs {name(rb, b)}</div>
      <div className="overflow-x-auto">
        <table className="text-sm tabular">
          <thead><tr className="text-xs text-muted"><th className="pr-4 text-left font-medium">Column</th><th className="pr-4 text-right font-medium">Difference</th><th className="pr-4 text-right font-medium">Ratio</th><th className="text-right font-medium">% difference</th></tr></thead>
          <tbody>
            {cols.map((c) => {
              const cmp = compareValues(ra[c.key] as number, rb[c.key] as number);
              return (
                <tr key={c.key}>
                  <td className="pr-4">{c.label}</td>
                  <td className="pr-4 text-right">{round(cmp.difference, 3)}</td>
                  <td className="pr-4 text-right">{cmp.ratio === null ? "—" : round(cmp.ratio, 3)}</td>
                  <td className="text-right">{cmp.percentDifference === null ? "—" : `${round(cmp.percentDifference, 2)}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-muted">Difference and ratio are {name(ra, a)} relative to {name(rb, b)}.</p>
    </div>
  );
}

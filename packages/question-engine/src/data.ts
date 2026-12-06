import type { Dataset, DatasetColumn, DatasetRow, CellValue, WhatIfConfig } from "@satdl/types";

/**
 * Table operations. ORIGINAL QUESTION DATA IS IMMUTABLE: every function returns
 * a new array/object, and simulated datasets carry `simulated: true` so the UI
 * can label them clearly.
 */

export type SortDirection = "asc" | "desc";

export interface IndexedRow {
  /** index of the row in the ORIGINAL dataset — stable across sort/filter */
  index: number;
  row: DatasetRow;
}

export function indexRows(ds: Dataset): IndexedRow[] {
  return ds.rows.map((row, index) => ({ index, row }));
}

function compareCells(a: CellValue | undefined, b: CellValue | undefined): number {
  const an = a === null || a === undefined, bn = b === null || b === undefined;
  if (an && bn) return 0;
  if (an) return 1; // nulls always last
  if (bn) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

export function sortRows(rows: readonly IndexedRow[], column: string, dir: SortDirection): IndexedRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((x, y) => {
    const xv = x.row[column], yv = y.row[column];
    // keep nulls at the bottom regardless of direction
    if (xv === null || xv === undefined || yv === null || yv === undefined) return compareCells(xv, yv);
    return sign * compareCells(xv, yv) || x.index - y.index;
  });
}

export interface RowFilter {
  column: string;
  /** substring match for text columns */
  text?: string;
  min?: number;
  max?: number;
}

export function filterRows(rows: readonly IndexedRow[], filters: readonly RowFilter[]): IndexedRow[] {
  return rows.filter(({ row }) =>
    filters.every((f) => {
      const v = row[f.column];
      if (f.text !== undefined && f.text !== "") {
        if (!String(v ?? "").toLowerCase().includes(f.text.toLowerCase())) return false;
      }
      if (f.min !== undefined && !(typeof v === "number" && v >= f.min)) return false;
      if (f.max !== undefined && !(typeof v === "number" && v <= f.max)) return false;
      return true;
    }),
  );
}

export function columnValues(ds: Dataset, column: string): number[] {
  return ds.rows.map((r) => r[column]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
}

export interface SimulatedDataset extends Dataset {
  simulated: true;
  simulation: { column: string; mode: WhatIfConfig["mode"]; value: number };
}

/** Apply a what-if slider value to a COPY of the dataset. */
export function applyWhatIf(ds: Dataset, w: WhatIfConfig, value: number): SimulatedDataset {
  const clamped = Math.min(w.max, Math.max(w.min, value));
  return {
    ...ds,
    title: `${ds.title} (simulated)`,
    rows: ds.rows.map((r) => {
      const v = r[w.column];
      if (typeof v !== "number") return { ...r };
      const next = w.mode === "scale" ? v * clamped : v + clamped;
      return { ...r, [w.column]: Math.round(next * 1000) / 1000 };
    }),
    simulated: true,
    simulation: { column: w.column, mode: w.mode, value: clamped },
  };
}

export function isIdentityWhatIf(w: WhatIfConfig, value: number): boolean {
  return w.mode === "scale" ? value === 1 : value === 0;
}

export function formatCell(col: DatasetColumn | undefined, v: CellValue | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v !== "number") return String(v);
  const n = Number.isInteger(v) ? v.toLocaleString("en-US") : v.toLocaleString("en-US", { maximumFractionDigits: 3 });
  if (col?.type === "percent") return `${n}%`;
  if (col?.unit === "$") return v < 0 ? `-$${n.slice(1)}` : `$${n}`;
  return n;
}

/** Compare two rows on a numeric column: difference, ratio, percent difference. */
export function compareValues(a: number, b: number) {
  return {
    difference: a - b,
    ratio: b === 0 ? null : a / b,
    percentDifference: b === 0 ? null : ((a - b) / Math.abs(b)) * 100,
  };
}

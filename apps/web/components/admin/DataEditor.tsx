"use client";
import { useState } from "react";
import type { CellValue, ColumnType, Dataset } from "@satdl/types";
import { toNumber } from "@satdl/question-engine";

/**
 * Structured table editor: columns (key, label, type, unit) and rows of
 * typed cells. Paste CSV/TSV to replace the table in one step.
 */
export function DataEditor({ ds, onChange, onRemove }: { ds: Dataset; onChange: (d: Dataset) => void; onRemove: () => void }) {
  const [paste, setPaste] = useState<string | null>(null);
  const set = (patch: Partial<Dataset>) => onChange({ ...ds, ...patch });

  const setCell = (ri: number, key: string, raw: string, type: ColumnType) => {
    const v: CellValue = type === "text" ? raw : raw.trim() === "" ? null : (toNumber(raw) ?? (raw as unknown as number));
    set({ rows: ds.rows.map((r, i) => (i === ri ? { ...r, [key]: v } : r)) });
  };

  const addColumn = () => {
    let n = ds.columns.length + 1, key = `col${n}`;
    while (ds.columns.some((c) => c.key === key)) key = `col${++n}`;
    set({ columns: [...ds.columns, { key, label: `Column ${n}`, type: "number", unit: null }], rows: ds.rows.map((r) => ({ ...r, [key]: null })) });
  };
  const removeColumn = (key: string) =>
    set({ columns: ds.columns.filter((c) => c.key !== key), rows: ds.rows.map(({ [key]: _drop, ...rest }) => rest) });
  const renameKey = (old: string, key: string) => {
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(key) || ds.columns.some((c) => c.key === key)) return;
    set({
      columns: ds.columns.map((c) => (c.key === old ? { ...c, key } : c)),
      rows: ds.rows.map(({ [old]: v, ...rest }) => ({ ...rest, [key]: v ?? null })),
    });
  };
  const setType = (key: string, type: ColumnType) =>
    set({
      columns: ds.columns.map((c) => (c.key === key ? { ...c, type } : c)),
      rows: ds.rows.map((r) => ({ ...r, [key]: type === "text" ? (r[key] === null ? "" : String(r[key])) : typeof r[key] === "number" ? r[key] : toNumber(String(r[key] ?? "")) })),
    });

  const applyPaste = () => {
    const lines = (paste ?? "").trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return;
    const split = (l: string) => (l.includes("\t") ? l.split("\t") : l.split(",")).map((c) => c.trim());
    const headers = split(lines[0]!);
    const body = lines.slice(1).map(split);
    const columns = headers.map((h, i) => {
      const values = body.map((r) => r[i] ?? "");
      const numeric = values.every((v) => v === "" || toNumber(v) !== null);
      const key = (h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `col${i + 1}`).replace(/^(\d)/, "c$1");
      return { key: key.slice(0, 40), label: h || `Column ${i + 1}`, type: (numeric ? (values.some((v) => v.endsWith("%")) ? "percent" : "number") : "text") as ColumnType, unit: null };
    });
    const rows = body.map((r) => Object.fromEntries(columns.map((c, i) => [c.key, c.type === "text" ? (r[i] ?? "") : toNumber(r[i] ?? "")])));
    onChange({ ...ds, columns, rows });
    setPaste(null);
  };

  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <div className="grid gap-2 sm:grid-cols-[140px_1fr_1fr_auto]">
        <div><label className="label">Dataset key</label><input className="input font-mono" value={ds.key} onChange={(e) => set({ key: e.target.value.replace(/[^a-zA-Z0-9_]/g, "") })} /></div>
        <div><label className="label">Title</label><input className="input" value={ds.title} onChange={(e) => set({ title: e.target.value })} /></div>
        <div><label className="label">Caption (optional)</label><input className="input" value={ds.caption ?? ""} onChange={(e) => set({ caption: e.target.value })} /></div>
        <div className="flex items-end"><button type="button" className="btn-ghost text-bad" onClick={onRemove}>Remove</button></div>
      </div>

      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              {ds.columns.map((c) => (
                <th key={c.key} className="min-w-40 border border-line bg-surface-alt p-1.5 align-top">
                  <input className="input min-h-8 font-semibold" value={c.label} aria-label="Column label" onChange={(e) => set({ columns: ds.columns.map((x) => (x.key === c.key ? { ...x, label: e.target.value } : x)) })} />
                  <div className="mt-1 flex gap-1">
                    <input className="input min-h-8 w-20 font-mono text-xs" defaultValue={c.key} aria-label="Column key" onBlur={(e) => renameKey(c.key, e.target.value)} />
                    <select className="input min-h-8 w-24 text-xs" value={c.type} aria-label="Column type" onChange={(e) => setType(c.key, e.target.value as ColumnType)}>
                      <option value="text">text</option><option value="number">number</option><option value="percent">percent</option>
                    </select>
                    <input className="input min-h-8 w-14 text-xs" placeholder="unit" value={c.unit ?? ""} aria-label="Unit" onChange={(e) => set({ columns: ds.columns.map((x) => (x.key === c.key ? { ...x, unit: e.target.value || null } : x)) })} />
                    <button type="button" className="px-1 text-bad" aria-label={`Remove column ${c.label}`} onClick={() => removeColumn(c.key)}>×</button>
                  </div>
                </th>
              ))}
              <th className="border border-dashed border-line p-1.5"><button type="button" className="btn-ghost min-h-8 text-xs" onClick={addColumn}>+ Column</button></th>
            </tr>
          </thead>
          <tbody>
            {ds.rows.map((r, ri) => (
              <tr key={ri}>
                {ds.columns.map((c) => (
                  <td key={c.key} className="border border-line p-1">
                    <input
                      className={`input min-h-8 ${c.type !== "text" ? "text-right tabular" : ""} ${c.type !== "text" && r[c.key] !== null && typeof r[c.key] !== "number" ? "border-bad" : ""}`}
                      inputMode={c.type === "text" ? "text" : "decimal"}
                      value={r[c.key] === null || r[c.key] === undefined ? "" : String(r[c.key])}
                      aria-label={`Row ${ri + 1} ${c.label}`}
                      onChange={(e) => setCell(ri, c.key, e.target.value, c.type)}
                    />
                  </td>
                ))}
                <td className="p-1"><button type="button" className="px-2 text-bad" aria-label={`Remove row ${ri + 1}`} onClick={() => set({ rows: ds.rows.filter((_, i) => i !== ri) })}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => set({ rows: [...ds.rows, Object.fromEntries(ds.columns.map((c) => [c.key, c.type === "text" ? "" : null]))] })}>+ Row</button>
        <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => setPaste(paste === null ? "" : null)}>Paste CSV / spreadsheet…</button>
      </div>
      {paste !== null ? (
        <div className="space-y-2">
          <textarea className="input min-h-28 py-2 font-mono text-xs" placeholder={"Plant,Height (cm)\nFern,30\nCedar,120"} value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="Paste table" />
          <button type="button" className="btn-primary min-h-9 text-xs" onClick={applyPaste}>Replace table with pasted data</button>
        </div>
      ) : null}
    </div>
  );
}

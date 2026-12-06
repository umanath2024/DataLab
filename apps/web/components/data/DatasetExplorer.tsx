"use client";
import { useMemo, useState } from "react";
import type { Dataset, Visualization } from "@satdl/types";
import { applyWhatIf, isIdentityWhatIf } from "@satdl/question-engine";
import { InteractiveTable, type InteractionKind } from "./InteractiveTable";
import { InteractiveChart } from "./InteractiveChart";

/**
 * Renders one visualization with its tools. A what-if slider (QuantitySlider)
 * produces a SIMULATED copy of the dataset; the original is never changed and
 * the simulated view is clearly labelled in purple.
 */
export function DatasetExplorer({ viz, dataset, onInteract, compact }: {
  viz: Visualization; dataset: Dataset; onInteract?: (k: InteractionKind) => void; compact?: boolean;
}) {
  const w = viz.interactions.whatIf ?? null;
  const identity = w ? (w.mode === "scale" ? 1 : 0) : 0;
  const [value, setValue] = useState(identity);
  const [reset, setReset] = useState(0);

  const simulated = w && !isIdentityWhatIf(w, value);
  const shown = useMemo(() => (w && simulated ? applyWhatIf(dataset, w, value) : dataset), [dataset, w, value, simulated]);

  return (
    <section className="space-y-2" aria-label={viz.title ?? dataset.title}>
      {viz.kind === "table" ? (
        <InteractiveTable dataset={shown} interactions={viz.interactions} simulated={!!simulated}
          changedColumns={simulated && w ? [w.column] : []} onInteract={onInteract} resetSignal={reset} />
      ) : (
        <InteractiveChart viz={viz} dataset={shown} simulated={!!simulated} onInteract={onInteract} resetSignal={reset} height={compact ? 260 : 320} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {w ? (
          <QuantitySlider
            label={w.label} min={w.min} max={w.max} step={w.step} value={value} identity={identity} mode={w.mode}
            onChange={(v) => { setValue(v); onInteract?.("simulate"); }}
          />
        ) : null}
        <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => { setValue(identity); setReset((r) => r + 1); onInteract?.("reset"); }}>
          ↺ Reset view
        </button>
      </div>
    </section>
  );
}

export function QuantitySlider({ label, min, max, step, value, identity, mode, onChange }: {
  label: string; min: number; max: number; step: number; value: number; identity: number; mode: "scale" | "offset";
  onChange: (v: number) => void;
}) {
  const id = `qs-${label.replace(/\W+/g, "-")}`;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  const shown = value.toFixed(decimals);
  const pct = mode === "scale" ? ` (${value >= 1 ? "+" : "−"}${Math.abs(Math.round((value - 1) * 1000) / 10)}%)` : "";
  return (
    <div className={`flex flex-1 flex-wrap items-center gap-3 rounded-xl border px-3 py-2 ${value !== identity ? "border-sim bg-sim-bg" : "border-line bg-surface"}`}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 min-w-40 flex-1 accent-[var(--simulated)]" aria-valuetext={`${mode === "scale" ? "×" : "+"}${shown}${pct}`} />
      <input type="number" min={min} max={max} step={step} value={shown} onChange={(e) => onChange(Number(e.target.value))}
        className="input w-24 min-h-9 tabular" aria-label={`${label} value`} />
      <span className="text-xs text-muted tabular">{mode === "scale" ? "×" : "+"}{shown}{pct}</span>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { levelName } from "@satdl/question-engine";

const DIAG_KEY = "satdl-diagnostic"; // written by the adaptive page when a placement check finishes

function usePlacement() {
  const [state, setState] = useState<{ ready: boolean; diag: { level: number; at: number } | null }>({ ready: false, diag: null });
  useEffect(() => {
    let diag = null;
    try {
      const d = JSON.parse(localStorage.getItem(DIAG_KEY) ?? "null");
      if (d && typeof d.level === "number") diag = d;
    } catch { /* ignore */ }
    setState({ ready: true, diag });
  }, []);
  return state;
}

/** One-line placement status, shown once the student has placed. */
export function PlacementStatus() {
  const state = usePlacement();
  if (!state.ready || !state.diag) return null;
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3 p-4" aria-label="Placement check">
      <p className="text-sm">
        <span className="font-semibold">Placement: {levelName(state.diag.level)}</span>
        <span className="text-muted"> · checked {new Date(state.diag.at).toLocaleDateString()}</span>
      </p>
      <Link href="/adaptive?placement=1" className="text-sm font-semibold text-primary underline">Retake the check</Link>
    </section>
  );
}

/** "Start here" card: the first thing on the dashboard until the student has taken the placement check. */
export function PlacementStartCard() {
  const state = usePlacement();
  if (!state.ready || state.diag) return null;
  return (
    <section className="card anim-rise border-2 border-cyan p-5" aria-labelledby="placement-h">
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-ink">Start here</p>
      <h2 id="placement-h" className="mt-1 text-xl font-extrabold">Take your placement check</h2>
      <p className="mt-1 text-sm text-muted">6 mixed questions, about 5 minutes. It sets your starting level so practice begins at the right difficulty. There's no score to worry about.</p>
      <Link href="/adaptive?placement=1" className="btn-primary mt-4 inline-flex">Start the placement check →</Link>
    </section>
  );
}

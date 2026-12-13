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
    <section className="flex flex-col gap-4 rounded-3xl bg-yellow-tint p-5 ring-2 ring-yellow sm:flex-row sm:items-center sm:justify-between sm:p-6" aria-labelledby="placement-h">
      <div className="max-w-2xl">
        <h2 id="placement-h" className="text-xl font-extrabold text-ink">Start here: take your placement check</h2>
        <p className="mt-1 text-sm text-ink/80">Six mixed questions, about five minutes. It sets your starting level so practice begins at the right difficulty. Nothing here counts as a score.</p>
      </div>
      <Link href="/adaptive?placement=1" className="btn shrink-0 bg-[#221C63] text-white hover:brightness-125">Start the placement check</Link>
    </section>
  );
}

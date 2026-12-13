"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { LearningPlan, Recommendation } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";

const REASON_TEXT: Record<Recommendation["reason"], string> = {
  next_in_path: "Next step on your learning path",
  strengthen: "A good place to build confidence",
  challenge: "A step up from your strongest area",
};

export function LearningPathCard({ plan }: { plan: LearningPlan | null }) {
  const [showAll, setShowAll] = useState(false);
  const all = plan?.path ?? [];
  const categories = showAll ? all : all.slice(0, 4);
  return (
    <section className="card p-5" aria-labelledby="path-h">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="path-h" className="font-bold">Your learning path</h2>
        <Link href="/diagnostic" className="text-xs font-semibold text-primary underline">Discover your data skills</Link>
      </div>
      <p className="mb-3 text-sm text-muted">Ordered from where you have the most room to grow. Labels stay preliminary until we have enough answers in an area.</p>
      {categories.length ? (
        <ol className="space-y-3">
          {categories.map((c) => (
            <li key={c.slug} className="rounded-xl border border-line p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{c.name}</span>
                <span className="chip">{c.status}</span>
              </div>
              {c.nextQuestions.length ? (
                <ul className="mt-2 space-y-1 text-sm">
                  {c.nextQuestions.map((q) => (
                    <li key={q.slug}><Link href={`/q/${q.slug}`} className="font-medium text-ink underline-offset-2 hover:text-primary hover:underline">{q.title}</Link> <span className="text-xs text-muted">· {q.skillName}</span></li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-xs text-muted">Practice questions for this area are on the way.</p>}
            </li>
          ))}
        </ol>
      ) : <p className="text-sm text-muted">Your path appears after your first few questions.</p>}
      {all.length > 4 ? (
        <button type="button" className="btn-ghost mt-3 w-full" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show the first four areas" : `Show all ${all.length} areas`}
        </button>
      ) : null}
    </section>
  );
}

export function RecommendedCard({ items }: { items: Recommendation[] }) {
  const api = useMemo(() => browserApi(), []);
  const [list, setList] = useState(items);
  const [note, setNote] = useState<string | null>(null);
  async function dismiss(id: string) {
    setList((l) => l.filter((r) => r.id !== id));
    try { await api.dismissRecommendation(id); } catch { setNote("Could not update that suggestion. It will reappear next time."); }
  }
  return (
    <section className="card p-5" aria-labelledby="rec-h">
      <h2 id="rec-h" className="mb-3 font-bold">Recommended for you</h2>
      {list.length ? (
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
              <div className="min-w-0 flex-1">
                <Link href={`/q/${r.slug}`} className="font-semibold text-primary hover:underline">{r.title}</Link>
                <p className="text-xs text-muted">{REASON_TEXT[r.reason]} · {r.skillName}</p>
              </div>
              <button className="btn-ghost min-h-9 px-2 text-xs" onClick={() => dismiss(r.id)} aria-label={`Hide suggestion: ${r.title}`}>Not now</button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No suggestions right now. Answer a few questions and we will add some.</p>}
      {note ? <p role="status" className="mt-2 text-xs text-muted">{note}</p> : null}
    </section>
  );
}

export function StrengthsCard({ plan }: { plan: LearningPlan | null }) {
  const strengths = plan?.strengths ?? [];
  const opportunities = plan?.opportunities ?? [];
  const challenge = plan?.challenge ?? [];
  return (
    <section className="card p-5" aria-labelledby="str-h">
      <h2 id="str-h" className="mb-3 font-bold">Strengths and opportunities</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Strengths</h3>
          <ul className="mt-2 space-y-1 text-sm">{strengths.length ? strengths.map((c) => <li key={c.slug}>{c.name}</li>) : <li className="text-muted">Shown once you have some answers.</li>}</ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Opportunities</h3>
          <ul className="mt-2 space-y-1 text-sm">{opportunities.length ? opportunities.map((c) => <li key={c.slug}>{c.name}</li>) : <li className="text-muted">Shown once you have some answers.</li>}</ul>
        </div>
      </div>
      {challenge.length ? (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">Challenge yourself</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {challenge.map((q) => <li key={q.slug}><Link href={`/q/${q.slug}`} className="font-medium text-ink underline-offset-2 hover:text-primary hover:underline">{q.title}</Link> <span className="text-xs text-muted">· {q.skillName}</span></li>)}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

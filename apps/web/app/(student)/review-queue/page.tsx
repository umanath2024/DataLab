"use client";
import Link from "next/link";
import { useState } from "react";
import { DIFFICULTY_LABELS } from "@satdl/shared";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";
import { QuestionPlayer } from "@/components/question/QuestionPlayer";
import { Icon } from "@/components/gamify/Icon";
import { ProgressToastView, useProgressToast } from "@/components/gamify/useProgressToast";

/** Spaced repetition: missed questions come back after 4 hours; solved ones resurface after 3, 7, then 21 days. */
export default function ReviewQueuePage() {
  const api = browserApi();
  const queue = useAsync(() => api.getReviewQueue(), []);
  const [idx, setIdx] = useState<number | null>(null);
  const [fixed, setFixed] = useState(0);
  const progress = useProgressToast();
  const cur = queue.data && idx !== null ? queue.data.items[idx] : null;
  const q = useAsync(() => (cur ? api.getQuestion(cur.slug) : Promise.resolve(null)), [cur?.slug]);

  if (queue.loading) return <Loading label="Building your review queue…" />;
  if (queue.error || !queue.data) return <ErrorState message={queue.error ?? "Could not load the review queue."} onRetry={queue.reload} />;
  const data = queue.data;

  if (idx !== null && idx >= data.items.length) {
    return (
      <div className="mx-auto max-w-xl card anim-rise space-y-3 p-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-lime text-brand-ink"><Icon name="check" /></span>
        <h1 className="text-2xl font-extrabold">Review complete</h1>
        <p className="text-muted">You got {fixed} of {data.items.length} right this time. Anything you missed comes back in about four hours.</p>
        <div className="flex justify-center gap-2"><button className="btn-primary" onClick={() => { setIdx(null); setFixed(0); queue.reload(); }}>Back to queue</button><Link href="/dashboard" className="btn-ghost">Dashboard</Link></div>
      </div>
    );
  }

  if (cur) {
    if (q.loading || !q.data) return q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : <Loading label="Loading question…" />;
    const last = idx! + 1 >= data.items.length;
    return (
      <div className="space-y-4">
        <div className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
          <span className="font-semibold">Review {idx! + 1} of {data.items.length} · {cur.topicName}</span>
          <span className={`chip ${cur.reason === "missed" ? "border-pink bg-pink-tint text-pink-ink" : "border-cyan bg-cyan-tint text-cyan-ink"}`}>{cur.reason === "missed" ? "Missed last time" : "Refresher"}</span>
          <button className="btn-ghost min-h-9 text-xs" onClick={() => { setIdx(null); queue.reload(); }}>Stop</button>
        </div>
        <QuestionPlayer
          question={q.data}
          onSubmit={async (a) => { const r = await api.submitAnswer({ questionId: q.data!.id, ...a }); if (r.isCorrect) setFixed((n) => n + 1); void progress.settle(); return r; }}
          nextLabel={last ? "Finish review →" : "Next review →"}
          onNext={() => { setIdx(idx! + 1); window.scrollTo({ top: 0 }); }}
        />
        <ProgressToastView toast={progress.toast} onClose={progress.dismiss} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-cyan-ink">Review queue</p>
        <h1 className="text-3xl font-extrabold tracking-tight">{data.dueCount ? `${data.dueCount} ${data.dueCount === 1 ? "question is" : "questions are"} ready to review` : "You are all caught up"}</h1>
        <p className="mt-1 text-muted">Questions return on a schedule: missed ones after 4 hours, solved ones after 3, 7 and then 21 days. Reviewing at the right moment is what makes answers stick.</p>
      </header>
      {data.items.length ? (
        <>
          <button className="btn-primary" onClick={() => setIdx(0)}>Start review ({data.items.length})</button>
          <ul className="card divide-y divide-line">
            {data.items.map((i) => (
              <li key={i.slug} className="flex items-center gap-3 p-3 text-sm">
                <span className={`chip shrink-0 ${i.reason === "missed" ? "border-pink bg-pink-tint text-pink-ink" : "border-cyan bg-cyan-tint text-cyan-ink"}`}>{i.reason === "missed" ? "Missed" : "Refresher"}</span>
                <span className="flex-1 font-medium">{i.title}</span>
                <span className="hidden text-muted sm:inline">{i.topicName} · {DIFFICULTY_LABELS[i.difficulty]}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="card p-6 text-center text-muted">
          <p>Nothing is due right now.{data.nextDueAt ? ` Your next review is ready ${new Date(data.nextDueAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}.` : ""}</p>
          <Link href="/adaptive" className="btn-primary mt-4">Try adaptive practice</Link>
        </div>
      )}
      <p className="text-sm"><Link href="/review" className="text-primary underline">See every question you have answered →</Link></p>
    </div>
  );
}

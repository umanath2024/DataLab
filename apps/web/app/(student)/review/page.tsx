"use client";
import Link from "next/link";
import { useState } from "react";
import type { AnswerResult } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState, Empty } from "@/components/ui/States";
import { ExplanationPanel } from "@/components/question/QuestionPlayer";

/** Review previously attempted questions with their explanations and attempt history. */
export default function ReviewPage() {
  const api = browserApi();
  const qs = useAsync(() => api.listQuestions(null), []);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "wrong">("all");

  if (qs.loading) return <Loading />;
  if (qs.error) return <ErrorState message={qs.error} onRetry={qs.reload} />;
  const attempted = qs.data!.filter((q) => q.attempted && (filter === "all" || q.lastCorrect === false));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Review</h1>
          <p className="text-sm text-muted">Every question you&apos;ve answered, with the full explanation.</p>
        </div>
        <div className="flex gap-2">
          <button className={`chip min-h-9 ${filter === "all" ? "border-primary text-primary" : ""}`} onClick={() => setFilter("all")}>All</button>
          <button className={`chip min-h-9 ${filter === "wrong" ? "border-primary text-primary" : ""}`} onClick={() => setFilter("wrong")}>Missed last time</button>
        </div>
      </div>
      {attempted.length === 0 ? (
        <Empty title="Nothing to review yet."><Link href="/learn" className="text-primary underline">Answer a question</Link> and it will appear here.</Empty>
      ) : (
        <ul className="space-y-3">
          {attempted.map((q) => (
            <li key={q.id} className="card">
              <button className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>
                <span className={`grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${q.lastCorrect ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>{q.lastCorrect ? "✓" : "✗"}</span>
                <span className="flex-1 font-semibold">{q.title}</span>
                <span className="chip">{q.topicName}</span>
              </button>
              {open === q.id ? <ReviewDetail questionId={q.id} slug={q.slug} /> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewDetail({ questionId, slug }: { questionId: string; slug: string }) {
  const api = browserApi();
  const r = useAsync(async () => {
    const [review, question] = await Promise.all([api.getReview(questionId), api.getQuestion(slug)]);
    return { review, question };
  }, [questionId, slug]);
  if (r.loading) return <div className="px-4 pb-4"><Loading /></div>;
  if (r.error || !r.data?.review) return <div className="px-4 pb-4"><ErrorState message={r.error ?? "No attempts found."} /></div>;
  const { review, question } = r.data;
  return (
    <div className="space-y-3 border-t border-line p-4">
      <p className="text-sm">{question.questionText}</p>
      <ExplanationPanel result={review.result as AnswerResult} question={question} />
      <div>
        <h3 className="label">Your attempts</h3>
        <ul className="flex flex-wrap gap-2 text-xs">
          {review.attempts.map((a, i) => (
            <li key={i} className={`chip ${a.isCorrect ? "text-ok" : "text-bad"}`}>{a.response ?? "—"} · {new Date(a.createdAt).toLocaleString()}</li>
          ))}
        </ul>
      </div>
      <Link href={`/q/${slug}`} className="btn-ghost">Try it again</Link>
    </div>
  );
}

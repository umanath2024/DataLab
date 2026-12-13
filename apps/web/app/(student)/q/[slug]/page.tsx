"use client";
import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";
import { QuestionPlayer } from "@/components/question/QuestionPlayer";
import { ProgressToastView, useProgressToast } from "@/components/gamify/useProgressToast";

export default function QuestionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const api = browserApi();
  const q = useAsync(() => api.getQuestion(slug), [slug]);
  const list = useAsync(() => api.listQuestions(null), []);
  const [bookmarked, setBookmarked] = useState<boolean | null>(null);
  const progress = useProgressToast();

  if (q.loading) return <Loading label="Loading question…" />;
  if (q.error || !q.data) {
    return (
      <div className="space-y-3">
        <ErrorState message={q.error ?? "Question not found."} onRetry={q.reload} />
        <Link href="/learn" className="btn-ghost">← Back to questions</Link>
      </div>
    );
  }
  const question = q.data;
  const isBm = bookmarked ?? question.bookmarked;
  const siblings = (list.data ?? []).filter((x) => !x.locked);
  const idx = siblings.findIndex((x) => x.slug === slug);
  const next = idx >= 0 ? siblings.slice(idx + 1).find((x) => x.topicSlug === question.topicSlug) ?? siblings[idx + 1] : undefined;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href={`/learn?topic=${question.topicSlug}`} className="text-sm text-primary underline">← {question.topicName}</Link>
        <button
          className={`btn-ghost min-h-9 text-sm ${isBm ? "border-hl-border text-hl-border" : ""}`}
          aria-pressed={isBm}
          onClick={async () => setBookmarked(await api.toggleBookmark(question.id))}
        >
          {isBm ? "★ Bookmarked" : "☆ Bookmark"}
        </button>
      </div>
      <QuestionPlayer
        question={question}
        headerExtra={question.lastAttempt ? (
          <span className={`chip ${question.lastAttempt.isCorrect ? "border-ok text-ok" : "border-bad text-bad"}`}>
            Last attempt: {question.lastAttempt.isCorrect ? "correct" : "incorrect"}
          </span>
        ) : null}
        onSubmit={async (a) => { const r = await api.submitAnswer({ questionId: question.id, ...a }); void progress.settle(); return r; }}
        onNext={next ? () => router.push(`/q/${next.slug}`) : undefined}
      />
      <ProgressToastView toast={progress.toast} onClose={progress.dismiss} />
    </div>
  );
}

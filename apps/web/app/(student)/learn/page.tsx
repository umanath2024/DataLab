"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@satdl/shared";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState, Empty } from "@/components/ui/States";

function Learn() {
  const params = useSearchParams();
  const router = useRouter();
  const topic = params.get("topic");
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [status, setStatus] = useState<"all" | "new" | "wrong" | "bookmarked">("all");
  const topics = useAsync(() => browserApi().listTopics(), []);
  const qs = useAsync(() => browserApi().listQuestions(null), []);

  const list = useMemo(() => (qs.data ?? []).filter((q) =>
    (!topic || q.topicSlug === topic) && (!difficulty || q.difficulty === difficulty) &&
    (status === "all" || (status === "new" && !q.attempted) || (status === "wrong" && q.lastCorrect === false) || (status === "bookmarked" && q.bookmarked))),
  [qs.data, topic, difficulty, status]);

  if (topics.loading || qs.loading) return <Loading label="Loading questions…" />;
  if (topics.error || qs.error) return <ErrorState message={topics.error ?? qs.error!} onRetry={() => { topics.reload(); qs.reload(); }} />;
  const counts = (slug: string) => {
    const all = qs.data!.filter((q) => q.topicSlug === slug);
    return { total: all.length, done: all.filter((q) => q.attempted).length };
  };
  const current = topics.data!.find((t) => t.slug === topic);

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside aria-label="Topics">
        <h1 className="mb-3 text-2xl font-extrabold">Learn</h1>
        <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
          <TopicLink active={!topic} onClick={() => router.push("/learn")} label="All topics" meta={`${qs.data!.length}`} />
          {topics.data!.map((t) => {
            const c = counts(t.slug);
            return <TopicLink key={t.slug} active={topic === t.slug} onClick={() => router.push(`/learn?topic=${t.slug}`)} label={t.name} meta={`${c.done}/${c.total}`} />;
          })}
        </nav>
      </aside>

      <section aria-labelledby="list-h">
        <div className="mb-4">
          <h2 id="list-h" className="text-xl font-bold">{current?.name ?? "All questions"}</h2>
          {current ? <p className="text-sm text-muted">{current.description}</p> : null}
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <select className="input max-w-40 min-h-9" aria-label="Difficulty" value={difficulty ?? ""} onChange={(e) => setDifficulty(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Any difficulty</option>
            {[1, 2, 3].map((d) => <option key={d} value={d}>{DIFFICULTY_LABELS[d as 1]}</option>)}
          </select>
          {(["all", "new", "wrong", "bookmarked"] as const).map((s) => (
            <button key={s} className={`chip min-h-9 ${status === s ? "border-primary text-primary" : ""}`} aria-pressed={status === s} onClick={() => setStatus(s)}>
              {{ all: "All", new: "Not attempted", wrong: "Missed last time", bookmarked: "Bookmarked" }[s]}
            </button>
          ))}
        </div>
        {list.length === 0 ? <Empty title="No questions match these filters." /> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((q) => (
              <li key={q.id}>
                <Link href={q.locked ? "#" : `/q/${q.slug}`} aria-disabled={q.locked}
                  className={`card flex h-full flex-col gap-2 p-4 transition ${q.locked ? "opacity-60" : "hover:border-primary hover:shadow-md"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{q.title}</span>
                    <StatusBadge attempted={q.attempted} correct={q.lastCorrect} locked={q.locked} />
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1.5">
                    <span className="chip">{q.topicName}</span>
                    <span className="chip">{QUESTION_TYPE_LABELS[q.questionType]}</span>
                    <span className="chip">{DIFFICULTY_LABELS[q.difficulty]}</span>
                    {q.bookmarked ? <span className="chip text-hl-border">★</span> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function TopicLink({ active, onClick, label, meta }: { active: boolean; onClick: () => void; label: string; meta: string }) {
  return (
    <button onClick={onClick} aria-current={active ? "true" : undefined}
      className={`flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-xl px-3 text-left text-sm font-medium ${active ? "bg-primary text-on-primary" : "bg-surface hover:bg-surface-alt border border-line"}`}>
      <span>{label}</span><span className={`text-xs tabular ${active ? "" : "text-muted"}`}>{meta}</span>
    </button>
  );
}

function StatusBadge({ attempted, correct, locked }: { attempted: boolean; correct: boolean | null; locked: boolean }) {
  if (locked) return <span className="chip">🔒 Premium</span>;
  if (!attempted) return <span className="chip">New</span>;
  return correct ? <span className="chip border-ok bg-ok-bg text-ok">✓ Correct</span> : <span className="chip border-bad bg-bad-bg text-bad">Retry</span>;
}

export default function LearnPage() {
  return <Suspense fallback={<Loading />}><Learn /></Suspense>;
}

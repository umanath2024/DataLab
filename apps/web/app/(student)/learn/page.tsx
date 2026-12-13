"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@satdl/shared";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState, Empty } from "@/components/ui/States";
import { PageBand } from "@/components/ui/PageBand";
import { ACCENT, Icon, TOPIC_STYLE } from "@/components/gamify/Icon";

const PAGE = 12;

function Learn() {
  const params = useSearchParams();
  const router = useRouter();
  const topic = params.get("topic");
  const dParam = Number(params.get("difficulty"));
  const difficulty: number | null = dParam >= 1 && dParam <= 3 ? dParam : null;
  const setDifficulty = (d: number | null) => {
    const sp = new URLSearchParams(params.toString());
    if (d) sp.set("difficulty", String(d)); else sp.delete("difficulty");
    router.replace(`/learn${sp.size ? `?${sp}` : ""}`, { scroll: false });
  };
  const [status, setStatus] = useState<"all" | "new" | "wrong" | "bookmarked">("all");
  const [limit, setLimit] = useState(PAGE);
  const filterKey = `${topic}|${difficulty}|${status}`;
  const [lastKey, setLastKey] = useState(filterKey);
  if (lastKey !== filterKey) { setLastKey(filterKey); setLimit(PAGE); }
  const topics = useAsync(() => browserApi().listTopics(), []);
  const qs = useAsync(() => browserApi().listQuestions(null), []);

  const list = useMemo(() => (qs.data ?? []).filter((q) =>
    (!topic || q.topicSlug === topic) && (!difficulty || q.difficulty === difficulty) &&
    (status === "all" || (status === "new" && !q.attempted) || (status === "wrong" && q.lastCorrect === false) || (status === "bookmarked" && q.bookmarked))),
  [qs.data, topic, difficulty, status]);

  if (topics.loading || qs.loading) return <Loading label="Loading questions…" />;
  if (topics.error || qs.error) return <ErrorState message={topics.error ?? qs.error!} onRetry={() => { topics.reload(); qs.reload(); }} />;
  const counts = (slug: string) => {
    const all = qs.data!.filter((q) => q.topicSlug === slug && (!difficulty || q.difficulty === difficulty));
    return { total: all.length, done: all.filter((q) => q.attempted).length };
  };
  const current = topics.data!.find((t) => t.slug === topic);

  const nextUnseen = list.find((q) => !q.locked && !q.attempted);
  return (
    <div className="space-y-6">
      <PageBand accent="cyan" title={current?.name ?? "Learn"} titleId="learn-h"
        lead={current?.description ?? `${qs.data!.length} questions across nine evidence skills. Choose a topic and a level, or let adaptive practice choose for you.`}>
        <div className="flex flex-wrap gap-2">
          <Link href={`/adaptive${topic ? `?topic=${topic}` : ""}`} className="btn-band">Adaptive practice</Link>
          {nextUnseen ? <Link href={`/q/${nextUnseen.slug}`} className="btn-band-ghost">Start the next new question</Link> : null}
        </div>
      </PageBand>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside aria-label="Topics">
        <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
          <TopicLink active={!topic} onClick={() => router.push(difficulty ? `/learn?difficulty=${difficulty}` : "/learn")} label="All topics" meta={`${qs.data!.length}`} />
          {topics.data!.map((t) => {
            const c = counts(t.slug);
            return <TopicLink key={t.slug} slug={t.slug} active={topic === t.slug} onClick={() => router.push(`/learn?topic=${t.slug}${difficulty ? `&difficulty=${difficulty}` : ""}`)} label={t.name} meta={`${c.done}/${c.total}`} />;
          })}
        </nav>
      </aside>

      <section aria-label="Questions">
        <div className="mb-4 flex flex-wrap gap-2">
          <div role="tablist" aria-label="Difficulty" className="flex w-full gap-1 rounded-2xl bg-surface-alt p-1 sm:w-auto">
            {([null, 1, 2, 3] as const).map((d) => {
              const n = (qs.data ?? []).filter((q) => (!topic || q.topicSlug === topic) && (!d || q.difficulty === d)).length;
              const on = difficulty === d;
              return (
                <button key={d ?? "all"} role="tab" aria-selected={on} onClick={() => setDifficulty(d)}
                  className={`min-h-11 flex-1 rounded-xl px-4 text-sm font-bold transition sm:flex-none ${on ? "bg-primary text-on-primary shadow-card" : "text-muted hover:text-ink"}`}>
                  {d ? DIFFICULTY_LABELS[d] : "All levels"} <span className="tabular opacity-80">({n})</span>
                </button>
              );
            })}
          </div>
          {(["all", "new", "wrong", "bookmarked"] as const).map((s) => (
            <button key={s} className={`chip min-h-9 ${status === s ? "border-primary text-primary" : ""}`} aria-pressed={status === s} onClick={() => setStatus(s)}>
              {{ all: "All", new: "Not attempted", wrong: "Missed last time", bookmarked: "Bookmarked" }[s]}
            </button>
          ))}
        </div>
        {list.length === 0 ? <Empty title="No questions match these filters." /> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.slice(0, limit).map((q) => (
              <li key={q.id}>
                <Link href={q.locked ? "#" : `/q/${q.slug}`} aria-disabled={q.locked}
                  className={`card flex h-full flex-col gap-2 border-l-[5px] p-4 transition ${ACCENT[TOPIC_STYLE[q.topicSlug]?.accent ?? "indigo"].border} ${q.locked ? "opacity-60" : "hover:-translate-y-0.5 hover:shadow-md"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{q.title}</span>
                    <StatusBadge attempted={q.attempted} correct={q.lastCorrect} locked={q.locked} />
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1.5">
                    <span className="chip">{q.topicName}</span>
                    <span className="chip">{QUESTION_TYPE_LABELS[q.questionType]}</span>
                    <span className={`chip font-semibold ${q.difficulty === 1 ? "border-lime bg-lime-tint text-lime-ink" : q.difficulty === 2 ? "border-yellow bg-yellow-tint text-yellow-ink" : "border-pink bg-pink-tint text-pink-ink"}`}>{DIFFICULTY_LABELS[q.difficulty]}</span>
                    {q.bookmarked ? <span className="chip text-hl-border">★</span> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {list.length > limit ? (
          <div className="mt-5 flex flex-col items-center gap-2">
            <p className="text-sm text-muted tabular">Showing {limit} of {list.length}</p>
            <button type="button" className="btn-ghost" onClick={() => setLimit((n) => n + PAGE)}>Show {Math.min(PAGE, list.length - limit)} more</button>
          </div>
        ) : null}
      </section>
    </div>
    </div>
  );
}

function TopicLink({ active, onClick, label, meta, slug }: { active: boolean; onClick: () => void; label: string; meta: string; slug?: string }) {
  const st = slug ? TOPIC_STYLE[slug] : undefined;
  const a = ACCENT[st?.accent ?? "indigo"];
  return (
    <button onClick={onClick} aria-current={active ? "true" : undefined}
      className={`flex min-h-12 shrink-0 items-center gap-3 rounded-2xl px-2.5 text-left text-sm font-semibold transition ${active ? "bg-[#221C63] text-white shadow-card" : "border border-line bg-surface hover:bg-surface-alt"}`}>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${st ? `${a.fill} ${a.text}` : active ? "bg-white/15" : "bg-surface-alt"}`}>
        <Icon name={st?.icon ?? "chart"} className="h-4 w-4" strokeWidth={2.2} />
      </span>
      <span className="flex-1">{label}</span><span className={`text-xs tabular ${active ? "text-white/75" : "text-muted"}`}>{meta}</span>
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

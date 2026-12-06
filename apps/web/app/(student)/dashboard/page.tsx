"use client";
import Link from "next/link";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";

export default function DashboardPage() {
  const { data: d, error, loading, reload } = useAsync(() => browserApi().getDashboard(), []);
  if (loading) return <Loading label="Loading your dashboard…" />;
  if (error || !d) return <ErrorState message={error ?? "Could not load dashboard."} onRetry={reload} />;

  const pct = d.totalPublished ? Math.round((d.attemptedQuestions / d.totalPublished) * 100) : 0;
  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Welcome back{d.displayName ? "," : ""}</p>
          <h1 className="text-3xl font-extrabold tracking-tight">{d.displayName ?? "Let's explore some data"}</h1>
        </div>
        {d.recommended ? (
          <Link href={`/q/${d.recommended.slug}`} className="card group flex max-w-md items-center gap-4 border-primary p-4 hover:shadow-lg">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-on-primary" aria-hidden>▶</span>
            <span>
              <span className="block text-xs font-semibold uppercase tracking-wide text-primary">Recommended next · {d.recommended.reason}</span>
              <span className="block font-semibold group-hover:underline">{d.recommended.title}</span>
            </span>
          </Link>
        ) : null}
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Your stats">
        <Stat label="Questions answered" value={`${d.attemptedQuestions}`} sub={`of ${d.totalPublished} available`} />
        <Stat label="Questions mastered" value={`${d.completed}`} sub="answered correctly at least once" />
        <Stat label="Accuracy" value={d.accuracy === null ? "—" : `${d.accuracy}%`} sub="based on your latest attempts" />
        <Stat label="Total attempts" value={`${d.attempts}`} sub={`${d.correctAttempts} correct`} />
      </section>

      <section className="card p-5">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold">Learning progress</span>
          <span className="text-muted tabular">{pct}%</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-surface-alt" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-3 rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5" aria-labelledby="topics-h">
          <h2 id="topics-h" className="mb-3 font-bold">Topic performance</h2>
          <ul className="space-y-3">
            {d.topics.map((t) => (
              <li key={t.slug}>
                <Link href={`/learn?topic=${t.slug}`} className="block rounded-lg p-1 hover:bg-surface-alt">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{t.name}</span>
                    <span className="text-muted tabular">{t.attempted}/{t.total} · {t.accuracy === null ? "—" : `${t.accuracy}%`}</span>
                  </div>
                  <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-surface-alt">
                    <div className="bg-ok" style={{ width: `${t.total ? (t.correct / t.total) * 100 : 0}%` }} title="Correct" />
                    <div className="bg-bad/70" style={{ width: `${t.total ? ((t.attempted - t.correct) / t.total) * 100 : 0}%` }} title="Incorrect" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex gap-4 text-xs text-muted"><span><span className="mr-1 inline-block h-2 w-3 rounded bg-ok" />Correct</span><span><span className="mr-1 inline-block h-2 w-3 rounded bg-bad/70" />Incorrect</span><span><span className="mr-1 inline-block h-2 w-3 rounded bg-surface-alt" />Not yet tried</span></p>
        </section>

        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="recent-h">
            <h2 id="recent-h" className="mb-3 font-bold">Recently attempted</h2>
            {d.recent.length ? (
              <ul className="divide-y divide-line">
                {d.recent.map((r, i) => (
                  <li key={i}>
                    <Link href={`/q/${r.slug}`} className="flex items-center gap-3 py-2 text-sm hover:text-primary">
                      <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${r.isCorrect ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>{r.isCorrect ? "✓" : "✗"}</span>
                      <span className="flex-1">{r.title}</span>
                      <time className="text-xs text-muted" dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleDateString()}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">Nothing yet — <Link href="/learn" className="text-primary underline">start with any topic</Link>.</p>}
          </section>
          <section className="card p-5" aria-labelledby="bm-h">
            <h2 id="bm-h" className="mb-3 font-bold">Bookmarked</h2>
            {d.bookmarks.length ? (
              <ul className="space-y-1">
                {d.bookmarks.map((b) => <li key={b.questionId}><Link href={`/q/${b.slug}`} className="text-sm text-primary underline">★ {b.title}</Link></li>)}
              </ul>
            ) : <p className="text-sm text-muted">Bookmark questions with ☆ to find them here.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular">{value}</p>
      <p className="text-xs text-muted">{sub}</p>
    </div>
  );
}

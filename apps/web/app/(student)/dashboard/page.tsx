"use client";
import Link from "next/link";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";
import { PlacementStartCard, PlacementStatus } from "@/components/gamify/PlacementCard";
import { LearningPathCard, RecommendedCard, StrengthsCard } from "@/components/gamify/PlanParts";
import { DashboardBand, BadgeShelf, ContinueLearning, DailyChallengeCard, ProgressCards, ReviewQueueCard, WeeklyGoal, SkillGrid, WeekActivity } from "@/components/gamify/DashboardParts";

export default function DashboardPage() {
  const { data, error, loading, reload } = useAsync(async () => {
    const api = browserApi();
    const d = await api.getDashboard();
    // Engagement data is optional: if the new functions are not deployed yet the dashboard still works.
    const [g, c, rq, plan, recs] = await Promise.all([
      api.getGamification().catch(() => null),
      api.getDailyChallenge().catch(() => null),
      api.getReviewQueue().catch(() => null),
      api.getLearningPlan().catch(() => null),
      api.getRecommendations().catch(() => null),
    ]);
    return { d, g, c, rq, plan, recs };
  }, []);
  if (loading) return <Loading label="Loading your dashboard…" />;
  if (error || !data) return <ErrorState message={error ?? "Could not load dashboard."} onRetry={reload} />;
  const { d, g, c, rq, plan, recs } = data;
  const last = d.recent[0] ? { slug: d.recent[0].slug, title: d.recent[0].title } : null;

  return (
    <div className="space-y-5">
      <DashboardBand name={d.displayName} g={g} />
      <PlacementStartCard />
      <PlacementStatus />
      {g ? <ProgressCards g={g} total={d.totalPublished} accuracy={d.accuracy} attempts={d.attempts} /> : <LegacyStats d={d} />}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ContinueLearning rec={d.recommended} last={last} />
        <DailyChallengeCard c={c} />
      </div>
      {g ? <SkillGrid g={g} /> : null}
      {plan ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <LearningPathCard plan={plan} />
          <div className="space-y-4">
            {recs ? <RecommendedCard items={recs} /> : null}
            <StrengthsCard plan={plan} />
          </div>
        </div>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {g ? <WeekActivity g={g} /> : null}
          <section className="card p-5" aria-labelledby="recent-h">
            <h2 id="recent-h" className="mb-3 font-bold">Recently attempted</h2>
            {d.recent.length ? (
              <ul className="divide-y divide-line">
                {d.recent.map((r, i) => (
                  <li key={i}>
                    <Link href={`/q/${r.slug}`} className="flex min-h-11 items-center gap-3 py-2 text-sm hover:text-primary">
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${r.isCorrect ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}><span className="sr-only">{r.isCorrect ? "Correct" : "Incorrect"}</span><span aria-hidden>{r.isCorrect ? "✓" : "✗"}</span></span>
                      <span className="flex-1">{r.title}</span>
                      <time className="text-xs text-muted" dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleDateString()}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">Nothing yet — <Link href="/learn" className="text-primary underline">start with any topic</Link>.</p>}
          </section>
        </div>
        <div className="space-y-4">
          <ReviewQueueCard q={rq} />
          {g ? <WeeklyGoal g={g} /> : null}
          {g ? <BadgeShelf stats={{ g, attempts: d.attempts, accuracy: d.accuracy }} /> : null}
          <section className="card p-5" aria-labelledby="bm-h">
            <h2 id="bm-h" className="mb-3 font-bold">Bookmarked</h2>
            {d.bookmarks.length ? (
              <ul className="space-y-1">{d.bookmarks.map((b) => <li key={b.questionId}><Link href={`/q/${b.slug}`} className="text-sm text-primary underline">★ {b.title}</Link></li>)}</ul>
            ) : <p className="text-sm text-muted">Bookmark questions with ☆ to find them here.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function LegacyStats({ d }: { d: { attemptedQuestions: number; totalPublished: number; completed: number; accuracy: number | null; attempts: number } }) {
  const items = [["Questions answered", `${d.attemptedQuestions}`, `of ${d.totalPublished}`], ["Solved", `${d.completed}`, "correct at least once"], ["Accuracy", d.accuracy === null ? "—" : `${d.accuracy}%`, "latest attempts"], ["Attempts", `${d.attempts}`, ""]];
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Your stats">
      {items.map(([l, v, s]) => <div key={l} className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{l}</p><p className="mt-1 text-3xl font-extrabold tabular">{v}</p><p className="text-xs text-muted">{s}</p></div>)}
    </section>
  );
}

"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Dataset, UsageStats, Visualization } from "@satdl/types";
import { useAuth } from "@/components/AuthProvider";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";
import { InteractiveChart } from "@/components/data/InteractiveChart";

const RANGES = [7, 30, 90] as const;
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "America/Chicago"; } };
const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—");
const fmtAgo = (s: string | null) => {
  if (!s) return "—";
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};

/** Admin-only usage report: sign-ups, active users, practice activity, content usage. */
export default function UsagePage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [includeTest, setIncludeTest] = useState(false);
  const { data, error, loading, reload } = useAsync(
    () => (isAdmin ? browserApi().adminUsageStats(days, includeTest, tz()) : Promise.resolve(null)),
    [days, includeTest, isAdmin],
  );

  if (authLoading) return <Loading />;
  if (!isAdmin) return <p className="card p-6 text-sm">Only administrators can view usage.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Usage &amp; users</h1>
          <p className="text-sm text-muted">
            {data ? <>Updated {new Date(data.generatedAt).toLocaleTimeString()} · days counted in {data.timezone}</> : "Sign-ups and practice activity"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-line p-1" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <button key={r} aria-pressed={days === r} onClick={() => setDays(r)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${days === r ? "bg-primary text-on-primary" : "text-muted"}`}>
                {r} days
              </button>
            ))}
          </div>
          <label className="chip min-h-9 cursor-pointer">
            <input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} /> Include test accounts
          </label>
          <button className="btn-ghost min-h-9 text-xs" onClick={reload}>↻ Refresh</button>
        </div>
      </div>

      {loading && !data ? <Loading label="Crunching usage…" /> : error || !data ? <ErrorState message={error ?? "Failed"} onRetry={reload} /> : <Report s={data} />}
    </div>
  );
}

function Report({ s }: { s: UsageStats }) {
  const t = s.totals;
  const dataset: Dataset = useMemo(() => ({
    key: "daily", title: "Daily activity",
    columns: [
      { key: "day", label: "Day", type: "text" },
      { key: "signups", label: "Sign-ups", type: "number" },
      { key: "activeUsers", label: "Active users", type: "number" },
      { key: "attempts", label: "Questions answered", type: "number" },
      { key: "correct", label: "Answered correctly", type: "number" },
    ],
    rows: s.daily.map((d) => ({ ...d, day: new Date(d.day + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) })),
  }), [s.daily]);
  const signupsViz: Visualization = { kind: "bar", datasetKey: "daily", title: "New sign-ups per day", config: { x: "day", y: ["signups"], xLabel: "Day", yLabel: "Sign-ups" }, interactions: { inspect: true } };
  const usageViz: Visualization = { kind: "line", datasetKey: "daily", title: "Practice activity per day", config: { x: "day", y: ["attempts", "correct", "activeUsers"], xLabel: "Day", yLabel: "Count" }, interactions: { inspect: true, toggleSeries: true } };
  const clientTotal = Object.values(s.byClient).reduce((a, b) => a + b, 0);
  const engaged = t.users ? Math.round(((t.users - t.neverPracticed) / t.users) * 100) : 0;

  return (
    <>
      <section aria-label="Users" className="space-y-2">
        <h2 className="label">Users</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Total sign-ups" value={t.users} />
          <Tile label="New today" value={t.newUsersToday} />
          <Tile label="New, last 7 days" value={t.newUsers7} />
          <Tile label={`New, last ${s.days} days`} value={t.newUsersPeriod} />
          <Tile label={`Signed in, last ${s.days} days`} value={t.signInsPeriod} />
          <Tile label="Tried at least one question" value={`${engaged}%`} sub={`${t.users - t.neverPracticed} of ${t.users}`} />
        </div>
      </section>

      <section aria-label="Usage" className="space-y-2">
        <h2 className="label">Usage</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Active today" value={t.activeToday} sub="answered ≥ 1 question" />
          <Tile label="Active, 7 days" value={t.active7} />
          <Tile label="Active, 30 days" value={t.active30} />
          <Tile label={`Answers, last ${s.days} days`} value={t.attemptsPeriod} sub={`${t.attemptsTotal} all time`} />
          <Tile label="Accuracy" value={t.accuracyPeriod === null ? "—" : `${t.accuracyPeriod}%`} sub={`last ${s.days} days`} />
          <Tile label="Practice time" value={t.totalPracticeHours === null ? "—" : `${t.totalPracticeHours} h`} sub={t.avgSecondsPerAttempt ? `avg ${t.avgSecondsPerAttempt}s per answer` : "all time"} />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <InteractiveChart viz={signupsViz} dataset={dataset} height={260} />
        <InteractiveChart viz={usageViz} dataset={dataset} height={260} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Where answers come from</h2>
          {clientTotal ? (
            <ul className="space-y-2 text-sm">
              {Object.entries(s.byClient).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                <li key={k}>
                  <div className="flex justify-between"><span className="capitalize">{k === "unknown" ? "Before tracking" : k === "ios" ? "iPhone / iPad" : k}</span><span className="tabular text-muted">{n} · {Math.round((n / clientTotal) * 100)}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-surface-alt"><div className="h-2 rounded-full bg-primary" style={{ width: `${(n / clientTotal) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No answers in this period.</p>}
          <p className="mt-3 text-xs text-muted">{t.bookmarks} bookmarks · {t.questionsPublished} questions published</p>
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-bold">Usage by topic</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular">
              <thead className="text-left text-xs uppercase tracking-wide text-muted"><tr><th className="py-1.5">Topic</th><th className="text-right">Answers</th><th className="text-right">Students</th><th className="text-right">Accuracy</th></tr></thead>
              <tbody>
                {s.topics.map((x) => (
                  <tr key={x.name} className="border-t border-line"><td className="py-2">{x.name}</td><td className="text-right">{x.attempts}</td><td className="text-right">{x.users}</td><td className="text-right">{x.accuracy === null ? "—" : `${x.accuracy}%`}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Most-answered questions</h2>
          {s.topQuestions.length ? (
            <table className="w-full text-sm tabular">
              <thead className="text-left text-xs uppercase tracking-wide text-muted"><tr><th className="py-1.5">Question</th><th className="text-right">Answers</th><th className="text-right">Students</th><th className="text-right">Accuracy</th><th className="text-right">Avg time</th></tr></thead>
              <tbody>
                {s.topQuestions.map((q) => (
                  <tr key={q.id} className="border-t border-line">
                    <td className="py-2 pr-2"><Link href={`/admin/questions/${q.id}`} className="hover:text-primary">{q.title}</Link>{q.status !== "published" ? <span className="ml-1 text-xs text-muted">({q.status})</span> : null}</td>
                    <td className="text-right">{q.attempts}</td><td className="text-right">{q.users}</td>
                    <td className="text-right">{q.accuracy === null ? "—" : `${q.accuracy}%`}</td><td className="text-right">{q.avgSeconds === null ? "—" : `${q.avgSeconds}s`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-muted">No answers in this period.</p>}
        </section>
        <section className="card p-5">
          <h2 className="mb-1 font-bold">Hardest questions</h2>
          <p className="mb-3 text-xs text-muted">Lowest accuracy among questions with at least 3 answers — candidates for better hints or explanations.</p>
          {s.hardestQuestions.length ? (
            <ul className="space-y-2 text-sm">
              {s.hardestQuestions.map((q) => (
                <li key={q.id} className="flex items-center gap-3">
                  <span className="w-12 shrink-0 rounded-md bg-bad-bg px-1.5 py-0.5 text-center text-xs font-bold text-bad tabular">{q.accuracy}%</span>
                  <Link href={`/admin/questions/${q.id}`} className="flex-1 hover:text-primary">{q.title}</Link>
                  <span className="text-xs text-muted tabular">{q.attempts} answers</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Not enough answers yet.</p>}
        </section>
      </div>

      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold">Recent sign-ups</h2>
            <p className="text-xs text-muted">Newest first (up to 100). Personal data — visible to administrators only.</p>
          </div>
          <button className="btn-ghost min-h-9 text-xs" onClick={() => downloadCsv(s)}>Download CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular">
            <thead className="text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="py-1.5">Name</th><th>Email</th><th>Joined</th><th>Last sign-in</th><th>Last practiced</th><th className="text-right">Answers</th><th className="text-right">Accuracy</th></tr>
            </thead>
            <tbody>
              {s.recentUsers.map((u) => (
                <tr key={u.email} className="border-t border-line">
                  <td className="py-2 pr-2">{u.displayName ?? "—"}{u.roles.length ? <span className="ml-1.5 rounded bg-brand-amber px-1 text-[10px] font-bold uppercase text-brand-ink">{u.roles.join(", ")}</span> : null}</td>
                  <td className="pr-2">{u.email}</td>
                  <td className="pr-2">{fmtDate(u.joinedAt)}</td>
                  <td className="pr-2">{fmtAgo(u.lastSignIn)}</td>
                  <td className="pr-2">{fmtAgo(u.lastActive)}</td>
                  <td className="text-right">{u.attempts}</td>
                  <td className="text-right">{u.accuracy === null ? "—" : `${u.accuracy}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular">{typeof value === "number" ? value.toLocaleString() : value}</p>
      {sub ? <p className="text-xs text-muted">{sub}</p> : null}
    </div>
  );
}

function downloadCsv(s: UsageStats) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["name", "email", "joined", "last_sign_in", "last_practiced", "answers", "accuracy_pct", "roles"].join(",")];
  for (const u of s.recentUsers) lines.push([u.displayName, u.email, u.joinedAt, u.lastSignIn, u.lastActive, u.attempts, u.accuracy, u.roles.join(" ")].map(esc).join(","));
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `satdatalab-users-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

"use client";
import Link from "next/link";
import { STATUS_LABELS } from "@satdl/shared";
import type { QuestionStatus } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";

const ORDER: QuestionStatus[] = ["draft", "pending_review", "approved", "published", "archived"];

export default function AdminOverview() {
  const { data, error, loading, reload } = useAsync(() => browserApi().adminDashboard(), []);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Failed"} onRetry={reload} />;
  const max = Math.max(1, ...data.byTopic.map((t) => t.count));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Content overview</h1>
          <p className="text-sm text-muted">{data.total} questions in the repository</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/import" className="btn-ghost">Import from image</Link>
          <Link href="/admin/questions/new" className="btn-primary">+ New question</Link>
        </div>
      </div>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total" value={data.total} href="/admin/questions" />
        {ORDER.map((s) => <Stat key={s} label={STATUS_LABELS[s]} value={data.byStatus[s] ?? 0} href={`/admin/questions?status=${s}`} />)}
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Questions by category</h2>
          <ul className="space-y-2">
            {data.byTopic.map((t) => (
              <li key={t.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
                <span>{t.name}</span><span className="tabular text-muted">{t.count}</span>
                <span className="col-span-2 h-2 rounded-full bg-surface-alt"><span className="block h-2 rounded-full bg-primary" style={{ width: `${(t.count / max) * 100}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Recent content updates</h2>
          {data.recent.length ? (
            <ul className="divide-y divide-line text-sm">
              {data.recent.map((r, i) => (
                <li key={i} className="flex items-center gap-3 py-2">
                  <span className="chip shrink-0">{r.action.replace("question.", "")}</span>
                  {r.id ? <Link href={`/admin/questions/${r.id}`} className="flex-1 truncate hover:text-primary">{r.title}</Link> : <span className="flex-1 truncate">{r.title}</span>}
                  <span className="shrink-0 text-xs text-muted">{r.actor ?? "system"} · {new Date(r.at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No activity yet.</p>}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="card p-4 hover:border-primary">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="text-3xl font-extrabold tabular">{value}</p>
    </Link>
  );
}

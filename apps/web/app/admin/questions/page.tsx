"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DIFFICULTY_LABELS, STATUS_LABELS } from "@satdl/shared";
import { StatusPill } from "@/components/admin/StatusPill";
import type { QuestionStatus } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState, Empty } from "@/components/ui/States";

function List() {
  const params = useSearchParams();
  const [status, setStatus] = useState<QuestionStatus | "">((params.get("status") as QuestionStatus) ?? "");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const { data, error, loading, reload } = useAsync(() => browserApi().adminListQuestions(status || null, q || null), [status, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Questions</h1>
        <Link href="/admin/questions/new" className="btn-primary">+ New question</Link>
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setQ(search.trim()); }}>
        <input className="input max-w-xs" placeholder="Search title or slug" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
        <select className="input max-w-48" value={status} onChange={(e) => setStatus(e.target.value as QuestionStatus | "")} aria-label="Status">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-ghost">Search</button>
      </form>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <Empty title="No questions found." /> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-4 py-3">Title</th><th className="px-4 py-3">Topic</th><th className="px-4 py-3">Difficulty</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Access</th><th className="px-4 py-3 text-right">Attempts</th><th className="px-4 py-3">Updated</th></tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} className="border-t border-line hover:bg-surface-alt/50">
                  <td className="px-4 py-3"><Link href={`/admin/questions/${r.id}`} className="font-semibold hover:text-primary">{r.title}</Link><div className="text-xs text-muted">{r.slug} · v{r.version}</div></td>
                  <td className="px-4 py-3">{r.topicName}</td>
                  <td className="px-4 py-3">{DIFFICULTY_LABELS[r.difficulty as 1]}</td>
                  <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                  <td className="px-4 py-3 capitalize">{r.accessTier}</td>
                  <td className="px-4 py-3 text-right tabular">{r.attemptCount}</td>
                  <td className="px-4 py-3 text-xs text-muted">{new Date(r.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function QuestionsPage() {
  return <Suspense fallback={<Loading />}><List /></Suspense>;
}

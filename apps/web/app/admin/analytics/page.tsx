"use client";
import { useMemo, useState } from "react";
import type { AlgorithmAdmin, Analytics } from "@satdl/types";
import { useAuth } from "@/components/AuthProvider";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";

const shown = (v: number | null | undefined, suffix = "") => (v === null || v === undefined ? "Too few to show" : `${v}${suffix}`);
const RANGES = [7, 30, 90] as const;

export default function AnalyticsPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const api = useMemo(() => browserApi(), []);
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const analytics = useAsync(() => (isAdmin ? api.adminAnalytics(days) : Promise.resolve(null)), [days, isAdmin]);
  const algo = useAsync(() => (isAdmin ? api.adminGetAlgorithmConfig() : Promise.resolve(null)), [isAdmin]);

  if (authLoading) return <Loading />;
  if (!isAdmin) return <ErrorState message="Analytics and algorithm settings are for admins." />;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Analytics and algorithm</h1>
          <p className="text-sm text-muted">Aggregates only. Groups smaller than five are hidden so no one can be picked out.</p>
        </div>
        <div role="group" aria-label="Date range" className="flex gap-1">
          {RANGES.map((r) => (
            <button key={r} className={`min-h-10 rounded-full px-4 text-sm font-semibold ${r === days ? "bg-primary text-white" : "bg-surface-alt"}`} aria-pressed={r === days} onClick={() => setDays(r)}>{r} days</button>
          ))}
        </div>
      </header>

      {analytics.loading ? <Loading label="Loading analytics…" /> : analytics.error ? <ErrorState message={analytics.error} onRetry={analytics.reload} /> : analytics.data ? <AnalyticsView a={analytics.data} /> : null}

      {algo.loading ? <Loading label="Loading algorithm settings…" /> : algo.error ? <ErrorState message={algo.error} onRetry={algo.reload} /> : algo.data ? (
        <AlgorithmView a={algo.data} onChanged={(next) => algo.setData?.(next)} />
      ) : null}
    </div>
  );
}

function AnalyticsView({ a }: { a: Analytics }) {
  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Headline numbers">
        <Tile label="Active students" value={String(a.activeStudents)} />
        <Tile label="Answers" value={String(a.attempts)} />
        <Tile label="Accuracy" value={a.accuracy === null ? "—" : `${a.accuracy}%`} />
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">By difficulty</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-1">Level</th><th>Answers</th><th>Accuracy</th></tr></thead>
          <tbody>{a.byDifficulty.map((d) => (
            <tr key={d.difficulty} className="border-t border-line"><td className="py-2">{["Easy", "Medium", "Hard"][d.difficulty - 1]}</td><td className="tabular">{d.attempts}</td><td className="tabular">{d.suppressed ? "Too few to show" : shown(d.accuracy, "%")}</td></tr>
          ))}</tbody>
        </table>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Categories</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-1">Category</th><th>Students</th><th>Below 2.5 estimate</th></tr></thead>
          <tbody>{a.categories.map((c) => (
            <tr key={c.category} className="border-t border-line"><td className="py-2">{c.category}</td><td className="tabular">{c.suppressed ? "<5" : c.students}</td><td className="tabular">{c.suppressed ? "Too few to show" : shown(c.needsPractice)}</td></tr>
          ))}</tbody>
        </table>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-bold">Questions to review</h2>
        <p className="mb-3 text-sm text-muted">Questions with at least 20 answers where almost everyone or almost no one is correct. Nothing changes automatically; check the wording and difficulty.</p>
        {a.flaggedQuestions.length ? (
          <ul className="divide-y divide-line">
            {a.flaggedQuestions.map((f) => (
              <li key={f.slug} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="font-semibold">{f.title}</span>
                <span className="text-muted tabular">{f.correctRate}% correct · {f.attempts} answers · {f.flag === "very_hard" ? "very hard" : "very easy"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">Nothing flagged in this period.</p>}
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Recommendations and checks">
        <Tile label="Recommendations shown" value={shown(a.recommendations.shown)} />
        <Tile label="Answered within 24h" value={shown(a.recommendations.answeredWithin24h)} />
        <Tile label="Correct within 24h" value={shown(a.recommendations.correctWithin24h)} />
        <Tile label="Skills checks started" value={shown(a.diagnostics.started)} />
        <Tile label="Skills checks completed" value={shown(a.diagnostics.completed)} />
      </section>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular">{value}</p>
    </div>
  );
}

function AlgorithmView({ a, onChanged }: { a: AlgorithmAdmin; onChanged: (next: AlgorithmAdmin) => void }) {
  const api = useMemo(() => browserApi(), []);
  const c = a.active.config as Record<string, any>;
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    version: "", description: "", reason: "",
    prior_obs: String(c.prior_obs), repeat_weight: String(c.repeat_weight), confidence_k: String(c.confidence_k),
    established_min_evidence: String(c.established_min_evidence), established_min_confidence: String(c.established_min_confidence),
    d1: String(c.diff_weights?.["1"]), d2: String(c.diff_weights?.["2"]), d3: String(c.diff_weights?.["3"]),
  });
  const [w, setW] = useState({ category: "", skill: "", weight: "", reason: "" });
  const categories = [...new Set(a.categoryWeights.map((x) => x.category))];
  const skills = a.categoryWeights.filter((x) => x.category === w.category);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const config = {
      prior_obs: Number(f.prior_obs), repeat_weight: Number(f.repeat_weight), confidence_k: Number(f.confidence_k),
      established_min_evidence: Number(f.established_min_evidence), established_min_confidence: Number(f.established_min_confidence),
      diff_weights: { "1": Number(f.d1), "2": Number(f.d2), "3": Number(f.d3) },
    };
    try {
      onChanged(await api.adminPublishAlgorithmVersion(f.version, f.description, config, f.reason));
      setMsg({ ok: true, text: `Published ${f.version}. New answers use these settings; existing estimates keep the settings they were made with.` });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not publish." });
    } finally { setBusy(false); }
  }

  async function changeWeight(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      onChanged(await api.adminSetCategoryWeight(w.category, w.skill, Number(w.weight), w.reason));
      setMsg({ ok: true, text: "Weight updated and logged." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not update." });
    } finally { setBusy(false); }
  }

  const input = (key: keyof typeof f, label: string, type = "text") => (
    <div key={key}>
      <label htmlFor={`alg-${key}`} className="mb-1 block text-xs font-medium">{label}</label>
      <input id={`alg-${key}`} className="input" type={type} step="any" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
    </div>
  );

  return (
    <section className="space-y-6" aria-labelledby="alg-h">
      <div className="card p-5">
        <h2 id="alg-h" className="font-bold">Estimate settings</h2>
        <p className="text-sm text-muted">Active version <strong>{a.active.version}</strong>: {a.active.description}</p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-surface-alt p-3 text-xs">{JSON.stringify(a.active.config, null, 2)}</pre>
        <p className="mt-2 text-xs text-muted">Versions: {a.versions.map((v) => `${v.version}${v.active ? " (active)" : ""}`).join(", ")}</p>
      </div>

      <form className="card grid gap-3 p-5 sm:grid-cols-2" onSubmit={publish}>
        <h3 className="font-bold sm:col-span-2">Publish a new version</h3>
        <p className="text-sm text-muted sm:col-span-2">Settings change for new answers only. Give a reason; it is written to the audit log.</p>
        {input("version", "Version (e.g. wacc-2)")}
        {input("description", "Description")}
        {input("prior_obs", "Prior strength (0–20)", "number")}
        {input("repeat_weight", "Repeat weight (0–1)", "number")}
        {input("confidence_k", "Confidence constant (1–50)", "number")}
        {input("established_min_evidence", "Min answers to be established", "number")}
        {input("established_min_confidence", "Min confidence to be established (0–1)", "number")}
        {input("d1", "Easy weight", "number")}
        {input("d2", "Medium weight", "number")}
        {input("d3", "Hard weight", "number")}
        <div className="sm:col-span-2">
          <label htmlFor="alg-reason" className="mb-1 block text-xs font-medium">Reason (at least 10 characters)</label>
          <input id="alg-reason" className="input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </div>
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? "Publishing…" : "Publish version"}</button></div>
      </form>

      <form className="card grid gap-3 p-5 sm:grid-cols-2" onSubmit={changeWeight}>
        <h3 className="font-bold sm:col-span-2">Change a category weight</h3>
        <div>
          <label htmlFor="w-cat" className="mb-1 block text-xs font-medium">Category</label>
          <select id="w-cat" className="input" value={w.category} onChange={(e) => setW({ ...w, category: e.target.value, skill: "" })}>
            <option value="">Choose</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="w-skill" className="mb-1 block text-xs font-medium">Skill</label>
          <select id="w-skill" className="input" value={w.skill} onChange={(e) => setW({ ...w, skill: e.target.value })}>
            <option value="">Choose</option>{skills.map((s) => <option key={s.skill} value={s.skill}>{s.skill} (now {s.weight})</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="w-weight" className="mb-1 block text-xs font-medium">Weight (above 0, up to 1)</label>
          <input id="w-weight" type="number" step="0.05" min="0.05" max="1" className="input" value={w.weight} onChange={(e) => setW({ ...w, weight: e.target.value })} />
        </div>
        <div>
          <label htmlFor="w-reason" className="mb-1 block text-xs font-medium">Reason</label>
          <input id="w-reason" className="input" value={w.reason} onChange={(e) => setW({ ...w, reason: e.target.value })} />
        </div>
        <div className="sm:col-span-2"><button className="btn-ghost" disabled={busy || !w.skill}>Update weight</button></div>
      </form>

      {msg ? <p role="status" className={`text-sm ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.text}</p> : null}
    </section>
  );
}

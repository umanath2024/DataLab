"use client";
import { useState } from "react";
import { PREVIOUS_BANK, V2_QUESTIONS, verifySeed } from "@satdl/content";
import { useAuth } from "@/components/AuthProvider";
import { browserApi } from "@/lib/supabase/client";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Question bank tools (admins only). Both actions use the normal authoring
 * workflow, so every change gets review records and audit entries.
 *
 * - Load: creates and publishes any question from the current bank that doesn't exist yet.
 * - Retire: archives published questions from the previous bank. Archiving never deletes,
 *   so students' answers, progress and history are kept.
 */
export default function LaunchContentPage() {
  const { isAdmin } = useAuth();
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const problems = verifySeed(V2_QUESTIONS);
  const retiredSlugs = new Set(PREVIOUS_BANK.map((q) => q.doc.slug));
  const say = (line: string) => setLog((l) => [...l, line]);

  if (!isAdmin) return <p className="card p-6 text-sm">Only administrators can manage the question bank.</p>;

  async function load() {
    setBusy(true); setLog([]);
    const api = browserApi();
    const existing = new Set((await api.adminListQuestions(null, null)).map((q) => q.slug));
    let created = 0, skipped = 0, failed = 0;
    for (const { doc } of V2_QUESTIONS) {
      if (existing.has(doc.slug)) { skipped++; continue; }
      try {
        const r = await api.adminSaveQuestion(doc);
        await api.adminTransition(r.id, "pending_review", "Question bank v2");
        await api.adminTransition(r.id, "approved", "Correct choice re-derived from the question's data by the content verifier");
        await api.adminTransition(r.id, "published", "Question bank v2");
        created++; say(`✓ ${doc.title}`);
      } catch (e) { failed++; say(`✗ ${doc.title}: ${(e as Error).message}`); }
      await pause(2200);
    }
    say(`Done — ${created} created, ${skipped} already present, ${failed} failed.`);
    setBusy(false);
  }

  async function retire() {
    if (!confirm("Archive the published questions from the previous bank? Students keep their answers and progress; archived questions can be restored from the Questions list.")) return;
    setBusy(true); setLog([]);
    const api = browserApi();
    const targets = (await api.adminListQuestions("published", null)).filter((q) => retiredSlugs.has(q.slug));
    let done = 0, failed = 0;
    for (const q of targets) {
      try { await api.adminTransition(q.id, "archived", "Replaced by the v2 question bank"); done++; say(`✓ archived ${q.title}`); }
      catch (e) { failed++; say(`✗ ${q.title}: ${(e as Error).message}`); }
      await pause(400);
    }
    say(`Done — ${done} archived, ${failed} failed.`);
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-extrabold">Question bank</h1>
      <p className="text-sm text-muted">
        {V2_QUESTIONS.length} SAT Reading &amp; Writing questions on quantitative evidence (Command of Evidence), written for students aged 14 and over.
        Each passage gives the full study context (who did the research, how each quantity was measured, and the claim being tested), and difficulty rises with multi-step reasoning.
      </p>
      <div className={`rounded-lg px-3 py-2 text-sm ${problems.length ? "bg-bad-bg text-bad" : "bg-ok-bg text-ok"}`}>
        {problems.length ? `Verification failed: ${problems.join("; ")}` : `✓ All ${V2_QUESTIONS.length} answers verified against their data.`}
      </div>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Load and publish the current bank</h2>
        <p className="text-sm text-muted">Creates only the questions that don&apos;t exist yet, so it is safe to re-run. Takes about {Math.ceil(V2_QUESTIONS.length * 2.4 / 60)} minutes; keep this tab open.</p>
        <button className="btn-primary" disabled={busy || problems.length > 0} onClick={load}>Load and publish</button>
      </section>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Retire the previous bank</h2>
        <p className="text-sm text-muted">Archives the {PREVIOUS_BANK.length} questions from the first bank if they are still published. Nothing is deleted; student history is kept.</p>
        <button className="btn-ghost" disabled={busy} onClick={retire}>Archive previous questions</button>
      </section>
      {busy ? <p className="text-sm text-muted" role="status">Working… keep this tab open.</p> : null}
      {log.length ? <pre className="card max-h-96 overflow-auto p-4 text-xs leading-5">{log.join("\n")}</pre> : null}
    </div>
  );
}

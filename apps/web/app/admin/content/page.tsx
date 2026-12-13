"use client";
import { useState } from "react";
import { GENERATED_QUESTIONS, LEGACY_SLUGS, SEED_QUESTIONS, verifySeed } from "@satdl/content";
import { useAuth } from "@/components/AuthProvider";
import { browserApi } from "@/lib/supabase/client";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Launch content tools (admins only). Both actions use the normal authoring
 * workflow (admin_save_question → review → approve → publish), so every change
 * gets a version, review records and audit entries.
 *
 * - Load: creates any launch question whose slug doesn't exist yet.
 * - Replace: edits the original launch questions IN PLACE (same record, new
 *   version) with the current content. Old versions stay restorable in History.
 */
export default function LaunchContentPage() {
  const { isAdmin } = useAuth();
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const problems = verifySeed(SEED_QUESTIONS);
  const bankProblems = verifySeed(GENERATED_QUESTIONS);
  const say = (line: string) => setLog((l) => [...l, line]);

  if (!isAdmin) return <p className="card p-6 text-sm">Only administrators can manage launch content.</p>;

  async function publish(id: string, note: string) {
    const api = browserApi();
    await api.adminTransition(id, "pending_review", note);
    await api.adminTransition(id, "approved", "Correct choice re-derived from the question's data by the content verifier");
    await api.adminTransition(id, "published", note);
  }

  async function load(doPublish: boolean, list: typeof SEED_QUESTIONS = SEED_QUESTIONS) {
    setBusy(true); setLog([]);
    const api = browserApi();
    const existing = new Set((await api.adminListQuestions(null, null)).map((q) => q.slug));
    let created = 0, skipped = 0, failed = 0;
    for (const { doc } of list) {
      if (existing.has(doc.slug)) { skipped++; continue; }
      try {
        const r = await api.adminSaveQuestion(doc);
        if (doPublish) await publish(r.id, "Launch content");
        created++; say(`✓ ${doc.title}`);
      } catch (e) { failed++; say(`✗ ${doc.title}: ${(e as Error).message}`); }
      await pause(2200);
    }
    say(`Done — ${created} created, ${skipped} already present, ${failed} failed.`);
    setBusy(false);
  }

  async function replace() {
    if (!confirm(`Replace the ${SEED_QUESTIONS.length} original launch questions with the current Reading & Writing versions? Each question is moved to Draft, saved as a new version, and re-published. Earlier versions stay in History.`)) return;
    setBusy(true); setLog([]);
    const api = browserApi();
    const all = await api.adminListQuestions(null, null);
    const bySlug = new Map(all.map((q) => [q.slug, q]));
    let replaced = 0, skipped = 0, failed = 0;
    for (let i = 0; i < SEED_QUESTIONS.length; i++) {
      const { doc } = SEED_QUESTIONS[i]!;
      const target = bySlug.get(doc.slug) ?? bySlug.get(LEGACY_SLUGS[i]!);
      try {
        if (!target) {
          const r = await api.adminSaveQuestion(doc);
          await publish(r.id, "Launch content (Reading & Writing)");
          replaced++; say(`+ ${doc.title} (new)`);
        } else if (target.slug === doc.slug && target.status === "published") {
          skipped++; say(`= ${doc.title} (already current)`);
          continue;
        } else {
          if (target.status === "published" || target.status === "approved" || target.status === "archived") {
            await api.adminTransition(target.id, "draft", "Replacing with Reading & Writing version");
          }
          const r = await api.adminSaveQuestion({ ...doc, id: target.id });
          await publish(target.id, "Launch content (Reading & Writing)");
          replaced++; say(`✓ ${target.title} → ${doc.title} (v${r.version})`);
        }
      } catch (e) { failed++; say(`✗ ${doc.title}: ${(e as Error).message}`); }
      await pause(2200);
    }
    say(`Done — ${replaced} replaced and published, ${skipped} already current, ${failed} failed.`);
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-extrabold">Launch content</h1>
      <p className="text-sm text-muted">
        {SEED_QUESTIONS.length} original SAT Reading &amp; Writing questions on quantitative evidence (tables, bar graphs, line graphs, scatterplots), covering all nine topics and three difficulty levels.
        Before anything is saved, each question's correct choice is re-derived from its own data.
      </p>
      <div className={`rounded-lg px-3 py-2 text-sm ${problems.length ? "bg-bad-bg text-bad" : "bg-ok-bg text-ok"}`}>
        {problems.length ? `Verification failed: ${problems.join("; ")}` : `✓ All ${SEED_QUESTIONS.length} answers verified against their data.`}
      </div>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Replace the original launch questions</h2>
        <p className="text-sm text-muted">Edits the {SEED_QUESTIONS.length} original questions in place with the current versions. Student history is kept; earlier versions can be restored from each question's History tab.</p>
        <button className="btn-primary" disabled={busy || problems.length > 0} onClick={replace}>Replace and publish</button>
      </section>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Load missing questions</h2>
        <p className="text-sm text-muted">Creates only the launch questions that don't exist yet.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" disabled={busy || problems.length > 0} onClick={() => load(true)}>Load and publish</button>
          <button className="btn-ghost" disabled={busy || problems.length > 0} onClick={() => load(false)}>Load as drafts only</button>
        </div>
      </section>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Practice question bank ({GENERATED_QUESTIONS.length} more)</h2>
        <p className="text-sm text-muted">Easy, medium and hard questions across all nine topics for Learn and adaptive practice. Template-generated, and each answer is re-derived from its own data before saving. Skim a few in the Questions list afterwards. Creates only the ones that don&apos;t exist yet, so it is safe to re-run. Takes about {Math.ceil(GENERATED_QUESTIONS.length * 2.4 / 60)} minutes; keep this tab open.</p>
        <div className={`rounded-lg px-3 py-2 text-sm ${bankProblems.length ? "bg-bad-bg text-bad" : "bg-ok-bg text-ok"}`}>{bankProblems.length ? `Verification failed: ${bankProblems.join("; ")}` : `✓ All ${GENERATED_QUESTIONS.length} answers verified against their data.`}</div>
        <button className="btn-primary" disabled={busy || bankProblems.length > 0} onClick={() => load(true, GENERATED_QUESTIONS)}>Load and publish the bank</button>
      </section>
      {busy ? <p className="text-sm text-muted" role="status">Working… about 3 seconds per question (stays within the save rate limit). Keep this tab open.</p> : null}
      {log.length ? <pre className="card max-h-96 overflow-auto p-4 text-xs leading-5">{log.join("\n")}</pre> : null}
    </div>
  );
}

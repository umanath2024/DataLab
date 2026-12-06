"use client";
import { useState } from "react";
import { SEED_QUESTIONS, verifySeed } from "@satdl/content";
import { useAuth } from "@/components/AuthProvider";
import { browserApi } from "@/lib/supabase/client";

/**
 * Loads the 31 verified launch questions through the SAME path as manual
 * authoring (admin_save_question → review → approve → publish), so every
 * question gets versions, review records and audit entries. Idempotent:
 * slugs that already exist are skipped.
 */
export default function LaunchContentPage() {
  const { isAdmin } = useAuth();
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const problems = verifySeed(SEED_QUESTIONS);

  if (!isAdmin) return <p className="card p-6 text-sm">Only administrators can load launch content.</p>;

  async function load(publish: boolean) {
    setBusy(true);
    setLog([]);
    const api = browserApi();
    const existing = new Set((await api.adminListQuestions(null, null)).map((q) => q.slug));
    let created = 0, skipped = 0, failed = 0;
    for (const { doc } of SEED_QUESTIONS) {
      if (existing.has(doc.slug)) { skipped++; continue; }
      try {
        const r = await api.adminSaveQuestion(doc);
        if (publish) {
          await api.adminTransition(r.id, "pending_review", "Launch content");
          await api.adminTransition(r.id, "approved", "Answers recomputed from data by the content verifier");
          await api.adminTransition(r.id, "published", "Launch");
        }
        created++;
        setLog((l) => [...l, `✓ ${doc.title}`]);
      } catch (e) {
        failed++;
        setLog((l) => [...l, `✗ ${doc.title}: ${(e as Error).message}`]);
      }
      await new Promise((r) => setTimeout(r, 2200)); // stay under the 30 saves/minute limit
    }
    setLog((l) => [...l, `Done — ${created} created${publish ? " and published" : " as drafts"}, ${skipped} already present, ${failed} failed.`]);
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-extrabold">Launch content</h1>
      <p className="text-sm text-muted">{SEED_QUESTIONS.length} original questions covering all nine topics and three difficulty levels. Each answer is recomputed from its own data before loading.</p>
      <div className={`rounded-lg px-3 py-2 text-sm ${problems.length ? "bg-bad-bg text-bad" : "bg-ok-bg text-ok"}`}>
        {problems.length ? `Verification failed: ${problems.join("; ")}` : `✓ All ${SEED_QUESTIONS.length} answers verified against their data.`}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy || problems.length > 0} onClick={() => load(true)}>Load and publish</button>
        <button className="btn-ghost" disabled={busy || problems.length > 0} onClick={() => load(false)}>Load as drafts only</button>
      </div>
      {busy ? <p className="text-sm text-muted" role="status">Loading… about 2 seconds per question (keeps within the save rate limit).</p> : null}
      {log.length ? <pre className="card max-h-96 overflow-auto p-4 text-xs leading-5">{log.join("\n")}</pre> : null}
    </div>
  );
}

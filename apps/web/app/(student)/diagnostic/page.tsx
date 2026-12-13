"use client";

import Link from "next/link";
import { PageBand } from "@/components/ui/PageBand";
import { useEffect, useMemo, useState } from "react";
import type { DiagnosticNext, DiagnosticReport, DiagnosticState, StudentQuestion } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";
import { Loading, ErrorState } from "@/components/ui/States";
import { QuestionPlayer } from "@/components/question/QuestionPlayer";
import { ProgressRing } from "@/components/gamify/ProgressRing";

type View = "loading" | "intro" | "playing" | "report";

const STATUS_HINT: Record<DiagnosticReport["categories"][number]["status"], string> = {
  Strong: "Solid evidence of strong work here.",
  Developing: "Getting there. More practice will sharpen this.",
  "Needs practice": "A good place to focus next. Practice is how this improves.",
  Preliminary: "Early read from a few questions. Keep practising to confirm.",
};

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

export default function DiagnosticPage() {
  const api = useMemo(() => browserApi(), []);
  const [view, setView] = useState<View>("loading");
  const [assessment, setAssessment] = useState<DiagnosticState | null>(null);
  const [next, setNext] = useState<DiagnosticNext | null>(null);
  const [question, setQuestion] = useState<StudentQuestion | null>(null);
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadReport(id: string) {
    setReport(await api.getDiagnosticReport(id));
    setView("report");
  }

  async function openQuestion(id: string) {
    setQuestion(null);
    const n = await api.nextDiagnosticQuestion(id);
    if (!n) throw new Error("No question is available right now. Please refresh the page.");
    setNext(n);
    setQuestion(await api.getQuestion(n.slug));
  }

  async function begin(restart: boolean) {
    setBusy(true);
    setError(null);
    try {
      const s = restart ? await api.restartDiagnostic() : await api.startDiagnostic();
      setAssessment(s);
      setView("playing");
      await openQuestion(s.id);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  // On arrival: resume an open check, show the latest completed report, or show the intro.
  useEffect(() => {
    (async () => {
      try {
        const list = await api.listDiagnostics();
        const open = list.find((d) => d.status === "in_progress");
        const done = list.find((d) => d.status === "completed");
        if (open) return void (await begin(false));
        if (done) return void (await loadReport(done.id));
        setView("intro");
      } catch (e) {
        setError(message(e));
        setView("intro");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (view === "loading") return <Loading label="Loading your skills check…" />;

  if (error && view !== "playing") {
    return <ErrorState message={error} onRetry={() => { setError(null); setView("intro"); }} />;
  }

  if (view === "intro") {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <PageBand accent="violet" titleId="diag-h" title="Discover your data skills"
          lead="A short check across the kinds of data reasoning SAT questions use: reading tables, graphs and scatterplots, working with percentages, and judging claims against evidence.">
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {["About 15 to 25 questions, depending on how much evidence we need in each area.", "You can pause at any time. We save your place.", "Results are a preliminary snapshot. They become firmer as you practise.", "It is practice, not a score, and it does not predict your SAT result."].map((t) => (
              <li key={t} className="flex gap-2 rounded-xl bg-white/[0.08] px-3 py-2 ring-1 ring-white/10"><span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#C4B5FD]" />{t}</li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            <button className="btn-band" disabled={busy} onClick={() => begin(false)}>{busy ? "Starting…" : "Start the check"}</button>
            <Link className="btn-band-ghost" href="/adaptive">Practise instead</Link>
          </div>
        </PageBand>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    );
  }

  if (view === "playing" && assessment) {
    const answered = assessment.answered;
    const covered = assessment.coverage.filter((c) => c.responses >= c.target).length;
    return (
      <div className="space-y-4">
        <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
          <ProgressRing value={Math.min(100, (answered / assessment.minQuestions) * 100)} size={56} stroke={6} color="var(--indigo)" label="Check progress">
            <span className="text-xs font-extrabold tabular">{answered}</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Question {answered + 1}</p>
            <p className="text-sm font-semibold">About {assessment.minQuestions} questions in total. We may go up to {assessment.maxQuestions} if we need more evidence.</p>
            <p className="text-xs text-muted tabular">Areas with enough evidence: {covered} of {assessment.coverage.length}</p>
          </div>
          <Link href="/dashboard" className="btn-ghost ml-auto text-xs">Pause and come back later</Link>
        </div>
        {question && next ? (
          <QuestionPlayer
            key={question.id}
            question={question}
            onSubmit={async (a) => {
              const r = await api.submitAnswer({ questionId: question.id, ...a });
              if (!r.attemptId) throw new Error("This answer could not be recorded. Please try again.");
              setAssessment(await api.recordDiagnosticResponse(assessment.id, question.id, r.attemptId));
              return r;
            }}
            nextLabel={assessment.status === "completed" ? "See my snapshot →" : "Next question →"}
            onNext={async () => {
              try {
                if (assessment.status === "completed") await loadReport(assessment.id);
                else await openQuestion(assessment.id);
              } catch (e) {
                setError(message(e));
              }
            }}
          />
        ) : <Loading label="Loading the next question…" />}
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    );
  }

  if (view === "report" && report) {
    const nameOf = Object.fromEntries(report.categories.map((c) => [c.slug, c.name]));
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <section className="card anim-rise p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-ink">Your snapshot</p>
          <h1 className="mt-1 text-3xl font-extrabold">Your data skills, so far</h1>
          <p className="mt-2 text-sm text-muted">
            A preliminary read based on your answers. Categories marked Preliminary need more practice before they are confirmed. This does not predict your SAT score.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <h2 className="font-bold">Strongest so far</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {report.strongest.length ? report.strongest.map((c) => <li key={c.slug}>{c.name} <span className="chip">{c.status}</span></li>) : <li className="text-muted">Not enough evidence yet.</li>}
              </ul>
            </div>
            <div>
              <h2 className="font-bold">Areas to grow</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {report.needsImprovement.length ? report.needsImprovement.map((c) => <li key={c.slug}>{c.name} <span className="chip">{c.status}</span></li>) : <li className="text-muted">Not enough evidence yet.</li>}
              </ul>
            </div>
          </div>
          {report.suggestedSequence.length ? (
            <p className="mt-5 text-sm"><span className="font-semibold">Suggested order to practise:</span> {report.suggestedSequence.slice(0, 3).map((s) => nameOf[s] ?? s).join(", ")}</p>
          ) : null}
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          {report.categories.map((c) => (
            <article key={c.slug} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-bold">{c.name}</h3>
                <span className="chip">{c.status}</span>
              </div>
              <p className="mt-1 text-sm text-muted">{STATUS_HINT[c.status]}</p>
              <p className="mt-2 text-xs text-muted tabular">{c.evidenceCount} answer{c.evidenceCount === 1 ? "" : "s"} counted</p>
            </article>
          ))}
        </section>

        <div className="flex flex-wrap gap-3">
          <Link className="btn-primary" href="/adaptive">Practise with adaptive mode</Link>
          <button className="btn-ghost" disabled={busy} onClick={() => begin(true)}>Retake the check</button>
        </div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    );
  }

  return <ErrorState message="This check could not be shown." onRetry={() => setView("intro")} />;
}

"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnswerResult, QuestionDocument } from "@satdl/types";
import { DIFFICULTY_LABELS, LEARNING_STEPS, QUESTION_TYPE_LABELS } from "@satdl/shared";
import { numericResponseSchema } from "@satdl/validation";
import { DatasetExplorer } from "@/components/data/DatasetExplorer";
import type { InteractionKind } from "@/components/data/InteractiveTable";
import { MathText } from "@/components/ui/MathText";
import { EvidenceHighlighter } from "./EvidenceHighlighter";

export type PlayableQuestion = Omit<QuestionDocument, "answerKey" | "explanations"> & {
  id?: string;
  skillName?: string;
  topicName?: string;
};

interface Props {
  question: PlayableQuestion;
  /** Grades the answer. Student: server RPC. Admin preview: local grader. */
  onSubmit: (a: { selectedLabel: string | null; numericResponse: string | null; timeSpentMs: number; interactions: Record<string, number> }) => Promise<AnswerResult>;
  /** Force the single-column phone layout (admin mobile preview). */
  forceMobile?: boolean;
  initialResult?: AnswerResult | null;
  headerExtra?: React.ReactNode;
  onNext?: () => void;
  /** Label for the continue button (default "Next question →"). */
  nextLabel?: string;
}

export function QuestionPlayer({ question, onSubmit, forceMobile, initialResult = null, headerExtra, onNext, nextLabel }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [numeric, setNumeric] = useState("");
  const [numericError, setNumericError] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [result, setResult] = useState<AnswerResult | null>(initialResult);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interactions, setInteractions] = useState<Record<string, number>>({});
  const [passageReset, setPassageReset] = useState(0);
  const started = useRef(Date.now());
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    started.current = Date.now();
    setSelected(null); setNumeric(""); setHintsShown(0); setResult(initialResult); setInteractions({}); setError(null);
  }, [question.slug, initialResult]);

  const interact = useCallback((k: InteractionKind) => setInteractions((m) => ({ ...m, [k]: (m[k] ?? 0) + 1 })), []);

  const explored = Object.keys(interactions).length > 0;
  const hasAnswer = question.answerFormat === "multiple_choice" ? !!selected : numeric.trim() !== "";
  const step = result ? 4 : hasAnswer ? 3 : hintsShown > 0 || Object.values(interactions).reduce((a, b) => a + b, 0) > 2 ? 2 : explored ? 1 : 0;

  async function submit() {
    setError(null);
    if (question.answerFormat === "numeric") {
      const v = numericResponseSchema.safeParse(numeric);
      if (!v.success) { setNumericError(v.error.issues[0]!.message); return; }
    }
    setSubmitting(true);
    try {
      const r = await onSubmit({
        selectedLabel: question.answerFormat === "multiple_choice" ? selected : null,
        numericResponse: question.answerFormat === "numeric" ? numeric.trim() : null,
        timeSpentMs: Date.now() - started.current,
        interactions: { ...interactions, hints: hintsShown },
      });
      setResult(r);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setError((e as Error).message || "Could not submit your answer. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function tryAgain() {
    setResult(null); setSelected(null); setNumeric(""); started.current = Date.now();
  }

  const twoPanel = forceMobile ? "" : "lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)] lg:items-start";
  const datasetFor = (key: string) => question.datasets.find((d) => d.key === key)!;

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {question.topicName ? <span className="chip">{question.topicName}</span> : null}
          <span className="chip">{QUESTION_TYPE_LABELS[question.questionType]}</span>
          <span className="chip">{DIFFICULTY_LABELS[question.difficulty]}</span>
          {headerExtra}
        </div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{question.title}</h1>
        <ol className="flex flex-wrap gap-1.5" aria-label="Learning steps">
          {LEARNING_STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${i < step ? "bg-ok-bg text-ok" : i === step ? "bg-primary text-on-primary" : "bg-surface-alt text-muted"}`}>
              {i + 1}. {s}
            </li>
          ))}
        </ol>
      </header>

      <div className={`grid gap-5 ${twoPanel}`}>
        {/* LEFT: understand + explore */}
        <div className="min-w-0 space-y-4">
          {question.passage ? (
            <section className="card p-4 sm:p-5" aria-labelledby="passage-h">
              <h2 id="passage-h" className="label">Passage</h2>
              <EvidenceHighlighter text={question.passage} onHighlight={() => interact("evidence")} resetSignal={passageReset} />
            </section>
          ) : null}
          {question.visualizations.map((v, i) => (
            <DatasetExplorer key={`${question.slug}-${i}`} viz={v} dataset={datasetFor(v.datasetKey)} onInteract={interact} compact={forceMobile} />
          ))}
          {question.passage ? (
            <button type="button" className="text-xs text-primary underline" onClick={() => setPassageReset((r) => r + 1)}>Clear passage highlights</button>
          ) : null}
        </div>

        {/* RIGHT: question, answer, hints, submit */}
        <div className={`min-w-0 space-y-4 ${forceMobile ? "" : "lg:sticky lg:top-4"}`}>
          <section className="card p-4 sm:p-5" aria-labelledby="q-h">
            <h2 id="q-h" className="label">Question</h2>
            <p className="text-[15px] font-medium leading-7"><MathText text={question.questionText} /></p>

            {question.answerFormat === "multiple_choice" ? (
              <fieldset className="mt-4 space-y-2" disabled={!!result}>
                <legend className="sr-only">Answer choices</legend>
                {question.options.map((o) => {
                  const isSel = selected === o.label;
                  const isCorrect = result && result.correctLabel === o.label;
                  const isWrongPick = result && isSel && !result.isCorrect;
                  return (
                    <label key={o.label}
                      className={`group flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border-2 px-3.5 py-3 text-[15px] transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary
                        ${isCorrect ? "anim-pop border-ok bg-ok-bg" : isWrongPick ? "anim-shake border-bad bg-bad-bg" : isSel ? "border-hl-border bg-hl" : result ? "border-line opacity-70" : "border-line bg-surface hover:-translate-y-px hover:border-primary hover:shadow-card"}`}>
                      <input type="radio" name="answer" value={o.label} checked={isSel} onChange={() => setSelected(o.label)} className="sr-only" aria-label={`${o.label}. ${o.body}`} />
                      <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${isCorrect ? "border-ok bg-ok text-surface" : isWrongPick ? "border-bad bg-bad text-surface" : isSel ? "border-hl-border bg-hl-border text-surface" : "border-line text-muted"}`}>{isCorrect ? "✓" : isWrongPick ? "✗" : o.label}</span>
                      <span className="pt-0.5"><MathText text={o.body} />{isCorrect ? <span className="ml-2 text-xs font-bold text-ok">Correct answer</span> : isWrongPick ? <span className="ml-2 text-xs font-bold text-bad">Your answer</span> : isSel ? <span className="sr-only"> (selected)</span> : null}</span>
                    </label>
                  );
                })}
              </fieldset>
            ) : (
              <div className="mt-4">
                <label htmlFor="numeric" className="label">Your answer</label>
                <input id="numeric" inputMode="decimal" autoComplete="off" className="input max-w-48 text-lg tabular" value={numeric} disabled={!!result}
                  onChange={(e) => { setNumeric(e.target.value); setNumericError(null); }} placeholder="e.g. 12, 0.4, 7/2" aria-invalid={!!numericError} />
                {numericError ? <p className="mt-1 text-sm text-bad">{numericError}</p> : null}
                {result ? (
                  <p className={`mt-2 text-sm font-semibold ${result.isCorrect ? "text-ok" : "text-bad"}`}>
                    Correct answer: {result.correctValue !== null ? +Number(result.correctValue).toFixed(4) : "—"}
                  </p>
                ) : null}
              </div>
            )}

            {error ? <p role="alert" className="mt-3 rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{error}</p> : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {!result ? (
                <button type="button" className="btn-primary" onClick={submit} disabled={!hasAnswer || submitting}>
                  {submitting ? "Checking…" : "Submit answer"}
                </button>
              ) : (
                <>
                  <button type="button" className="btn-ghost" onClick={tryAgain}>Try again</button>
                  {onNext ? <button type="button" className="btn-primary" onClick={onNext}>{nextLabel ?? "Next question →"}</button> : null}
                </>
              )}
            </div>
          </section>

          {question.hints.length > 0 && !result ? (
            <section className="card p-4" aria-label="Hints">
              <div className="flex items-center justify-between">
                <h2 className="label mb-0">Hints (optional)</h2>
                {hintsShown < question.hints.length ? (
                  <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => setHintsShown((h) => h + 1)}>
                    Show hint {hintsShown + 1} of {question.hints.length}
                  </button>
                ) : null}
              </div>
              {hintsShown > 0 ? (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {question.hints.slice(0, hintsShown).map((h, i) => <li key={i}><MathText text={h} /></li>)}
                </ol>
              ) : null}
            </section>
          ) : null}

          {result ? <div ref={resultRef}><ExplanationPanel result={result} question={question} /></div> : null}
        </div>
      </div>
    </div>
  );
}

export function ExplanationPanel({ result, question }: { result: AnswerResult; question: PlayableQuestion }) {
  const e = result.explanations;
  const wrong = question.options.filter((o) => o.label !== result.correctLabel && e.options[o.label]);
  return (
    <section className={`card overflow-hidden border-2 ${result.isCorrect ? "border-ok" : "border-bad"}`} aria-live="polite">
      <div className={`px-4 py-3 ${result.isCorrect ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>
        <p className="text-lg font-bold">{result.isCorrect ? "✓ Correct" : "✗ Not quite"}</p>
        <p className="text-sm">
          Correct answer: <strong>{result.correctLabel ?? (result.correctValue !== null ? +Number(result.correctValue).toFixed(4) : "")}</strong>
          {result.correctLabel ? <> — <MathText text={question.options.find((o) => o.label === result.correctLabel)?.body ?? ""} /></> : null}
        </p>
      </div>
      <div className="space-y-4 p-4 text-sm leading-6">
        <div>
          <h3 className="label">Step-by-step solution</h3>
          <p><MathText text={e.solution} /></p>
        </div>
        {e.passageEvidence ? (
          <div className="rounded-lg border-l-4 border-hl-border bg-hl/50 px-3 py-2">
            <h3 className="label">Evidence from the passage</h3>
            <p><MathText text={e.passageEvidence} /></p>
          </div>
        ) : null}
        {e.dataEvidence ? (
          <div className="rounded-lg border-l-4 border-primary bg-surface-alt px-3 py-2">
            <h3 className="label">Evidence from the data</h3>
            <p><MathText text={e.dataEvidence} /></p>
          </div>
        ) : null}
        {wrong.length ? (
          <div>
            <h3 className="label">Why the other choices are incorrect</h3>
            <ul className="space-y-1.5">
              {wrong.map((o) => (
                <li key={o.label} className="flex gap-2"><span className="font-bold">{o.label}.</span><span><MathText text={e.options[o.label]!} /></span></li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="text-xs text-muted">Skill tested: <strong className="text-ink">{result.skillName}</strong></p>
      </div>
    </section>
  );
}

"use client";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isComplete, levelName, nextQuestion, recordAnswer, startSession, suggestStartLevel, summarizeSession, type AdaptiveItem, type AdaptiveSession } from "@satdl/question-engine";
import { DIFFICULTY_LABELS } from "@satdl/shared";
import type { QuestionSummary, StudentQuestion } from "@satdl/types";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";
import { QuestionPlayer } from "@/components/question/QuestionPlayer";
import { Icon } from "@/components/gamify/Icon";
import { ProgressRing } from "@/components/gamify/ProgressRing";
import { ProgressToastView, useProgressToast } from "@/components/gamify/useProgressToast";

const KEY = "satdl-adaptive-v1";
const load = (): AdaptiveSession | null => {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); return s && s.v === 1 ? s : null; } catch { return null; }
};
const save = (s: AdaptiveSession | null) => {
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* storage unavailable: session lives in memory only */ }
};
const OPTS_KEY = "satdl-adaptive-opts";
const DIAG_KEY = "satdl-diagnostic";
interface Opts { timed: boolean; diagnostic: boolean }
const loadOpts = (): Opts => { try { return { timed: false, diagnostic: false, ...JSON.parse(localStorage.getItem(OPTS_KEY) ?? "{}") }; } catch { return { timed: false, diagnostic: false }; } };
const saveOpts = (o: Opts) => { try { localStorage.setItem(OPTS_KEY, JSON.stringify(o)); } catch { /* ignore */ } };
const loadDiag = (): { level: number; at: number } | null => { try { const d = JSON.parse(localStorage.getItem(DIAG_KEY) ?? "null"); return d && typeof d.level === "number" ? d : null; } catch { return null; } };
/** SAT pace is roughly 70 seconds a question; harder items get a little longer. */
const TARGET_SEC = { 1: 60, 2: 80, 3: 100 } as const;
interface Timing { id: string; sec: number; target: number }
const toItem = (q: QuestionSummary): AdaptiveItem => ({ id: q.id, slug: q.slug, difficulty: q.difficulty, topicSlug: q.topicSlug, locked: q.locked, attempted: q.attempted, lastCorrect: q.lastCorrect });

function Adaptive() {
  const params = useSearchParams();
  const api = browserApi();
  const topics = useAsync(() => api.listTopics(), []);
  const qs = useAsync(() => api.listQuestions(null), []);
  const [session, setSession] = useState<AdaptiveSession | null>(null);
  const [saved, setSaved] = useState<AdaptiveSession | null>(null);
  const [length, setLength] = useState(10);
  const [topic, setTopic] = useState<string>(params.get("topic") ?? "");
  const [opts, setOpts] = useState<Opts>({ timed: false, diagnostic: false });
  const [diag, setDiag] = useState<{ level: number; at: number } | null>(null);

  useEffect(() => { setSaved(load()); setDiag(loadDiag()); const o = loadOpts(); setOpts({ timed: o.timed, diagnostic: false }); }, []);
  const pool = useMemo(() => (qs.data ?? []).map(toItem), [qs.data]);

  const update = useCallback((s: AdaptiveSession | null) => { setSession(s); save(s); }, []);

  const startPlacement = useCallback(() => {
    const sc = pool.filter((p) => !p.locked);
    const timed = loadOpts().timed;
    saveOpts({ timed, diagnostic: true }); setOpts({ timed, diagnostic: true });
    const s = startSession({ pool: sc, length: 6, topic: null, startLevel: 2 }); const nq = nextQuestion(s, pool); update(nq ? { ...s, current: nq.id } : s);
  }, [pool, update]);

  // Arriving from the dashboard's "Start here" card (/adaptive?placement=1) starts the check
  // straight away, unless a practice session is already in progress (then the start screen offers both).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || params.get("placement") !== "1" || !pool.length) return;
    autoStarted.current = true;
    try { window.history.replaceState(null, "", "/adaptive"); } catch { /* ignore */ }
    if (!load()) startPlacement();
  }, [params, pool.length, startPlacement]);

  if (qs.loading || topics.loading) return <Loading label="Preparing adaptive practice…" />;
  if (qs.error || topics.error) return <ErrorState message={qs.error ?? topics.error!} onRetry={() => { qs.reload(); topics.reload(); }} />;

  if (!session) {
    const scoped = pool.filter((p) => !p.locked && (!topic || p.topicSlug === topic));
    const start = Math.max(suggestStartLevel(scoped), diag?.level ?? 0);
    const count = (d: number) => scoped.filter((p) => p.difficulty === d).length;
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-ink">Adaptive practice</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Questions that keep up with you</h1>
          <p className="mt-2 text-muted">Answer correctly and the next question gets harder. Miss one and it eases off so you can rebuild. Your level moves with every answer.</p>
        </header>
        {saved && saved.answers.length < saved.length ? (
          <div className="card flex flex-wrap items-center justify-between gap-3 border-indigo p-4">
            <p className="text-sm"><strong>Unfinished session</strong> · {saved.answers.length}/{saved.length} answered{saved.topic ? "" : ""}</p>
            <div className="flex gap-2"><button className="btn-primary" onClick={() => { setOpts(loadOpts()); update(saved); }}>Resume</button><button className="btn-ghost" onClick={() => { save(null); setSaved(null); }}>Discard</button></div>
          </div>
        ) : null}
        <section className="card space-y-5 p-5">
          <div>
            <h2 className="label">Session length</h2>
            <div className="flex gap-2" role="radiogroup" aria-label="Session length">
              {[5, 10, 15].map((n) => (
                <button key={n} role="radio" aria-checked={length === n} onClick={() => setLength(n)}
                  className={`min-h-11 flex-1 rounded-xl border-2 font-bold ${length === n ? "border-primary bg-primary text-on-primary" : "border-line hover:border-primary"}`}>{n} questions</button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="topic" className="label">Skill area</label>
            <select id="topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">Mixed — all skill areas</option>
              {topics.data!.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </div>
          <p className="text-sm text-muted">
            You will start around <strong className="text-ink">{levelName(start)}</strong>, based on your history. The pool has {count(1)} easy, {count(2)} medium and {count(3)} hard questions here.
          </p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3">
            <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={opts.timed} onChange={(e) => setOpts({ ...opts, timed: e.target.checked })} />
            <span className="text-sm"><strong>Timed mode.</strong> A pace clock for each question (about 60 to 100 seconds, like the real test). It never cuts you off.</span>
          </label>
          <button className="btn-primary w-full" disabled={scoped.length < 3}
            onClick={() => { saveOpts({ timed: opts.timed, diagnostic: false }); const s = startSession({ pool: scoped, length, topic: topic || null, startLevel: start }); const nq = nextQuestion(s, pool); update(nq ? { ...s, current: nq.id } : s); }}>
            Start adaptive session
          </button>
          {scoped.length < 3 ? <p className="text-sm text-bad">Not enough questions in this area yet.</p> : null}
        </section>
        <section className="card flex flex-wrap items-center justify-between gap-3 border-cyan p-4">
          <div className="min-w-0">
            <h2 className="font-bold">Placement check</h2>
            <p className="text-sm text-muted">{diag ? `Your last check placed you at ${levelName(diag.level)} (${new Date(diag.at).toLocaleDateString()}). Retake it any time.` : "6 mixed questions that set your starting level, so practice begins at the right difficulty."}</p>
          </div>
          <button className="btn-ghost" onClick={startPlacement}>{diag ? "Retake" : "Take the check"}</button>
        </section>
        <Link href="/learn" className="text-sm text-primary underline">Prefer to choose a difficulty yourself? Browse Easy, Medium and Hard →</Link>
      </div>
    );
  }

  return <Play key="play" opts={opts} session={session} pool={pool} update={update} onExit={() => { update(null); setSaved(null); qs.reload(); }} topicName={(slug: string) => topics.data!.find((t) => t.slug === slug)?.name ?? slug} />;
}

function LevelMeter({ level }: { level: number }) {
  const pct = ((level - 1) / 2) * 100;
  return (
    <div className="min-w-40 flex-1" role="img" aria-label={`Current level: ${levelName(level)}`}>
      <div className="mb-1 flex justify-between text-[11px] font-semibold text-muted"><span>Easy</span><span>Medium</span><span>Hard</span></div>
      <div className="relative h-3 rounded-full" style={{ background: "linear-gradient(90deg, var(--lime), var(--yellow), var(--pink))" }}>
        <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-ink shadow transition-[left] duration-500" style={{ left: `${pct}%` }} />
      </div>
      <p className="mt-1 text-center text-xs font-bold tabular">{levelName(level)}</p>
    </div>
  );
}

function PaceClock({ sec, target, stopped }: { sec: number; target: number; stopped: boolean }) {
  const over = sec > target;
  const m = Math.floor(sec / 60), ss = String(sec % 60).padStart(2, "0");
  return (
    <div className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 ${over ? "border-pink bg-pink-tint text-pink-ink" : "border-line bg-surface-alt"}`} role="timer" aria-label={`Time on this question: ${sec} seconds, target ${target}`}>
      <Icon name="clock" className="h-5 w-5" />
      <div className="leading-tight"><p className="text-base font-extrabold tabular">{m}:{ss}</p><p className="text-[11px] font-semibold">{over ? "Over pace" : stopped ? "On pace" : `Target ${target}s`}</p></div>
    </div>
  );
}

function Play({ opts, session, pool, update, onExit, topicName }: { opts: Opts; session: AdaptiveSession; pool: AdaptiveItem[]; update: (s: AdaptiveSession | null) => void; onExit: () => void; topicName: (s: string) => string }) {
  const api = browserApi();
  const progress = useProgressToast();
  // The question on screen is frozen until the student presses Next, so recording an
  // answer (which changes the session) never swaps the question under the explanation.
  const [item, setItem] = useState<AdaptiveItem | null>(() => nextQuestion(session, pool));
  const done = !item;
  const q = useAsync<StudentQuestion | null>(() => (item && !done ? api.getQuestion(item.slug) : Promise.resolve(null)), [item?.slug, done]);
  const answeredRef = useRef(session);
  answeredRef.current = session;
  const [times, setTimes] = useState<Timing[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(Date.now());
  useEffect(() => { startedAt.current = Date.now(); setElapsed(0); }, [item?.id]);

  // make sure a refresh resumes the same question
  useEffect(() => { if (item && session.current !== item.id && !session.answers.some((a) => a.id === item.id)) update({ ...session, current: item.id }); }, [item, session, update]);

  const answeredNow = !!item && session.answers.some((a) => a.id === item.id);
  useEffect(() => {
    if (!opts.timed || !item || answeredNow || q.loading) return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [opts.timed, item, answeredNow, q.loading]);
  useEffect(() => {
    if (!item || !answeredNow) return;
    setTimes((t) => (t.some((x) => x.id === item.id) ? t : [...t, { id: item.id, sec: Math.round((Date.now() - startedAt.current) / 1000), target: TARGET_SEC[item.difficulty] }]));
  }, [answeredNow, item]);

  if (done) return <Summary session={session} opts={opts} times={times} topicName={topicName} onAgain={onExit} />;
  if (q.loading || !q.data) return q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : <Loading label="Loading next question…" />;
  const question = q.data;
  const answeredCurrent = session.answers.some((a) => a.id === item!.id);
  const n = session.answers.length - (answeredCurrent ? 1 : 0); // questions finished before this one
  const last = answeredCurrent ? isComplete(session) : n + 1 >= session.length;

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
        <ProgressRing value={(n / session.length) * 100} size={56} stroke={6} color="var(--indigo)" label="Session progress"><span className="text-xs font-extrabold tabular">{n}/{session.length}</span></ProgressRing>
        <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Question {n + 1} of {session.length}</p><p className="text-sm font-semibold">{DIFFICULTY_LABELS[item!.difficulty]} · {topicName(item!.topicSlug)}</p></div>
        <LevelMeter level={session.level} />
        {opts.timed ? <PaceClock sec={answeredNow ? (times.find((t) => t.id === item!.id)?.sec ?? elapsed) : elapsed} target={TARGET_SEC[item!.difficulty]} stopped={answeredNow} /> : null}
        <button className="btn-ghost ml-auto text-xs" onClick={() => { if (confirm("End this session? Your answers so far are already saved.")) onExit(); }}>End session</button>
      </div>
      <QuestionPlayer
        question={question}
        onSubmit={async (a) => {
          const r = await api.submitAnswer({ questionId: question.id, ...a });
          update(recordAnswer(answeredRef.current, item!, r.isCorrect));
          void progress.settle();
          return r;
        }}
        nextLabel={last ? "See results →" : "Next question →"}
        onNext={() => { const s = answeredRef.current; const nx = nextQuestion(s, pool); update(nx ? { ...s, current: nx.id } : s); setItem(nx); window.scrollTo({ top: 0 }); }}
      />
      <ProgressToastView toast={progress.toast} onClose={progress.dismiss} />
    </div>
  );
}

function Summary({ session, opts, times, topicName, onAgain }: { session: AdaptiveSession; opts: Opts; times: Timing[]; topicName: (s: string) => string; onAgain: () => void }) {
  const s = summarizeSession(session);
  useEffect(() => {
    // keep finished sessions out of storage so Resume never offers them
    save(null);
    if (opts.diagnostic) { try { localStorage.setItem(DIAG_KEY, JSON.stringify({ level: s.finalLevel, at: Date.now() })); } catch { /* ignore */ } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onPace = times.filter((t) => t.sec <= t.target).length;
  const avg = times.length ? Math.round(times.reduce((n, t) => n + t.sec, 0) / times.length) : 0;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="card anim-rise p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-ink">Session complete</p>
        <h1 className="mt-1 text-3xl font-extrabold">{opts.diagnostic ? `Placement: ${s.levelName}` : s.reachedTop ? "You topped out on Hard" : `You finished at ${s.levelName}`}</h1>
        <div className="mt-5 flex items-center justify-center gap-6">
          <ProgressRing value={s.accuracy ?? 0} size={104} stroke={10} color="var(--cyan)" label="Accuracy"><span className="text-2xl font-extrabold tabular">{s.correct}/{s.answered}</span></ProgressRing>
          <dl className="text-left text-sm">
            <div><dt className="text-muted">Accuracy</dt><dd className="text-lg font-bold tabular">{s.accuracy ?? 0}%</dd></div>
            <div className="mt-2"><dt className="text-muted">Difficulty-weighted score</dt><dd className="text-lg font-bold tabular">{s.weightedScore ?? 0}</dd></div>
          </dl>
        </div>
      </section>
      {opts.diagnostic ? <section className="card border-cyan p-5 text-center"><h2 className="font-bold">Starting level saved: {s.levelName}</h2><p className="text-sm text-muted">Adaptive practice will now begin around this level.</p></section> : null}
      {opts.timed && times.length ? (
        <section className="card p-5"><h2 className="mb-1 font-bold">Pace</h2><p className="text-sm text-muted">You finished {onPace} of {times.length} questions within the target time. Average {avg}s per question (the real test allows about 70s).</p></section>
      ) : null}
      <section className="card p-5">
        <h2 className="mb-3 font-bold">By difficulty</h2>
        <ul className="space-y-2">
          {([1, 2, 3] as const).map((d) => {
            const x = s.byDifficulty[d];
            return <li key={d} className="flex items-center gap-3 text-sm"><span className="w-16 font-semibold">{DIFFICULTY_LABELS[d]}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-alt"><span className="block h-full rounded-full bg-indigo" style={{ width: x.answered ? `${(x.correct / x.answered) * 100}%` : 0 }} /></span>
              <span className="w-12 text-right tabular text-muted">{x.correct}/{x.answered}</span></li>;
          })}
        </ul>
      </section>
      {s.focus.length ? (
        <section className="card p-5">
          <h2 className="mb-2 font-bold">Worth revisiting</h2>
          <ul className="flex flex-wrap gap-2">{s.focus.map((t) => <li key={t}><Link className="chip min-h-9 hover:border-primary" href={`/learn?topic=${t}`}>{topicName(t)}</Link></li>)}</ul>
        </section>
      ) : <p className="text-center text-sm font-semibold text-ok"><Icon name="check" className="mr-1 inline h-4 w-4" />Clean sheet — no misses this session.</p>}
      <div className="flex flex-wrap justify-center gap-2"><button className="btn-primary" onClick={onAgain}>Practise again</button><Link href="/dashboard" className="btn-ghost">Back to dashboard</Link></div>
    </div>
  );
}

export default function AdaptivePage() {
  return <Suspense fallback={<Loading />}><Adaptive /></Suspense>;
}

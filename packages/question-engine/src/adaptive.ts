/**
 * Adaptive practice: each correct answer makes the next question harder, a miss
 * steps back, and the student's level is tracked on a continuous 1–3 scale
 * (1 = Easy, 2 = Medium, 3 = Hard). Pure functions over plain data so the same
 * logic runs on web and mobile and is fully unit-tested. Nothing here touches
 * the network or the database; attempts are saved by the normal submit RPC.
 */

export type Level = 1 | 2 | 3;

export interface AdaptiveItem {
  id: string;
  slug: string;
  difficulty: Level;
  topicSlug: string;
  locked?: boolean;
  /** has the student ever answered this question? */
  attempted: boolean;
  lastCorrect: boolean | null;
}

export interface AdaptiveAnswer {
  id: string;
  slug: string;
  difficulty: Level;
  topicSlug: string;
  correct: boolean;
  /** level BEFORE this answer, for the progress chart */
  levelBefore: number;
  levelAfter: number;
}

export interface AdaptiveSession {
  v: 1;
  length: number;
  topic: string | null;
  level: number;
  streak: number; // consecutive correct (negative = consecutive misses)
  hardStreak: number; // consecutive correct answers at Hard
  answers: AdaptiveAnswer[];
  /** question currently on screen (so a refresh resumes it) */
  current: string | null;
  startedAt: number;
}

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 3;
export const LEVEL_LABELS = { 1: "Easy", 2: "Medium", 3: "Hard" } as const;
const clamp = (x: number, lo = MIN_LEVEL, hi = MAX_LEVEL) => Math.min(hi, Math.max(lo, x));

/** Friendly name for a continuous level, e.g. 2.4 → "Medium+". */
export function levelName(level: number): string {
  const base = Math.round(clamp(level)) as Level;
  const frac = level - base;
  return `${LEVEL_LABELS[base]}${frac > 0.2 && base < 3 ? "+" : frac < -0.2 && base > 1 ? "−" : ""}`;
}

/**
 * Where to start, from what the student has already answered: confident on Hard
 * → start high; solid on Medium → start at Medium; otherwise start easy-ish.
 */
export function suggestStartLevel(pool: readonly AdaptiveItem[]): number {
  const acc = (d: Level) => {
    const tried = pool.filter((p) => p.difficulty === d && p.attempted);
    return { n: tried.length, rate: tried.length ? tried.filter((p) => p.lastCorrect).length / tried.length : 0 };
  };
  const h = acc(3), m = acc(2);
  if (h.n >= 3 && h.rate >= 0.6) return 2.6;
  if (m.n >= 3 && m.rate >= 0.6) return 2.0;
  return 1.4;
}

export function startSession(opts: { pool: readonly AdaptiveItem[]; length?: number; topic?: string | null; startLevel?: number; now?: number }): AdaptiveSession {
  return {
    v: 1,
    length: Math.min(30, Math.max(3, Math.round(opts.length ?? 10))),
    topic: opts.topic ?? null,
    level: clamp(opts.startLevel ?? suggestStartLevel(opts.pool)),
    streak: 0,
    hardStreak: 0,
    answers: [],
    current: null,
    startedAt: opts.now ?? Date.now(),
  };
}

/** Level change after an answer. Beating a harder question than your level is worth more. */
export function levelDelta(level: number, difficulty: Level, correct: boolean, streak: number): number {
  const gap = difficulty - level; // >0: the question was above the student's level
  if (correct) {
    const base = 0.45 + (streak >= 2 ? 0.2 : 0);
    return base * (gap > 0.5 ? 1.3 : gap < -0.5 ? 0.5 : 1);
  }
  const base = -0.5;
  return base * (gap < -0.5 ? 1.3 : gap > 0.5 ? 0.6 : 1);
}

export function recordAnswer(s: AdaptiveSession, item: Pick<AdaptiveItem, "id" | "slug" | "difficulty" | "topicSlug">, correct: boolean): AdaptiveSession {
  if (s.answers.some((a) => a.id === item.id)) return s; // idempotent: a question counts once per session
  const streak = correct ? (s.streak > 0 ? s.streak + 1 : 1) : s.streak < 0 ? s.streak - 1 : -1;
  const levelAfter = clamp(s.level + levelDelta(s.level, item.difficulty, correct, correct ? s.streak : 0));
  return {
    ...s,
    level: levelAfter,
    streak,
    hardStreak: correct && item.difficulty === 3 ? s.hardStreak + 1 : 0,
    current: null,
    answers: [...s.answers, { id: item.id, slug: item.slug, difficulty: item.difficulty, topicSlug: item.topicSlug, correct, levelBefore: s.level, levelAfter }],
  };
}

/** Finished when the planned number of questions is answered, or the student has clearly topped out. */
export function isComplete(s: AdaptiveSession): boolean {
  return s.answers.length >= s.length || (s.hardStreak >= 3 && s.answers.length >= 5);
}
export const reachedTop = (s: AdaptiveSession) => s.hardStreak >= 3;

/** Pick the next question: right difficulty, fresh before repeated, varied topics. */
export function nextQuestion(s: AdaptiveSession, pool: readonly AdaptiveItem[], rand: () => number = Math.random): AdaptiveItem | null {
  if (isComplete(s)) return null;
  if (s.current) {
    const cur = pool.find((p) => p.id === s.current);
    if (cur && !s.answers.some((a) => a.id === cur.id)) return cur;
  }
  const asked = new Set(s.answers.map((a) => a.id));
  const usable = pool.filter((p) => !p.locked && !asked.has(p.id) && (!s.topic || p.topicSlug === s.topic));
  if (usable.length === 0) return null;
  // fresh questions first, then ones the student missed last time, then anything else
  const tier = (p: AdaptiveItem) => (!p.attempted ? 0 : p.lastCorrect === false ? 1 : 2);
  const bestTier = Math.min(...usable.map(tier));
  // if the best tier has nothing near the target level, allow the next tier to compete
  const target = clamp(s.level + (s.streak >= 2 ? 0.15 : 0)); // lean harder while on a streak
  const recentTopics = s.answers.slice(-2).map((a) => a.topicSlug);
  const topicCount = (t: string) => s.answers.filter((a) => a.topicSlug === t).length;
  const score = (p: AdaptiveItem) =>
    Math.abs(p.difficulty - target) * 1.0 +
    (tier(p) - bestTier) * 0.9 +
    (recentTopics.includes(p.topicSlug) ? 0.35 : 0) +
    topicCount(p.topicSlug) * 0.08 +
    rand() * 0.15;
  return usable.reduce((best, p) => (score(p) < score(best) ? p : best));
}

export interface AdaptiveSummary {
  answered: number;
  correct: number;
  accuracy: number | null;
  finalLevel: number;
  levelName: string;
  /** difficulty-weighted score 0–100: hard questions count more */
  weightedScore: number | null;
  peakLevel: number;
  reachedTop: boolean;
  byTopic: { topicSlug: string; answered: number; correct: number }[];
  byDifficulty: Record<Level, { answered: number; correct: number }>;
  /** topics to revisit, weakest first (at least one miss, accuracy below 100%) */
  focus: string[];
}

export function summarizeSession(s: AdaptiveSession): AdaptiveSummary {
  const a = s.answers;
  const correct = a.filter((x) => x.correct).length;
  const W = { 1: 1, 2: 1.6, 3: 2.4 } as const;
  const totalW = a.reduce((t, x) => t + W[x.difficulty], 0);
  const gotW = a.reduce((t, x) => t + (x.correct ? W[x.difficulty] : 0), 0);
  const topics = new Map<string, { answered: number; correct: number }>();
  for (const x of a) {
    const t = topics.get(x.topicSlug) ?? { answered: 0, correct: 0 };
    t.answered++; if (x.correct) t.correct++;
    topics.set(x.topicSlug, t);
  }
  const byDifficulty: AdaptiveSummary["byDifficulty"] = { 1: { answered: 0, correct: 0 }, 2: { answered: 0, correct: 0 }, 3: { answered: 0, correct: 0 } };
  for (const x of a) { byDifficulty[x.difficulty].answered++; if (x.correct) byDifficulty[x.difficulty].correct++; }
  const byTopic = [...topics].map(([topicSlug, v]) => ({ topicSlug, ...v }));
  return {
    answered: a.length,
    correct,
    accuracy: a.length ? Math.round((100 * correct) / a.length) : null,
    finalLevel: s.level,
    levelName: levelName(s.level),
    weightedScore: totalW ? Math.round((100 * gotW) / totalW) : null,
    peakLevel: a.reduce((m, x) => Math.max(m, x.levelAfter), s.level),
    reachedTop: reachedTop(s),
    byTopic,
    byDifficulty,
    focus: byTopic.filter((t) => t.correct < t.answered).sort((x, y) => x.correct / x.answered - y.correct / y.answered || y.answered - x.answered).map((t) => t.topicSlug),
  };
}

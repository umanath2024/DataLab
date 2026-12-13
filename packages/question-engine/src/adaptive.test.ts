import { describe, expect, it } from "vitest";
import {
  isComplete, levelDelta, levelName, nextQuestion, recordAnswer, startSession, suggestStartLevel, summarizeSession,
  type AdaptiveItem, type AdaptiveSession, type Level,
} from "./adaptive";

const topics = ["a", "b", "c"];
const pool: AdaptiveItem[] = [];
for (const t of topics) for (const d of [1, 2, 3] as Level[]) for (let k = 0; k < 6; k++)
  pool.push({ id: `${t}${d}${k}`, slug: `${t}-${d}-${k}`, difficulty: d, topicSlug: t, attempted: false, lastCorrect: null });
const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function play(s: AdaptiveSession, pick: (it: AdaptiveItem) => boolean, rand = seeded()) {
  const shown: AdaptiveItem[] = [];
  for (let n = 0; n < 60; n++) {
    const it = nextQuestion(s, pool, rand);
    if (!it) break;
    shown.push(it);
    s = recordAnswer(s, it, pick(it));
  }
  return { s, shown };
}

describe("adaptive engine", () => {
  it("makes questions harder while the student keeps answering correctly", () => {
    const { s, shown } = play(startSession({ pool, length: 12, startLevel: 1 }), () => true);
    const diffs = shown.map((q) => q.difficulty);
    expect(diffs[0]).toBe(1);
    expect(Math.max(...diffs)).toBe(3);
    // never gets easier on a perfect run
    for (let i = 1; i < diffs.length; i++) expect(diffs[i]!).toBeGreaterThanOrEqual(diffs[i - 1]! - 0);
    expect(s.level).toBe(3);
  });
  it("steps back down after misses", () => {
    const { shown, s } = play(startSession({ pool, length: 10, startLevel: 3 }), () => false);
    expect(shown[0]!.difficulty).toBe(3);
    expect(shown.at(-1)!.difficulty).toBe(1);
    expect(s.level).toBe(1);
  });
  it("settles near the student's true ability (answers Easy and Medium correctly, Hard wrongly)", () => {
    const { shown } = play(startSession({ pool, length: 20, startLevel: 1 }), (q) => q.difficulty < 3);
    const tail = shown.slice(-8).map((q) => q.difficulty);
    const avg = tail.reduce((a, b) => a + b, 0) / tail.length;
    expect(avg).toBeGreaterThan(1.8);
    expect(avg).toBeLessThan(2.9);
  });
  it("never repeats a question and honours the planned length", () => {
    const { s, shown } = play(startSession({ pool, length: 10, startLevel: 2 }), (q) => q.slug.length % 2 === 0);
    expect(new Set(shown.map((q) => q.id)).size).toBe(shown.length);
    expect(s.answers.length).toBe(10);
    expect(isComplete(s)).toBe(true);
    expect(nextQuestion(s, pool)).toBeNull();
  });
  it("prefers unseen questions over ones already answered", () => {
    const seen = pool.map((p, i) => (i % 2 === 0 ? { ...p, attempted: true, lastCorrect: true } : p));
    const s = startSession({ pool: seen, length: 6, startLevel: 2 });
    let st = s; const got: AdaptiveItem[] = [];
    for (let i = 0; i < 6; i++) { const q = nextQuestion(st, seen, seeded(i + 1))!; got.push(q); st = recordAnswer(st, q, i % 2 === 0); }
    expect(got.every((q) => !q.attempted)).toBe(true);
  });
  it("keeps topics varied, and respects a topic filter", () => {
    const { shown } = play(startSession({ pool, length: 9, startLevel: 2 }), () => true);
    expect(new Set(shown.slice(0, 3).map((q) => q.topicSlug)).size).toBeGreaterThanOrEqual(2);
    const only = play(startSession({ pool, length: 5, startLevel: 2, topic: "b" }), () => true).shown;
    expect(only.every((q) => q.topicSlug === "b")).toBe(true);
  });
  it("skips locked questions and returns null when nothing is left", () => {
    const small = pool.slice(0, 3).map((p) => ({ ...p, locked: true }));
    expect(nextQuestion(startSession({ pool: small, startLevel: 1 }), small)).toBeNull();
  });
  it("resumes the question on screen and counts each question once", () => {
    let s = startSession({ pool, length: 5, startLevel: 2 });
    const q = nextQuestion(s, pool)!;
    s = { ...s, current: q.id };
    expect(nextQuestion(s, pool, () => 0.99)!.id).toBe(q.id);
    const once = recordAnswer(s, q, true);
    expect(recordAnswer(once, q, false)).toBe(once);
  });
  it("rewards beating a hard question more than an easy one, and penalises missing an easy one more", () => {
    expect(levelDelta(2, 3, true, 0)).toBeGreaterThan(levelDelta(2, 2, true, 0));
    expect(levelDelta(2, 1, true, 0)).toBeLessThan(levelDelta(2, 2, true, 0));
    expect(levelDelta(2, 1, false, 0)).toBeLessThan(levelDelta(2, 3, false, 0));
  });
  it("ends early when the student has mastered Hard", () => {
    const hard = pool.filter((p) => p.difficulty === 3);
    let s = startSession({ pool, length: 15, startLevel: 3 });
    for (let i = 0; i < 5 && !isComplete(s); i++) s = recordAnswer(s, hard[i]!, true);
    expect(isComplete(s)).toBe(true);
    expect(summarizeSession(s).reachedTop).toBe(true);
  });
  it("starts higher for students who already do well on harder questions", () => {
    const mk = (d: Level, ok: boolean[]) => ok.map((c, i): AdaptiveItem => ({ id: `${d}-${i}`, slug: "", difficulty: d, topicSlug: "a", attempted: true, lastCorrect: c }));
    expect(suggestStartLevel([])).toBeLessThan(1.6);
    expect(suggestStartLevel([...mk(2, [true, true, true, false])])).toBe(2);
    expect(suggestStartLevel([...mk(3, [true, true, true])])).toBeGreaterThan(2.4);
  });
  it("summarises accuracy, weighted score and weak topics", () => {
    let s = startSession({ pool, length: 4, startLevel: 2 });
    const items = [pool.find((p) => p.topicSlug === "a" && p.difficulty === 2)!, pool.find((p) => p.topicSlug === "a" && p.difficulty === 3)!, pool.find((p) => p.topicSlug === "b" && p.difficulty === 1)!, pool.find((p) => p.topicSlug === "b" && p.difficulty === 2)!];
    [true, false, true, true].forEach((c, i) => { s = recordAnswer(s, items[i]!, c); });
    const sum = summarizeSession(s);
    expect(sum.answered).toBe(4);
    expect(sum.correct).toBe(3);
    expect(sum.accuracy).toBe(75);
    expect(sum.weightedScore).toBe(Math.round((100 * (1.6 + 1 + 1.6)) / (1.6 + 2.4 + 1 + 1.6)));
    expect(sum.focus).toEqual(["a"]);
    expect(levelName(2.4)).toBe("Medium+");
    expect(levelName(1)).toBe("Easy");
  });
});

import { describe, expect, it } from "vitest";
import { ALL_QUESTIONS, GENERATED_QUESTIONS, SEED_QUESTIONS, generateQuestions, verifySeed } from "./index";

describe("question bank (hand-written + generated)", () => {
  it("has exactly 200 questions with unique slugs and titles", () => {
    expect(ALL_QUESTIONS.length).toBe(200);
    expect(new Set(ALL_QUESTIONS.map((q) => q.doc.slug)).size).toBe(200);
    expect(new Set(ALL_QUESTIONS.map((q) => q.doc.title)).size).toBe(200);
  });
  it("covers every topic at all three difficulty levels", () => {
    const cell = new Map<string, number>();
    for (const { doc } of ALL_QUESTIONS) cell.set(`${doc.topicSlug}:${doc.difficulty}`, (cell.get(`${doc.topicSlug}:${doc.difficulty}`) ?? 0) + 1);
    const topics = new Set(ALL_QUESTIONS.map((q) => q.doc.topicSlug));
    expect(topics.size).toBe(9);
    for (const t of topics) for (const d of [1, 2, 3]) expect(cell.get(`${t}:${d}`) ?? 0, `${t} d${d}`).toBeGreaterThanOrEqual(7);
    const byDiff = [1, 2, 3].map((d) => ALL_QUESTIONS.filter((q) => q.doc.difficulty === d).length);
    expect(byDiff.reduce((a, b) => a + b, 0)).toBe(200);
    expect(Math.min(...byDiff)).toBeGreaterThanOrEqual(60);
  });
  it("every answer is recomputed from its data and matches the key (all 200)", () => {
    expect(verifySeed(ALL_QUESTIONS)).toEqual([]);
  });
  it("answer keys are spread across A–D", () => {
    const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (const { doc } of ALL_QUESTIONS) if (doc.answerKey.format === "multiple_choice") counts[doc.answerKey.correctLabel]!++;
    for (const l of ["A", "B", "C", "D"]) expect(counts[l]!, `key ${l}`).toBeGreaterThanOrEqual(35);
    expect(counts.A! + counts.B! + counts.C! + counts.D!).toBe(200);
  });
  it("is deterministic: the same inputs always produce the same bank", () => {
    const again = generateQuestions(SEED_QUESTIONS.map((q) => q.doc));
    expect(JSON.stringify(again.map((q) => q.doc))).toBe(JSON.stringify(GENERATED_QUESTIONS.map((q) => q.doc)));
  });
  it("every generated question explains its solution, every wrong option, and has hints", () => {
    for (const { doc } of GENERATED_QUESTIONS) {
      expect(doc.passage!.length, doc.slug).toBeGreaterThan(80);
      expect(doc.hints.length, doc.slug).toBeGreaterThanOrEqual(2);
      expect(doc.explanations.solution.length, doc.slug).toBeGreaterThan(40);
      expect(Object.keys(doc.explanations.options).length, doc.slug).toBe(3);
      expect(doc.tags, doc.slug).toContain("generated");
    }
  });
  it("contains no broken numbers or placeholders in any text", () => {
    const bad = /undefined|NaN|\[object|null|Infinity/;
    for (const { doc } of GENERATED_QUESTIONS) {
      const text = [doc.passage, doc.questionText, doc.explanations.solution, ...doc.options.map((o) => o.body), ...Object.values(doc.explanations.options), ...doc.hints].join("\n");
      expect(text, doc.slug).not.toMatch(bad);
    }
  });
});

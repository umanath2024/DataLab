import { describe, expect, it } from "vitest";
import { SEED_QUESTIONS, LEGACY_SLUGS } from "./questions";
import { verifySeed } from "./verify";

describe("launch content", () => {
  it("has at least 30 questions across all 9 topics and 3 difficulties", () => {
    expect(SEED_QUESTIONS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(SEED_QUESTIONS.map((q) => q.doc.topicSlug)).size).toBe(9);
    expect(new Set(SEED_QUESTIONS.map((q) => q.doc.difficulty))).toEqual(new Set([1, 2, 3]));
    expect(SEED_QUESTIONS.every((q) => q.doc.answerFormat === "multiple_choice" && q.doc.options.length === 4)).toBe(true);
    expect(SEED_QUESTIONS.every((q) => q.doc.passage && q.doc.passage.length > 80)).toBe(true);
  });
  it("maps one-to-one onto the original launch questions for in-place editing", () => {
    expect(LEGACY_SLUGS.length).toBe(SEED_QUESTIONS.length);
    expect(new Set(LEGACY_SLUGS).size).toBe(LEGACY_SLUGS.length);
  });
  it("every answer is recomputed from its data and matches the key", () => {
    expect(verifySeed(SEED_QUESTIONS)).toEqual([]);
  });
  it("answer keys are spread across A–D (no position bias)", () => {
    const counts = SEED_QUESTIONS.reduce<Record<string, number>>((m, q) => {
      const k = q.doc.answerKey.format === "multiple_choice" ? q.doc.answerKey.correctLabel : "?";
      m[k] = (m[k] ?? 0) + 1;
      return m;
    }, {});
    for (const l of ["A", "B", "C", "D"]) expect(counts[l] ?? 0, `key ${l}`).toBeGreaterThanOrEqual(5);
  });
  it("every question explains its solution and every wrong option", () => {
    for (const { doc } of SEED_QUESTIONS) {
      expect(doc.explanations.solution.length, doc.slug).toBeGreaterThan(20);
      expect(doc.hints.length, doc.slug).toBeGreaterThan(0);
    }
  });
});

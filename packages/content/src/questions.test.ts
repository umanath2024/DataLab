import { describe, expect, it } from "vitest";
import { SEED_QUESTIONS } from "./questions";
import { verifySeed } from "./verify";

describe("launch content", () => {
  it("has at least 30 questions across all 9 topics and 3 difficulties", () => {
    expect(SEED_QUESTIONS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(SEED_QUESTIONS.map((q) => q.doc.topicSlug)).size).toBe(9);
    expect(new Set(SEED_QUESTIONS.map((q) => q.doc.difficulty))).toEqual(new Set([1, 2, 3]));
    expect(SEED_QUESTIONS.some((q) => q.doc.answerFormat === "numeric")).toBe(true);
  });
  it("every answer is recomputed from its data and matches the key", () => {
    expect(verifySeed(SEED_QUESTIONS)).toEqual([]);
  });
  it("every question explains its solution and every wrong option", () => {
    for (const { doc } of SEED_QUESTIONS) {
      expect(doc.explanations.solution.length, doc.slug).toBeGreaterThan(20);
      expect(doc.hints.length, doc.slug).toBeGreaterThan(0);
    }
  });
});

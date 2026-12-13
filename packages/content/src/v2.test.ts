import { describe, expect, it } from "vitest";
import { V2_QUESTIONS, PREVIOUS_BANK, generateV2, verifySeed } from "./index";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const level = (d: number) => V2_QUESTIONS.filter((q) => q.doc.difficulty === d).map((q) => q.doc);

describe("v2 question bank (14+, SAT Command of Evidence: Quantitative)", () => {
  it("has 200 questions, each verified against its own data", () => {
    expect(V2_QUESTIONS.length).toBe(200);
    expect(verifySeed(V2_QUESTIONS)).toEqual([]);
  });

  it("shares no slug with the previous bank, so old questions can be archived without touching student history", () => {
    const old = new Set(PREVIOUS_BANK.map((q) => q.doc.slug));
    expect(V2_QUESTIONS.filter((q) => old.has(q.doc.slug))).toEqual([]);
  });

  it("gives every question substantial context, growing with difficulty", () => {
    const [e, m, h] = [1, 2, 3].map((d) => level(d).map((q) => words(q.passage!)));
    expect(Math.min(...e!)).toBeGreaterThanOrEqual(75);
    expect(Math.min(...m!)).toBeGreaterThanOrEqual(90);
    expect(Math.min(...h!)).toBeGreaterThanOrEqual(110);
    expect(median(e!)).toBeGreaterThanOrEqual(100);
    expect(median(m!)).toBeGreaterThan(median(e!));
    expect(median(h!)).toBeGreaterThan(median(m!));
    expect(median(h!)).toBeGreaterThanOrEqual(135);
  });

  it("uses richer data at higher levels", () => {
    const rows = (d: number) => median(level(d).map((q) => q.datasets[0]!.rows.length));
    const cols = (d: number) => median(level(d).map((q) => q.datasets[0]!.columns.length));
    expect(rows(1)).toBeGreaterThanOrEqual(5);
    expect(rows(3)).toBeGreaterThanOrEqual(rows(1));
    expect(cols(3)).toBeGreaterThanOrEqual(4);
  });

  it("is far richer than the previous bank at every level", () => {
    for (const d of [1, 2, 3]) {
      const before = median(PREVIOUS_BANK.filter((q) => q.doc.difficulty === d).map((q) => words(q.doc.passage ?? "")));
      const after = median(level(d).map((q) => words(q.passage!)));
      expect(after, `level ${d}`).toBeGreaterThanOrEqual(before * 2);
    }
  });

  it("explains every wrong choice and offers two hints", () => {
    for (const doc of V2_QUESTIONS.map((q) => q.doc)) {
      expect(Object.keys(doc.explanations.options).length, doc.slug).toBe(3);
      expect(doc.hints.length, doc.slug).toBeGreaterThanOrEqual(2);
      expect(doc.explanations.solution.length, doc.slug).toBeGreaterThan(60);
    }
  });

  it("contains no broken text", () => {
    const broken = /undefined|NaN|\[object|null|Infinity|\$\{|  |\band and\b|\b1 (hours|years|students|visits)\b/;
    for (const doc of V2_QUESTIONS.map((q) => q.doc)) {
      const text = [doc.title, doc.passage, doc.questionText, doc.explanations.solution, ...doc.options.map((o) => o.body), ...Object.values(doc.explanations.options), ...doc.hints].join("\n");
      expect(text, doc.slug).not.toMatch(broken);
    }
  });

  it("is deterministic", () => {
    expect(JSON.stringify(generateV2().map((q) => q.doc))).toBe(JSON.stringify(V2_QUESTIONS.map((q) => q.doc)));
  });
});

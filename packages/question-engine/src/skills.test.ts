import { describe, it, expect } from "vitest";
import { estimateSkill, evidenceWeight, proficiencyLabel, statusFor, DEFAULT_CONFIG } from "./skills";

const row = (difficulty: 1 | 2 | 3, isCorrect: boolean, isRepeat = false) => ({ difficulty, isCorrect, isRepeat });

describe("skill estimates (mirrors the SQL model)", () => {
  it("is preliminary 3.0 with zero confidence and no evidence", () => {
    const e = estimateSkill([]);
    expect(e).toMatchObject({ estimate: 3, confidence: 0, evidenceCount: 0, label: "not_started" });
  });
  it("matches the database for one correct easy answer", () => {
    const e = estimateSkill([row(1, true)]);
    expect(e.estimate).toBeCloseTo(3.67, 2);
    expect(e.confidence).toBeCloseTo(0.2, 3);
    expect(e.label).toBe("preliminary");
  });
  it("a single miss after success does not collapse the estimate", () => {
    expect(estimateSkill([row(1, true), row(1, false)]).estimate).toBeCloseTo(3.0, 2);
  });
  it("harder questions count for more", () => {
    expect(estimateSkill([row(3, true)]).estimate).toBeCloseTo(4.0, 2);
    expect(evidenceWeight({ difficulty: 3, isRepeat: false })).toBe(2);
  });
  it("repeat exposure is down-weighted so it cannot inflate mastery", () => {
    const repeated = estimateSkill([row(1, true), row(1, true, true), row(1, true, true)]);
    const distinct = estimateSkill([row(1, true), row(1, true), row(1, true)]);
    expect(repeated.evidenceWeight).toBeCloseTo(1.5, 3);
    expect(repeated.estimate).toBeCloseTo(3.86, 2);
    expect(distinct.estimate).toBeGreaterThan(repeated.estimate);
  });
  it("never reports established without enough evidence and confidence", () => {
    const few = Array.from({ length: 4 }, () => row(3, true));
    expect(estimateSkill(few).label).toBe("preliminary");
    const many = Array.from({ length: 12 }, () => row(3, true));
    expect(estimateSkill(many).label).toBe("established");
  });
  it("stays within the 1 to 5 scale", () => {
    const hi = estimateSkill(Array.from({ length: 50 }, () => row(3, true)));
    const lo = estimateSkill(Array.from({ length: 50 }, () => row(1, false)));
    expect(hi.estimate).toBeLessThanOrEqual(5);
    expect(lo.estimate).toBeGreaterThanOrEqual(1);
  });
  it("labels status only from numbers", () => {
    expect(statusFor(4.2)).toBe("Strong");
    expect(statusFor(3)).toBe("Developing");
    expect(statusFor(2)).toBe("Needs practice");
    expect(proficiencyLabel(0, 0)).toBe("not_started");
    expect(DEFAULT_CONFIG.confidence_k).toBe(4);
  });
});

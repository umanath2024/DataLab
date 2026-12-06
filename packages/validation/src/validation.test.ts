import { describe, expect, it } from "vitest";
import type { QuestionDocument } from "@satdl/types";
import { validateQuestion, numericResponseSchema, signUpSchema } from "./index";
import { canTransition } from "@satdl/shared";

export const sampleDoc: QuestionDocument = {
  slug: "sample-question",
  title: "Sample",
  satDomain: "Problem-Solving and Data Analysis",
  topicSlug: "tables",
  skillSlug: "read-tables",
  difficulty: 1,
  questionType: "table",
  accessTier: "free",
  learningObjective: "Read a value from a table",
  passage: null,
  questionText: "Which plant is tallest?",
  answerFormat: "multiple_choice",
  options: [{ label: "A", body: "Fern" }, { label: "B", body: "Cedar" }],
  answerKey: { format: "multiple_choice", correctLabel: "B" },
  explanations: { solution: "Cedar is 120 cm, the largest value.", options: { A: "Fern is only 30 cm." } },
  hints: [],
  tags: ["tables"],
  datasets: [{
    key: "d", title: "Plants",
    columns: [{ key: "name", label: "Plant", type: "text" }, { key: "h", label: "Height", type: "number" }],
    rows: [{ name: "Fern", h: 30 }, { name: "Cedar", h: 120 }],
  }],
  visualizations: [{ kind: "table", datasetKey: "d", config: { x: "name", y: ["h"] }, interactions: { sort: true } }],
};

const errs = (doc: unknown) => {
  const r = validateQuestion(doc);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("question validation", () => {
  it("accepts a consistent question", () => expect(errs(sampleDoc)).toEqual([]));
  it("rejects a correct answer that is not an option", () =>
    expect(errs({ ...sampleDoc, answerKey: { format: "multiple_choice", correctLabel: "D" } }).join()).toMatch(/not one of the options/));
  it("requires explanations for wrong options", () =>
    expect(errs({ ...sampleDoc, explanations: { ...sampleDoc.explanations, options: {} } }).join()).toMatch(/option A is incorrect/));
  it("rejects text in numeric columns and unknown columns", () => {
    const bad = structuredClone(sampleDoc);
    bad.datasets[0]!.rows[0] = { name: "Fern", h: "tall", extra: 1 };
    const e = errs(bad).join();
    expect(e).toMatch(/must be a number/);
    expect(e).toMatch(/unknown column extra/);
  });
  it("rejects charts on text columns and dangling dataset refs", () => {
    const bad = structuredClone(sampleDoc);
    bad.visualizations = [
      { kind: "bar", datasetKey: "d", config: { x: "name", y: ["name"] }, interactions: {} },
      { kind: "bar", datasetKey: "zzz", config: { x: "name", y: ["h"] }, interactions: {} },
    ];
    const e = errs(bad).join();
    expect(e).toMatch(/must be numeric/);
    expect(e).toMatch(/Unknown dataset/);
  });
  it("rejects mismatched answer format and mislabelled options", () => {
    expect(errs({ ...sampleDoc, answerFormat: "numeric" }).join()).toMatch(/format must match/);
    expect(errs({ ...sampleDoc, options: [{ label: "B", body: "x" }, { label: "A", body: "y" }] }).join()).toMatch(/labelled A/);
  });
  it("requires a passage for passage questions", () =>
    expect(errs({ ...sampleDoc, questionType: "passage_table" }).join()).toMatch(/need a passage/));
  it("validates numeric responses and signup", () => {
    expect(numericResponseSchema.safeParse("3/8").success).toBe(true);
    expect(numericResponseSchema.safeParse("1e9").success).toBe(false);
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "short", displayName: "A" }).success).toBe(false);
  });
});

describe("publishing workflow", () => {
  it("follows Draft → Pending → Approved → Published → Archived", () => {
    expect(canTransition("draft", "pending_review", ["reviewer"])).toBe(true);
    expect(canTransition("pending_review", "approved", ["reviewer"])).toBe(true);
    expect(canTransition("approved", "published", ["reviewer"])).toBe(false);
    expect(canTransition("approved", "published", ["admin"])).toBe(true);
    expect(canTransition("draft", "published", ["admin"])).toBe(false);
    expect(canTransition("published", "archived", ["admin"])).toBe(true);
    expect(canTransition("draft", "pending_review", ["student"])).toBe(false);
  });
});

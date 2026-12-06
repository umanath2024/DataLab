import { z } from "zod";
import type { QuestionDocument } from "@satdl/types";

const slug = z
  .string()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and hyphens");
const key = z.string().min(1).max(40).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Keys start with a letter; letters, digits, _ only");
const text = (max: number) => z.string().trim().max(max);

export const columnSchema = z.object({
  key,
  label: text(80).min(1),
  type: z.enum(["text", "number", "percent"]),
  unit: text(30).nullish(),
});

export const datasetSchema = z.object({
  key,
  title: text(160).min(1),
  caption: text(500).nullish(),
  columns: z.array(columnSchema).min(1).max(12),
  rows: z.array(z.record(z.union([z.string().max(200), z.number().finite(), z.null()]))).min(1).max(200),
});

export const whatIfSchema = z.object({
  column: key,
  label: text(80).min(1),
  min: z.number().finite(),
  max: z.number().finite(),
  step: z.number().positive(),
  mode: z.enum(["scale", "offset"]),
});

export const visualizationSchema = z.object({
  kind: z.enum(["table", "bar", "line", "scatter"]),
  datasetKey: key,
  title: text(160).nullish(),
  config: z.object({
    x: key,
    y: z.array(key).max(6),
    xLabel: text(80).optional(),
    yLabel: text(80).optional(),
    pointLabel: key.optional(),
    yMin: z.number().finite().optional(),
    yMax: z.number().finite().optional(),
  }),
  interactions: z.object({
    sort: z.boolean().optional(),
    filter: z.boolean().optional(),
    highlight: z.boolean().optional(),
    toggleSeries: z.boolean().optional(),
    inspect: z.boolean().optional(),
    trendLine: z.boolean().optional(),
    whatIf: whatIfSchema.nullish(),
  }),
});

export const answerKeySchema = z.discriminatedUnion("format", [
  z.object({ format: z.literal("multiple_choice"), correctLabel: z.string().regex(/^[A-F]$/) }),
  z.object({
    format: z.literal("numeric"),
    value: z.number().finite(),
    tolerance: z.number().min(0).max(1000),
    acceptedForms: z.array(z.string().max(20)).max(10).optional(),
  }),
]);

export const questionDocumentSchema = z
  .object({
    id: z.string().uuid().optional(),
    slug,
    title: text(160).min(3),
    satDomain: text(80).min(1),
    topicSlug: slug,
    skillSlug: slug,
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    questionType: z.enum([
      "table", "bar_chart", "line_graph", "scatterplot", "passage_table", "passage_graph",
      "percent_ratio", "statistical_reasoning", "data_mcq", "numeric_entry",
    ]),
    accessTier: z.enum(["free", "premium"]),
    learningObjective: text(300).min(1),
    passage: text(4000).nullable(),
    questionText: text(1500).min(5),
    answerFormat: z.enum(["multiple_choice", "numeric"]),
    options: z.array(z.object({ label: z.string().regex(/^[A-F]$/), body: text(500).min(1) })).max(6),
    answerKey: answerKeySchema,
    explanations: z.object({
      solution: text(4000).min(10),
      passageEvidence: text(2000).nullish(),
      dataEvidence: text(2000).nullish(),
      options: z.record(z.string().regex(/^[A-F]$/), text(1000)),
    }),
    hints: z.array(text(500).min(1)).max(5),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(12),
    datasets: z.array(datasetSchema).max(4),
    visualizations: z.array(visualizationSchema).max(4),
    referenceImagePath: z.string().max(300).nullish(),
    status: z.enum(["draft", "pending_review", "approved", "published", "archived"]).optional(),
    version: z.number().int().optional(),
  })
  .superRefine((q, ctx) => {
    for (const issue of checkQuestionConsistency(q as QuestionDocument)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue.message, path: issue.path });
    }
  });

export interface ConsistencyIssue {
  path: (string | number)[];
  message: string;
}

/**
 * Structural checks Zod can't express: answer key matches the format, options
 * are unique and sequential, datasets/visualizations reference real columns,
 * numeric columns hold numbers, and every wrong option has an explanation.
 */
export function checkQuestionConsistency(q: QuestionDocument): ConsistencyIssue[] {
  const issues: ConsistencyIssue[] = [];
  if (q.answerFormat !== q.answerKey.format) {
    issues.push({ path: ["answerKey"], message: "Answer key format must match the answer format" });
  }
  if (q.answerFormat === "multiple_choice") {
    if (q.options.length < 2) issues.push({ path: ["options"], message: "Multiple-choice questions need at least 2 options" });
    q.options.forEach((o, i) => {
      const expected = String.fromCharCode(65 + i);
      if (o.label !== expected) issues.push({ path: ["options", i, "label"], message: `Option ${i + 1} should be labelled ${expected}` });
    });
    if (q.answerKey.format === "multiple_choice") {
      const correct = q.answerKey.correctLabel;
      if (!q.options.some((o) => o.label === correct)) {
        issues.push({ path: ["answerKey", "correctLabel"], message: `Correct answer ${correct} is not one of the options` });
      }
      for (const o of q.options) {
        if (o.label !== correct && !q.explanations.options[o.label]?.trim()) {
          issues.push({ path: ["explanations", "options", o.label], message: `Explain why option ${o.label} is incorrect` });
        }
      }
    }
    const bodies = q.options.map((o) => o.body.trim().toLowerCase());
    if (new Set(bodies).size !== bodies.length) issues.push({ path: ["options"], message: "Answer options must be distinct" });
  } else if (q.options.length > 0) {
    issues.push({ path: ["options"], message: "Numeric-entry questions should not have answer options" });
  }

  const dsKeys = new Set<string>();
  q.datasets.forEach((ds, di) => {
    if (dsKeys.has(ds.key)) issues.push({ path: ["datasets", di, "key"], message: `Duplicate dataset key ${ds.key}` });
    dsKeys.add(ds.key);
    const colKeys = new Set<string>();
    ds.columns.forEach((c, ci) => {
      if (colKeys.has(c.key)) issues.push({ path: ["datasets", di, "columns", ci, "key"], message: `Duplicate column ${c.key}` });
      colKeys.add(c.key);
    });
    ds.rows.forEach((row, ri) => {
      for (const c of ds.columns) {
        const v = row[c.key];
        if (v === undefined) {
          issues.push({ path: ["datasets", di, "rows", ri, c.key], message: `Row ${ri + 1} is missing "${c.label}"` });
        } else if (c.type !== "text" && v !== null && typeof v !== "number") {
          issues.push({ path: ["datasets", di, "rows", ri, c.key], message: `Row ${ri + 1}, "${c.label}" must be a number` });
        }
      }
      for (const k of Object.keys(row)) {
        if (!colKeys.has(k)) issues.push({ path: ["datasets", di, "rows", ri, k], message: `Row ${ri + 1} has unknown column ${k}` });
      }
    });
  });

  q.visualizations.forEach((v, vi) => {
    const ds = q.datasets.find((d) => d.key === v.datasetKey);
    if (!ds) {
      issues.push({ path: ["visualizations", vi, "datasetKey"], message: `Unknown dataset ${v.datasetKey}` });
      return;
    }
    const col = (k: string) => ds.columns.find((c) => c.key === k);
    if (!col(v.config.x)) issues.push({ path: ["visualizations", vi, "config", "x"], message: `Unknown column ${v.config.x}` });
    if (v.kind !== "table" && v.config.y.length === 0) {
      issues.push({ path: ["visualizations", vi, "config", "y"], message: "Charts need at least one y column" });
    }
    v.config.y.forEach((y, yi) => {
      const c = col(y);
      if (!c) issues.push({ path: ["visualizations", vi, "config", "y", yi], message: `Unknown column ${y}` });
      else if (c.type === "text") issues.push({ path: ["visualizations", vi, "config", "y", yi], message: `Column ${y} must be numeric to chart` });
    });
    if (v.kind === "scatter" && col(v.config.x)?.type === "text") {
      issues.push({ path: ["visualizations", vi, "config", "x"], message: "Scatterplot x must be numeric" });
    }
    const w = v.interactions.whatIf;
    if (w) {
      if (!col(w.column) || col(w.column)?.type === "text") {
        issues.push({ path: ["visualizations", vi, "interactions", "whatIf"], message: "What-if column must be numeric" });
      }
      if (w.min >= w.max) issues.push({ path: ["visualizations", vi, "interactions", "whatIf"], message: "What-if min must be below max" });
    }
  });

  if (q.questionType.startsWith("passage_") && !q.passage?.trim()) {
    issues.push({ path: ["passage"], message: "Passage questions need a passage" });
  }
  return issues;
}

export function validateQuestion(input: unknown) {
  return questionDocumentSchema.safeParse(input);
}

export const signUpSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8, "At least 8 characters").max(72),
  displayName: z.string().trim().min(1).max(60),
});

export const signInSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const profileSchema = z.object({ displayName: z.string().trim().min(1).max(60) });

/** Numeric-entry responses: digits, one decimal point or fraction slash, optional leading minus. */
export const numericResponseSchema = z
  .string()
  .trim()
  .max(12)
  .regex(/^-?(\d+(\.\d*)?|\.\d+|\d+\/\d+)$/, "Enter a number like 12, 0.4, -3 or 7/2");

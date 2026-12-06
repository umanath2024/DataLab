import type { QuestionStatus, QuestionType, AppRole } from "@satdl/types";

export const APP_NAME = "SAT DataLab";
export const TAGLINE = "Understand Data. Explore Evidence. Master the SAT.";

export const SAT_DOMAIN_PSDA = "Problem-Solving and Data Analysis";

/** Initial topics. New topics are added in the database; this list seeds it. */
export const TOPICS = [
  { slug: "tables", name: "Tables and Data Interpretation", skills: [["read-tables", "Reading two-way and frequency tables"], ["combine-passage-table", "Combining passage and table evidence"]] },
  { slug: "bar-charts", name: "Bar Charts", skills: [["compare-bars", "Comparing categories"], ["grouped-bars", "Reading grouped bars"]] },
  { slug: "line-graphs", name: "Line Graphs", skills: [["rate-of-change", "Rate of change"], ["trend-reading", "Identifying trends"]] },
  { slug: "scatterplots", name: "Scatterplots", skills: [["line-of-best-fit", "Line of best fit"], ["association", "Association and outliers"]] },
  { slug: "ratios", name: "Ratios and Proportions", skills: [["ratios", "Ratios and rates"], ["unit-conversion", "Unit rates and conversion"]] },
  { slug: "percentages", name: "Percentages and Quantitative Comparisons", skills: [["percent-change", "Percent change"], ["percent-of-total", "Percent of a total"]] },
  { slug: "statistics", name: "Statistical Reasoning", skills: [["center-spread", "Mean, median and spread"], ["distributions", "Comparing distributions"]] },
  { slug: "probability", name: "Sampling and Probability", skills: [["conditional-probability", "Conditional probability"], ["sampling", "Sampling and inference"]] },
  { slug: "claims-evidence", name: "Statistical Claims and Evidence", skills: [["evaluate-claims", "Evaluating claims"], ["causation", "Correlation vs causation"]] },
] as const;

export const STATUS_LABELS: Record<QuestionStatus, string> = {
  draft: "Draft",
  pending_review: "Pending review",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

/**
 * Publishing workflow: Draft → Pending Review → Approved → Published → Archived.
 * Mirrors the server-side check in admin_transition_question().
 */
export const STATUS_TRANSITIONS: Record<QuestionStatus, { to: QuestionStatus; roles: AppRole[] }[]> = {
  draft: [{ to: "pending_review", roles: ["admin", "reviewer"] }, { to: "archived", roles: ["admin"] }],
  pending_review: [
    { to: "approved", roles: ["admin", "reviewer"] },
    { to: "draft", roles: ["admin", "reviewer"] },
  ],
  approved: [
    { to: "published", roles: ["admin"] },
    { to: "draft", roles: ["admin", "reviewer"] },
  ],
  published: [{ to: "archived", roles: ["admin"] }, { to: "draft", roles: ["admin"] }],
  archived: [{ to: "draft", roles: ["admin"] }],
};

export function canTransition(from: QuestionStatus, to: QuestionStatus, roles: AppRole[]): boolean {
  return STATUS_TRANSITIONS[from].some((t) => t.to === to && t.roles.some((r) => roles.includes(r)));
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  table: "Table interpretation",
  bar_chart: "Bar chart",
  line_graph: "Line graph",
  scatterplot: "Scatterplot",
  passage_table: "Passage + table",
  passage_graph: "Passage + graph",
  percent_ratio: "Percentage & ratio",
  statistical_reasoning: "Statistical reasoning",
  data_mcq: "Data-based multiple choice",
  numeric_entry: "Numeric entry",
};

export const DIFFICULTY_LABELS = { 1: "Easy", 2: "Medium", 3: "Hard" } as const;

export const LEARNING_STEPS = ["Understand", "Explore", "Analyze", "Answer", "Learn"] as const;

/** Upload limits for reference images (enforced again by the storage bucket). */
export const UPLOAD_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  mimeTypes: ["image/png", "image/jpeg", "image/webp"],
} as const;

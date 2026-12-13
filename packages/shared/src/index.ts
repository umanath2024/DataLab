import type { QuestionStatus, QuestionType, AppRole } from "@satdl/types";

export const APP_NAME = "SAT DataLab";
export const TAGLINE = "Understand Data. Explore Evidence. Master the SAT.";

export const SAT_DOMAIN_PSDA = "Information and Ideas (Command of Evidence: Quantitative)";
export const SAT_SECTION = "SAT Reading and Writing";

/** Initial topics (SAT Reading & Writing — quantitative evidence). The database is the source of truth. */
export const TOPICS = [
  { slug: "table-statements", name: "Tables: Completing a Statement", skills: [["table-locate", "Locating values in a table"], ["table-compare", "Comparing rows and columns"]] },
  { slug: "table-claims", name: "Tables: Supporting a Claim", skills: [["claim-support", "Choosing data that support a claim"], ["claim-complete", "Addressing every part of a claim"]] },
  { slug: "bar-graphs", name: "Bar Graphs", skills: [["bar-read", "Reading and combining bars"], ["bar-groups", "Comparing grouped bars"]] },
  { slug: "line-graphs", name: "Line Graphs", skills: [["line-trend", "Describing trends over time"], ["line-compare", "Comparing and crossing lines"]] },
  { slug: "scatterplots", name: "Scatterplots", skills: [["scatter-relationship", "Describing relationships"], ["scatter-exception", "Spotting exceptions"]] },
  { slug: "percentages", name: "Percentages and Proportions", skills: [["percent-share", "Shares of a whole and majorities"], ["percent-change", "Percent change versus amount of change"]] },
  { slug: "hypotheses", name: "Supporting and Weakening Hypotheses", skills: [["hypothesis-support", "Data that support a hypothesis"], ["hypothesis-weaken", "Data that weaken a hypothesis"]] },
  { slug: "text-and-data", name: "Combining Text and Data", skills: [["text-condition", "Applying a definition from the text"], ["data-illustrates", "Data that illustrate a finding"]] },
  { slug: "data-traps", name: "Avoiding Data Traps", skills: [["true-but-irrelevant", "True but irrelevant choices"], ["overgeneralization", "Overgeneralizing from data"]] },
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
export * from "./gamification";

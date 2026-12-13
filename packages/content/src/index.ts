import { SEED_QUESTIONS, LEGACY_SLUGS, type SeedQuestion } from "./questions";
import { generateQuestions } from "./generated";
import { generateV2 } from "./v2";

export { SEED_QUESTIONS, LEGACY_SLUGS, type SeedQuestion };
export { verifySeed } from "./verify";
export { generateQuestions, generateV2 };

/** First-generation bank (31 hand-written + 169 generated). Retired: archived in production, kept for history. */
export const GENERATED_QUESTIONS: SeedQuestion[] = generateQuestions(SEED_QUESTIONS.map((q) => q.doc));
export const PREVIOUS_BANK: SeedQuestion[] = [...SEED_QUESTIONS, ...GENERATED_QUESTIONS];

/** Current bank: 200 questions with full study context, calibrated for students aged 14+. */
export const V2_QUESTIONS: SeedQuestion[] = generateV2();
export const ALL_QUESTIONS: SeedQuestion[] = V2_QUESTIONS;

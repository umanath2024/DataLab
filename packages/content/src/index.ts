import { SEED_QUESTIONS, LEGACY_SLUGS, type SeedQuestion } from "./questions";
import { generateQuestions } from "./generated";

export { SEED_QUESTIONS, LEGACY_SLUGS, type SeedQuestion };
export { verifySeed } from "./verify";
export { generateQuestions };

/** The 31 hand-written launch questions plus the generated bank (200 total). Order is stable. */
export const GENERATED_QUESTIONS: SeedQuestion[] = generateQuestions(SEED_QUESTIONS.map((q) => q.doc));
export const ALL_QUESTIONS: SeedQuestion[] = [...SEED_QUESTIONS, ...GENERATED_QUESTIONS];

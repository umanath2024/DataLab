/**
 * TypeScript mirror of the database proficiency model (algorithm 'wacc-1').
 * The database is the source of truth; this module exists so the same rules
 * can be unit-tested and used for previews without a round trip.
 */

export type ProficiencyLabel = "not_started" | "preliminary" | "developing" | "established";

export interface SkillConfig {
  prior_obs: number;
  repeat_weight: number;
  diff_weights: Record<"1" | "2" | "3", number>;
  confidence_k: number;
  established_min_evidence: number;
  established_min_confidence: number;
}

export const DEFAULT_CONFIG: SkillConfig = {
  prior_obs: 2,
  repeat_weight: 0.25,
  diff_weights: { "1": 1, "2": 1.5, "3": 2 },
  confidence_k: 4,
  established_min_evidence: 5,
  established_min_confidence: 0.5,
};

export interface EvidenceRow { difficulty: 1 | 2 | 3; isCorrect: boolean; isRepeat: boolean }

/** Evidence weight for one attempt. Repeat exposure counts less so it cannot inflate mastery. */
export function evidenceWeight(e: Pick<EvidenceRow, "difficulty" | "isRepeat">, cfg: SkillConfig = DEFAULT_CONFIG): number {
  return cfg.diff_weights[String(e.difficulty) as "1" | "2" | "3"] * (e.isRepeat ? cfg.repeat_weight : 1);
}

export interface SkillEstimate { estimate: number; confidence: number; evidenceCount: number; evidenceWeight: number; label: ProficiencyLabel }

export function estimateSkill(rows: readonly EvidenceRow[], cfg: SkillConfig = DEFAULT_CONFIG): SkillEstimate {
  let w = 0, cw = 0;
  for (const r of rows) {
    const x = evidenceWeight(r, cfg);
    w += x;
    if (r.isCorrect) cw += x;
  }
  const p = (cw + cfg.prior_obs / 2) / (w + cfg.prior_obs);
  const confidence = w / (w + cfg.confidence_k);
  return {
    estimate: Math.round((1 + 4 * p) * 100) / 100,
    confidence: Math.round(confidence * 1000) / 1000,
    evidenceCount: rows.length,
    evidenceWeight: w,
    label: proficiencyLabel(rows.length, confidence, cfg),
  };
}

/** Never present a definitive level from thin evidence. */
export function proficiencyLabel(count: number, confidence: number, cfg: SkillConfig = DEFAULT_CONFIG): ProficiencyLabel {
  if (count === 0) return "not_started";
  if (count < cfg.established_min_evidence) return "preliminary";
  if (confidence < cfg.established_min_confidence) return "developing";
  return "established";
}

/** Plain-language status for an established estimate. Only call this when label === "established". */
export function statusFor(estimate: number): "Strong" | "Developing" | "Needs practice" {
  if (estimate >= 3.75) return "Strong";
  if (estimate >= 2.5) return "Developing";
  return "Needs practice";
}
